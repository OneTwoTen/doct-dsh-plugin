import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

/** How long a mount may take before the test gives up. */
const READY_TIMEOUT_MS = 5000

/** One line-oriented logger the fake context supplies. */
const quietLogger = { info() {}, warn() {}, error() {}, debug() {} }

/** A session controller good enough for the protocol surface. */
function fakeSessionController() {
  const sessions = new Map<string, { running: boolean; cursor: number }>()
  /** Every prompt this controller admitted, in order. */
  const prompts: Array<{ sessionId: string; text: string }> = []
  let created = 0
  return {
    /** The prompts admitted through `dsh_execute`/`dsh_submit_task`. */
    prompts,
    async modelCatalog() {
      return {
        default: { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
        routableProviders: ['deepseek-official'],
        groups: [{
          id: 'deepseek-official',
          name: 'DeepSeek',
          models: [{ id: 'deepseek-v4-flash', name: 'DeepSeek v4 Flash' }],
        }],
        failures: [],
      }
    },
    async create() {
      created += 1
      return { sessionId: `session-${created}` }
    },
    async prompt(request: { sessionId: string; content: Array<{ type: string; text?: string }> }, signal: AbortSignal) {
      // The real Host `SessionController.prompt` dereferences this signal on
      // entry, so a caller that omits it fails before any prompt is admitted.
      signal.throwIfAborted()
      const text = request.content
        .filter((part) => part.type === 'text')
        .map((part) => part.text ?? '')
        .join('')
      prompts.push({ sessionId: request.sessionId, text })
      sessions.set(request.sessionId, { running: true, cursor: 0 })
      return { accepted: true }
    },
    async state(request: { sessionId: string }) {
      const session = sessions.get(request.sessionId)
      return {
        cursor: session?.cursor ?? 0,
        active: session?.running ?? false,
        running: session?.running ?? false,
        queue: null,
        pendingInput: [],
      }
    },
    async wait(request: { sessionId: string; afterSeq?: number }) {
      const session = sessions.get(request.sessionId) ?? { running: false, cursor: 0 }
      session.running = false
      session.cursor = Math.max(session.cursor, request.afterSeq ?? 0) + 1
      sessions.set(request.sessionId, session)
      return {
        reason: 'idle',
        state: { cursor: session.cursor, active: false, running: false, queue: null, pendingInput: [] },
        output: { records: [], truncated: false },
      }
    },
    async cancel() {
      return { accepted: true }
    },
    async selectModel() {
      return {}
    },
    async rename() {
      return {}
    },
  }
}

/** Poll until `probe` returns a value or the deadline passes. */
async function waitFor<T>(probe: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (Date.now() < deadline) {
    const value = await probe()
    if (value !== undefined) return value
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('timed out waiting for the MCP server')
}

test('the built bundle serves MCP on a loopback listener and cleans up', async () => {
  const home = await mkdtemp(join(tmpdir(), 'personal-hub-mcp-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const disposers: Array<() => void> = []
  const controller = fakeSessionController()

  const ctx = {
    get(name: string): unknown {
      if (name === 'sessionController') return controller
      return undefined
    },
    logger() {
      return quietLogger
    },
    effect(fn: () => (() => void) | void) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    on() {
      return () => {}
    },
  }

  try {
    const { apply } = await import('../dist/index.js') as {
      apply(value: unknown, config: unknown): void
    }
    apply(ctx, {
      telegram: { enabled: false },
      git: { enabled: false },
      webRemote: { enabled: false },
      autoArchive: { enabled: false },
      mcp: { enabled: true, port: 0 },
    })

    const dataDir = join(home, 'personal-hub', 'mcp')
    const endpointFile = join(dataDir, 'endpoint.json')
    const endpoint = await waitFor(async () => {
      try {
        const raw = JSON.parse(await readFile(endpointFile, 'utf8')) as {
          url?: string
          transport?: string
        }
        return raw.url === undefined ? undefined : raw
      } catch {
        return undefined
      }
    })
    const baseUrl = endpoint.url
    assert.ok(baseUrl, 'the endpoint file names the listener')
    assert.equal(endpoint.transport, 'listener')
    assert.ok(baseUrl.endsWith('/mcp'), 'the endpoint url names the route')

    const token = (await readFile(join(dataDir, 'token'), 'utf8')).trim()
    assert.ok(token.length >= 32, 'a bearer token was generated')

    const status = JSON.parse(await readFile(join(dataDir, 'status.json'), 'utf8')) as { state: string }
    assert.equal(status.state, 'listening')

    const initialized = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } }),
    })
    assert.equal(initialized.status, 200)
    const body = await initialized.json() as { result: { protocolVersion: string; serverInfo: { name: string } } }
    assert.equal(body.result.protocolVersion, '2025-11-25')
    assert.equal(body.result.serverInfo.name, 'dsh')

    const listed = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    })
    const tools = await listed.json() as { result: { tools: Array<{ name: string }> } }
    assert.equal(tools.result.tools.length, 10)
    assert.ok(tools.result.tools.some((tool) => tool.name === 'dsh_execute'))
    assert.ok(tools.result.tools.some((tool) => tool.name === 'dsh_cleanup'))

    // The whole caller prompt must reach the Session behind a cancellation
    // signal: a task used to fail on admission (`throwIfAborted` of an absent
    // signal) and, once admitted, to deliver only the 500-character preview.
    const longPrompt = `delegate:${'x'.repeat(600)}:tail-marker`
    const executed = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'dsh_execute', arguments: { prompt: longPrompt, timeout_ms: 5000 } },
      }),
    })
    assert.equal(executed.status, 200)
    const outcome = await executed.json() as {
      result: { structuredContent: { status: string; error?: string } }
    }
    assert.equal(outcome.result.structuredContent.status, 'completed', outcome.result.structuredContent.error)
    assert.equal(controller.prompts.length, 1, 'the task admitted exactly one prompt')
    assert.equal(controller.prompts[0]?.text, longPrompt)

    const anonymous = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
    })
    assert.equal(anonymous.status, 401)
  } finally {
    for (const dispose of disposers.splice(0)) dispose()
    // The listener closes asynchronously; give teardown a moment, then force the temp home away.
    const dataDir = join(home, 'personal-hub', 'mcp')
    await new Promise((resolve) => setTimeout(resolve, 200))
    await rm(join(dataDir, 'endpoint.json'), { force: true })
    process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
})

test('a disabled MCP server still serves its settings card routes', async () => {
  const home = await mkdtemp(join(tmpdir(), 'personal-hub-mcp-off-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const disposers: Array<() => void> = []
  const routes = new Map<string, { fetch(request: Request): Promise<Response> }>()
  const controller = fakeSessionController()

  const ctx = {
    get(name: string): unknown {
      if (name === 'sessionController') return controller
      if (name === 'connection') {
        return {
          fetch: {
            register(route: { path: string; fetch(request: Request): Promise<Response> }) {
              routes.set(route.path, route)
              return () => routes.delete(route.path)
            },
          },
        }
      }
      if (name === 'configEditor') {
        return { entries: () => [], edit: async () => {} }
      }
      return undefined
    },
    logger() {
      return quietLogger
    },
    effect(fn: () => (() => void) | void) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    on() {
      return () => {}
    },
  }

  try {
    const { apply } = await import('../dist/index.js') as {
      apply(value: unknown, config: unknown): void
    }
    apply(ctx, {
      telegram: { enabled: false },
      git: { enabled: false },
      webRemote: { enabled: false },
      autoArchive: { enabled: false },
      mcp: { enabled: false, provider: '', model: '', reasoningEffort: '' },
    })

    const stateRoute = routes.get('/api/personal-hub-mcp/state')
    assert.ok(stateRoute, 'the card has a Host side while the server is off')
    const response = await stateRoute.fetch(new Request('http://dsh.internal/api/personal-hub-mcp/state', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }))
    const answer = await response.json() as {
      ok: boolean
      value: { settings: { enabled: boolean }; server: { enabled: boolean; state: string } }
    }
    assert.equal(answer.ok, true)
    assert.equal(answer.value.settings.enabled, false)
    assert.equal(answer.value.server.enabled, false)
    assert.equal(answer.value.server.state, 'disabled')
  } finally {
    for (const dispose of disposers.splice(0)) dispose()
    process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
})

test('dsh_cleanup archives the chat MCP created and records it', async () => {
  const home = await mkdtemp(join(tmpdir(), 'personal-hub-mcp-cleanup-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const disposers: Array<() => void> = []
  const controller = fakeSessionController()
  const archived: string[] = []

  const ctx = {
    get(name: string): unknown {
      if (name === 'sessionController') return controller
      if (name === 'workspaceRegistry') {
        return {
          async archiveSession(sessionId: string) {
            archived.push(sessionId)
          },
        }
      }
      return undefined
    },
    logger() {
      return quietLogger
    },
    effect(fn: () => (() => void) | void) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    on() {
      return () => {}
    },
  }

  try {
    const { apply } = await import('../dist/index.js') as {
      apply(value: unknown, config: unknown): void
    }
    apply(ctx, {
      telegram: { enabled: false },
      git: { enabled: false },
      webRemote: { enabled: false },
      autoArchive: { enabled: false },
      mcp: { enabled: true, port: 0, cleanup: { enabled: false } },
    })

    const dataDir = join(home, 'personal-hub', 'mcp')
    const endpoint = await waitFor(async () => {
      try {
        const raw = JSON.parse(await readFile(join(dataDir, 'endpoint.json'), 'utf8')) as { url?: string }
        return raw.url
      } catch {
        return undefined
      }
    })
    const token = (await readFile(join(dataDir, 'token'), 'utf8')).trim()
    const call = async (id: number, name: string, args: Record<string, unknown>) => {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
      })
      return await response.json() as {
        result: { structuredContent: Record<string, unknown>; content: Array<{ text: string }>; isError?: boolean }
      }
    }

    const executed = await call(1, 'dsh_execute', { prompt: 'short task', timeout_ms: 5000 })
    const sessionId = String((executed.result.structuredContent as { session_id: string }).session_id)
    assert.ok(sessionId.length > 0)

    const cleaned = await call(2, 'dsh_cleanup', { all: true })
    const report = cleaned.result.structuredContent as {
      cleaned: number
      failed: number
      items: Array<{ session_id: string; archived: boolean }>
    }
    assert.equal(report.failed, 0, cleaned.result.content[0]?.text)
    assert.equal(report.cleaned, 1)
    assert.equal(report.items[0]?.session_id, sessionId)
    assert.equal(report.items[0]?.archived, true)
    assert.deepEqual(archived, [sessionId])

    // The durable record is what makes cleanup survive a restart.
    const stored = JSON.parse(await readFile(join(dataDir, 'sessions.json'), 'utf8')) as {
      sessions: Record<string, { status: string; cleanedAt?: number }>
      last: { cleaned: number } | null
    }
    assert.equal(stored.sessions[sessionId]?.status, 'completed')
    assert.ok(stored.sessions[sessionId]?.cleanedAt)
    assert.equal(stored.last?.cleaned, 1)
  } finally {
    for (const dispose of disposers.splice(0)) dispose()
    const dataDir = join(home, 'personal-hub', 'mcp')
    await new Promise((resolve) => setTimeout(resolve, 200))
    await rm(join(dataDir, 'endpoint.json'), { force: true })
    process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
})
