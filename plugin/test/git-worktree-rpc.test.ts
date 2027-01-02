import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { mountGit } from '../src/features/git.ts'
import { markPluginArchive } from '../src/lib/archive-guard.ts'
import { keepSessionFolder } from '../src/lib/checkout-policy.ts'
import { normalizeConfig } from '../src/lib/config.ts'
import { gitStateStore } from '../src/lib/git-state.ts'

/**
 * Contract test for the Host half of the new actions: a Session gets its own
 * worktree, a change request binds to it, and the merge-cleanup setting is
 * written into the profile's plugin row.
 */

/** A repository with one commit on `main`, so a checkout has a base. */
async function makeRepository() {
  const root = await mkdtemp(join(tmpdir(), 'personal-hub-worktree-rpc-'))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  git('config', 'user.email', 'rpc@example.com')
  git('config', 'user.name', 'RPC Tester')
  git('config', 'commit.gpgsign', 'false')
  await writeFile(join(root, 'a.txt'), 'one\n', 'utf8')
  git('add', '-A')
  git('commit', '-qm', 'first commit')
  git('branch', '-M', 'main')
  return root
}

/**
 * A repository whose `origin/main` is one commit ahead of its own `main`, so a
 * checkout that starts "from the latest main" can be told from one that starts
 * from what this clone happens to have.
 */
async function makeRepositoryWithOrigin() {
  const root = await makeRepository()
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const origin = await mkdtemp(join(tmpdir(), 'personal-hub-origin-'))
  execFileSync('git', ['init', '--bare', '-q'], { cwd: origin, stdio: ['ignore', 'pipe', 'pipe'] })
  const peer = await mkdtemp(join(tmpdir(), 'personal-hub-peer-'))
  const peerGit = (...args) => execFileSync('git', args, { cwd: peer, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  peerGit('clone', '-q', origin, '.')
  peerGit('checkout', '-q', '-b', 'main')
  peerGit('config', 'user.email', 'peer@example.com')
  peerGit('config', 'user.name', 'Peer Contributor')
  peerGit('config', 'commit.gpgsign', 'false')
  await writeFile(join(peer, 'b.txt'), 'two\n', 'utf8')
  peerGit('add', '-A')
  peerGit('commit', '-qm', 'second commit')
  peerGit('push', '-q', 'origin', 'main')
  const newest = peerGit('rev-parse', 'HEAD').trim()
  git('remote', 'add', 'origin', origin)
  return { root, origin, peer, newest }
}

/** Give the fake Agent the maintenance face the feature holds a message with. */
function withMaintenance(agent, seen) {
  agent.runMaintenance = async (job) => {
    seen.holds += 1
    const controller = new AbortController()
    return await job(controller.signal)
  }
  return agent
}

/**
 * Mount the feature over a fake Connection registry and a fake Host context.
 * @param {{ root: string, services?: Record<string, unknown>, config?: Record<string, unknown> }} options
 */
async function mountFeature({ root, services = {}, config = {}, state, on }: { root: string; services?: Record<string, unknown>; config?: Record<string, unknown>; state?: unknown; on?: (name: string, listener: (payload: unknown) => void) => void }) {
  const dataDir = await mkdtemp(join(tmpdir(), 'personal-hub-home-'))
  const previous = process.env.DSH_HOME
  process.env.DSH_HOME = dataDir
  // Seed the plugin's JSON store before the feature loads it at mount.
  if (state !== undefined) {
    await mkdir(join(dataDir, 'personal-hub'), { recursive: true })
    await writeFile(join(dataDir, 'personal-hub', 'git.json'), `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  }

  const routes = new Map()
  const disposers = []
  const listeners = []
  const connection = {
    fetch: {
      register(route) {
        routes.set(route.path, route)
        const dispose = () => routes.delete(route.path)
        disposers.push(dispose)
        return dispose
      },
    },
  }
  const agent = { session: { id: 'session-ad0ab5d0-bb7b-4713-8ff9-ce1842335e26', header: { cwd: root } } }
  const base = {
    agents: { get: (id) => (id === 'session-ad0ab5d0-bb7b-4713-8ff9-ce1842335e26' ? agent : undefined) },
    ...services,
  }
  const ctx = {
    get: (name) => (name === 'connection' ? connection : base[name]),
    ...(on === undefined
      ? {}
      : {
          on(name, listener) {
            listeners.push({ name, listener })
            on(name, listener)
            return () => {}
          },
        }),
  }
  const logs: string[] = []
  const logger = {
    info: (...args: unknown[]) => { logs.push(args.map(String).join(' ')) },
    warn: (...args: unknown[]) => { logs.push(args.map(String).join(' ')) },
    error: (...args: unknown[]) => { logs.push(args.map(String).join(' ')) },
  }
  mountGit(ctx as never, normalizeConfig({ git: config }).git, { logger })

  return {
    agent,
    routes,
    listeners,
    logs,
    dataDir,
    async call(endpoint, payload) {
      const route = routes.get(`/api/personal-hub-git/${endpoint}`)
      assert.ok(route, `the ${endpoint} route is registered`)
      const request = new Request(`http://dsh.internal/api/personal-hub-git/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      })
      const response = await route.fetch(request)
      return await response.json()
    },
    async dispose() {
      for (const dispose of disposers) dispose()
      if (previous === undefined) delete process.env.DSH_HOME
      else process.env.DSH_HOME = previous
      // The mount records itself asynchronously, so a removal can race that write.
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          await rm(dataDir, { recursive: true, force: true })
          return
        } catch (error) {
          if (error?.code !== 'ENOTEMPTY') throw error
          await new Promise((resolve) => setTimeout(resolve, 20))
        }
      }
    },
  }
}

const SESSION = 'session-ad0ab5d0-bb7b-4713-8ff9-ce1842335e26'

/** The Git feature's JSON store, or null while it is being rewritten. */
async function readGitState(feature) {
  try {
    return JSON.parse(await readFile(join(feature.dataDir, 'personal-hub', 'git.json'), 'utf8'))
  } catch {
    return null
  }
}

/** Poll one value until it answers, so a fire-and-forget listener can finish. */
async function waitFor(probe, timeoutMs = 4000) {
  const started = Date.now()
  for (;;) {
    const value = await probe()
    if (value !== null && value !== undefined) return value
    if (Date.now() - started > timeoutMs) throw new Error('timed out waiting for a background effect')
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

/** A model stand-in that answers one fixed JSON draft. */
function fakeNamingModel(answer) {
  const seen = { effort: null, sessionId: null }
  return {
    seen,
    async prepareCall(config, _signal, configure) {
      const controls = configure({}, { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } })
      seen.effort = controls.reasoningEffort
      return {
        config: { provider: config.provider, model: config.model, ...controls },
        async *stream(options) {
          seen.sessionId = options.sessionId
          yield { type: 'text-delta', index: 0, text: answer }
        },
      }
    },
  }
}

test('the New Session option reports the bases and hides itself outside a repository', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  const outside = await mkdtemp(join(tmpdir(), 'personal-hub-plain-'))
  try {
    const answer = await feature.call('worktreeState', { sessionId: SESSION, probe: true })
    assert.equal(answer.ok, true, JSON.stringify(answer))
    assert.equal(answer.value.supported, true)
    assert.equal(answer.value.reason, null)
    assert.equal(answer.value.bases.defaultBase, 'main')
    assert.ok(answer.value.bases.local.some((branch) => branch.name === 'main'))
    assert.equal(answer.value.current, null)

    // The probe is recorded, which is how the Host can tell the Client rendered.
    const stored = JSON.parse(await readFile(join(feature.dataDir, 'personal-hub', 'git.json'), 'utf8'))
    assert.equal(stored.probe.sessionId, SESSION)
    assert.equal(stored.probe.supported, true)

    const plain = await feature.call('worktreeState', { cwd: outside })
    assert.equal(plain.ok, true, JSON.stringify(plain))
    assert.equal(plain.value.supported, false)
    assert.equal(plain.value.reason, 'not-a-repository')

    const noDirectory = await feature.call('worktreeState', {})
    assert.equal(noDirectory.ok, true, JSON.stringify(noDirectory))
    assert.equal(noDirectory.value.reason, 'no-directory')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
    await rm(outside, { recursive: true, force: true })
  }
})

test('a Session moves into its own worktree and back', async () => {
  const root = await makeRepository()
  const moves = []
  let current = root
  const feature = await mountFeature({
    root,
    services: {
      // The working-directory service, not the immutable Session header, is
      // what follows a checkout switch.
      workingDirectory: {
        get: (session) => current ?? session.header.cwd,
        set: async (_agent, path) => {
          moves.push(path)
          current = path
          return path
        },
      },
    },
  })
  try {
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    assert.match(record.branch, /^dsh-ad0ab5d0-[0-9a-f]{4}$/)
    assert.equal(record.base, 'main')
    assert.equal(record.source, 'local')
    assert.equal((await stat(record.path)).isDirectory(), true)
    assert.deepEqual(moves, [record.path])

    // The panel now reads the worktree of the Session it renders.
    const overview = await feature.call('overview', { sessionId: SESSION })
    assert.equal(overview.ok, true, JSON.stringify(overview))
    assert.equal(overview.value.worktree.branch, record.branch)
    assert.equal(overview.value.repo.root, record.path)
    assert.equal(overview.value.repo.branch, record.branch)

    // A second checkout for the same Session is refused, not silently replaced.
    const again = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(again.ok, false)
    assert.equal(again.error.code, 'worktree/already')

    const state = await feature.call('worktreeState', { sessionId: SESSION })
    assert.equal(state.value.current.branch, record.branch)

    const removed = await feature.call('worktreeRemove', { sessionId: SESSION })
    assert.equal(removed.ok, true, JSON.stringify(removed))
    assert.equal(removed.value.removed, true)
    await assert.rejects(() => stat(record.path))
    assert.equal(moves.at(-1), root)

    const after = await feature.call('overview', { sessionId: SESSION })
    assert.equal(after.value.worktree, null)
    assert.equal(after.value.repo.root, root)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('archiving a chat by hand removes its checkout and local branch', async () => {
  const root = await makeRepository()
  let current = root
  const feature = await mountFeature({
    root,
    on: () => {},
    services: {
      workingDirectory: {
        get: (session) => current ?? session.header.cwd,
        set: async (_agent, path) => {
          current = path
          return path
        },
      },
    },
  })
  try {
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    // The chat is idle and archived: its uncommitted work must not outlive the
    // archive that hides the chat.
    await writeFile(join(record.path, 'wip.txt'), 'not committed\n', 'utf8')

    const listener = feature.listeners.find((item) => item.name === 'workspace/session-archived')
    assert.ok(listener, 'the feature watches manual archive')
    listener.listener({ sessionId: SESSION })

    const stored = await waitFor(async () => {
      const value = await readGitState(feature)
      return value !== null && Object.keys(value.worktrees ?? {}).length === 0 ? value : null
    })
    assert.deepEqual(stored.worktrees, {})
    await assert.rejects(() => stat(record.path))
    assert.equal(execFileSync('git', ['branch', '--list', record.branch], { cwd: root, encoding: 'utf8' }).trim(), '')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('a plugin-archived chat keeps its checkout for that path to clean', async () => {
  const root = await makeRepository()
  let current = root
  const feature = await mountFeature({
    root,
    on: () => {},
    services: {
      workingDirectory: {
        get: (session) => current ?? session.header.cwd,
        set: async (_agent, path) => {
          current = path
          return path
        },
      },
    },
  })
  try {
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    const listener = feature.listeners.find((item) => item.name === 'workspace/session-archived')
    assert.ok(listener, 'the feature watches manual archive')

    // Automatic archive, merged-PR cleanup, and MCP cleanup mark the Session
    // while they archive; their own pass removes the checkout with its rules.
    const release = markPluginArchive(SESSION)
    listener.listener({ sessionId: SESSION })
    release()
    await new Promise((resolve) => setTimeout(resolve, 150))

    const stored = await readGitState(feature)
    assert.ok(stored.worktrees[SESSION])
    assert.equal((await stat(record.path)).isDirectory(), true)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('an idle Session still reads its worktree instead of the main checkout', async () => {
  const root = await makeRepository()
  const agent = { session: { id: SESSION, header: { cwd: root } } }
  // Mutable handles: the test makes the Session idle the way the Harness does,
  // by taking away the live working-directory answer.
  const agents = { get: (id) => (id === SESSION ? agent : undefined) }
  const workingDirectory = {
    get: (session) => session.header.cwd,
    set: async (_agent, path) => path,
  }
  const feature = await mountFeature({
    root,
    services: { agents, workingDirectory },
  })
  try {
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree

    // Idle: no live answer, and the Session header still names the folder the
    // chat started in — the main checkout, not the worktree it moved into.
    agents.get = () => undefined
    workingDirectory.get = undefined

    const overview = await feature.call('overview', { sessionId: SESSION, cwd: root })
    assert.equal(overview.ok, true, JSON.stringify(overview))
    assert.equal(overview.value.repo.root, record.path)
    assert.equal(overview.value.repo.branch, record.branch)
    assert.equal(overview.value.worktree.branch, record.branch)

    // A checkout whose registration is gone must not masquerade as the main one.
    await rm(join(record.path, '.git'), { force: true })
    const broken = await feature.call('overview', { sessionId: SESSION, cwd: root })
    assert.equal(broken.ok, true, JSON.stringify(broken))
    assert.equal(broken.value.repo.root, root)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('a worktree needs an open Session and an enabled feature', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const noAgent = await feature.call('worktreeCreate', { sessionId: 'session-unknown', cwd: root })
    assert.equal(noAgent.ok, false)
    assert.equal(noAgent.error.code, 'worktree/no-agent')

    const missing = await feature.call('worktreeRemove', { sessionId: SESSION })
    assert.equal(missing.ok, false)
    assert.equal(missing.error.code, 'worktree/unknown')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('a worktree the configuration disables is refused with its reason', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root, config: { worktree: { enabled: false } } })
  try {
    const state = await feature.call('worktreeState', { sessionId: SESSION })
    assert.equal(state.value.supported, false)
    assert.equal(state.value.reason, 'disabled')
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, false)
    assert.equal(created.error.code, 'worktree/disabled')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('creating a pull request without a remote or a code host refuses early', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({
    root,
    services: { llm: { prepareCall: async () => ({ config: {}, stream: async function* () {} }) } },
  })
  try {
    const answer = await feature.call('createPull', { sessionId: SESSION })
    assert.equal(answer.ok, false)
    assert.equal(answer.error.code, 'pr/no-remote')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the merge setting is readable and refuses to write without a configuration editor', async () => {  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const settings = await feature.call('mergeSettings', {})
    assert.equal(settings.ok, true, JSON.stringify(settings))
    assert.equal(settings.value.enabled, false)
    assert.equal(settings.value.removeWorktree, true)
    assert.equal(settings.value.deleteBranch, false)
    assert.equal(settings.value.archiveSession, true)
    assert.equal(settings.value.writable, false)

    const refused = await feature.call('mergeSettingsSet', { enabled: true })
    assert.equal(refused.ok, false)
    assert.equal(refused.error.code, 'config/unavailable')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the merge setting is written into the plugin row through the configuration editor', async () => {
  const root = await makeRepository()
  const edits = []
  const entry = { options: { id: 'personal-hub', name: '@onetwoten/doct-dsh-plugin', config: { telegram: { enabled: true }, git: { forge: 'auto' } } } }
  const editor = {
    entries: () => [entry, { options: { id: 'other', name: 'other' } }],
    edit: async (target, change) => {
      const next = change({ telegram: { enabled: true }, git: { forge: 'auto', merged: { checkMs: 30000 } } }, {})
      edits.push({ target, next })
    },
  }
  const feature = await mountFeature({ root, services: { configEditor: editor } })
  try {
    const settings = await feature.call('mergeSettings', {})
    assert.equal(settings.value.writable, true)

    const saved = await feature.call('mergeSettingsSet', { enabled: true, deleteBranch: true })
    assert.equal(saved.ok, true, JSON.stringify(saved))
    assert.equal(saved.value.merged.enabled, true)
    assert.equal(saved.value.merged.deleteBranch, true)
    assert.equal(edits.length, 1)
    assert.equal(edits[0].target.options.name, '@onetwoten/doct-dsh-plugin')
    assert.deepEqual(edits[0].next.git.merged, { checkMs: 30000, enabled: true, removeWorktree: true, deleteBranch: true, archiveSession: true })
    // The cleanup rules ride the same row and keep their own defaults.
    assert.deepEqual(edits[0].next.git.worktree.cleanup, {
      enabled: false,
      inactiveDays: 7,
      whenNoCommits: true,
      keepChanges: 'tracked',
      deleteBranch: false,
    })
    // The row keeps the settings it does not own.
    assert.deepEqual(edits[0].next.telegram, { enabled: true })
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the first message renames the checkout branch when naming is semantic', async () => {
  const root = await makeRepository()
  let current = root
  const model = fakeNamingModel('{"prefix":"feat","slug":"add the panel"}')
  const feature = await mountFeature({
    root,
    config: { worktree: { naming: 'semantic' } },
    services: {
      llm: { prepareCall: model.prepareCall },
      agentDefaultModel: { currentSelection: () => ({ provider: 'p', model: 'm' }) },
      workingDirectory: {
        get: (session) => current ?? session.header.cwd,
        set: async (_agent, path) => {
          current = path
          return path
        },
      },
    },
    on: () => {},
  })
  try {
    const created = await feature.call('worktreeCreate', { sessionId: SESSION })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')

    listener.listener({
      agent: { session: { id: SESSION } },
      message: { content: [{ type: 'text', text: 'Please add the panel to the sidebar' }] },
    })

    const branch = await waitFor(() => {
      const out = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
        cwd: record.path,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
      return out === record.branch ? null : out
    })
    assert.equal(branch, 'feat/add-the-panel')
    assert.equal(model.seen.effort, 'low')

    // The panel and the store now name the renamed branch.
    const state = await feature.call('worktreeState', { sessionId: SESSION })
    assert.equal(state.value.current.branch, 'feat/add-the-panel')
    assert.equal(state.value.current.name, record.name)
    assert.equal(state.value.current.path, record.path)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('cleanup settings and a manual pass are served to the panel', async () => {
  const root = await makeRepository()
  const enabled = await mountFeature({ root, config: { worktree: { cleanup: { enabled: true } } } })
  const disabled = await mountFeature({ root })
  try {
    const state = await enabled.call('cleanupState', {})
    assert.equal(state.ok, true, JSON.stringify(state))
    assert.equal(state.value.settings.enabled, true)
    assert.equal(state.value.last, null)

    const run = await enabled.call('cleanupRun', {})
    assert.equal(run.ok, true, JSON.stringify(run))
    assert.equal(run.value.ran, true)
    assert.deepEqual(run.value.last.removed, [])
    assert.deepEqual(run.value.last.kept, [])

    const refused = await disabled.call('cleanupRun', {})
    assert.equal(refused.ok, true, JSON.stringify(refused))
    assert.equal(refused.value.ran, false)
    assert.equal(refused.value.reason, 'disabled')
  } finally {
    await enabled.dispose()
    await disabled.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the worktree manager lists, creates, switches, and removes checkouts', async () => {
  const root = await makeRepository()
  const moves = []
  let current = root
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => current,
        set: async (_agent, path) => {
          moves.push(path)
          current = path
          return path
        },
      },
    },
  })
  try {
    const before = await feature.call('worktrees', { sessionId: SESSION })
    assert.equal(before.ok, true, JSON.stringify(before))
    assert.equal(before.value.root, root)
    assert.equal(before.value.currentPath, root)
    assert.equal(before.value.worktrees.length, 1)
    assert.equal(before.value.worktrees[0].current, true)
    assert.equal(before.value.worktrees[0].branch, 'main')
    assert.equal(before.value.poolDirectory.endsWith(join('.agents', 'worktrees')), true)

    const created = await feature.call('worktreeAdd', {
      sessionId: SESSION,
      name: 'feat/panel',
      base: 'main',
      switch: true,
    })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    assert.equal(record.branch, 'feat-panel')
    assert.equal(record.base, 'main')
    assert.equal(created.value.switched, true)
    assert.equal((await stat(record.path)).isDirectory(), true)
    assert.deepEqual(moves, [record.path])

    const after = await feature.call('worktrees', { sessionId: SESSION })
    assert.equal(after.ok, true, JSON.stringify(after))
    assert.equal(after.value.worktrees.length, 2)
    const mine = after.value.worktrees.find((entry) => entry.path === record.path)
    assert.equal(mine.current, true)
    assert.equal(mine.isPool, true)
    assert.equal(mine.sessionId, SESSION)
    assert.equal(mine.branch, 'feat-panel')
    assert.equal(mine.changedFiles, 0)
    const main = after.value.worktrees.find((entry) => entry.path === root)
    assert.equal(main.current, false)

    const back = await feature.call('worktreeSwitch', { sessionId: SESSION, path: root })
    assert.equal(back.ok, true, JSON.stringify(back))
    assert.equal(back.value.directory, root)
    assert.equal(moves.at(-1), root)

    const again = await feature.call('worktreeSwitch', { sessionId: SESSION, path: record.path })
    assert.equal(again.ok, true, JSON.stringify(again))
    assert.equal(moves.at(-1), record.path)

    const removed = await feature.call('worktreeRemovePath', {
      sessionId: SESSION,
      path: record.path,
      deleteBranch: true,
    })
    assert.equal(removed.ok, true, JSON.stringify(removed))
    assert.equal(removed.value.removed, true)
    assert.equal(removed.value.branchDeleted, true)
    assert.equal(moves.at(-1), root)
    await assert.rejects(() => stat(record.path))

    const final = await feature.call('worktrees', { sessionId: SESSION })
    assert.equal(final.value.worktrees.length, 1)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the manager protects the main checkout and prunes stale registrations', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const refused = await feature.call('worktreeRemovePath', { cwd: root, path: root })
    assert.equal(refused.ok, false)
    assert.equal(refused.error.code, 'worktree/main')

    const created = await feature.call('worktreeAdd', { cwd: root, name: 'stale-one', base: 'main', switch: false })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    await rm(record.path, { recursive: true, force: true })

    const listed = await feature.call('worktrees', { cwd: root })
    const stale = listed.value.worktrees.find((entry) => entry.path === record.path)
    assert.equal(stale.prunable, true)

    const pruned = await feature.call('worktreePrune', { cwd: root })
    assert.equal(pruned.ok, true, JSON.stringify(pruned))
    assert.ok(pruned.value.pruned >= 1)

    const after = await feature.call('worktrees', { cwd: root })
    assert.equal(after.value.worktrees.some((entry) => entry.path === record.path), false)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the manager restores a missing checkout and recreates its branch when gone', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const created = await feature.call('worktreeAdd', {
      sessionId: SESSION,
      name: 'restore-me',
      base: 'main',
      switch: false,
    })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    const wtGit = (...args: string[]) => execFileSync('git', args, {
      cwd: record.path,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    await writeFile(join(record.path, 'note.txt'), 'kept\n', 'utf8')
    wtGit('add', 'note.txt')
    wtGit('commit', '-qm', 'keep note')

    await rm(record.path, { recursive: true, force: true })
    const stale = await feature.call('worktrees', { cwd: root })
    const row = stale.value.worktrees.find((entry) => entry.path === record.path)
    assert.ok(row, 'the missing checkout is still listed')
    assert.equal(row.prunable, true)
    assert.equal(row.sessionId, SESSION)

    const restored = await feature.call('worktreeRestore', { sessionId: SESSION, cwd: root, path: record.path })
    assert.equal(restored.ok, true, JSON.stringify(restored))
    assert.equal(restored.value.restored, true)
    assert.equal(restored.value.branchRecreated, false)
    assert.equal((await stat(record.path)).isDirectory(), true)
    assert.equal((await readFile(join(record.path, 'note.txt'), 'utf8')).trim(), 'kept')

    const occupied = await feature.call('worktreeRestore', { sessionId: SESSION, cwd: root, path: record.path })
    assert.equal(occupied.ok, false)
    assert.equal(occupied.error.code, 'worktree/exists')

    // Once the registration was pruned too, the record still keeps the row
    // restorable. With the branch deleted as well, restore recreates it from
    // the recorded start ref instead of refusing.
    await rm(record.path, { recursive: true, force: true })
    const pruned = await feature.call('worktreePrune', { cwd: root })
    assert.equal(pruned.ok, true, JSON.stringify(pruned))
    execFileSync('git', ['branch', '-D', 'restore-me'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const afterPrune = await feature.call('worktrees', { cwd: root })
    const prunedRow = afterPrune.value.worktrees.find((entry) => entry.path === record.path)
    assert.ok(prunedRow, 'a recorded missing checkout survives a prune as a restorable row')
    assert.equal(prunedRow.prunable, true)
    assert.equal(prunedRow.sessionId, SESSION)

    const recreated = await feature.call('worktreeRestore', { sessionId: SESSION, cwd: root, path: record.path })
    assert.equal(recreated.ok, true, JSON.stringify(recreated))
    assert.equal(recreated.value.branchRecreated, true)
    assert.equal((await stat(record.path)).isDirectory(), true)
    assert.equal((await readFile(join(record.path, 'a.txt'), 'utf8')).trim(), 'one')

    // A recorded missing row that was already pruned can still be removed by
    // the manager, which drops the record and the branch together.
    await rm(record.path, { recursive: true, force: true })
    await feature.call('worktreePrune', { cwd: root })
    const removed = await feature.call('worktreeRemovePath', {
      sessionId: SESSION,
      cwd: root,
      path: record.path,
      deleteBranch: true,
    })
    assert.equal(removed.ok, true, JSON.stringify(removed))
    assert.equal(removed.value.removed, true)
    assert.equal(removed.value.branchDeleted, true)
    const final = await feature.call('worktrees', { cwd: root })
    assert.equal(final.value.worktrees.some((entry) => entry.path === record.path), false)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('a dirty checkout is kept unless the manager forces the removal', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const created = await feature.call('worktreeAdd', { cwd: root, name: 'dirty-one', base: 'main', switch: false })
    assert.equal(created.ok, true, JSON.stringify(created))
    const record = created.value.worktree
    await writeFile(join(record.path, 'note.txt'), 'draft\n', 'utf8')

    const refused = await feature.call('worktreeRemovePath', { cwd: root, path: record.path })
    assert.equal(refused.ok, false)
    assert.equal(refused.error.code, 'worktree/dirty')

    const forced = await feature.call('worktreeRemovePath', { cwd: root, path: record.path, force: true })
    assert.equal(forced.ok, true, JSON.stringify(forced))
    await assert.rejects(() => stat(record.path))
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('switching a checkout needs an open Session', async () => {
  const root = await makeRepository()
  const feature = await mountFeature({ root })
  try {
    const created = await feature.call('worktreeAdd', { cwd: root, name: 'other-chat', base: 'main', switch: false })
    assert.equal(created.ok, true, JSON.stringify(created))
    const answer = await feature.call('worktreeSwitch', {
      sessionId: 'session-unknown',
      cwd: root,
      path: created.value.worktree.path,
    })
    assert.equal(answer.ok, false)
    assert.equal(answer.error.code, 'worktree/no-agent')
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('the first message creates a checkout from the latest base and moves the chat into it', async () => {
  const { root, origin, peer, newest } = await makeRepositoryWithOrigin()
  const moves = []
  let current = root
  const seen = { holds: 0 }
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => current,
        set: async (_agent, path) => {
          moves.push(path)
          current = path
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')

    listener.listener({ agent, message: { content: [{ type: 'text', text: 'add a page' }] } })

    const record = await waitFor(async () => {
      const answer = await feature.call('worktreeState', { sessionId: SESSION })
      return answer.value.current ?? null
    })
    assert.match(record.branch, /^dsh-ad0ab5d0-[0-9a-f]{4}$/)
    assert.equal(record.base, 'main')
    assert.equal(record.source, 'remote')
    assert.equal(record.sessionId, SESSION)
    // The Session was moved before its turn could start, which is what makes
    // the first step run in the new folder.
    assert.deepEqual(moves, [record.path])

    // "Latest" means what the code host has, not what this clone last fetched.
    const head = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: record.path,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    assert.equal(head, newest)

    // A second message finds the checkout already there and creates nothing.
    listener.listener({ agent, message: { content: [{ type: 'text', text: 'and another page' }] } })
    await new Promise((resolve) => setTimeout(resolve, 200))
    assert.equal(seen.holds, 1)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
    await rm(origin, { recursive: true, force: true })
    await rm(peer, { recursive: true, force: true })
  }
})

test('an active official DSH worktree request keeps plugin auto-creation out', async () => {
  const root = await makeRepository()
  const moves: string[] = []
  const seen = { holds: 0 }
  let officialState: Record<string, unknown> = {
    request: { from: null, name: null },
    created: null,
    creation: null,
    restoration: null,
    missing: null,
  }
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => root,
        set: async (_agent, path) => {
          moves.push(path)
          return path
        },
      },
      worktrees: {
        sessionState: () => officialState,
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const before = await feature.call('worktreeState', { sessionId: SESSION, probe: true })
    assert.equal(before.ok, true, JSON.stringify(before))
    assert.equal(before.value.supported, false)
    assert.equal(before.value.reason, 'external-worktree')

    const refused = await feature.call('worktreeRequest', {
      sessionId: SESSION,
      cwd: root,
      enabled: true,
      base: 'main',
      source: 'local',
    })
    assert.equal(refused.ok, false)
    assert.equal(refused.error.code, 'worktree/external')

    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')
    listener.listener({ agent, message: { content: [{ type: 'text', text: 'leave this to DSH' }] } })
    await new Promise((resolve) => setTimeout(resolve, 250))
    assert.equal(seen.holds, 0, 'the plugin does not claim maintenance while DSH owns the worktree')
    assert.deepEqual(moves, [])
    const listed = await feature.call('worktrees', { cwd: root })
    assert.equal(listed.value.worktrees.length, 1, 'no second worktree was created')

    officialState = {
      request: null,
      created: null,
      creation: null,
      restoration: null,
      missing: null,
    }
    const free = await feature.call('worktreeState', { sessionId: SESSION, probe: true })
    assert.equal(free.ok, true, JSON.stringify(free))
    assert.equal(free.value.supported, true)
    assert.equal(free.value.reason, null)
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('a chat already working in another tool\'s checkout adopts it instead of nesting a second one', async () => {
  const root = await makeRepository()
  const outer = await mkdtemp(join(tmpdir(), 'personal-hub-linked-'))
  const linked = join(outer, 't3-task')
  // T3 Code (and an editor, or another DSH clone) starts a task in its own
  // linked worktree; the chat the caller creates already stands in it.
  execFileSync('git', ['worktree', 'add', '-q', '-b', 't3-task', linked, 'main'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const countWorktrees = () => execFileSync('git', ['worktree', 'list', '--porcelain'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).split('\n').filter((line) => line.startsWith('worktree ')).length
  const branches = () => execFileSync('git', ['branch', '--list', 'dsh-*'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
  const moves: string[] = []
  const seen = { holds: 0 }
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => linked,
        set: async (_agent, path) => {
          moves.push(path)
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')
    assert.equal(countWorktrees(), 2, 'the repository starts with main and the caller\'s checkout')

    listener.listener({ agent, message: { content: [{ type: 'text', text: 'fix the failing tests' }] } })
    const adoption = await waitFor(async () => feature.logs.find((line) => line.includes('keeps the existing checkout')) ?? null)
    assert.match(adoption, /keeps the existing checkout/)

    // No second worktree, no new branch, and the chat was not moved: the
    // caller's checkout is the isolation the first message would have paid for.
    assert.equal(countWorktrees(), 2)
    assert.equal(branches(), '')
    assert.deepEqual(moves, [])

    // The panel reports the checkout as the project's linked one, not as a
    // checkout this plugin owns, so it offers no toggle for a second one.
    const answer = await feature.call('worktreeState', { sessionId: SESSION })
    assert.equal(answer.ok, true, JSON.stringify(answer))
    assert.equal(answer.value.current, null)
    assert.equal(answer.value.supported, false)
    assert.equal(answer.value.reason, 'linked-project')
    assert.equal(answer.value.project.linked, true)

    // A later message is not held again: the Session owns its folder.
    listener.listener({ agent, message: { content: [{ type: 'text', text: 'and again' }] } })
    await new Promise((resolve) => setTimeout(resolve, 200))
    assert.equal(seen.holds, 1)
  } finally {
    await feature.dispose()
    await rm(outer, { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})

test('a chat the MCP server created keeps the folder its caller chose', async () => {
  const root = await makeRepository()
  const countWorktrees = () => execFileSync('git', ['worktree', 'list', '--porcelain'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).split('\n').filter((line) => line.startsWith('worktree ')).length
  const branches = () => execFileSync('git', ['branch', '--list', 'dsh-*'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
  const moves: string[] = []
  const seen = { holds: 0 }
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => root,
        set: async (_agent, path) => {
          moves.push(path)
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')

    // The MCP feature records the policy of the chat it just created, before
    // the first prompt. The Git feature mounted first, so this write is what
    // proves the durable record is read instead of the in-memory mirror.
    await keepSessionFolder(gitStateStore(), SESSION, { at: 1000 })
    const stored = await readGitState(feature)
    assert.equal(stored.worktreeRequests[SESSION].enabled, false)
    assert.equal(stored.worktreeRequests[SESSION].createdAt, 1000)

    listener.listener({ agent, message: { content: [{ type: 'text', text: 'fix the bug' }] } })
    await new Promise((resolve) => setTimeout(resolve, 250))
    assert.equal(seen.holds, 0, 'the first message is not held for a checkout')
    assert.deepEqual(moves, [], 'the chat was not moved')
    assert.equal(countWorktrees(), 1, 'the repository still has only its main checkout')
    assert.equal(branches(), '', 'no dsh-* branch was created')

    // The panel reads the same record, so it reports the chat as opted out
    // rather than offering a toggle whose result nothing would honor.
    const answer = await feature.call('worktreeState', { sessionId: SESSION })
    assert.equal(answer.ok, true, JSON.stringify(answer))
    assert.equal(answer.value.request?.enabled, false)

    // A later message stays in the folder too: there is nothing to hold.
    listener.listener({ agent, message: { content: [{ type: 'text', text: 'and again' }] } })
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(seen.holds, 0)
    assert.deepEqual(moves, [])
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('an explicit request from another tool\'s checkout is refused instead of nested', async () => {
  const root = await makeRepository()
  const outer = await mkdtemp(join(tmpdir(), 'personal-hub-linked-explicit-'))
  const linked = join(outer, 't3-task')
  execFileSync('git', ['worktree', 'add', '-q', '-b', 't3-task', linked, 'main'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const countWorktrees = () => execFileSync('git', ['worktree', 'list', '--porcelain'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).split('\n').filter((line) => line.startsWith('worktree ')).length
  const moves: string[] = []
  const seen = { holds: 0 }
  const feature = await mountFeature({
    root,
    services: {
      workingDirectory: {
        get: () => linked,
        set: async (_agent, path) => {
          moves.push(path)
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    assert.ok(listener, 'the feature watches for the first message')
    // The New Session toggle asks for a checkout of this plugin's own even
    // though the chat already stands in one; the answer says why it cannot.
    const request = await feature.call('worktreeRequest', { sessionId: SESSION, enabled: true })
    assert.equal(request.ok, true, JSON.stringify(request))

    listener.listener({ agent, message: { content: [{ type: 'text', text: 'start work here' }] } })
    const failed = await waitFor(async () => {
      const answer = await feature.call('worktreeState', { sessionId: SESSION })
      return answer.value.request?.error ? answer.value : null
    })
    assert.match(failed.request.error, /worktree\/linked-project/)
    assert.equal(countWorktrees(), 2)
    assert.deepEqual(moves, [])
  } finally {
    await feature.dispose()
    await rm(outer, { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})

test('an opted-out chat, a started chat, and a failing checkout stay in the project', async () => {
  const root = await makeRepository()
  const moves = []
  let current = root
  const seen = { holds: 0 }
  // A base that does not exist is the cheapest way to make the creation fail
  // after the feature decided to try.
  const feature = await mountFeature({
    root,
    config: { worktree: { base: 'nope' } },
    services: {
      workingDirectory: {
        get: () => current,
        set: async (_agent, path) => {
          moves.push(path)
          current = path
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, seen)
  try {
    const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
    const message = { content: [{ type: 'text', text: 'do the thing' }] }

    // Opting out is remembered, so the configured default does not apply.
    const off = await feature.call('worktreeRequest', { sessionId: SESSION, enabled: false })
    assert.equal(off.ok, true, JSON.stringify(off))
    listener.listener({ agent, message })
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(seen.holds, 0)
    assert.deepEqual(moves, [])

    // A request the user made is tried, and its failure is kept.
    const on = await feature.call('worktreeRequest', { sessionId: SESSION, enabled: true })
    assert.equal(on.ok, true, JSON.stringify(on))
    listener.listener({ agent, message })
    const failed = await waitFor(async () => {
      const answer = await feature.call('worktreeState', { sessionId: SESSION })
      return answer.value.request?.error ? answer.value : null
    })
    assert.match(failed.request.error, /worktree\/unknown-base/)
    assert.deepEqual(moves, [])

    // Retrying clears the error, so the next message tries again.
    const retried = await feature.call('worktreeRequest', { sessionId: SESSION, enabled: true, retry: true })
    assert.equal(retried.ok, true, JSON.stringify(retried))
    assert.equal(retried.value.request.error, null)

    // A chat that already ran a turn is never moved automatically: the default
    // applies to a first message only.
    const started = withMaintenance(
      { session: { id: 'session-11111111-2222-4333-8444-555555555555', header: { cwd: root }, snapshotEvents: () => [{ type: 'turn/start' }] } },
      seen,
    )
    const recorded = seen.holds
    listener.listener({ agent: started, message })
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(seen.holds, recorded)
    assert.deepEqual(moves, [])

    // A subagent child runs in its parent's checkout and gets none of its own.
    const child = withMaintenance(
      { session: { id: 'session-66666666-7777-4888-8999-aaaaaaaaaaaa', header: { cwd: root, origin: 'subagent', delegationDepth: 1 } } },
      seen,
    )
    listener.listener({ agent: child, message })
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(seen.holds, recorded)
    assert.deepEqual(moves, [])

    // A notice another feature injected into the inbox is not a first prompt.
    const notice = withMaintenance(
      { session: { id: 'session-bbbbbbbb-cccc-4ddd-8eee-ffffffffffff', header: { cwd: root } } },
      seen,
    )
    listener.listener({
      agent: notice,
      message: { content: [{ type: 'text', text: 'The working directory changed to /tmp' }], source: { kind: 'working-directory' } },
    })
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(seen.holds, recorded)
    assert.deepEqual(moves, [])
  } finally {
    await feature.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

/** A repository inside a plain workspace, with one commit on `main`. */
async function makeSiblingRepo(workspace: string, name: string): Promise<string> {
  const root = join(workspace, name)
  execFileSync('git', ['init', '-q', '-b', 'main', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('config', 'user.email', 'rpc@example.com')
  git('config', 'user.name', 'RPC Tester')
  git('config', 'commit.gpgsign', 'false')
  await writeFile(join(root, 'a.txt'), `${name}\n`, 'utf8')
  git('add', '-A')
  git('commit', '-qm', 'first commit')
  return root
}

test('a multi-repo workspace lists its repositories and checks out only the one asked for', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-multi-'))
  const moves: string[] = []
  let current = workspace
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            moves.push(path)
            current = path
            return path
          },
        },
      },
    })
    try {
      const listed = await feature.call('repos', { sessionId: SESSION })
      assert.equal(listed.ok, true, JSON.stringify(listed))
      assert.equal(listed.value.kind, 'multi')
      assert.equal(listed.value.isolation, true)
      assert.equal(listed.value.context, null)
      assert.deepEqual(listed.value.repos.map((repo) => repo.id).sort(), ['be', 'fe'])
      assert.equal(listed.value.repos.every((repo) => repo.state === 'not-checked-out'), true)

      const created = await feature.call('checkoutRepo', { sessionId: SESSION, repo: 'be' })
      assert.equal(created.ok, true, JSON.stringify(created))
      assert.equal(created.value.repo.state, 'ready')
      assert.match(created.value.repo.checkout.branch, /^dsh-ad0ab5d0-/)
      assert.equal(moves.length, 1)
      assert.equal(moves[0].includes(join('.agents', 'worktrees')), true)

      const after = await feature.call('repos', { sessionId: SESSION })
      const be = after.value.repos.find((repo) => repo.id === 'be')
      const fe = after.value.repos.find((repo) => repo.id === 'fe')
      assert.equal(be.state, 'ready')
      assert.equal(fe.state, 'not-checked-out')
      assert.equal(after.value.context.path, moves[0])

      const removed = await feature.call('checkoutRemove', { sessionId: SESSION, repo: 'be' })
      assert.equal(removed.ok, true, JSON.stringify(removed))
      assert.equal(removed.value.removed, true)

      const empty = await feature.call('repos', { sessionId: SESSION })
      assert.equal(empty.value.repos.find((repo) => repo.id === 'be').state, 'not-checked-out')
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('the first message of a multi-repo workspace creates only an empty context', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-multi-first-'))
  const moves: string[] = []
  let current = workspace
  const seen = { holds: 0 }
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            moves.push(path)
            current = path
            return path
          },
        },
      },
      on: () => {},
    })
    const agent = withMaintenance(feature.agent, seen)
    try {
      // The New Session probe populates the workspace set before the message.
      const listed = await feature.call('repos', { sessionId: SESSION })
      assert.equal(listed.value.kind, 'multi')
      const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
      assert.ok(listener)
      listener.listener({ agent, message: { content: [{ type: 'text', text: 'change the backend' }] } })

      const record = await waitFor(async () => {
        const answer = await feature.call('worktreeState', { sessionId: SESSION })
        return answer.value.current ?? null
      })
      assert.equal(record.kind, 'context')
      assert.match(record.path.replaceAll('\\', '/'), /\.agents\/worktrees\/dsh-ad0ab5d0-/)
      assert.deepEqual(moves, [record.path])
      // The context is empty: neither repository has a worktree yet.
      const repos = await feature.call('repos', { sessionId: SESSION })
      assert.equal(repos.value.repos.every((repo) => repo.state === 'not-checked-out'), true)

      // A second message does not re-enter the hold.
      listener.listener({ agent, message: { content: [{ type: 'text', text: 'again' }] } })
      await new Promise((resolve) => setTimeout(resolve, 150))
      assert.equal(seen.holds, 1)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('an active official DSH worktree request also hides the plugin option in a multi-repo workspace', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-multi-official-'))
  const moves: string[] = []
  const seen = { holds: 0 }
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => workspace,
          set: async (_agent: unknown, path: string) => {
            moves.push(path)
            return path
          },
        },
        worktrees: {
          sessionState: () => ({
            request: { from: null, name: null },
            created: null,
            creation: null,
            restoration: null,
            missing: null,
          }),
        },
      },
      on: () => {},
    })
    const agent = withMaintenance(feature.agent, seen)
    try {
      const listed = await feature.call('repos', { sessionId: SESSION })
      assert.equal(listed.value.kind, 'multi')
      const state = await feature.call('worktreeState', { sessionId: SESSION })
      assert.equal(state.ok, true, JSON.stringify(state))
      assert.equal(state.value.kind, 'context')
      assert.equal(state.value.supported, false)
      assert.equal(state.value.reason, 'external-worktree')

      const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
      assert.ok(listener)
      listener.listener({ agent, message: { content: [{ type: 'text', text: 'change the backend' }] } })
      await new Promise((resolve) => setTimeout(resolve, 250))
      assert.equal(seen.holds, 0)
      assert.deepEqual(moves, [])
      const after = await feature.call('repos', { sessionId: SESSION })
      assert.equal(after.value.context, null)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('the write guard creates a checkout on the first write to a main checkout', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-guard-'))
  try {
    const be = await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    let current = workspace
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            current = path
            return path
          },
        },
        fs: { processPath: (target: { path?: string }) => String(target?.path ?? '') },
      },
      on: () => {},
    })
    const agent = withMaintenance(feature.agent, { holds: 0 })
    try {
      // Give the chat an empty context first, exactly as its first message does.
      await feature.call('repos', { sessionId: SESSION })
      const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
      listener.listener({ agent, message: { content: [{ type: 'text', text: 'fix the backend' }] } })
      await waitFor(async () => {
        const answer = await feature.call('worktreeState', { sessionId: SESSION })
        return answer.value.current ?? null
      })

      const guard = feature.listeners.find((entry) => entry.name === 'fs/write-intent')
      assert.ok(guard, 'the feature installs the write guard')
      await assert.rejects(
        () => Promise.resolve(guard.listener({ path: join(be, 'a.txt') }, { agent }, () => undefined)),
        (error: unknown) => {
          assert.equal((error as { code?: string }).code, 'FS_PERMISSION_DENIED')
          assert.match(String((error as Error).message), /Created an isolated checkout for be/)
          return true
        },
      )
      const after = await feature.call('repos', { sessionId: SESSION })
      const state = after.value.repos.find((repo) => repo.id === 'be')
      assert.equal(state.state, 'ready')
      assert.equal(current.startsWith(workspace) || current.includes('.agents'), true)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('the checkout_repo tool materializes one repository for the chat', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-tool-'))
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    let current = workspace
    interface RegisteredTool {
      name: string
      parameters: Record<string, unknown>
      execute: (args: Record<string, unknown>, exec: { agent: unknown; signal: AbortSignal }) => Promise<Record<string, unknown>>
      output: { render: (args: unknown, value: Record<string, unknown>) => Array<{ text: string }> }
    }
    let capturedSource: {
      get(name: string, scope?: unknown): RegisteredTool | undefined
      getAll(scope?: unknown): readonly RegisteredTool[]
    } | undefined
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            current = path
            return path
          },
        },
        tools: {
          include(source: typeof capturedSource) {
            capturedSource = source
            return () => {}
          },
        },
      },
      on: () => {},
    })
    const agent = withMaintenance(feature.agent, { holds: 0 })
    try {
      await feature.call('repos', { sessionId: SESSION })
      const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
      listener.listener({ agent, message: { content: [{ type: 'text', text: 'change both' }] } })
      await waitFor(async () => {
        const answer = await feature.call('worktreeState', { sessionId: SESSION })
        return answer.value.current ?? null
      })
      const checkoutTool = capturedSource?.get('checkout_repo', agent)
      const listTool = capturedSource?.get('workspace_repos', agent)
      assert.ok(checkoutTool, 'the feature registers checkout_repo')
      assert.ok(listTool, 'the feature registers workspace_repos')
      assert.equal(capturedSource?.get('checkout_repo'), checkoutTool, 'the unscoped view lists the tool for catalogs')
      assert.equal(capturedSource?.getAll().length, 2, 'the unscoped view lists both tools')
      const unrelated = { session: { id: 'session-without-repos' } }
      assert.equal(capturedSource?.get('checkout_repo', unrelated), undefined, 'another Session does not see the tool')
      assert.deepEqual(capturedSource?.getAll(unrelated), [], 'another Session sees neither tool')
      assert.deepEqual(checkoutTool.parameters, {
        type: 'object',
        properties: {
          repo: { type: 'string', description: 'Repository id from the workspace context.' },
          base: { type: 'string', description: 'Optional branch to start from; defaults to the repository default branch.' },
        },
        required: ['repo'],
        additionalProperties: false,
      }, 'the tool advertises raw JSON Schema as DSH 0.3 expects')
      assert.equal((listTool.parameters as { type?: unknown }).type, 'object')
      const execute = checkoutTool.execute
      const result = await execute(
        { repo: 'fe' },
        { agent, signal: new AbortController().signal },
      )
      assert.equal(result.repo, 'fe')
      assert.equal((await stat(String(result.path))).isDirectory(), true)
      const listExecute = listTool.execute
      const listed = await listExecute({}, { agent, signal: new AbortController().signal })
      assert.deepEqual((listed.repos as Array<{ id: string }>).map((repo) => repo.id).sort(), ['be', 'fe'])
      const rendered = listTool.output
      assert.match(rendered.render({}, listed)[0].text, /fe —/)
      const after = await feature.call('repos', { sessionId: SESSION })
      assert.equal(after.value.repos.find((repo) => repo.id === 'fe').state, 'ready')
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('repos can be rescanned on demand, and the light checkout state tracks failures', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-rescan-'))
  let current = workspace
  try {
    await makeSiblingRepo(workspace, 'be')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            current = path
            return path
          },
        },
      },
    })
    try {
      const first = await feature.call('repos', { sessionId: SESSION })
      assert.deepEqual(first.value.repos.map((repo) => repo.id), ['be'])

      await makeSiblingRepo(workspace, 'fe')
      const cached = await feature.call('repos', { sessionId: SESSION })
      assert.deepEqual(cached.value.repos.map((repo) => repo.id), ['be'])
      const refreshed = await feature.call('repos', { sessionId: SESSION, refresh: true })
      assert.deepEqual(refreshed.value.repos.map((repo) => repo.id), ['be', 'fe'])

      // A repository with no commit has no base, so materializing it fails;
      // the failure must be visible to the panel without a full repos reload.
      const empty = join(workspace, 'empty')
      execFileSync('git', ['init', '-q', '-b', 'main', empty], { stdio: ['ignore', 'pipe', 'pipe'] })
      await feature.call('repos', { sessionId: SESSION, refresh: true })
      const failed = await feature.call('checkoutRepo', { sessionId: SESSION, repo: 'empty' })
      assert.equal(failed.ok, false, JSON.stringify(failed))
      const state = await feature.call('checkoutState', { sessionId: SESSION })
      assert.equal(state.ok, true, JSON.stringify(state))
      assert.equal(state.value.contextMissing, false)
      const emptyState = state.value.repos.find((repo) => repo.repo === 'empty')
      assert.equal(emptyState?.state, 'error')
      assert.ok(typeof emptyState?.error === 'string' && emptyState.error.length > 0)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('a lost context directory is reported and can be recreated', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-repair-'))
  let current = workspace
  try {
    await makeSiblingRepo(workspace, 'be')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            current = path
            return path
          },
        },
      },
    })
    try {
      const created = await feature.call('checkoutRepo', { sessionId: SESSION, repo: 'be' })
      assert.equal(created.ok, true, JSON.stringify(created))
      const before = await feature.call('repos', { sessionId: SESSION })
      const oldPath = before.value.context.path
      await rm(oldPath, { recursive: true, force: true })

      const lost = await feature.call('repos', { sessionId: SESSION })
      assert.equal(lost.value.contextMissing, true)
      const repaired = await feature.call('contextRepair', { sessionId: SESSION })
      assert.equal(repaired.ok, true, JSON.stringify(repaired))
      assert.equal(repaired.value.contextMissing, false)
      assert.notEqual(repaired.value.context.path, oldPath)
      assert.equal((await stat(repaired.value.context.path)).isDirectory(), true)
      assert.deepEqual(repaired.value.repos.map((repo) => repo.state), ['not-checked-out'])
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('the All view reports changes grouped by repository without hiding clean ones', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-changeset-'))
  let current = workspace
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    const feature = await mountFeature({
      root: workspace,
      services: {
        workingDirectory: {
          get: () => current,
          set: async (_agent: unknown, path: string) => {
            current = path
            return path
          },
        },
      },
    })
    try {
      const created = await feature.call('checkoutRepo', { sessionId: SESSION, repo: 'be' })
      assert.equal(created.ok, true, JSON.stringify(created))
      await writeFile(join(created.value.repo.checkout.path, 'a.txt'), 'changed\n', 'utf8')
      const changes = await feature.call('workspaceChanges', { sessionId: SESSION })
      assert.equal(changes.ok, true, JSON.stringify(changes))
      assert.equal(changes.value.scope, 'working')
      assert.deepEqual(changes.value.repos.map((repo) => repo.id), ['be', 'fe'])
      const be = changes.value.repos.find((repo) => repo.id === 'be')
      const fe = changes.value.repos.find((repo) => repo.id === 'fe')
      assert.equal(be.state, 'ready')
      assert.equal(be.files.some((file) => file.path === 'a.txt'), true)
      assert.equal(be.stats.files >= 1, true)
      assert.equal(fe.state, 'not-checked-out')
      assert.deepEqual(fe.files, [])
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

/** The first message of a chat in a two-repo workspace. */
async function firstMessageIn(workspace: string, config: Record<string, unknown> = {}) {
  let current = workspace
  const feature = await mountFeature({
    root: workspace,
    config,
    services: {
      workingDirectory: {
        get: () => current,
        set: async (_agent: unknown, path: string) => {
          current = path
          return path
        },
      },
    },
    on: () => {},
  })
  const agent = withMaintenance(feature.agent, { holds: 0 })
  await feature.call('repos', { sessionId: SESSION })
  const listener = feature.listeners.find((entry) => entry.name === 'agent/inbox/inserted')
  assert.ok(listener)
  listener.listener({ agent, message: { content: [{ type: 'text', text: 'change both' }] } })
  await waitFor(async () => (await feature.call('worktreeState', { sessionId: SESSION })).value.current ?? null)
  // Eager materialization follows the (very fast) context creation, so wait
  // for the checkouts before asserting their state.
  await waitFor(async () => {
    const answer = await feature.call('repos', { sessionId: SESSION })
    return answer.value.repos.length > 0 && answer.value.repos.every((repo) => repo.state === 'ready')
      ? true
      : null
  })
  return { feature, agent }
}

test('eager mode creates a checkout for every core repo on the first message', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-eager-'))
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    const { feature } = await firstMessageIn(workspace, { checkout: { mode: 'eager' } })
    try {
      const state = await feature.call('repos', { sessionId: SESSION })
      assert.equal(state.value.repos.every((repo) => repo.state === 'ready'), true)
      const instructions = await readFile(join(state.value.context.path, 'AGENTS.md'), 'utf8')
      assert.match(instructions, /be/)
      assert.match(instructions, /fe/)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('a workspace manifest can turn on eager checkouts without a plugin setting', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'personal-hub-manifest-eager-'))
  try {
    await makeSiblingRepo(workspace, 'be')
    await makeSiblingRepo(workspace, 'fe')
    await writeFile(join(workspace, '.dsh-workspace.json'), `${JSON.stringify({ checkout: { mode: 'eager' } })}\n`, 'utf8')
    const { feature } = await firstMessageIn(workspace)
    try {
      const state = await feature.call('worktreeState', { sessionId: SESSION })
      assert.equal(state.value.checkoutMode, 'eager')
      const repos = await feature.call('repos', { sessionId: SESSION })
      assert.equal(repos.value.repos.every((repo) => repo.state === 'ready'), true)
    } finally {
      await feature.dispose()
    }
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('the cleanup pass removes a duplicate checkout of an older chat that already worked elsewhere', async () => {
  const root = await makeRepository()
  const outer = await mkdtemp(join(tmpdir(), 'personal-hub-dup-rpc-'))
  const caller = join(outer, 't3-task')
  execFileSync('git', ['worktree', 'add', '-q', '-b', 't3-task', caller, 'main'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  const checkout = join(root, '.agents', 'worktrees', 'dsh-dup-0001')
  await mkdir(join(root, '.agents', 'worktrees'), { recursive: true })
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'dsh-dup-0001', checkout, 'main'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  const start = execFileSync('git', ['rev-parse', 'main'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  const chat = 'session-99999999-0000-4000-8000-000000000001'
  const record = {
    path: checkout,
    branch: 'dsh-dup-0001',
    base: 'main',
    start,
    repositoryRoot: root,
    sessionId: chat,
    createdAt: Date.now(),
  }
  const feature = await mountFeature({
    root,
    state: { worktrees: { [chat]: record } },
    // A chat created before the fix: the Host still names the folder it started in.
    services: { sessionController: { async list() { return { items: [{ sessionId: chat, cwd: caller }] } } } },
    config: { worktree: { cleanup: { enabled: true, inactiveDays: 0, whenNoCommits: false } } },
  })
  try {
    const answer = await feature.call('cleanupRun', {})
    assert.equal(answer.ok, true, JSON.stringify(answer))
    assert.equal(answer.value.ran, true)
    assert.equal(answer.value.last.removed.length, 1)
    assert.equal(answer.value.last.removed[0].reason, 'redundant-isolation')
    assert.equal(answer.value.last.removed[0].sessionId, chat)
    // The duplicate is gone from disk and from the plugin's record.
    await assert.rejects(() => stat(checkout))
    const stored = JSON.parse(await readFile(join(feature.dataDir, 'personal-hub', 'git.json'), 'utf8'))
    assert.equal(stored.worktrees[chat], undefined)
    // The caller's own checkout is untouched.
    assert.equal((await stat(join(caller, 'a.txt'))).isFile(), true)
  } finally {
    await feature.dispose()
    await rm(outer, { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})
