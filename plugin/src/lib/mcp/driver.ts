/**
 * The adapter between the MCP task runner and the harness Host services.
 *
 * The runner never imports a Harness package: it talks to this interface, so
 * task logic is testable with a fake and the real adapter is the only place
 * that knows the exact `sessionController` shape (which is feature-detected,
 * because a profile may compose a build that lacks an optional method).
 */
import type {
  AgentsService,
  ApprovalService,
  DshContext,
  Logger,
  PermissionPresetsService,
  SessionLike,
  SessionsService,
} from '../../host/dsh.ts'
import type {
  McpCatalogFailure,
  McpCatalogGroup,
  McpCatalogModel,
  McpCatalogView,
  McpModelRef,
} from '../../shared/protocol.ts'
import type { ChangeSummary, SessionEvent } from '../turn-report.ts'
import { readModelCatalogFrom } from '../model-catalog.ts'
import type { ModelCatalogController } from '../model-catalog.ts'

/** One provider/model route plus its reasoning effort. */
export type McpModelSelection = McpModelRef

/** The Host model catalog, narrowed to what the tools publish. */
export type McpModelCatalog = McpCatalogView

/** One passive Session state snapshot. */
export interface McpSessionState {
  running: boolean
  active: boolean
  cursor: number
  pendingInput: string[]
}

/** One `wait` settlement. */
export interface McpWaitOutcome {
  reason: 'idle' | 'input-required' | 'timeout'
  cursor: number
  pendingInput: string[]
  records: SessionEvent[]
}

/** What creating a Session answers with. */
export interface McpCreatedSession {
  sessionId: string
  agentPreset?: string
}

/** A model detail block, as `llm.resolveModelInfo` returns it. */
export type McpModelInfo = Record<string, unknown>

/** Everything the task runner asks of the harness. */
export interface McpSessionDriver {
  /** The deployment's model catalog. */
  modelCatalog(): Promise<McpModelCatalog>
  /** Exact-route metadata for one provider/model. */
  resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<McpModelInfo>
  /** Create (or reuse a blank) Session. */
  createSession(request: { cwd?: string; agentPreset?: string; sessionId?: string }): Promise<McpCreatedSession>
  /** Record the Session's model selection. */
  selectModel(request: McpModelSelection & { sessionId: string }): Promise<void>
  /** Apply a named permission preset when the composition mounts presets. */
  setPreset(sessionId: string, preset: string): Promise<void>
  /** Apply the Session's approval policy. */
  setApproval(sessionId: string, policy: 'never' | 'ask'): Promise<void>
  /** Give the Session a title the GUI shows. */
  rename(sessionId: string, title: string): Promise<void>
  /** Queue one user prompt; resolves on acceptance, not completion. */
  prompt(request: { requestId: string; sessionId: string; text: string; signal: AbortSignal }): Promise<void>
  /** Read the passive state. */
  state(sessionId: string, signal?: AbortSignal): Promise<McpSessionState>
  /** Wait for a stopping state, bounded by `timeoutMs`. */
  wait(sessionId: string, afterSeq: number, timeoutMs: number, signal?: AbortSignal): Promise<McpWaitOutcome>
  /** Cancel the active turn. */
  cancel(sessionId: string): Promise<void>
  /** The changed-file summary for a committed cursor, when the service is mounted. */
  summary(sessionId: string, seq: number | undefined): ChangeSummary | undefined
  /** The default task directory. */
  defaultCwd(): string
  /** The IANA zone stamped on prompts. */
  clientTimeZone(): string
}

/** The `sessionController` surface the driver calls, feature-detected. */
interface SessionControllerLike {
  create?(request: Record<string, unknown>): Promise<{ sessionId?: unknown; agentPreset?: unknown }>
  selectModel?(request: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>
  prompt?(request: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>
  state?(request: { sessionId: string }, signal?: AbortSignal): Promise<Record<string, unknown>>
  wait?(request: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown>>
  cancel?(request: { sessionId: string }): unknown
  rename?(request: { sessionId: string; title: string }): unknown
  modelCatalog?(): Promise<Record<string, unknown>>
}

/** The `llm` surface the driver reads. */
interface LlmLike {
  resolveModelInfo?(provider: string, model: string, signal?: AbortSignal): Promise<Record<string, unknown>>
}

/** The `workingDirectory` surface the driver reads. */
interface WorkingDirectoryLike {
  defaultDirectory?: string
}

/** The `workspaceChanges` surface the driver reads. */
interface WorkspaceChangesLike {
  summary(sessionId: string, seq: number | undefined): ChangeSummary | undefined
}

/**
 * Build the real driver over the mounted Host services.
 *
 * @param ctx harness plugin context.
 * @param options logger used for lost optional services, and the configured cwd.
 * @returns the driver, or `undefined` when this composition has no session control.
 */
export function createDshDriver(
  ctx: DshContext,
  options: { logger: Logger; defaultCwd: string },
): McpSessionDriver | undefined {
  const controller = ctx.get<SessionControllerLike>('sessionController')
  if (controller === undefined) return undefined
  if (typeof controller.create !== 'function' || typeof controller.prompt !== 'function') return undefined

  const sessionControl: SessionControllerLike = controller
  const modelController = ctx.get<ModelCatalogController>('modelController')
  const llm = ctx.get<LlmLike>('llm')
  const sessions = ctx.get<SessionsService>('sessions')
  const agents = ctx.get<AgentsService>('agents')
  const approval = ctx.get<ApprovalService>('approval')
  const presets = ctx.get<PermissionPresetsService>('permissionPresets')
  const changes = ctx.get<WorkspaceChangesLike>('workspaceChanges')
  const workingDirectory = ctx.get<WorkingDirectoryLike>('workingDirectory')
  const clientTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone

  const defaultCwd = (): string => {
    if (options.defaultCwd.length > 0) return options.defaultCwd
    const directory = workingDirectory?.defaultDirectory
    return typeof directory === 'string' && directory.length > 0 ? directory : process.cwd()
  }

  return {
    async modelCatalog(): Promise<McpModelCatalog> {
      if (typeof modelController?.catalog !== 'function' && typeof sessionControl.modelCatalog !== 'function') {
        return { groups: [], failures: [] }
      }
      const raw = await readModelCatalogFrom<Record<string, unknown>>(modelController, sessionControl)
      return normalizeCatalog(raw)
    },

    async resolveModelInfo(provider, model, signal) {
      if (typeof llm?.resolveModelInfo !== 'function') return {}
      return await llm.resolveModelInfo(provider, model, signal)
    },

    async createSession(request) {
      const payload: Record<string, unknown> = {}
      if (request.cwd !== undefined) payload.cwd = request.cwd
      if (request.agentPreset !== undefined) payload.agentPreset = request.agentPreset
      if (request.sessionId !== undefined) payload.sessionId = request.sessionId
      const created = await sessionControl.create!(payload)
      const sessionId = typeof created?.sessionId === 'string' ? created.sessionId : ''
      if (sessionId.length === 0) throw new Error('the harness created no Session')
      return {
        sessionId,
        ...(typeof created.agentPreset === 'string' ? { agentPreset: created.agentPreset } : {}),
      }
    },

    async selectModel(request) {
      if (typeof sessionControl.selectModel !== 'function') {
        options.logger.warn('mcp: sessionController.selectModel is absent; the task runs the Session default model')
        return
      }
      const payload: Record<string, unknown> = {
        sessionId: request.sessionId,
        provider: request.provider,
        model: request.model,
      }
      if (request.reasoningEffort !== undefined) payload.reasoningEffort = request.reasoningEffort
      await sessionControl.selectModel(payload)
    },

    async setPreset(sessionId, preset) {
      const session = sessions?.get?.(sessionId) as SessionLike | undefined
      if (session === undefined || presets === undefined || typeof presets.set !== 'function') {
        options.logger.info('mcp: no permission preset was applied; the Session keeps the profile policy')
        return
      }
      await presets.set(session, preset)
    },

    async setApproval(sessionId, policy) {
      const agent = agents?.get?.(sessionId)
      if (agent === undefined || approval === undefined || typeof approval.setPolicy !== 'function') {
        options.logger.info('mcp: no approval policy was applied; the Session keeps the profile policy')
        return
      }
      approval.setPolicy(agent, policy)
    },

    async rename(sessionId, title) {
      if (typeof sessionControl.rename !== 'function') return
      await sessionControl.rename({ sessionId, title })
    },

    async prompt(request) {
      // The Host dereferences the cancellation signal on entry
      // (`signal.throwIfAborted()`), so this call must always carry one: an
      // omitted signal fails the task with a TypeError before the prompt is
      // ever admitted.
      await sessionControl.prompt!({
        requestId: request.requestId,
        sessionId: request.sessionId,
        mode: 'queue',
        content: [{ type: 'text', text: request.text }],
        clientTimeZone: clientTimeZone(),
      }, request.signal)
    },

    async state(sessionId, signal) {
      if (typeof sessionControl.state !== 'function') return { running: false, active: false, cursor: 0, pendingInput: [] }
      const raw = await sessionControl.state({ sessionId }, signal)
      return {
        running: raw?.running === true,
        active: raw?.active === true,
        cursor: typeof raw?.cursor === 'number' ? raw.cursor : 0,
        pendingInput: stringList(raw?.pendingInput),
      }
    },

    async wait(sessionId, afterSeq, timeoutMs, signal) {
      if (typeof sessionControl.wait !== 'function') {
        throw new Error('this harness build cannot wait for a Session turn')
      }
      const raw = await sessionControl.wait({
        sessionId,
        timeoutMs,
        afterSeq,
        maxMessages: 50,
      }, signal)
      const state = raw?.state as Record<string, unknown> | undefined
      const output = raw?.output as { records?: unknown } | undefined
      const reason = raw?.reason === 'idle' || raw?.reason === 'input-required'
        ? raw.reason
        : 'timeout'
      return {
        reason,
        cursor: typeof state?.cursor === 'number' ? state.cursor : afterSeq,
        pendingInput: stringList(state?.pendingInput),
        records: Array.isArray(output?.records) ? output.records as SessionEvent[] : [],
      }
    },

    async cancel(sessionId) {
      if (typeof sessionControl.cancel !== 'function') return
      await sessionControl.cancel({ sessionId })
    },

    summary(sessionId, seq) {
      if (typeof changes?.summary !== 'function') return undefined
      return changes.summary(sessionId, seq)
    },

    defaultCwd,

    clientTimeZone,
  }
}

/** Narrow one raw catalog object into the published shape. */
function normalizeCatalog(raw: Record<string, unknown> | undefined): McpModelCatalog {
  const groups: McpCatalogGroup[] = []
  if (Array.isArray(raw?.groups)) {
    for (const group of raw.groups) {
      if (!isRecord(group) || typeof group.id !== 'string') continue
      const models: McpCatalogModel[] = []
      if (Array.isArray(group.models)) {
        for (const model of group.models) {
          if (!isRecord(model) || typeof model.id !== 'string') continue
          models.push({
            id: model.id,
            name: typeof model.name === 'string' ? model.name : model.id,
            ...(typeof model.description === 'string' ? { description: model.description } : {}),
            ...(isRecord(model.reasoning) ? { reasoning: normalizeReasoning(model.reasoning) } : {}),
            ...(model.badge === undefined ? {} : { badge: model.badge }),
          })
        }
      }
      groups.push({ id: group.id, name: typeof group.name === 'string' ? group.name : group.id, models })
    }
  }
  const failures: McpCatalogFailure[] = []
  if (Array.isArray(raw?.failures)) {
    for (const failure of raw.failures) {
      if (!isRecord(failure) || typeof failure.id !== 'string') continue
      failures.push({
        id: failure.id,
        name: typeof failure.name === 'string' ? failure.name : failure.id,
        message: typeof failure.message === 'string' ? failure.message : 'model discovery failed',
      })
    }
  }
  const selection = isRecord(raw?.default) ? normalizeSelection(raw.default) : undefined
  return {
    ...(selection === undefined ? {} : { default: selection }),
    groups,
    failures,
  }
}

/** Narrow one reasoning block. */
function normalizeReasoning(raw: Record<string, unknown>): { efforts: Array<{ id: string; name: string; description?: string }>; defaultEffort?: string } {
  const efforts: Array<{ id: string; name: string; description?: string }> = []
  if (Array.isArray(raw.efforts)) {
    for (const effort of raw.efforts) {
      if (!isRecord(effort) || typeof effort.id !== 'string') continue
      efforts.push({
        id: effort.id,
        name: typeof effort.name === 'string' ? effort.name : effort.id,
        ...(typeof effort.description === 'string' ? { description: effort.description } : {}),
      })
    }
  }
  return {
    efforts,
    ...(typeof raw.defaultEffort === 'string' ? { defaultEffort: raw.defaultEffort } : {}),
  }
}

/** Narrow one model selection. */
function normalizeSelection(raw: Record<string, unknown>): McpModelSelection | undefined {
  if (typeof raw.provider !== 'string' || typeof raw.model !== 'string') return undefined
  return {
    provider: raw.provider,
    model: raw.model,
    ...(typeof raw.reasoningEffort === 'string' ? { reasoningEffort: raw.reasoningEffort } : {}),
  }
}

/** Read a string list from an unknown value. */
function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

/** Whether one unknown value is a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
