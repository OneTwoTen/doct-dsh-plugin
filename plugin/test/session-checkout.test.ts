import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { readContext, writeContext } from '../src/lib/context.ts'
import { createCommandRunner } from '../src/lib/git-run.ts'
import {
  pruneSessionCheckouts,
  removeSessionCheckouts,
  sessionCheckouts,
  syncContextManifest,
} from '../src/lib/session-checkout.ts'
import { createWorktree, removeWorktree } from '../src/lib/worktree.ts'
import type { WorktreeRecord } from '../src/shared/protocol.ts'

const quietLogger = { info: () => {}, warn: () => {} }
const runner = () => createCommandRunner({ ctx: { get: () => undefined }, logger: quietLogger, timeoutMs: 30000 })
const config = { directory: '.agents/worktrees', namePrefix: 'dsh' }

/** A project with one commit on `main`. */
async function makeRepository() {
  const root = await mkdtemp(join(tmpdir(), 'personal-hub-session-checkout-'))
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  git('config', 'user.email', 'checkout@example.com')
  git('config', 'user.name', 'Checkout Tester')
  git('config', 'commit.gpgsign', 'false')
  await writeFile(join(root, 'a.txt'), 'one\n', 'utf8')
  git('add', '-A')
  git('commit', '-qm', 'first commit')
  git('branch', '-M', 'main')
  return { root, git }
}

/** The single-checkout record a Git panel pass writes for one chat. */
function singleRecord(root: string, checkout: { path: string; branch: string }): WorktreeRecord {
  return {
    path: checkout.path,
    branch: checkout.branch,
    name: checkout.branch,
    repositoryRoot: root,
    sessionId: 'session-a',
    createdAt: Date.now(),
  }
}

test('a stored record becomes the checkouts it names', () => {
  assert.deepEqual(sessionCheckouts(undefined), [])
  assert.deepEqual(sessionCheckouts(null), [])

  const single = sessionCheckouts({
    path: '/repo/.agents/worktrees/dsh-a',
    branch: 'dsh-a',
    name: 'dsh-a',
    repositoryRoot: '/repo',
    sessionId: 'session-a',
    createdAt: 1,
  } as WorktreeRecord)
  assert.deepEqual(single, [{
    repoId: '',
    repositoryRoot: '/repo',
    path: '/repo/.agents/worktrees/dsh-a',
    branch: 'dsh-a',
  }])

  // A context record's own folder is not a checkout; only `repos` are.
  const context = sessionCheckouts({
    kind: 'context',
    path: '/repo/.agents/worktrees/dsh-b',
    branch: '',
    name: 'dsh-b',
    repositoryRoot: '/repo',
    sessionId: 'session-b',
    createdAt: 1,
    workspaceRoot: '/repo',
    repos: {
      api: {
        id: 'api',
        path: '/repo/.agents/worktrees/dsh-b/api',
        repositoryRoot: '/repo/api',
        branch: 'dsh-b',
        base: 'main',
        source: 'local',
        remote: null,
        start: 'refs/heads/main',
        materializedAt: 1,
      },
    },
  } as WorktreeRecord)
  assert.deepEqual(context, [{
    repoId: 'api',
    repositoryRoot: '/repo/api',
    path: '/repo/.agents/worktrees/dsh-b/api',
    branch: 'dsh-b',
    start: 'refs/heads/main',
  }])
})

test('removing an archived chat\'s checkout deletes its local branch', async () => {
  const { root, git } = await makeRepository()
  try {
    const created = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-a-1111',
      base: 'main',
      config,
    })
    const record = singleRecord(root, created)

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
    })
    assert.equal(removals.length, 1)
    assert.equal(removals[0].removed, true)
    assert.equal(removals[0].branchDeleted, true)
    assert.equal(removals[0].reason, undefined)
    assert.equal(git('branch', '--list', created.branch).trim(), '')
    assert.equal(pruneSessionCheckouts(record, removals), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a checkout with uncommitted work keeps its branch and says why', async () => {
  const { root, git } = await makeRepository()
  try {
    const created = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-b-2222',
      base: 'main',
      config,
    })
    const record = singleRecord(root, created)
    await writeFile(join(created.path, 'wip.txt'), 'not committed\n', 'utf8')

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
    })
    assert.equal(removals[0].removed, false)
    assert.equal(removals[0].branchDeleted, false)
    assert.match(String(removals[0].reason), /uncommitted work/)
    // The branch is still there and the record still points at it.
    assert.match(git('branch', '--list', created.branch), new RegExp(created.branch))
    assert.equal(pruneSessionCheckouts(record, removals), record)

    // Cleanup for the test run itself.
    await removeWorktree(runner(), {
      repoRoot: root,
      path: created.path,
      branch: created.branch,
      deleteBranch: true,
      force: true,
      timeoutMs: 30000,
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('force removes a checkout that still holds uncommitted work', async () => {
  const { root, git } = await makeRepository()
  try {
    const created = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-e-5555',
      base: 'main',
      config,
    })
    const record = singleRecord(root, created)
    await writeFile(join(created.path, 'wip.txt'), 'not committed\n', 'utf8')

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
      force: true,
    })
    assert.equal(removals[0].removed, true)
    assert.equal(removals[0].branchDeleted, true)
    assert.equal(removals[0].reason, undefined)
    await assert.rejects(() => stat(created.path))
    assert.equal(git('branch', '--list', created.branch).trim(), '')
    assert.equal(pruneSessionCheckouts(record, removals), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a stale record whose checkout and branch are already gone counts as removed', async () => {
  const { root } = await makeRepository()
  try {
    const record: WorktreeRecord = {
      path: join(root, '.agents', 'worktrees', 'dsh-gone-0000'),
      branch: 'dsh-gone-0000',
      name: 'dsh-gone-0000',
      repositoryRoot: root,
      sessionId: 'session-gone',
      createdAt: Date.now(),
      start: 'refs/heads/main',
    }
    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
    })
    assert.equal(removals[0].removed, true)
    assert.equal(removals[0].branchDeleted, true)
    assert.equal(removals[0].reason, undefined)
    assert.equal(pruneSessionCheckouts(record, removals), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a branch with commits its base never received is kept', async () => {
  const { root, git } = await makeRepository()
  try {
    const created = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-d-4444',
      base: 'main',
      config,
    })
    const commit = (...args: string[]) => execFileSync('git', args, { cwd: created.path, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    await writeFile(join(created.path, 'b.txt'), 'two\n', 'utf8')
    commit('add', '-A')
    commit('commit', '-qm', 'unmerged work')
    const record = { ...singleRecord(root, created), start: 'refs/heads/main' }

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
    })
    assert.equal(removals[0].removed, false)
    assert.equal(removals[0].branchDeleted, false)
    assert.match(String(removals[0].reason), /1 commit/)
    assert.notEqual(await stat(created.path).catch(() => undefined), undefined)
    assert.match(git('branch', '--list', created.branch), new RegExp(created.branch))

    // Without the protection the branch and its checkout go.
    const forced = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
      protectCommits: false,
    })
    assert.equal(forced[0].removed, true)
    assert.equal(forced[0].branchDeleted, true)
    assert.equal(git('branch', '--list', created.branch).trim(), '')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a context record keeps its folder and rewrites the manifest after its repositories go', async () => {
  const { root } = await makeRepository()
  try {
    const contextPath = join(root, '.agents', 'worktrees', 'dsh-c-3333')
    const checkout = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-c-3333',
      base: 'main',
      path: join(contextPath, 'repo'),
    })
    const record: WorktreeRecord = {
      kind: 'context',
      path: contextPath,
      branch: '',
      name: 'dsh-c-3333',
      repositoryRoot: root,
      sessionId: 'session-c',
      createdAt: Date.now(),
      workspaceRoot: root,
      repos: {
        repo: {
          id: 'repo',
          path: checkout.path,
          repositoryRoot: root,
          branch: checkout.branch,
          base: 'main',
          source: 'local',
          remote: null,
          start: 'refs/heads/main',
          materializedAt: Date.now(),
        },
      },
    }
    await writeContext({
      kind: 'context',
      sessionId: 'session-c',
      workspaceRoot: root,
      path: contextPath,
      name: 'dsh-c-3333',
      createdAt: record.createdAt,
      repos: record.repos as never,
    })

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
    })
    assert.equal(removals[0].removed, true)
    assert.equal(removals[0].branchDeleted, true)

    const pruned = pruneSessionCheckouts(record, removals)
    assert.notEqual(pruned, undefined)
    assert.equal(pruned?.kind, 'context')
    assert.equal(pruned?.path, contextPath)
    assert.deepEqual(pruned?.repos, {})

    await syncContextManifest(pruned as WorktreeRecord)
    const manifest = await readContext(contextPath)
    assert.deepEqual(manifest?.repos, {})
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('keeping the branch removes only the checkout even when it has commits', async () => {
  const { root, git } = await makeRepository()
  try {
    const created = await createWorktree(runner(), {
      repoRoot: root,
      name: 'dsh-e-5555',
      base: 'main',
      config,
    })
    const commit = (...args: string[]) => execFileSync('git', args, { cwd: created.path, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    await writeFile(join(created.path, 'c.txt'), 'three\n', 'utf8')
    commit('add', '-A')
    commit('commit', '-qm', 'work kept on the branch')
    const record = { ...singleRecord(root, created), start: 'refs/heads/main' }

    const removals = await removeSessionCheckouts(runner(), {
      checkouts: sessionCheckouts(record),
      timeoutMs: 30000,
      deleteBranch: false,
    })
    assert.equal(removals[0].removed, true)
    assert.equal(removals[0].branchDeleted, false)
    assert.equal(removals[0].reason, undefined)
    assert.match(git('branch', '--list', created.branch), new RegExp(created.branch))
    assert.equal(await stat(created.path).catch(() => undefined), undefined)
    assert.equal(pruneSessionCheckouts(record, removals), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
