import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { MCP_ENDPOINTS, MCP_PATH_PREFIX, mountMcpRoutes } from '../src/features/mcp-routes.ts'
import type { McpRouteDeps } from '../src/features/mcp-routes.ts'
import { createMcpCleanup } from '../src/lib/mcp/cleanup.ts'
import type { McpCleanupRequest } from '../src/lib/mcp/cleanup.ts'
import { McpSessionRegistry } from '../src/lib/mcp/sessions.ts'
import type { McpCleanupConfig } from '../src/lib/config.ts'
import type {
  McpCatalogView,
  McpCleanupReport,
  McpCleanupStateView,
  McpServerStatusView,
  McpSettingsView,
} from '../src/shared/protocol.ts'

const quietLogger = { info() {}, warn() {}, error() {} }

/** One route call's answer, already unwrapped from JSON. */
type Answer = { ok: boolean; value?: any; error?: { code: string; message: string } }

/** A row as the configuration editor holds it. */
interface FakeEntry {
  options: { name: string }
}

/** The catalog the fake Host advertises. */
const CATALOG: McpCatalogView = {
  default: { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
  groups: [{
    id: 'deepseek-official',
    name: 'DeepSeek',
    models: [{
      id: 'deepseek-v4-flash',
      name: 'DeepSeek v4 Flash',
      reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }], defaultEffort: 'low' },
    }],
  }],
  failures: [],
}

/**
 * Mount the routes over a fake Connection registry.
 *
 * @param options overrides for the fake services, settings, catalog, and row.
 */
function mountFeature(options: {
  settings?: Partial<McpSettingsView>
  cleanupSettings?: Partial<McpCleanupStateView['settings']>
  catalog?: McpCatalogView
  catalogThrows?: boolean
  withConfigEditor?: boolean
  hasConnection?: boolean
  row?: Record<string, unknown>
  /** Replace the fake pass, to run the routes against the real runner. */
  runCleanup?: McpRouteDeps['cleanup']['run']
} = {}) {
  let settings: McpSettingsView = {
    enabled: true,
    provider: '',
    model: '',
    reasoningEffort: '',
    ...options.settings,
  }
  const server: McpServerStatusView = {
    enabled: true,
    state: 'listening',
    transport: 'web-server',
    url: 'http://127.0.0.1:1234/mcp',
    lastError: null,
    tasks: { total: 2, running: 1 },
  }

  const routes = new Map<string, { fetch(request: Request): Promise<Response> }>()
  const edits: Array<{ raw: unknown; next: unknown }> = []
  const applied: McpSettingsView[] = []
  let row: Record<string, unknown> = options.row ?? {
    telegram: { token: 'kept' },
    git: { merged: { enabled: true } },
    mcp: { enabled: true, port: 1234, provider: '', model: '', reasoningEffort: '', unknownKey: 'kept' },
  }

  const connection = {
    fetch: {
      register(route: { path: string; fetch(request: Request): Promise<Response> }) {
        if (routes.has(route.path)) throw new Error(`duplicate route ${route.path}`)
        routes.set(route.path, route)
        return () => routes.delete(route.path)
      },
    },
  }
  const configEditor = {
    entries: () => [{ options: { name: '@onetwoten/doct-dsh-plugin' } }] as FakeEntry[],
    edit: async (entry: FakeEntry, change: (raw: unknown) => unknown) => {
      assert.equal(entry.options.name, '@onetwoten/doct-dsh-plugin')
      const next = change(row)
      edits.push({ raw: row, next })
      row = next as Record<string, unknown>
    },
  }

  const ctx = {
    get(name: string): unknown {
      if (name === 'connection') return options.hasConnection === false ? undefined : connection
      if (name === 'configEditor') return options.withConfigEditor === false ? undefined : configEditor
      return undefined
    },
  }
  const cleanupState: McpCleanupStateView = {
    pending: 2,
    settings: {
      enabled: true,
      afterHours: 24,
      archiveSession: true,
      removeWorktree: true,
      deleteBranch: true,
      ...options.cleanupSettings,
    },
    last: null,
  }
  const cleanupRuns: McpCleanupRequest[] = []
  const appliedCleanup: McpCleanupStateView['settings'][] = []
  const deps: McpRouteDeps = {
    logger: quietLogger,
    settings: () => settings,
    applySettings: (next) => {
      settings = next
      applied.push(next)
    },
    catalog: async () => {
      if (options.catalogThrows === true) throw new Error('no provider is signed in')
      return options.catalog ?? CATALOG
    },
    server: () => server,
    cleanup: {
      state: async () => cleanupState,
      applySettings: (next) => {
        cleanupState.settings = next
        appliedCleanup.push(next)
      },
      run: options.runCleanup ?? (async (request) => {
        cleanupRuns.push(request)
        const report: McpCleanupReport = {
          at: 1,
          dry_run: request.dryRun === true,
          items: [],
          cleaned: request.all === true || (request.sessionIds?.length ?? 0) > 0 ? 2 : 0,
          skipped: 0,
          failed: 0,
        }
        return report
      }),
    },
  }

  const dispose = mountMcpRoutes(ctx as never, deps)

  return {
    routes,
    edits,
    applied,
    appliedCleanup,
    cleanupRuns,
    dispose,
    row: () => row,
    async call(endpoint: string, payload?: unknown): Promise<Answer> {
      const route = routes.get(`${MCP_PATH_PREFIX}/${endpoint}`)
      assert.ok(route, `route ${endpoint} is registered`)
      const response = await route.fetch(new Request(`http://dsh.internal${MCP_PATH_PREFIX}/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      }))
      return await response.json() as Answer
    },
  }
}

test('the MCP card routes register under their prefix', () => {
  const feature = mountFeature()
  for (const endpoint of MCP_ENDPOINTS) {
    assert.ok(feature.routes.has(`${MCP_PATH_PREFIX}/${endpoint}`), `${endpoint} is registered`)
  }
  feature.dispose()
  assert.equal(feature.routes.size, 0, 'disposing withdraws every route')
})

test('state publishes the settings, the server status, and writability', async () => {
  const feature = mountFeature({ settings: { provider: 'deepseek-official', model: 'deepseek-v4-flash' } })
  const answer = await feature.call('state')
  assert.equal(answer.ok, true)
  assert.equal(answer.value.writable, true)
  assert.equal(answer.value.settings.provider, 'deepseek-official')
  assert.equal(answer.value.settings.model, 'deepseek-v4-flash')
  assert.equal(answer.value.server.state, 'listening')
  assert.equal(answer.value.server.url, 'http://127.0.0.1:1234/mcp')
  assert.deepEqual(answer.value.server.tasks, { total: 2, running: 1 })
  assert.equal(answer.value.cleanup.pending, 2)
  assert.equal(answer.value.cleanup.settings.afterHours, 24)
  feature.dispose()
})

test('state reports a read-only profile when the configuration editor is absent', async () => {
  const feature = mountFeature({ withConfigEditor: false })
  const answer = await feature.call('state')
  assert.equal(answer.value.writable, false)
  feature.dispose()
})

test('catalog publishes the Host catalog and turns a read failure into a code', async () => {
  const feature = mountFeature()
  const answer = await feature.call('catalog')
  assert.equal(answer.ok, true)
  assert.equal(answer.value.groups[0].id, 'deepseek-official')
  assert.equal(answer.value.groups[0].models[0].reasoning.defaultEffort, 'low')
  feature.dispose()

  const broken = mountFeature({ catalogThrows: true })
  const failure = await broken.call('catalog')
  assert.equal(failure.ok, false)
  assert.equal(failure.error?.code, 'catalog/failed')
  assert.match(failure.error?.message ?? '', /no provider is signed in/)
  broken.dispose()
})

test('settingsSet writes the default route into the mcp row and keeps every other key', async () => {
  const feature = mountFeature()
  const answer = await feature.call('settingsSet', {
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    reasoningEffort: 'high',
  })
  assert.equal(answer.ok, true)
  assert.deepEqual(feature.applied, [{
    enabled: true,
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    reasoningEffort: 'high',
  }])
  const row = feature.row() as Record<string, any>
  assert.equal(row.mcp.provider, 'deepseek-official')
  assert.equal(row.mcp.model, 'deepseek-v4-flash')
  assert.equal(row.mcp.reasoningEffort, 'high')
  assert.equal(row.mcp.enabled, true)
  assert.equal(row.mcp.port, 1234)
  assert.equal(row.mcp.unknownKey, 'kept')
  assert.deepEqual(row.telegram, { token: 'kept' })
  assert.deepEqual(row.git, { merged: { enabled: true } })
  feature.dispose()
})

test('settingsSet clears the route back to the Session default', async () => {
  const feature = mountFeature({ settings: { provider: 'deepseek-official', model: 'deepseek-v4-flash' } })
  const answer = await feature.call('settingsSet', { provider: '', model: '', reasoningEffort: '' })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.settings.provider, '')
  assert.equal(answer.value.settings.model, '')
  feature.dispose()
})

test('settingsSet refuses half a route and writes nothing', async () => {
  const feature = mountFeature()
  const answer = await feature.call('settingsSet', { provider: 'deepseek-official' })
  assert.equal(answer.ok, false)
  assert.equal(answer.error?.code, 'input/invalid')
  assert.match(answer.error?.message ?? '', /together/)
  assert.equal(feature.edits.length, 0)
  feature.dispose()
})

test('an unchanged form does not reload the plugin row', async () => {
  const feature = mountFeature({ settings: { provider: 'deepseek-official', model: 'deepseek-v4-flash' } })
  const answer = await feature.call('settingsSet', {
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    reasoningEffort: '',
  })
  assert.equal(answer.ok, true)
  assert.equal(feature.edits.length, 0)
  feature.dispose()
})

test('an effort-only edit keeps the configured route', async () => {
  const feature = mountFeature({ settings: { provider: 'deepseek-official', model: 'deepseek-v4-flash' } })
  const answer = await feature.call('settingsSet', { reasoningEffort: 'low' })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.settings.provider, 'deepseek-official')
  assert.equal(answer.value.settings.model, 'deepseek-v4-flash')
  assert.equal(answer.value.settings.reasoningEffort, 'low')
  assert.deepEqual(feature.applied, [{
    enabled: true,
    provider: 'deepseek-official',
    model: 'deepseek-v4-flash',
    reasoningEffort: 'low',
  }])
  feature.dispose()
})

test('cleanupSet turns the schedule on and writes only the cleanup keys', async () => {
  const feature = mountFeature({ cleanupSettings: { enabled: false, afterHours: 24 } })
  const answer = await feature.call('cleanupSet', { enabled: true })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.cleanup.settings.enabled, true)
  assert.equal(answer.value.cleanup.settings.afterHours, 24)
  assert.deepEqual(feature.appliedCleanup, [{
    enabled: true,
    afterHours: 24,
    archiveSession: true,
    removeWorktree: true,
    deleteBranch: true,
  }])
  const row = feature.row() as Record<string, any>
  assert.equal(row.mcp.cleanup.enabled, true)
  assert.equal(row.mcp.cleanup.afterHours, 24)
  assert.equal(row.mcp.enabled, true)
  assert.equal(row.mcp.port, 1234)
  assert.equal(row.mcp.unknownKey, 'kept')
  assert.deepEqual(row.telegram, { token: 'kept' })
  assert.deepEqual(row.git, { merged: { enabled: true } })
  feature.dispose()
})

test('cleanupSet keeps a rule it did not edit and preserves the existing row', async () => {
  const feature = mountFeature({
    cleanupSettings: { enabled: false, afterHours: 24 },
    row: {
      mcp: {
        enabled: true,
        cleanup: { enabled: false, afterHours: 24, checkMs: 600000, stopActivity: true, custom: 'kept' },
      },
    },
  })
  const answer = await feature.call('cleanupSet', { afterHours: 6 })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.cleanup.settings.enabled, false)
  assert.equal(answer.value.cleanup.settings.afterHours, 6)
  const row = feature.row() as Record<string, any>
  assert.equal(row.mcp.cleanup.enabled, false)
  assert.equal(row.mcp.cleanup.afterHours, 6)
  assert.equal(row.mcp.cleanup.checkMs, 600000)
  assert.equal(row.mcp.cleanup.stopActivity, true)
  assert.equal(row.mcp.cleanup.custom, 'kept')
  feature.dispose()
})

test('cleanupSet refuses a payload the Host cannot read', async () => {
  const feature = mountFeature()
  const wrongSwitch = await feature.call('cleanupSet', { enabled: 'yes' })
  assert.equal(wrongSwitch.ok, false)
  assert.equal(wrongSwitch.error?.code, 'input/invalid')
  const fraction = await feature.call('cleanupSet', { afterHours: 1.5 })
  assert.equal(fraction.ok, false)
  assert.equal(fraction.error?.code, 'input/invalid')
  const negative = await feature.call('cleanupSet', { afterHours: -1 })
  assert.equal(negative.ok, false)
  assert.equal(negative.error?.code, 'input/invalid')
  assert.equal(feature.edits.length, 0)
  feature.dispose()
})

test('an unchanged cleanup form does not reload the plugin row', async () => {
  const feature = mountFeature({ cleanupSettings: { enabled: true, afterHours: 24 } })
  const answer = await feature.call('cleanupSet', { enabled: true, afterHours: 24 })
  assert.equal(answer.ok, true)
  assert.equal(feature.edits.length, 0)
  assert.equal(feature.appliedCleanup.length, 0)
  feature.dispose()
})

test('cleanup runs the pass the card asked for and reports its outcome', async () => {
  const feature = mountFeature()
  const answer = await feature.call('cleanup', {})
  assert.equal(answer.ok, true)
  assert.equal(answer.value.cleaned, 2)
  assert.equal(answer.value.dry_run, false)
  assert.deepEqual(feature.cleanupRuns, [{ dryRun: false, all: true }])
  feature.dispose()
})

test('cleanup forwards a dry run and a Session selection', async () => {
  const feature = mountFeature()
  const answer = await feature.call('cleanup', { dryRun: true, sessionIds: ['session-a'] })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.dry_run, true)
  assert.deepEqual(feature.cleanupRuns, [{ dryRun: true, sessionIds: ['session-a'] }])
  feature.dispose()
})

test('cleanup treats an empty Session selection as every pending chat', async () => {
  const feature = mountFeature()
  const answer = await feature.call('cleanup', { sessionIds: [] })
  assert.equal(answer.ok, true)
  assert.deepEqual(feature.cleanupRuns, [{ dryRun: false, all: true }])
  feature.dispose()
})

test('cleanup refuses a payload the Host cannot read', async () => {
  const feature = mountFeature()
  const notArray = await feature.call('cleanup', { sessionIds: 'session-a' })
  assert.equal(notArray.ok, false)
  assert.equal(notArray.error?.code, 'input/invalid')
  const wrongBoolean = await feature.call('cleanup', { dryRun: 'yes' })
  assert.equal(wrongBoolean.ok, false)
  assert.equal(wrongBoolean.error?.code, 'input/invalid')
  assert.equal(feature.cleanupRuns.length, 0)
  feature.dispose()
})

test('the card cleanup button cleans the chats the registry still lists', async () => {
  const home = await mkdtemp(join(tmpdir(), 'personal-hub-mcp-card-'))
  try {
    const registry = new McpSessionRegistry(join(home, 'sessions.json'))
    const archived: string[] = []
    const cleanupConfig: McpCleanupConfig = {
      enabled: false,
      afterHours: 6,
      checkMs: 60000,
      archiveSession: true,
      removeWorktree: false,
      deleteBranch: false,
      stopActivity: false,
    }
    const runner = createMcpCleanup({
      registry,
      runtime: {
        async archive(sessionId) {
          archived.push(sessionId)
          return { archived: true }
        },
        async removeCheckouts() {
          return { removed: 0, branchesDeleted: [], kept: [] }
        },
      },
      settings: cleanupConfig,
      logger: quietLogger,
    })
    for (const sessionId of ['session-a', 'session-b']) {
      await registry.record({ sessionId, taskId: `task_${sessionId}`, title: sessionId, cwd: '/repo', createdAt: 1 })
      await registry.finish(sessionId, 'completed', 2)
    }

    const feature = mountFeature({ runCleanup: (request) => runner.run(request) })
    const answer = await feature.call('cleanup', {})
    assert.equal(answer.ok, true, JSON.stringify(answer.error))
    assert.equal(answer.value.cleaned, 2)
    assert.deepEqual(archived.sort(), ['session-a', 'session-b'])
    assert.equal((await registry.pending()).length, 0, 'the finished chats are no longer pending')

    // The card counted pending when it rendered; a second click has nothing
    // left, so it must answer an empty report instead of the runner's refusal.
    const again = await feature.call('cleanup', {})
    assert.equal(again.ok, true)
    assert.equal(again.value.cleaned, 0)
    feature.dispose()
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
})
