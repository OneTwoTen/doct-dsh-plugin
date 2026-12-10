import assert from 'node:assert/strict'
import { test } from 'node:test'

import { normalizeConfig } from '../src/lib/config.ts'
import type { McpModelSelection, McpSessionDriver } from '../src/lib/mcp/driver.ts'
import type { McpCleanup, McpCleanupRequest } from '../src/lib/mcp/cleanup.ts'
import { McpTaskManager } from '../src/lib/mcp/tasks.ts'
import { createMcpTools } from '../src/lib/mcp/tools.ts'
import type { McpTool } from '../src/lib/mcp/protocol.ts'

const quietLogger = { info() {}, warn() {}, error() {} }

/** A driver that finishes every turn after `idleAfterMs` unless told to hang. */
function createFakeDriver(options: { idleAfterMs?: number; hang?: boolean } = {}) {
  let counter = 0
  const sessions = new Map<string, { running: boolean; cursor: number }>()
  const calls = {
    prompts: [] as string[],
    selected: [] as Array<{ sessionId: string; provider: string; model: string; reasoningEffort?: string }>,
    presets: [] as string[],
    approvals: [] as string[],
    renamed: [] as Array<{ sessionId: string; title: string }>,
    cancelled: [] as string[],
  }
  const driver: McpSessionDriver = {
    async modelCatalog() {
      return {
        default: { provider: 'deepseek-official', model: 'deepseek-v4-pro', reasoningEffort: 'high' },
        groups: [{
          id: 'deepseek-official',
          name: 'DeepSeek',
          models: [{
            id: 'deepseek-v4-pro',
            name: 'DeepSeek v4 Pro',
            description: 'flagship',
            reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' },
          }],
        }],
        failures: [{ id: 'broken', name: 'Broken', message: 'no key' }],
      }
    },
    async resolveModelInfo(provider, model) {
      return {
        provider,
        id: model,
        name: 'DeepSeek v4 Pro',
        context: { contextWindow: 1_000_000 },
        defaultMaxTokens: 64_000,
        inputModalities: ['text', 'image'],
        reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' },
      }
    },
    async createSession() {
      counter += 1
      return { sessionId: `session-${counter}` }
    },
    async selectModel(request) {
      calls.selected.push(request)
    },
    async setPreset(_sessionId, preset) {
      calls.presets.push(preset)
    },
    async setApproval(_sessionId, policy) {
      calls.approvals.push(policy)
    },
    async rename(sessionId, title) {
      calls.renamed.push({ sessionId, title })
    },
    async prompt(request) {
      calls.prompts.push(request.text)
      sessions.set(request.sessionId, { running: true, cursor: 0 })
    },
    async state(sessionId) {
      const session = sessions.get(sessionId)
      return {
        running: session?.running ?? false,
        active: session?.running ?? false,
        cursor: session?.cursor ?? 0,
        pendingInput: [],
      }
    },
    async wait(sessionId, afterSeq) {
      if (options.hang === true) {
        await new Promise((resolve) => setTimeout(resolve, 20))
        return { reason: 'timeout', cursor: afterSeq, pendingInput: [], records: [] }
      }
      await new Promise((resolve) => setTimeout(resolve, options.idleAfterMs ?? 10))
      const session = sessions.get(sessionId) ?? { running: false, cursor: 0 }
      session.cursor = Math.max(session.cursor, afterSeq) + 1
      session.running = false
      sessions.set(sessionId, session)
      return { reason: 'idle', cursor: session.cursor, pendingInput: [], records: [] }
    },
    async cancel(sessionId) {
      calls.cancelled.push(sessionId)
      const session = sessions.get(sessionId)
      if (session !== undefined) session.running = false
    },
    summary() {
      return { files: [{ path: 'src/a.ts', added: 3, deleted: 1 }] }
    },
    defaultCwd() {
      return 'C:/work'
    },
    clientTimeZone() {
      return 'UTC'
    },
  }
  return { driver, calls, sessions }
}

/** A manager over the fake driver with instant timers. */
function createManager(options: {
  driver?: McpSessionDriver
  maxConcurrent?: number
  defaultModel?: McpModelSelection
  onSessionCreated?: (sessionId: string) => void | Promise<void>
  logger?: { info(...args: unknown[]): void; warn(...args: unknown[]): void; error(...args: unknown[]): void }
} = {}): McpTaskManager {
  const { driver } = createFakeDriver()
  return new McpTaskManager({
    driver: options.driver ?? driver,
    logger: options.logger ?? quietLogger,
    maxConcurrent: options.maxConcurrent ?? 3,
    maxTasks: 50,
    taskTtlHours: 1,
    defaultApproval: 'never',
    executeTimeoutMs: 1000,
    waitTimeoutMs: 500,
    sleep: async () => {},
    ...(options.defaultModel === undefined ? {} : { defaultModel: options.defaultModel }),
    ...(options.onSessionCreated === undefined ? {} : { onSessionCreated: options.onSessionCreated }),
  })
}

/** Find one tool by name. */
function toolByName(tools: readonly McpTool[], name: string): McpTool {
  const tool = tools.find((candidate) => candidate.name === name)
  assert.ok(tool, `tool ${name} exists`)
  return tool
}

/** Everything one snapshot of the tool set needs. */
function createTools(options: { defaultModel?: () => McpModelSelection | undefined; cleanup?: boolean } = {}) {
  const { driver, calls } = createFakeDriver()
  const manager = createManager({ driver })
  const cleanupRequests: McpCleanupRequest[] = []
  const cleanup: McpCleanup = {
    async run(request) {
      cleanupRequests.push(request)
      return {
        at: 1,
        dry_run: request.dryRun === true,
        items: [{
          session_id: 'session-1',
          title: 'Parser fix',
          status: 'completed',
          archived: true,
          worktree_removed: 1,
          branches_deleted: ['dsh-abc'],
          kept: [],
        }],
        cleaned: 1,
        skipped: 0,
        failed: 0,
      }
    },
    async runDue() {
      return null
    },
    start() {},
    stop() {},
    dispose() {},
  }
  const tools = createMcpTools({
    driver,
    manager,
    maxResultChars: 4096,
    executeTimeoutMs: 1000,
    waitTimeoutMs: 500,
    ...(options.defaultModel === undefined ? {} : { defaultModel: options.defaultModel }),
    ...(options.cleanup === false ? {} : { cleanup }),
  })
  return { tools, manager, driver, calls, cleanupRequests }
}

test('the tool set publishes the ten contract names', () => {
  const { tools } = createTools()
  assert.deepEqual(tools.map((tool) => tool.name), [
    'dsh_list_models',
    'dsh_get_model_info',
    'dsh_execute',
    'dsh_submit_task',
    'dsh_get_status',
    'dsh_get_result',
    'dsh_wait_tasks',
    'dsh_list_tasks',
    'dsh_cancel_task',
    'dsh_cleanup',
  ])
})

test('dsh_list_models renders providers and keeps the default selection', async () => {
  const { tools } = createTools()
  const result = await toolByName(tools, 'dsh_list_models').call({}, { signal: new AbortController().signal, requestId: 1 })
  const structured = result.structuredContent as {
    default: { provider: string; model: string; reasoning_effort?: string }
    providers: Array<{ id: string; models: Array<{ id: string }> }>
    failures: unknown[]
  }
  assert.equal(structured.default.provider, 'deepseek-official')
  assert.equal(structured.default.reasoning_effort, 'high')
  assert.equal(structured.providers[0]?.id, 'deepseek-official')
  assert.equal(structured.providers[0]?.models[0]?.id, 'deepseek-v4-pro')
  assert.equal(structured.failures.length, 1)
  assert.match(result.content[0]?.text ?? '', /deepseek-official\/deepseek-v4-pro/)
})

test('dsh_get_model_info publishes the resolved capability block', async () => {
  const { tools } = createTools()
  const result = await toolByName(tools, 'dsh_get_model_info').call(
    { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
    { signal: new AbortController().signal, requestId: 2 },
  )
  const structured = result.structuredContent as {
    context_window: number
    default_max_tokens: number
    input_modalities: string[]
    routable: boolean
  }
  assert.equal(structured.context_window, 1_000_000)
  assert.equal(structured.default_max_tokens, 64_000)
  assert.deepEqual(structured.input_modalities, ['text', 'image'])
  assert.equal(structured.routable, true)
  assert.match(result.content[0]?.text ?? '', /context window: 1000000/)
})

test('dsh_execute creates a Session, applies the task knobs, and answers the result', async () => {
  const { tools, calls } = createTools()
  const result = await toolByName(tools, 'dsh_execute').call({
    prompt: 'Fix the failing parser tests',
    cwd: 'C:/work/repo',
    provider: 'deepseek-official',
    model: 'deepseek-v4-pro',
    reasoning_effort: 'high',
    permission_preset: 'workspace-write',
    approval: 'ask',
    title: 'Parser fix',
  }, { signal: new AbortController().signal, requestId: 3 })
  const structured = result.structuredContent as {
    status: string
    changed_files: Array<{ path: string; added: number; removed: number }>
    session_id: string
  }
  assert.equal(result.isError, undefined)
  assert.equal(structured.status, 'completed')
  assert.equal(structured.session_id, 'session-1')
  assert.deepEqual(structured.changed_files, [{ path: 'src/a.ts', added: 3, removed: 1 }])
  assert.deepEqual(calls.prompts, ['Fix the failing parser tests'])
  assert.deepEqual(calls.selected, [{
    sessionId: 'session-1',
    provider: 'deepseek-official',
    model: 'deepseek-v4-pro',
    reasoningEffort: 'high',
  }])
  assert.deepEqual(calls.presets, ['workspace-write'])
  assert.deepEqual(calls.approvals, ['ask'])
  assert.deepEqual(calls.renamed, [{ sessionId: 'session-1', title: 'Parser fix' }])
})

test('a created chat is announced before its first prompt, a continued one is not', async () => {
  const { driver, calls } = createFakeDriver()
  const announced: Array<{ sessionId: string; promptsSoFar: number }> = []
  const manager = createManager({
    driver,
    onSessionCreated: (sessionId) => {
      announced.push({ sessionId, promptsSoFar: calls.prompts.length })
    },
  })
  const created = await manager.execute({ prompt: 'first job' }, 2000)
  assert.equal(created.task.status, 'completed')
  assert.deepEqual(announced, [{ sessionId: 'session-1', promptsSoFar: 0 }])

  // The caller handed this Session in, so it already has an owner and the
  // bundle must not apply a policy of its own to it.
  const continued = await manager.execute({ prompt: 'second job', sessionId: 'session-9' }, 2000)
  assert.equal(continued.task.status, 'completed')
  assert.equal(announced.length, 1)
  manager.dispose()
})

test('a failing announcement is logged without failing the task', async () => {
  const warnings: string[] = []
  const { driver, calls } = createFakeDriver()
  const manager = createManager({
    driver,
    logger: { info() {}, warn: (message: string) => warnings.push(message), error() {} },
    onSessionCreated: () => {
      throw new Error('the store is read-only')
    },
  })
  const outcome = await manager.execute({ prompt: 'keep going' }, 2000)
  assert.equal(outcome.task.status, 'completed')
  assert.deepEqual(calls.prompts, ['keep going'])
  assert.ok(warnings.some((line) => /cannot announce the created Session/.test(line)))
  manager.dispose()
})

test('dsh_execute hands the Session the whole prompt, not the truncated preview', async () => {
  const { tools, calls } = createTools()
  const prompt = `head:${'p'.repeat(700)}:tail-marker`
  const result = await toolByName(tools, 'dsh_execute').call({ prompt }, {
    signal: new AbortController().signal,
    requestId: 4,
  })
  assert.equal((result.structuredContent as { status: string }).status, 'completed')
  assert.deepEqual(calls.prompts, [prompt])
})

test('dsh_execute returns a running task instead of hanging when the call times out', async () => {
  const { driver } = createFakeDriver({ hang: true })
  const manager = createManager({ driver })
  const outcome = await manager.execute({ prompt: 'long job', cwd: 'C:/work' }, 0)
  assert.equal(outcome.timedOut, true)
  assert.equal(outcome.task.status, 'running')
  const cancelled = await manager.cancel(outcome.task.task_id)
  assert.equal(cancelled.status, 'cancelled')
  manager.dispose()
})

test('events feed the transcript digest and the final answer', async () => {
  const { driver } = createFakeDriver({ idleAfterMs: 80 })
  const manager = createManager({ driver })
  const submitted = manager.submit({ prompt: 'do the thing', cwd: 'C:/work' })
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const view = manager.list({ limit: 1, offset: 0 }).tasks[0]
    if (view?.session_id !== undefined && view.session_id.length > 0) break
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
  const sessionId = manager.list({ limit: 1, offset: 0 }).tasks[0]?.session_id ?? ''
  assert.ok(sessionId.length > 0, 'the runner created a Session')
  manager.onSessionEvent(sessionId, {
    type: 'assistant/message',
    seq: 1,
    surfaceOp: 'append',
    data: { message: { content: [{ type: 'text', text: 'All tests pass.' }] } },
  })
  manager.onSessionEvent(sessionId, {
    type: 'tool/call',
    seq: 2,
    data: { name: 'bash', callId: 'call-1' },
  })
  const settled = await manager.waitForTask(submitted.task_id, 2_000)
  assert.equal(settled.timedOut, false)
  assert.equal(settled.task.status, 'completed')
  assert.equal(settled.task.final_text, 'All tests pass.')
  assert.equal(settled.task.tool_calls, 1)
  assert.equal(settled.task.assistant_messages, 1)
  manager.dispose()
})

test('dsh_get_result refuses a running task and pages a finished one', async () => {
  const { tools, manager } = createTools()
  const submitted = await toolByName(tools, 'dsh_submit_task').call(
    { prompt: 'work' },
    { signal: new AbortController().signal, requestId: 4 },
  )
  const taskId = (submitted.structuredContent as { task_id: string }).task_id
  const early = await toolByName(tools, 'dsh_get_result').call(
    { task_id: taskId },
    { signal: new AbortController().signal, requestId: 5 },
  )
  assert.equal(early.isError, true)

  await manager.waitForTask(taskId, 2_000)
  const result = await toolByName(tools, 'dsh_get_result').call(
    { task_id: taskId, include_transcript: true },
    { signal: new AbortController().signal, requestId: 6 },
  )
  assert.equal(result.isError, undefined)
  const structured = result.structuredContent as { status: string; transcript?: unknown[] }
  assert.equal(structured.status, 'completed')
  assert.ok(Array.isArray(structured.transcript))
  manager.dispose()
})

test('dsh_wait_tasks and dsh_list_tasks answer from the registry', async () => {
  const { tools, manager } = createTools()
  const first = await toolByName(tools, 'dsh_submit_task').call(
    { prompt: 'first', title: 'First' },
    { signal: new AbortController().signal, requestId: 7 },
  )
  const second = await toolByName(tools, 'dsh_submit_task').call(
    { prompt: 'second', title: 'Second' },
    { signal: new AbortController().signal, requestId: 8 },
  )
  const ids = [first, second].map((result) => (result.structuredContent as { task_id: string }).task_id)
  const waited = await toolByName(tools, 'dsh_wait_tasks').call(
    { task_ids: ids, timeout_ms: 2_000 },
    { signal: new AbortController().signal, requestId: 9 },
  )
  const structured = waited.structuredContent as {
    timed_out: boolean
    tasks: Array<{ status: string; task_id: string }>
  }
  assert.equal(structured.timed_out, false)
  assert.ok(structured.tasks.every((task) => task.status === 'completed'))

  const listed = await toolByName(tools, 'dsh_list_tasks').call(
    { status: 'completed' },
    { signal: new AbortController().signal, requestId: 10 },
  )
  const page = listed.structuredContent as { total: number; tasks: Array<{ title: string }> }
  assert.equal(page.total, 2)
  assert.deepEqual(page.tasks.map((task) => task.title), ['Second', 'First'])
  manager.dispose()
})

test('dsh_cancel_task is idempotent and keeps a terminal status', async () => {
  const { driver } = createFakeDriver({ hang: true })
  const manager = createManager({ driver })
  const submitted = manager.submit({ prompt: 'cancel me', cwd: 'C:/work' })
  await new Promise((resolve) => setTimeout(resolve, 20))
  const cancelled = await manager.cancel(submitted.task_id, 'stop')
  assert.equal(cancelled.status, 'cancelled')
  const again = await manager.cancel(submitted.task_id)
  assert.equal(again.status, 'cancelled')
  manager.dispose()
})

test('the runner respects maxConcurrent and queues the rest', async () => {
  const { driver } = createFakeDriver({ idleAfterMs: 60 })
  const manager = createManager({ driver, maxConcurrent: 1 })
  const first = manager.submit({ prompt: 'one', cwd: 'C:/work' })
  const second = manager.submit({ prompt: 'two', cwd: 'C:/work' })
  const queued = manager.list({ limit: 10, offset: 0 }).tasks
  assert.equal(queued.find((task) => task.task_id === second.task_id)?.status, 'queued')
  const firstDone = await manager.waitForTask(first.task_id, 2_000)
  assert.equal(firstDone.task.status, 'completed')
  const secondDone = await manager.waitForTask(second.task_id, 2_000)
  assert.equal(secondDone.task.status, 'completed')
  manager.dispose()
})

test('task arguments reject an unknown approval policy', async () => {
  const { tools } = createTools()
  await assert.rejects(
    () => toolByName(tools, 'dsh_submit_task').call(
      { prompt: 'x', approval: 'sometimes' },
      { signal: new AbortController().signal, requestId: 11 },
    ),
    /approval/,
  )
})

test('the mcp config slice normalizes and defaults', () => {
  const config = normalizeConfig({ mcp: { enabled: true, path: 'mcp', port: '8080' } })
  assert.equal(config.mcp.enabled, true)
  assert.equal(config.mcp.path, '/mcp')
  assert.equal(config.mcp.port, 8080)
  assert.equal(config.mcp.host, '127.0.0.1')
  assert.equal(config.mcp.maxConcurrent, 3)
  assert.equal(config.mcp.approval, 'never')
  assert.equal(config.mcp.worktree, false)
  assert.deepEqual(config.mcp.allowedOrigins, [])

  const fallback = normalizeConfig({})
  assert.equal(fallback.mcp.enabled, false)
  assert.equal(fallback.mcp.path, '/mcp')
  assert.deepEqual(fallback.mcp.allowedOrigins, [])
  assert.equal(fallback.mcp.provider, '')
  assert.equal(fallback.mcp.model, '')
  assert.equal(fallback.mcp.reasoningEffort, '')
  assert.equal(fallback.mcp.worktree, false)

  // Opting in gives every MCP chat its own checkout again.
  assert.equal(normalizeConfig({ mcp: { worktree: true } }).mcp.worktree, true)

  const withModel = normalizeConfig({
    mcp: { provider: ' deepseek-official ', model: 'deepseek-v4-flash', reasoningEffort: ' low ' },
  })
  assert.equal(withModel.mcp.provider, 'deepseek-official')
  assert.equal(withModel.mcp.model, 'deepseek-v4-flash')
  assert.equal(withModel.mcp.reasoningEffort, 'low')
})

test('a task that names no model runs the configured default route', async () => {
  const { driver, calls } = createFakeDriver()
  const manager = createManager({
    driver,
    defaultModel: { provider: 'deepseek-official', model: 'deepseek-v4-pro', reasoningEffort: 'high' },
  })
  const outcome = await manager.execute({ prompt: 'run the default' }, 2000)
  assert.equal(outcome.task.status, 'completed')
  assert.deepEqual(calls.selected, [{
    sessionId: 'session-1',
    provider: 'deepseek-official',
    model: 'deepseek-v4-pro',
    reasoningEffort: 'high',
  }])
  assert.equal(outcome.task.provider, 'deepseek-official')
  assert.equal(outcome.task.model, 'deepseek-v4-pro')
  assert.equal(outcome.task.reasoning_effort, 'high')
  manager.dispose()
})

test('an explicit task route wins over the configured default', async () => {
  const { driver, calls } = createFakeDriver()
  const manager = createManager({
    driver,
    defaultModel: { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
  })
  await manager.execute({
    prompt: 'use the caller route',
    provider: 'other-provider',
    model: 'other-model',
    reasoningEffort: 'low',
  }, 2000)
  assert.deepEqual(calls.selected, [{
    sessionId: 'session-1',
    provider: 'other-provider',
    model: 'other-model',
    reasoningEffort: 'low',
  }])
  manager.dispose()
})

test('an unknown configured route falls back to the Session default model', async () => {
  const warnings: string[] = []
  const { driver, calls } = createFakeDriver()
  const manager = new McpTaskManager({
    driver,
    logger: { info() {}, warn: (message: string) => warnings.push(message), error() {} },
    maxConcurrent: 3,
    maxTasks: 50,
    taskTtlHours: 1,
    defaultApproval: 'never',
    executeTimeoutMs: 1000,
    waitTimeoutMs: 500,
    sleep: async () => {},
    defaultModel: { provider: 'missing-provider', model: 'missing-model' },
  })
  const outcome = await manager.execute({ prompt: 'stay on the Session default' }, 2000)
  assert.equal(outcome.task.status, 'completed')
  assert.deepEqual(calls.selected, [])
  assert.equal(outcome.task.provider, undefined)
  assert.ok(warnings.some((line) => /not in the catalog/.test(line)))
  manager.dispose()
})

test('an unknown configured effort falls back to the model default effort', async () => {
  const { driver, calls } = createFakeDriver()
  const manager = createManager({
    driver,
    defaultModel: { provider: 'deepseek-official', model: 'deepseek-v4-pro', reasoningEffort: 'turbo' },
  })
  await manager.execute({ prompt: 'run the route' }, 2000)
  assert.deepEqual(calls.selected, [{
    sessionId: 'session-1',
    provider: 'deepseek-official',
    model: 'deepseek-v4-pro',
  }])
  manager.dispose()
})

test('a continued Session keeps its model instead of the configured default', async () => {
  const { driver, calls } = createFakeDriver()
  const manager = createManager({
    driver,
    defaultModel: { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
  })
  await manager.execute({ prompt: 'keep going', sessionId: 'session-existing' }, 2000)
  assert.deepEqual(calls.selected, [])
  manager.dispose()
})

test('dsh_list_models reports the configured default route', async () => {
  const { tools } = createTools({
    defaultModel: () => ({ provider: 'deepseek-official', model: 'deepseek-v4-flash', reasoningEffort: 'low' }),
  })
  const result = await toolByName(tools, 'dsh_list_models').call(
    {},
    { signal: new AbortController().signal, requestId: 12 },
  )
  const structured = result.structuredContent as {
    default: { provider: string; model: string; reasoning_effort?: string }
  }
  assert.equal(structured.default.provider, 'deepseek-official')
  assert.equal(structured.default.model, 'deepseek-v4-flash')
  assert.equal(structured.default.reasoning_effort, 'low')
  assert.match(result.content[0]?.text ?? '', /^default: deepseek-official\/deepseek-v4-flash/)
})

test('task arguments reject half a model route', async () => {
  const { tools } = createTools()
  await assert.rejects(
    () => toolByName(tools, 'dsh_submit_task').call(
      { prompt: 'x', provider: 'deepseek-official' },
      { signal: new AbortController().signal, requestId: 13 },
    ),
    /both "provider" and "model"/,
  )
})

test('dsh_cleanup forwards the selection and describes the report', async () => {
  const { tools, cleanupRequests } = createTools()
  const result = await toolByName(tools, 'dsh_cleanup').call({
    task_ids: ['task_a'],
    all: true,
    archive_session: false,
    delete_branch: false,
    force: true,
  }, { signal: new AbortController().signal, requestId: 14 })
  assert.equal(result.isError, undefined)
  assert.deepEqual(cleanupRequests, [{
    taskIds: ['task_a'],
    all: true,
    dryRun: false,
    archiveSession: false,
    removeWorktree: true,
    deleteBranch: false,
    force: true,
  }])
  const structured = result.structuredContent as { cleaned: number; items: Array<{ session_id: string }> }
  assert.equal(structured.cleaned, 1)
  assert.equal(structured.items[0]?.session_id, 'session-1')
  assert.match(result.content[0]?.text ?? '', /session session-1/)
  assert.match(result.content[0]?.text ?? '', /cleaned 1, skipped 0, failed 0/)
})

test('dsh_cleanup refuses a selection with nothing to clean', async () => {
  const { tools, cleanupRequests } = createTools()
  await assert.rejects(
    () => toolByName(tools, 'dsh_cleanup').call({}, { signal: new AbortController().signal, requestId: 15 }),
    /task_ids.*session_ids.*all/,
  )
  assert.equal(cleanupRequests.length, 0)
})

test('dsh_cleanup reports that this build has no cleanup', async () => {
  const { tools } = createTools({ cleanup: false })
  await assert.rejects(
    () => toolByName(tools, 'dsh_cleanup').call(
      { all: true },
      { signal: new AbortController().signal, requestId: 16 },
    ),
    /not available/,
  )
})
