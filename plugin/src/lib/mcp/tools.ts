/**
 * The ten MCP tools.
 *
 * Each tool validates its own arguments and shapes one result; the task runner
 * and the harness live behind `McpSessionDriver`, so this file has no Harness
 * import and stays cheap to test.
 */
import type { McpTool, McpToolResult } from './protocol.ts'
import type { McpModelSelection, McpSessionDriver } from './driver.ts'
import type { McpCleanup, McpCleanupRequest } from './cleanup.ts'
import type { McpTaskManager, McpTaskRequest, McpTaskView } from './tasks.ts'
import type { McpCleanupReport } from '../../shared/protocol.ts'
import { isTerminal } from './tasks.ts'
import {
  ToolInputError,
  bounded,
  errorResult,
  optionalBoolean,
  optionalInteger,
  optionalString,
  optionalStringList,
  requiredString,
  textResult,
} from './result.ts'

/** What the tool set needs. */
export interface McpToolsOptions {
  driver: McpSessionDriver
  manager: McpTaskManager
  /** Longest answer text any tool returns. */
  maxResultChars: number
  /** Default `dsh_execute` ceiling. */
  executeTimeoutMs: number
  /** Default `dsh_wait_tasks` ceiling. */
  waitTimeoutMs: number
  /** The default route tasks run, so `dsh_list_models` reports what a caller actually gets. */
  defaultModel?(): McpModelSelection | undefined
  /** Cleanup of the chats, checkouts, and branches this server created. */
  cleanup?: McpCleanup
}

/** Server-wide guidance clients hand their model. */
export const MCP_INSTRUCTIONS = [
  'DeepSeek Harness is a coding agent you can delegate to. Every task runs in a real DSH Session',
  'that the user can watch and approve in the DSH app.',
  '',
  'Pick a route with dsh_list_models and dsh_get_model_info, then call dsh_execute for work that',
  'should finish within a couple of minutes. Omit provider and model to run the default route the',
  'user configured for this server. For anything longer, use dsh_submit_task, then',
  'dsh_wait_tasks and dsh_get_result. If dsh_execute returns status "running", the task did not',
  'fail: keep its task_id and poll dsh_get_status or dsh_wait_tasks.',
  '',
  'Pass session_id to continue an earlier task conversation. dsh_get_result with',
  'include_transcript=true pages long output; do not ask for whole transcripts.',
  '',
  'Each task leaves a DSH chat behind, and often a worktree and a branch. Call dsh_cleanup with',
  'your task_ids when you are done, so those artifacts do not pile up. It archives the chat,',
  'removes the worktree, and deletes the branch only when that branch holds no unmerged commits;',
  'a branch with uncommitted work is kept. Cleanup is irreversible for removed worktrees, and',
  'the archived chat stays restorable in the DSH app.',
].join('\n')

/**
 * Build the ten tools.
 * @param options driver, runner, cleanup, and result budgets.
 */
export function createMcpTools(options: McpToolsOptions): McpTool[] {
  const { driver, manager } = options
  const maxChars = options.maxResultChars

  const listModels: McpTool = {
    name: 'dsh_list_models',
    description: 'List models available to DeepSeek Harness, grouped by provider. Use dsh_get_model_info for context window and capabilities.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: { type: 'string', description: 'Only list this provider id' },
      },
    },
    async call(args): Promise<McpToolResult> {
      const provider = optionalString(args, 'provider', 200)
      const catalog = await driver.modelCatalog()
      const groups = provider === undefined
        ? catalog.groups
        : catalog.groups.filter((group) => group.id === provider)
      const providers = groups.map((group) => ({
        id: group.id,
        name: group.name,
        models: group.models.map((model) => ({
          id: model.id,
          name: model.name,
          ...(model.description === undefined ? {} : { description: model.description }),
          ...(model.reasoning === undefined
            ? {}
            : {
              reasoning: {
                efforts: model.reasoning.efforts,
                ...(model.reasoning.defaultEffort === undefined
                  ? {}
                  : { default_effort: model.reasoning.defaultEffort }),
              },
            }),
          ...(model.badge === undefined ? {} : { badge: model.badge }),
        })),
      }))
      const failures = catalog.failures.filter((failure) => provider === undefined || failure.id === provider)
      const lines = providers.map((group) => {
        const models = group.models.map((model) => {
          const effort = model.reasoning?.default_effort
          return `  - ${group.id}/${model.id}${effort === undefined ? '' : ` (effort: ${effort})`}${model.description === undefined ? '' : ` — ${model.description}`}`
        })
        return [`${group.name} (${group.id})`, ...models].join('\n')
      })
      for (const failure of failures) lines.push(`! ${failure.name} (${failure.id}): ${failure.message}`)
      const defaultSelection = options.defaultModel?.() ?? catalog.default
      if (defaultSelection !== undefined) {
        lines.unshift(
          `default: ${defaultSelection.provider}/${defaultSelection.model}`
          + (defaultSelection.reasoningEffort === undefined ? '' : ` (effort: ${defaultSelection.reasoningEffort})`),
        )
      }
      const text = lines.length > 0 ? lines.join('\n') : 'No models are currently available.'
      const structured = {
        ...(defaultSelection === undefined ? {} : {
          default: {
            provider: defaultSelection.provider,
            model: defaultSelection.model,
            ...(defaultSelection.reasoningEffort === undefined
              ? {}
              : { reasoning_effort: defaultSelection.reasoningEffort }),
          },
        }),
        providers,
        failures,
      }
      return textResult(text, structured)
    },
  }

  const getModelInfo: McpTool = {
    name: 'dsh_get_model_info',
    description: 'Capabilities of one provider/model route: context window, default max output, reasoning efforts, and input modalities.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['provider', 'model'],
      properties: {
        provider: { type: 'string' },
        model: { type: 'string' },
      },
    },
    async call(args): Promise<McpToolResult> {
      const provider = requiredString(args, 'provider', 200)
      const model = requiredString(args, 'model', 200)
      let resolved: Record<string, unknown> = {}
      try {
        resolved = await driver.resolveModelInfo(provider, model)
      } catch (error) {
        return errorResult(`Cannot resolve ${provider}/${model}: ${messageOf(error)}`)
      }
      const catalog = await driver.modelCatalog()
      const entry = catalog.groups
        .find((group) => group.id === provider)?.models
        .find((candidate) => candidate.id === model)
      const context = isRecord(resolved.context) ? resolved.context : undefined
      const reasoning = isRecord(resolved.reasoning) ? resolved.reasoning : undefined
      const modalities = Array.isArray(resolved.inputModalities)
        ? resolved.inputModalities.filter((item): item is string => typeof item === 'string')
        : undefined
      const structured = {
        provider,
        model,
        name: typeof resolved.name === 'string' ? resolved.name : entry?.name ?? model,
        description: typeof resolved.description === 'string' ? resolved.description : entry?.description,
        context_window: typeof context?.contextWindow === 'number' ? context.contextWindow : undefined,
        default_max_tokens: typeof resolved.defaultMaxTokens === 'number' ? resolved.defaultMaxTokens : undefined,
        input_modalities: modalities,
        reasoning: reasoning === undefined
          ? undefined
          : {
            efforts: Array.isArray(reasoning.efforts)
              ? reasoning.efforts.filter(isRecord).map((effort) => ({
                id: typeof effort.id === 'string' ? effort.id : '',
                name: typeof effort.name === 'string' ? effort.name : '',
                ...(typeof effort.description === 'string' ? { description: effort.description } : {}),
              }))
              : [],
            ...(typeof reasoning.defaultEffort === 'string' ? { default_effort: reasoning.defaultEffort } : {}),
          },
        system_prompt_update: resolved.systemPromptUpdate,
        tool_update: resolved.toolUpdate,
        routable: catalog.groups.some((group) => group.id === provider
          && group.models.some((candidate) => candidate.id === model)),
      }
      const lines = [
        `${provider}/${model}`,
        ...(structured.context_window === undefined ? [] : [`context window: ${structured.context_window} tokens`]),
        ...(structured.default_max_tokens === undefined ? [] : [`default max output: ${structured.default_max_tokens} tokens`]),
        ...(structured.input_modalities === undefined ? [] : [`input: ${structured.input_modalities.join(', ')}`]),
        ...(structured.reasoning === undefined || structured.reasoning.efforts.length === 0
          ? []
          : [`reasoning efforts: ${structured.reasoning.efforts.map((effort) => effort.id).join(', ')}`
            + (structured.reasoning.default_effort === undefined ? '' : ` (default ${structured.reasoning.default_effort})`)]),
        ...(structured.description === undefined ? [] : [structured.description]),
      ]
      return textResult(lines.join('\n'), structured)
    },
  }

  const execute: McpTool = {
    name: 'dsh_execute',
    description: 'Run a coding task in a DeepSeek Harness Session and wait up to timeout_ms. For long work prefer dsh_submit_task then dsh_wait_tasks. If this returns status "running", the task continues in the background: keep its task_id and poll.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', description: 'The task, written for a coding agent' },
        cwd: { type: 'string', description: 'Working directory for the Session; defaults to the configured directory' },
        provider: { type: 'string' },
        model: { type: 'string' },
        reasoning_effort: { type: 'string' },
        agent_preset: { type: 'string' },
        permission_preset: { type: 'string', description: 'Named harness permission preset for this Session' },
        approval: { type: 'string', enum: ['never', 'ask'], description: 'Approval policy; defaults to the server setting' },
        session_id: { type: 'string', description: 'Continue this Session instead of creating one' },
        title: { type: 'string', description: 'Session title shown in the DSH GUI' },
        timeout_ms: { type: 'integer', minimum: 1000, maximum: 600000, description: 'Ceiling for this call, not for the task' },
      },
    },
    async call(args, context): Promise<McpToolResult> {
      const request = taskRequest(args)
      const timeoutMs = optionalInteger(args, 'timeout_ms', {
        min: 1000,
        max: 600_000,
        fallback: options.executeTimeoutMs,
      })
      const outcome = await manager.execute(request, timeoutMs)
      if (outcome.timedOut || !isTerminal(outcome.task.status)) {
        return textResult(
          `Task ${outcome.task.task_id} is still running (Session ${outcome.task.session_id}). `
          + 'It did not fail: keep the task_id, then call dsh_wait_tasks or dsh_get_status.',
          outcome.task,
        )
      }
      const text = await resultText(outcome.task, maxChars)
      return textResult(text, outcome.task)
    },
  }

  const submit: McpTool = {
    name: 'dsh_submit_task',
    description: 'Start a coding task in DeepSeek Harness and return a task_id immediately. Use dsh_wait_tasks, then dsh_get_result.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['prompt'],
      properties: {
        prompt: { type: 'string' },
        cwd: { type: 'string' },
        provider: { type: 'string' },
        model: { type: 'string' },
        reasoning_effort: { type: 'string' },
        agent_preset: { type: 'string' },
        permission_preset: { type: 'string' },
        approval: { type: 'string', enum: ['never', 'ask'] },
        session_id: { type: 'string' },
        title: { type: 'string' },
      },
    },
    async call(args): Promise<McpToolResult> {
      const task = manager.submit(taskRequest(args))
      return textResult(
        `Task ${task.task_id} is ${task.status} (Session ${task.session_id || 'pending'}). `
        + 'Use dsh_wait_tasks then dsh_get_result.',
        { task_id: task.task_id, status: task.status, session_id: task.session_id },
      )
    },
  }

  const getStatus: McpTool = {
    name: 'dsh_get_status',
    description: 'Status and progress of one or more tasks created by this server.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        task_id: { type: 'string' },
        task_ids: { type: 'array', maxItems: 20, items: { type: 'string' } },
      },
    },
    async call(args): Promise<McpToolResult> {
      const ids = statusIds(args)
      const tasks = await manager.statusMany(ids)
      const text = tasks.map(describeTask).join('\n')
      return textResult(text, { tasks })
    },
  }

  const getResult: McpTool = {
    name: 'dsh_get_result',
    description: 'Final answer of a finished task, with cursor-paged transcript. Use dsh_wait_tasks first when the task is still running.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['task_id'],
      properties: {
        task_id: { type: 'string' },
        cursor: { type: 'integer', minimum: 0, description: 'Exclusive transcript cursor from a previous page' },
        max_chars: { type: 'integer', minimum: 1000, maximum: 1048576 },
        include_transcript: { type: 'boolean', default: false },
      },
    },
    async call(args): Promise<McpToolResult> {
      const taskId = requiredString(args, 'task_id', 200)
      const cursor = args.cursor === undefined ? undefined : optionalInteger(args, 'cursor', {
        min: 0,
        max: 2_147_483_647,
        fallback: 0,
      })
      const maxCharsRequested = optionalInteger(args, 'max_chars', {
        min: 1000,
        max: 1_048_576,
        fallback: maxChars,
      })
      const budget = Math.min(maxChars, maxCharsRequested)
      const includeTranscript = optionalBoolean(args, 'include_transcript', false)
      const page = manager.result(taskId, cursor, includeTranscript ? 100 : 0)
      const task = page.task
      if (!isTerminal(task.status)) {
        return errorResult(
          `Task ${taskId} is ${task.status}, so there is no final answer yet. `
          + 'Call dsh_wait_tasks, then dsh_get_result again.',
          { task_id: taskId, status: task.status },
        )
      }
      const answer = await resultText(task, budget)
      return textResult(answer, {
        ...task,
        ...(includeTranscript
          ? { transcript: page.transcript, transcript_cursor: page.next_cursor, transcript_truncated: page.truncated }
          : {}),
      })
    },
  }

  const waitTasks: McpTool = {
    name: 'dsh_wait_tasks',
    description: 'Wait up to timeout_ms for tasks to finish or change. Returns timed_out=true instead of hanging; call again to keep waiting.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['task_ids'],
      properties: {
        task_ids: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'string' } },
        timeout_ms: { type: 'integer', minimum: 1000, maximum: 240000, default: 30000 },
        until: { type: 'string', enum: ['terminal', 'any_change'], default: 'terminal' },
        include_results: { type: 'boolean', default: false },
      },
    },
    async call(args): Promise<McpToolResult> {
      const ids = optionalStringList(args, 'task_ids', { max: 20, fallback: [] })
      if (ids.length === 0) throw new ToolInputError('"task_ids" must name at least one task')
      const timeoutMs = optionalInteger(args, 'timeout_ms', {
        min: 1000,
        max: 240_000,
        fallback: options.waitTimeoutMs,
      })
      const until = args.until === 'any_change' ? 'any_change' : 'terminal'
      const includeResults = optionalBoolean(args, 'include_results', false)
      const outcome = await manager.wait(ids, timeoutMs, until)
      const lines = outcome.tasks.map(describeTask)
      if (outcome.timedOut) lines.push('timed_out: true — call dsh_wait_tasks again to keep waiting')
      const tasks = await Promise.all(outcome.tasks.map(async (task) => {
        if (!includeResults || !isTerminal(task.status)) return task
        return { ...task, result: await resultText(task, maxChars) }
      }))
      return textResult(lines.join('\n'), { timed_out: outcome.timedOut, tasks })
    },
  }

  const listTasks: McpTool = {
    name: 'dsh_list_tasks',
    description: 'List tasks created through this MCP server, newest first.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        status: {
          type: 'string',
          enum: ['queued', 'running', 'needs_input', 'completed', 'failed', 'cancelled'],
        },
        cwd: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
        offset: { type: 'integer', minimum: 0, default: 0 },
      },
    },
    async call(args): Promise<McpToolResult> {
      const status = optionalString(args, 'status', 40)
      const cwd = optionalString(args, 'cwd', 2048)
      const limit = optionalInteger(args, 'limit', { min: 1, max: 100, fallback: 20 })
      const offset = optionalInteger(args, 'offset', { min: 0, max: 2_147_483_647, fallback: 0 })
      const page = manager.list({ status, cwd, limit, offset })
      const text = page.tasks.length === 0
        ? 'No tasks.'
        : page.tasks.map((task) => `${task.task_id}  ${task.status.padEnd(11)}  ${task.title}`).join('\n')
      return textResult(text, { total: page.total, tasks: page.tasks })
    },
  }

  const cancelTask: McpTool = {
    name: 'dsh_cancel_task',
    description: 'Cancel a running task. Idempotent: a finished task keeps its terminal status.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['task_id'],
      properties: {
        task_id: { type: 'string' },
        reason: { type: 'string' },
      },
    },
    async call(args): Promise<McpToolResult> {
      const taskId = requiredString(args, 'task_id', 200)
      const reason = optionalString(args, 'reason', 500) ?? 'cancelled by the caller'
      const task = await manager.cancel(taskId, reason)
      return textResult(
        `Task ${task.task_id} is ${task.status}.`,
        task,
      )
    },
  }

  const cleanupTask: McpTool = {
    name: 'dsh_cleanup',
    description: 'Clean up the chats, worktrees, and local branches MCP tasks created. Archives the chat (restorable), removes its worktree, and deletes the branch only when it holds no unmerged commits. Select task_ids, session_ids, or all=true.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        task_ids: { type: 'array', maxItems: 50, items: { type: 'string' }, description: 'Tasks whose chat, worktree, and branch should be cleaned' },
        session_ids: { type: 'array', maxItems: 50, items: { type: 'string' }, description: 'Sessions this server created, when the task id is not at hand' },
        all: { type: 'boolean', default: false, description: 'Clean every finished MCP chat that was not cleaned yet' },
        dry_run: { type: 'boolean', default: false, description: 'Report what would be cleaned without changing anything' },
        archive_session: { type: 'boolean', default: true, description: 'Archive the chat; DSH keeps it restorable' },
        remove_worktree: { type: 'boolean', default: true, description: 'Remove the checkout the chat owns' },
        delete_branch: { type: 'boolean', default: true, description: 'Delete the local branch when it holds no unmerged commits' },
        force: { type: 'boolean', default: false, description: 'Allow cleaning a chat whose task has not settled, and a checkout with uncommitted work' },
      },
    },
    async call(args): Promise<McpToolResult> {
      if (options.cleanup === undefined) {
        throw new ToolInputError('cleanup is not available in this build')
      }
      const taskIds = optionalStringList(args, 'task_ids', { max: 50, fallback: [] })
      const sessionIds = optionalStringList(args, 'session_ids', { max: 50, fallback: [] })
      const all = optionalBoolean(args, 'all', false)
      if (!all && taskIds.length === 0 && sessionIds.length === 0) {
        throw new ToolInputError('Pass "task_ids", "session_ids", or "all": true')
      }
      const request: McpCleanupRequest = {
        ...(taskIds.length === 0 ? {} : { taskIds }),
        ...(sessionIds.length === 0 ? {} : { sessionIds }),
        ...(all ? { all: true } : {}),
        dryRun: optionalBoolean(args, 'dry_run', false),
        archiveSession: optionalBoolean(args, 'archive_session', true),
        removeWorktree: optionalBoolean(args, 'remove_worktree', true),
        deleteBranch: optionalBoolean(args, 'delete_branch', true),
        force: optionalBoolean(args, 'force', false),
      }
      const report = await options.cleanup.run(request)
      return textResult(describeCleanup(report), report)
    },
  }

  return [
    listModels,
    getModelInfo,
    execute,
    submit,
    getStatus,
    getResult,
    waitTasks,
    listTasks,
    cancelTask,
    cleanupTask,
  ]
}

/** Read the shared task arguments from one tool call. */
function taskRequest(args: Record<string, unknown>): McpTaskRequest {
  const approvalText = optionalString(args, 'approval', 10)
  let approval: 'never' | 'ask' | undefined
  if (approvalText === undefined) {
    approval = undefined
  } else if (approvalText === 'never' || approvalText === 'ask') {
    approval = approvalText
  } else {
    throw new ToolInputError('"approval" must be "never" or "ask"')
  }
  const provider = optionalString(args, 'provider', 200)
  const model = optionalString(args, 'model', 200)
  if ((provider === undefined) !== (model === undefined)) {
    throw new ToolInputError('Pass both "provider" and "model", or neither to run the configured default route')
  }
  return {
    prompt: requiredString(args, 'prompt', 100_000),
    cwd: optionalString(args, 'cwd', 2048),
    provider,
    model,
    reasoningEffort: optionalString(args, 'reasoning_effort', 100),
    agentPreset: optionalString(args, 'agent_preset', 200),
    permissionPreset: optionalString(args, 'permission_preset', 200),
    ...(approval === undefined ? {} : { approval }),
    sessionId: optionalString(args, 'session_id', 200),
    title: optionalString(args, 'title', 120),
  }
}

/** Read one or many task ids. */
function statusIds(args: Record<string, unknown>): string[] {
  const single = optionalString(args, 'task_id', 200)
  if (single !== undefined) return [single]
  const many = optionalStringList(args, 'task_ids', { max: 20, fallback: [] })
  if (many.length > 0) return many
  throw new ToolInputError('Pass "task_id" or "task_ids"')
}

/** The answer text of one terminal task, bounded. */
function resultText(task: McpTaskView, maxChars: number): string {
  const answer = task.final_text ?? task.last_text ?? ''
  if (answer.trim().length === 0) {
    return task.status === 'completed'
      ? '(the task finished without a text answer)'
      : `Task ${task.task_id} ended: ${task.status}${task.error === undefined ? '' : ` — ${task.error}`}`
  }
  const cut = bounded(answer, maxChars)
  return cut.truncated
    ? `${cut.text}\n\n[truncated at ${maxChars} characters; call dsh_get_result with include_transcript=true for details]`
    : cut.text
}

/** One compact status line plus its pending input. */
function describeTask(task: McpTaskView): string {
  const parts = [
    `${task.task_id}  ${task.status}`,
    `session ${task.session_id || '-'}`,
    `${task.tool_calls} tool calls`,
    `${task.assistant_messages} answers`,
  ]
  if (task.changed_files.length > 0) parts.push(`${task.changed_files.length} files changed`)
  if (task.pending_input.length > 0) parts.push(`waiting for ${task.pending_input.join(', ')} in the DSH app`)
  if (task.error !== undefined) parts.push(`error: ${task.error}`)
  return parts.join(' · ')
}

/** The answer of one cleanup selection: one line per chat plus a summary. */
function describeCleanup(report: McpCleanupReport): string {
  const lines = report.items.map((item) => {
    const parts = [`session ${item.session_id}`]
    if (item.title !== undefined && item.title.length > 0) parts.push(item.title)
    if (item.skipped !== undefined) {
      parts.push(`skipped: ${item.skipped}`)
    } else {
      parts.push(item.archived ? 'archived' : 'not archived')
      if (item.worktree_removed > 0) parts.push(`${item.worktree_removed} worktree(s) removed`)
      if (item.branches_deleted.length > 0) parts.push(`branches deleted: ${item.branches_deleted.join(', ')}`)
      for (const kept of item.kept) {
        parts.push(`kept ${kept.branch === undefined ? 'a branch' : kept.branch}: ${kept.reason}`)
      }
    }
    if (item.error !== undefined) parts.push(`error: ${item.error}`)
    return parts.join(' · ')
  })
  const summary = report.dry_run
    ? `dry run: ${report.skipped} chat(s) would be cleaned`
    : `cleaned ${report.cleaned}, skipped ${report.skipped}, failed ${report.failed}`
  return [...lines, summary].join('\n')
}

/** Whether one unknown value is a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** The message of an unknown thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
