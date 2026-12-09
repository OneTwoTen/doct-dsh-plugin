import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { ensureContext, materializeRepo, readContext } from '../src/lib/context.ts'
import { createCommandRunner } from '../src/lib/git-run.ts'
import { resolveRepoSet } from '../src/lib/repo-set.ts'
import { cleanupDecision, createWorktreeCleanup, inspectWorktree, isRedundantCheckout } from '../src/lib/worktree-cleanup.ts'
import { createWorktree } from '../src/lib/worktree.ts'

const quietLogger = { info: () => {}, warn: () => {} }
const DAY = 86400000
const HOUR = 3600000
const runner = () => createCommandRunner({ ctx: { get: () => undefined }, logger: quietLogger, timeoutMs: 30000 })
const config = { directory: '.agents/worktrees', namePrefix: 'dsh' }

const enabled = { enabled: true, inactiveDays: 7, whenNoCommits: true, noCommitsAfterHours: 6, keepChanges: 'tracked' } as const
const clean = { ageMs: 0, localFiles: 0, trackedChanges: 0, commitsAhead: 1, active: false } as const

test('a disabled policy removes nothing', () => {
  assert.deepEqual(cleanupDecision({ ...enabled, enabled: false }, { ...clean, ageMs: 90 * DAY }), {
    remove: false,
    reason: 'disabled',
  })
  assert.deepEqual(cleanupDecision(undefined, { ...clean, ageMs: 90 * DAY }), { remove: false, reason: 'disabled' })
})

test('a live Session keeps its checkout whatever the age', () => {
  assert.deepEqual(cleanupDecision(enabled, { ...clean, active: true, ageMs: 90 * DAY }), {
    remove: false,
    reason: 'session-active',
  })
})

test('uncommitted work is protected according to the configured rule', () => {
  const dirty = { ...clean, ageMs: 90 * DAY, localFiles: 3, trackedChanges: 1 }
  assert.equal(cleanupDecision({ ...enabled, keepChanges: 'tracked' }, dirty).reason, 'uncommitted-changes')
  assert.equal(cleanupDecision({ ...enabled, keepChanges: 'any' }, dirty).reason, 'local-files')
  assert.equal(cleanupDecision({ ...enabled, keepChanges: 'tracked' }, dirty).remove, false)
  // `none` ignores local files entirely.
  assert.deepEqual(cleanupDecision({ ...enabled, keepChanges: 'none' }, dirty), { remove: true, reason: 'inactive' })

  // Untracked-only files are removable under `tracked` but not under `any`.
  const untracked = { ...clean, ageMs: 90 * DAY, localFiles: 2, trackedChanges: 0 }
  assert.deepEqual(cleanupDecision({ ...enabled, keepChanges: 'tracked' }, untracked), { remove: true, reason: 'inactive' })
  assert.deepEqual(cleanupDecision({ ...enabled, keepChanges: 'any' }, untracked), { remove: false, reason: 'local-files' })
})

test('the inactive rule removes a checkout once it is old enough', () => {
  assert.deepEqual(cleanupDecision(enabled, { ...clean, ageMs: 7 * DAY }), { remove: true, reason: 'inactive' })
  assert.deepEqual(cleanupDecision(enabled, { ...clean, ageMs: 6 * DAY }), { remove: false, reason: 'kept' })
  // Turning the rule off leaves the checkout even after a year.
  assert.deepEqual(cleanupDecision({ ...enabled, inactiveDays: 0 }, { ...clean, ageMs: 365 * DAY }), {
    remove: false,
    reason: 'kept',
  })
})

test('the no-commit rule waits for its grace period', () => {
  const idle = { ...clean, commitsAhead: 0 }
  assert.deepEqual(cleanupDecision(enabled, { ...idle, ageMs: 5 * HOUR }), { remove: false, reason: 'kept' })
  assert.deepEqual(cleanupDecision(enabled, { ...idle, ageMs: 7 * HOUR }), { remove: true, reason: 'no-commits' })
  // A checkout that gained a commit is only removed by the inactivity rule.
  assert.deepEqual(cleanupDecision(enabled, { ...clean, ageMs: 7 * HOUR }), { remove: false, reason: 'kept' })
  assert.deepEqual(cleanupDecision({ ...enabled, whenNoCommits: false }, { ...idle, ageMs: 7 * HOUR }), {
    remove: false,
    reason: 'kept',
  })
})

test('a checkout the chat never needed is removed as soon as it holds no work', () => {
  const duplicate = { ...clean, redundant: true, commitsAhead: 0, ageMs: 0 }
  assert.deepEqual(cleanupDecision(enabled, duplicate), { remove: true, reason: 'redundant-isolation' })
  // Work in the duplicate is reported, never discarded: edits to tracked files
  // keep it even under the `none` policy, and unmerged commits keep it always.
  assert.deepEqual(cleanupDecision({ ...enabled, keepChanges: 'none' }, { ...duplicate, trackedChanges: 1, localFiles: 1 }), {
    remove: false,
    reason: 'redundant-work',
  })
  assert.deepEqual(cleanupDecision(enabled, { ...duplicate, commitsAhead: 2 }), {
    remove: false,
    reason: 'redundant-commits',
  })
  // A new untracked file is work too, and a live Session still wins.
  assert.deepEqual(cleanupDecision({ ...enabled, keepChanges: 'none' }, { ...duplicate, localFiles: 1 }), {
    remove: false,
    reason: 'redundant-work',
  })
  assert.deepEqual(cleanupDecision(enabled, { ...duplicate, active: true }), {
    remove: false,
    reason: 'session-active',
  })
  assert.deepEqual(cleanupDecision(enabled, { ...duplicate, active: true }), {
    remove: false,
    reason: 'session-active',
  })
})

/** A project with one commit on `main`. */
async function makeRepository() {
  const root = await mkdtemp(join(tmpdir(), 'personal-hub-cleanup-'))
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  git('config', 'user.email', 'cleanup@example.com')
  git('config', 'user.name', 'Cleanup Tester')
  git('config', 'commit.gpgsign', 'false')
  await writeFile(join(root, 'a.txt'), 'one\n', 'utf8')
  git('add', '-A')
  git('commit', '-qm', 'first commit')
  git('branch', '-M', 'main')
  return root
}

/** A store stand-in with the same contract the plugin's JSON store offers. */
function fakeStore(initial: Record<string, any>) {
  const store = {
    state: structuredClone(initial),
    async load() {
      return store.state
    },
    async update(mutate: (state: Record<string, any>) => void) {
      mutate(store.state)
      return store.state
    },
  }
  return store
}

test('one checkout is inspected from real Git facts', async () => {
  const root = await makeRepository()
  const exec = runner()
  try {
    const created = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0001', base: 'main', config })
    const fresh = await inspectWorktree(exec, { ...created, createdAt: Date.now() })
    assert.equal(fresh.missing, false)
    assert.equal(fresh.commitsAhead, 0)
    assert.equal(fresh.trackedChanges, 0)
    assert.equal(fresh.localFiles, 0)

    await writeFile(join(created.path, 'a.txt'), 'changed\n', 'utf8')
    await writeFile(join(created.path, 'new.txt'), 'untracked\n', 'utf8')
    const dirty = await inspectWorktree(exec, { ...created, createdAt: Date.now() })
    assert.equal(dirty.trackedChanges, 1)
    assert.equal(dirty.localFiles, 2)

    execFileSync('git', ['-C', created.path, 'commit', '-qam', 'work'], { stdio: 'ignore' })
    const ahead = await inspectWorktree(exec, { ...created, createdAt: Date.now() })
    assert.equal(ahead.commitsAhead, 1)

    // A start ref that moved on is not work the checkout produced: only the
    // commits on top of it count, or a moved base would keep it alive forever.
    const behind = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0005', base: 'main', config })
    execFileSync('git', ['-C', root, 'commit', '-qm', 'move base', '--allow-empty'], { stdio: 'ignore' })
    const moved = await inspectWorktree(exec, { ...behind, createdAt: Date.now() })
    assert.equal(moved.commitsAhead, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a cleanup pass removes an old empty checkout and keeps a live one', async () => {
  const root = await makeRepository()
  const exec = runner()
  try {
    const old = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0002', base: 'main', config })
    const live = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0003', base: 'main', config })
    const store = fakeStore({
      worktrees: {
        'session-old': { ...old, createdAt: Date.now() - 9 * DAY },
        'session-live': { ...live, createdAt: Date.now() - 9 * DAY },
      },
    })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      config: { worktree: { ...config, cleanup: { ...enabled, checkMs: 300000 } }, worktreeTimeoutMs: 30000 },
      logger: quietLogger,
      store,
      runtime: { isSessionActive: (sessionId) => sessionId === 'session-live' },
      now: () => Date.now(),
    })
    const result = (await cleanup.runOnce())!
    assert.equal(result.removed.length, 1)
    assert.equal(result.removed[0].sessionId, 'session-old')
    assert.equal(result.removed[0].reason, 'inactive')
    assert.equal(result.kept[0].sessionId, 'session-live')
    assert.equal(result.kept[0].reason, 'session-active')
    await assert.rejects(() => stat(old.path))
    assert.equal((await stat(live.path)).isDirectory(), true)
    assert.equal(store.state.worktrees['session-old'], undefined)
    assert.ok(store.state.worktrees['session-live'])
    assert.equal(store.state.cleanup.at > 0, true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a cleanup pass removes an old checkout that still holds local work under `none`', async () => {
  const root = await makeRepository()
  const exec = runner()
  try {
    const dirty = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0004', base: 'main', config })
    await writeFile(join(dirty.path, 'a.txt'), 'changed\n', 'utf8')
    await writeFile(join(dirty.path, 'new.txt'), 'untracked\n', 'utf8')
    const store = fakeStore({
      worktrees: {
        'session-dirty': { ...dirty, createdAt: Date.now() - 9 * DAY },
      },
    })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      config: {
        worktree: { ...config, cleanup: { ...enabled, keepChanges: 'none', checkMs: 300000 } },
        worktreeTimeoutMs: 30000,
      },
      logger: quietLogger,
      store,
      runtime: { isSessionActive: () => false },
      now: () => Date.now(),
    })
    const result = (await cleanup.runOnce())!
    assert.equal(result.removed.length, 1)
    assert.equal(result.removed[0].sessionId, 'session-dirty')
    assert.equal(result.removed[0].reason, 'inactive')
    await assert.rejects(() => stat(dirty.path))
    assert.equal(store.state.worktrees['session-dirty'], undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

/** A plain directory holding one Git repo, for context-style checkouts. */
async function makeWorkspaceRepo(root: string, name: string): Promise<string> {
  const directory = join(root, name)
  await mkdir(directory, { recursive: true })
  const git = (...args: string[]) => execFileSync('git', args, { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 'cleanup@example.com')
  git('config', 'user.name', 'Cleanup Tester')
  git('config', 'commit.gpgsign', 'false')
  await writeFile(join(directory, 'README.md'), `${name}\n`, 'utf8')
  git('add', '-A')
  git('commit', '-qm', 'first')
  return directory
}

test('cleanup rewrites the context manifest when it removes a context checkout', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-cleanup-context-'))
  const exec = runner()
  try {
    await makeWorkspaceRepo(workspace, 'be')
    const set = await resolveRepoSet(exec, workspace)
    const repo = set.repos.find((item) => item.id === 'be')
    assert.ok(repo)
    const context = await ensureContext({ workspaceRoot: workspace, sessionId: 'session-context', name: 'dsh-context' })
    const made = await materializeRepo({
      runner: exec,
      context,
      repo,
      set,
      config: { source: 'local', dirtyMain: 'warn' },
      timeoutMs: 30000,
    })
    assert.ok((await readContext(context.path))?.repos.be)

    const record = {
      kind: 'context' as const,
      path: context.path,
      branch: '',
      name: context.name,
      repositoryRoot: context.workspaceRoot,
      sessionId: context.sessionId,
      createdAt: context.createdAt,
      workspaceRoot: context.workspaceRoot,
      repos: { ...context.repos },
    }
    const store = fakeStore({ worktrees: { [context.sessionId]: record } })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      config: { worktree: { ...config, cleanup: { ...enabled, checkMs: 300000 } }, worktreeTimeoutMs: 30000 },
      logger: quietLogger,
      store,
      runtime: { isSessionActive: () => false },
      now: () => Date.now() + 30 * DAY,
    })
    const result = (await cleanup.runOnce())!
    assert.equal(result.removed.length, 1)
    // The JSON store and the context's own manifest must agree.
    assert.equal(store.state.worktrees[context.sessionId].repos.be, undefined)
    const onDisk = await readContext(context.path)
    assert.ok(onDisk)
    assert.equal(onDisk.repos.be, undefined)
    await assert.rejects(() => stat(made.checkout.path))
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('a cleanup pass leaves a disabled policy alone', async () => {
  const root = await makeRepository()
  const exec = runner()
  try {
    const created = await createWorktree(exec, { repoRoot: root, name: 'dsh-clean-0004', base: 'main', config })
    const store = fakeStore({ worktrees: { s: { ...created, createdAt: 0 } } })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      config: { worktree: { ...config, cleanup: { ...enabled, enabled: false } } },
      logger: quietLogger,
      store,
      runtime: { isSessionActive: () => false },
    })
    assert.equal(await cleanup.runOnce(), null)
    assert.equal((await stat(created.path)).isDirectory(), true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

/** A checkout of `root` another tool made, which a chat already works in. */
async function makeCallerCheckout(root: string, name: string): Promise<string> {
  const outer = await mkdtemp(join(tmpdir(), 'personal-hub-caller-'))
  const path = join(outer, name)
  execFileSync('git', ['worktree', 'add', '-q', '-b', name, path, 'main'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return path
}

test('a duplicate checkout is recognised from the folder the chat started in', async () => {
  const root = await makeRepository()
  const exec = runner()
  let caller: string | undefined
  try {
    caller = await makeCallerCheckout(root, 't3-task')
    const created = await createWorktree(exec, { repoRoot: root, name: 'dsh-dup-0001', base: 'main', config })
    const record = { ...created, base: 'main', repositoryRoot: root, createdAt: Date.now() }
    // The chat started in the caller's linked checkout, so the recorded one repeated it.
    assert.equal(await isRedundantCheckout(exec, record, caller), true)
    // A chat that started in the main checkout needed the recorded checkout.
    assert.equal(await isRedundantCheckout(exec, record, root), false)
    // Nothing is redundant without a known origin.
    assert.equal(await isRedundantCheckout(exec, record, undefined), false)
  } finally {
    if (caller !== undefined) await rm(join(caller, '..'), { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})

test('cleanup removes a duplicate checkout instead of waiting for an age rule', async () => {
  const root = await makeRepository()
  const exec = runner()
  let caller: string | undefined
  try {
    caller = await makeCallerCheckout(root, 't3-task')
    const created = await createWorktree(exec, { repoRoot: root, name: 'dsh-dup-0002', base: 'main', config })
    const record = { ...created, base: 'main', repositoryRoot: root, createdAt: Date.now() }
    const store = fakeStore({ worktrees: { 'session-dup': record } })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      // No age rule could fire here: only the duplicate rule can remove it.
      config: { worktree: { ...config, cleanup: { ...enabled, inactiveDays: 0, whenNoCommits: false } } },
      logger: quietLogger,
      store,
      runtime: {
        isSessionActive: () => false,
        originalDirectory: () => caller,
      },
    })
    const report = await cleanup.runOnce()
    assert.ok(report)
    assert.equal(report.removed.length, 1)
    assert.equal(report.removed[0].reason, 'redundant-isolation')
    assert.equal(store.state.worktrees['session-dup'], undefined)
    await assert.rejects(() => stat(created.path))
  } finally {
    if (caller !== undefined) await rm(join(caller, '..'), { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})

test('a duplicate checkout holding work is reported and kept', async () => {
  const root = await makeRepository()
  const exec = runner()
  let caller: string | undefined
  try {
    caller = await makeCallerCheckout(root, 't3-task')
    const committed = await createWorktree(exec, { repoRoot: root, name: 'dsh-dup-0003', base: 'main', config })
    await writeFile(join(committed.path, 'b.txt'), 'work\n', 'utf8')
    execFileSync('git', ['add', '-A'], { cwd: committed.path, stdio: 'ignore' })
    execFileSync('git', ['commit', '-qm', 'the work'], { cwd: committed.path, stdio: 'ignore' })
    const dirty = await createWorktree(exec, { repoRoot: root, name: 'dsh-dup-0004', base: 'main', config })
    await writeFile(join(dirty.path, 'a.txt'), 'edited\n', 'utf8')

    const store = fakeStore({
      worktrees: {
        'session-committed': { ...committed, base: 'main', repositoryRoot: root, createdAt: Date.now() },
        'session-dirty': { ...dirty, base: 'main', repositoryRoot: root, createdAt: Date.now() },
      },
    })
    const cleanup = createWorktreeCleanup({
      runner: exec,
      config: { worktree: { ...config, cleanup: { ...enabled, inactiveDays: 0, whenNoCommits: false } } },
      logger: quietLogger,
      store,
      runtime: {
        isSessionActive: () => false,
        originalDirectory: () => caller,
      },
    })
    const report = await cleanup.runOnce()
    assert.ok(report)
    assert.equal(report.removed.length, 0)
    const reasons = report.kept.map((entry) => `${entry.sessionId}:${entry.reason}`).sort()
    assert.deepEqual(reasons, ['session-committed:redundant-commits', 'session-dirty:redundant-work'])
    assert.equal((await stat(committed.path)).isDirectory(), true)
    assert.equal((await stat(dirty.path)).isDirectory(), true)
    assert.ok(store.state.worktrees['session-committed'])
    assert.ok(store.state.worktrees['session-dirty'])
  } finally {
    if (caller !== undefined) await rm(join(caller, '..'), { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})
