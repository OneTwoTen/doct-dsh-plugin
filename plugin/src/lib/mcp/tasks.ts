/**
 * The MCP task registry and runner.
 *
 * One task is one DSH Session: the runner creates it, prompts it, and pumps
 * `wait` until the turn settles, so the user can watch the same Session in the
 * GUI. The registry is in-memory (P0); tasks survive only while the plugin is
 * mounted, while their Sessions stay in the harness history either way.
 */
import type { ChangeSummary, SessionEvent } from '../turn-report.ts'
import { assistantText, isAppendEvent } from '../turn-report.ts'
import type { McpModelSelection, McpSessionDriver } from './driver.ts'
import type { McpSessionRegistry } from './sessions.ts'
import type { Logger } from '../../host/dsh.ts'

/** Every state a task may be in. */
export type McpTaskStatus =
  | 'queued'
  | 'running'
  | 'needs_input'
  | 'completed'
  | 'failed'
  | 'cancelled'

/** One line of a task's transcript digest. */
export interface McpTranscriptEntry {
  seq: number
  type: string
  at: number
  summary: string
}

/** One file a task changed. */
export interface McpChangedFile {
  path: string
  added?: number
  removed?: number
}

/** What a caller asks the registry to run. */
export interface McpTaskRequest {
  prompt: string
  cwd?: string
  provider?: string
  model?: string
  reasoningEffort?: string
  agentPreset?: string
  permissionPreset?: string
  approval?: 'never' | 'ask'
  /** Reuse this Session id (continue a task's conversation). */
  sessionId?: string
  title?: string
}

/** One task as the registry holds it. */
export interface McpTask {
  id: string
  sessionId: string
  status: McpTaskStatus
  title: string
  /** The caller's prompt exactly as submitted; this is what the Session receives. */
  prompt: string
  promptPreview: string
  cwd: string
  provider?: string
  model?: string
  reasoningEffort?: string
  permissionPreset?: string
  agentPreset?: string
  approval: 'never' | 'ask'
  createdAt: number
  updatedAt: number
  finishedAt?: number
  reason?: string
  finalText: string
  lastText: string
  transcript: McpTranscriptEntry[]
  cursor: number
  changesSeq?: number
  toolCalls: number
  assistantMessages: number
  changedFiles: McpChangedFile[]
  pendingInput: string[]
  error?: string
  /** The Session id the caller asked for, before creation resolved it. */
  requestedSessionId?: string
}

/** A serializable task snapshot the tools publish. */
export interface McpTaskView {
  task_id: string
  status: McpTaskStatus
  session_id: string
  title: string
  cwd: string
  provider?: string
  model?: string
  reasoning_effort?: string
  permission_preset?: string
  agent_preset?: string
  approval: 'never' | 'ask'
  created_at: number
  updated_at: number
  finished_at?: number
  reason?: string
  final_text?: string
  last_text?: string
  cursor: number
  tool_calls: number
  assistant_messages: number
  changed_files: McpChangedFile[]
  pending_input: string[]
  error?: string
  live?: { running: boolean; active: boolean; cursor: number; pending_input: string[] }
}

/** What `result` answers with. */
export interface McpTaskResultView {
  task: McpTaskView
  transcript: McpTranscriptEntry[]
  next_cursor?: number
  truncated: boolean
}

/** Everything the registry needs. */
export interface McpTaskManagerOptions {
  driver: McpSessionDriver
  logger: Logger
  maxConcurrent: number
  maxTasks: number
  taskTtlHours: number
  defaultApproval: 'never' | 'ask'
  executeTimeoutMs: number
  waitTimeoutMs: number
  /** Route new Sessions run when the caller names none; absent keeps the Session default. */
  defaultModel?: McpModelSelection
  /** Durable record of the Sessions this server created, so cleanup survives a restart. */
  history?: McpSessionRegistry
  /** Called after a task settles, so automatic cleanup can run without waiting for its own tick. */
  onTaskFinished?: () => void
  /**
   * Called once for each Session this server creates, before its first prompt.
   *
   * Letting the Git feature know about the new Session here means the first
   * message is decided with that Session's policy already recorded, instead of
   * racing the checkout creation it would otherwise start.
   */
  onSessionCreated?: (sessionId: string) => void | Promise<void>
  now?: () => number
  newId?: () => string
  /** Pause used between `needs_input` polls; injected so tests stay instant. */
  sleep?: (ms: number) => Promise<void>
}

/** How long one `wait` slice is before the pump rechecks its own signal. */
const WAIT_SLICE_MS = 15_000

/** How many transcript lines one task keeps. */
const TRANSCRIPT_LIMIT = 200

/** The in-memory task registry plus its runner. */
export class McpTaskManager {
  readonly #driver: McpSessionDriver
  readonly #logger: Logger
  readonly #maxConcurrent: number
  readonly #maxTasks: number
  readonly #taskTtlMs: number
  readonly #defaultApproval: 'never' | 'ask'
  readonly #executeTimeoutMs: number
  readonly #waitTimeoutMs: number
  readonly #now: () => number
  readonly #newId: () => string
  readonly #sleep: (ms: number) => Promise<void>
  readonly #history: McpSessionRegistry | undefined
  readonly #onTaskFinished: (() => void) | undefined
  readonly #onSessionCreated: ((sessionId: string) => void | Promise<void>) | undefined
  /** Configured default route, adopted live when the card saves an edit. */
  #defaultModel: McpModelSelection | undefined

  readonly #tasks = new Map<string, McpTask>()
  /** Insertion order, so two tasks created in one millisecond still sort newest-first. */
  readonly #sequence = new Map<string, number>()
  #nextSequence = 0
  readonly #queue: string[] = []
  readonly #active = new Map<string, AbortController>()
  /** sessionId -> task id, for events and for busy checks. */
  readonly #bySession = new Map<string, string>()
  readonly #waiters: Array<() => void> = []
  #disposed = false

  constructor(options: McpTaskManagerOptions) {
    this.#driver = options.driver
    this.#logger = options.logger
    this.#maxConcurrent = Math.max(1, options.maxConcurrent)
    this.#maxTasks = Math.max(1, options.maxTasks)
    this.#taskTtlMs = Math.max(1, options.taskTtlHours) * 3_600_000
    this.#defaultApproval = options.defaultApproval
    this.#executeTimeoutMs = Math.max(1000, options.executeTimeoutMs)
    this.#waitTimeoutMs = Math.max(1000, options.waitTimeoutMs)
    this.#now = options.now ?? Date.now
    this.#newId = options.newId ?? defaultId
    this.#sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms).unref?.()))
    this.#history = options.history
    this.#onTaskFinished = options.onTaskFinished
    this.#onSessionCreated = options.onSessionCreated
    this.#defaultModel = usableSelection(options.defaultModel)
  }

  /** The configured default route, or `undefined` when tasks keep the Session default. */
  get defaultModel(): McpModelSelection | undefined {
    return this.#defaultModel === undefined ? undefined : { ...this.#defaultModel }
  }

  /**
   * Adopt a settings edit without waiting for the plugin row to remount.
   * @param selection the new default route; an incomplete pair means "no default".
   */
  setDefaultModel(selection: McpModelSelection | undefined): void {
    this.#defaultModel = usableSelection(selection)
  }

  /** Default ceiling for one synchronous `execute` call. */
  get executeTimeoutMs(): number {
    return this.#executeTimeoutMs
  }

  /** Default ceiling for one `wait` call. */
  get waitTimeoutMs(): number {
    return this.#waitTimeoutMs
  }

  /** Queue one task and kick the runner. */
  submit(request: McpTaskRequest): McpTaskView {
    this.#assertOpen()
    const prompt = request.prompt.trim()
    if (prompt.length === 0) throw new Error('"prompt" must not be blank')
    if (request.sessionId !== undefined) {
      const busy = this.#bySession.get(request.sessionId)
      const owner = busy === undefined ? undefined : this.#tasks.get(busy)
      if (owner !== undefined && !isTerminal(owner.status)) {
        throw new Error(`Session ${request.sessionId} is busy with task ${owner.id}`)
      }
    }
    this.#prune()
    const now = this.#now()
    const title = (request.title ?? firstLine(prompt)).slice(0, 120)
    const task: McpTask = {
      id: this.#newId(),
      sessionId: '',
      status: 'queued',
      title,
      prompt,
      promptPreview: prompt.slice(0, 500),
      cwd: request.cwd ?? this.#driver.defaultCwd(),
      ...(request.provider === undefined ? {} : { provider: request.provider }),
      ...(request.model === undefined ? {} : { model: request.model }),
      ...(request.reasoningEffort === undefined ? {} : { reasoningEffort: request.reasoningEffort }),
      ...(request.permissionPreset === undefined ? {} : { permissionPreset: request.permissionPreset }),
      ...(request.agentPreset === undefined ? {} : { agentPreset: request.agentPreset }),
      approval: request.approval ?? this.#defaultApproval,
      createdAt: now,
      updatedAt: now,
      finalText: '',
      lastText: '',
      transcript: [],
      cursor: 0,
      toolCalls: 0,
      assistantMessages: 0,
      changedFiles: [],
      pendingInput: [],
      ...(request.sessionId === undefined ? {} : { requestedSessionId: request.sessionId }),
    }
    this.#tasks.set(task.id, task)
    this.#sequence.set(task.id, this.#nextSequence++)
    this.#queue.push(task.id)
    this.#pump()
    return this.snapshot(task)
  }

  /** Submit and wait: a whole task inside one MCP call. */
  async execute(request: McpTaskRequest, timeoutMs: number): Promise<{ task: McpTaskView; timedOut: boolean }> {
    const task = this.submit(request)
    return await this.waitForTask(task.task_id, timeoutMs)
  }

  /** Wait until one task turns terminal or the deadline passes. */
  async waitForTask(taskId: string, timeoutMs: number): Promise<{ task: McpTaskView; timedOut: boolean }> {
    const deadline = this.#now() + Math.max(0, timeoutMs)
    let view = await this.#requireView(taskId)
    while (!isTerminal(view.status) && this.#now() < deadline) {
      await this.#waitForSignal(deadline)
      view = await this.#requireView(taskId)
    }
    return { task: await this.status(taskId), timedOut: !isTerminal(view.status) }
  }

  /** Wait for several tasks; `until: 'any_change'` returns on the first change. */
  async wait(
    taskIds: readonly string[],
    timeoutMs: number,
    until: 'terminal' | 'any_change',
  ): Promise<{ timedOut: boolean; tasks: McpTaskView[] }> {
    const deadline = this.#now() + Math.max(0, timeoutMs)
    const initial = new Map(taskIds.map((id) => [id, this.#requireSnapshot(id).status]))
    for (;;) {
      const snapshots = taskIds.map((id) => this.#requireSnapshot(id))
      const done = until === 'any_change'
        ? snapshots.some((snapshot) => snapshot.status !== initial.get(snapshot.task_id))
        : snapshots.every((snapshot) => isTerminal(snapshot.status))
      if (done || this.#now() >= deadline) {
        return {
          timedOut: !done,
          tasks: await Promise.all(taskIds.map((id) => this.status(id))),
        }
      }
      await this.#waitForSignal(deadline)
    }
  }

  /** One task's status, with a live read when its Session is still working. */
  async status(taskId: string): Promise<McpTaskView> {
    const task = this.#requireTask(taskId)
    const view = this.snapshot(task)
    if (task.sessionId.length === 0) return view
    if (task.status !== 'running' && task.status !== 'needs_input') return view
    try {
      const live = await this.#driver.state(task.sessionId)
      view.live = {
        running: live.running,
        active: live.active,
        cursor: live.cursor,
        pending_input: live.pendingInput,
      }
    } catch (error) {
      this.#logger.warn('mcp: cannot read Session state: %s', messageOf(error))
    }
    return view
  }

  /** Several statuses in one call. */
  async statusMany(taskIds: readonly string[]): Promise<McpTaskView[]> {
    const views: McpTaskView[] = []
    for (const id of taskIds) views.push(await this.status(id))
    return views
  }

  /** List tasks newest-first, with optional filters. */
  list(filter: { status?: string; cwd?: string; limit: number; offset: number }): { tasks: McpTaskView[]; total: number } {
    const matches = [...this.#tasks.values()]
      .filter((task) => filter.status === undefined || task.status === filter.status)
      .filter((task) => filter.cwd === undefined || task.cwd === filter.cwd)
      .sort((left, right) => (right.createdAt - left.createdAt)
        || ((this.#sequence.get(right.id) ?? 0) - (this.#sequence.get(left.id) ?? 0)))
    return {
      tasks: matches.slice(filter.offset, filter.offset + filter.limit).map((task) => this.snapshot(task)),
      total: matches.length,
    }
  }

  /**
   * A finished task's answer plus one transcript page.
   * @param taskId the task to read.
   * @param cursor exclusive transcript seq; omission starts at the beginning.
   * @param pageSize maximum transcript entries returned.
   */
  result(taskId: string, cursor: number | undefined, pageSize: number): McpTaskResultView {
    const task = this.#requireTask(taskId)
    const after = cursor ?? 0
    const entries = task.transcript.filter((entry) => entry.seq > after).slice(0, pageSize)
    const last = entries.length > 0 ? entries[entries.length - 1]?.seq : undefined
    const remaining = task.transcript.some((entry) => entry.seq > (last ?? after))
    return {
      task: this.snapshot(task),
      transcript: entries,
      ...(remaining && last !== undefined ? { next_cursor: last } : {}),
      truncated: remaining,
    }
  }

  /** Cancel one task; idempotent. */
  async cancel(taskId: string, reason = 'cancelled by the caller'): Promise<McpTaskView> {
    const task = this.#requireTask(taskId)
    if (isTerminal(task.status)) return this.snapshot(task)
    const queuedAt = this.#queue.indexOf(taskId)
    if (queuedAt >= 0) this.#queue.splice(queuedAt, 1)
    task.status = 'cancelled'
    task.reason = reason
    task.finishedAt = this.#now()
    task.updatedAt = task.finishedAt
    const controller = this.#active.get(taskId)
    controller?.abort()
    if (task.sessionId.length > 0) {
      try {
        await this.#driver.cancel(task.sessionId)
      } catch (error) {
        this.#logger.warn('mcp: cancel failed: %s', messageOf(error))
      }
    }
    await this.#recordFinish(task)
    this.#notify()
    return this.snapshot(task)
  }

  /** Stop every runner and listener; the transport calls this on dispose. */
  dispose(): void {
    this.#disposed = true
    for (const controller of this.#active.values()) {
      try {
        controller.abort()
      } catch {
        // Teardown is best-effort.
      }
    }
    this.#active.clear()
    this.#queue.length = 0
    this.#notify()
  }

  /** Fold one committed Session event into its task's digest. */
  onSessionEvent(sessionId: string, event: SessionEvent | undefined): void {
    if (event === undefined) return
    const taskId = this.#bySession.get(sessionId)
    if (taskId === undefined) return
    const task = this.#tasks.get(taskId)
    if (task === undefined || isTerminal(task.status)) return
    this.#digest(task, event)
  }

  /** Serialize one task for the wire. */
  snapshot(task: McpTask): McpTaskView {
    return {
      task_id: task.id,
      status: task.status,
      session_id: task.sessionId,
      title: task.title,
      cwd: task.cwd,
      ...(task.provider === undefined ? {} : { provider: task.provider }),
      ...(task.model === undefined ? {} : { model: task.model }),
      ...(task.reasoningEffort === undefined ? {} : { reasoning_effort: task.reasoningEffort }),
      ...(task.permissionPreset === undefined ? {} : { permission_preset: task.permissionPreset }),
      ...(task.agentPreset === undefined ? {} : { agent_preset: task.agentPreset }),
      approval: task.approval,
      created_at: task.createdAt,
      updated_at: task.updatedAt,
      ...(task.finishedAt === undefined ? {} : { finished_at: task.finishedAt }),
      ...(task.reason === undefined ? {} : { reason: task.reason }),
      ...(isTerminal(task.status) && task.finalText.length > 0 ? { final_text: task.finalText } : {}),
      last_text: task.lastText,
      cursor: task.cursor,
      tool_calls: task.toolCalls,
      assistant_messages: task.assistantMessages,
      changed_files: task.changedFiles,
      pending_input: task.pendingInput,
      ...(task.error === undefined ? {} : { error: task.error }),
    }
  }

  /** Start queued work while there is capacity. */
  #pump(): void {
    if (this.#disposed) return
    while (this.#active.size < this.#maxConcurrent && this.#queue.length > 0) {
      const taskId = this.#queue.shift()
      if (taskId === undefined) return
      const task = this.#tasks.get(taskId)
      if (task === undefined || isTerminal(task.status)) continue
      const controller = new AbortController()
      this.#active.set(taskId, controller)
      void this.#run(task, controller.signal)
    }
  }

  /** Run one task to a terminal state. */
  async #run(task: McpTask, signal: AbortSignal): Promise<void> {
    task.status = 'running'
    task.updatedAt = this.#now()
    this.#notify()
    try {
      const sessionId = task.requestedSessionId ?? (await this.#driver.createSession({
        cwd: task.cwd,
        ...(task.agentPreset === undefined ? {} : { agentPreset: task.agentPreset }),
      })).sessionId
      task.sessionId = sessionId
      this.#bySession.set(sessionId, task.id)
      if (task.requestedSessionId === undefined) {
        // Only a Session this server created belongs to us; one the caller passed
        // in already has an owner, and cleanup must not archive it later.
        await this.#remember(task)
        // Announce the new Session before its first prompt, so the Git feature
        // decides that message with this Session's folder policy already known.
        await this.#announce(sessionId)
      }
      if (task.provider !== undefined && task.model !== undefined) {
        await this.#driver.selectModel({
          sessionId,
          provider: task.provider,
          model: task.model,
          ...(task.reasoningEffort === undefined ? {} : { reasoningEffort: task.reasoningEffort }),
        })
      } else if (task.requestedSessionId === undefined) {
        // A fresh Session gets the configured default; a continued one keeps
        // whatever model it already runs, so a user's manual switch survives.
        await this.#applyDefaultModel(task, sessionId)
      }
      if (task.permissionPreset !== undefined) {
        await this.#driver.setPreset(sessionId, task.permissionPreset)
      }
      await this.#driver.setApproval(sessionId, task.approval)
      if (task.title.length > 0) {
        await this.#driver.rename(sessionId, task.title)
      }
      const initial = await this.#driver.state(sessionId, signal)
      task.cursor = initial.cursor
      await this.#driver.prompt({
        requestId: task.id,
        sessionId,
        text: task.prompt,
        signal,
      })
      await this.#pumpUntilSettled(task, signal)
      if (signal.aborted) return
      await this.#finish(task, 'completed', 'idle')
    } catch (error) {
      if (signal.aborted) return
      this.#logger.warn('mcp: task %s failed: %s', task.id, messageOf(error))
      await this.#finish(task, 'failed', messageOf(error))
    } finally {
      this.#active.delete(task.id)
      if (task.sessionId.length > 0) this.#bySession.delete(task.sessionId)
      this.#notify()
      this.#pump()
    }
  }

  /**
   * Apply the configured default route to a fresh Session.
   *
   * The default is a convenience, not a request: an unknown route or effort
   * falls back to the Session default with a warning, instead of failing work
   * whose caller never asked for that model.
   *
   * @param task the task that will run.
   * @param sessionId its newly created Session.
   */
  async #applyDefaultModel(task: McpTask, sessionId: string): Promise<void> {
    const wanted = this.#defaultModel
    if (wanted === undefined) return
    const selection: McpModelSelection = { ...wanted }
    try {
      const catalog = await this.#driver.modelCatalog()
      const route = catalog.groups
        .find((group) => group.id === wanted.provider)?.models
        .find((candidate) => candidate.id === wanted.model)
      if (catalog.groups.length > 0 && route === undefined) {
        this.#logger.warn(
          'mcp: the configured default model %s/%s is not in the catalog; the task runs the Session default model',
          wanted.provider,
          wanted.model,
        )
        return
      }
      const efforts = route?.reasoning?.efforts ?? []
      if (selection.reasoningEffort !== undefined && efforts.length > 0
        && !efforts.some((effort) => effort.id === selection.reasoningEffort)) {
        this.#logger.warn(
          'mcp: %s/%s does not offer reasoning effort "%s"; the task runs that model\'s default effort',
          wanted.provider,
          wanted.model,
          selection.reasoningEffort,
        )
        delete selection.reasoningEffort
      }
    } catch (error) {
      // An unreadable catalog is no reason to skip the model: attempting the
      // selection lets the real problem surface in the warning below.
      this.#logger.warn('mcp: cannot read the model catalog to check the default model: %s', messageOf(error))
    }
    try {
      await this.#driver.selectModel({ sessionId, ...selection })
      task.provider = selection.provider
      task.model = selection.model
      task.reasoningEffort = selection.reasoningEffort
      task.updatedAt = this.#now()
      this.#notify()
    } catch (error) {
      this.#logger.warn(
        'mcp: cannot select the configured default model %s/%s (%s); the task runs the Session default model',
        selection.provider,
        selection.model,
        messageOf(error),
      )
    }
  }

  /** Pump `wait` until the turn settles; `needs_input` keeps the task alive. */
  async #pumpUntilSettled(task: McpTask, signal: AbortSignal): Promise<void> {
    for (;;) {
      if (signal.aborted) return
      const wait = await this.#driver.wait(task.sessionId, task.cursor, WAIT_SLICE_MS, signal)
      for (const record of wait.records) this.#digest(task, record)
      if (wait.cursor > task.cursor) task.cursor = wait.cursor
      task.pendingInput = wait.pendingInput
      if (wait.reason === 'idle') return
      if (wait.reason === 'input-required') {
        task.status = 'needs_input'
        task.updatedAt = this.#now()
        this.#notify()
        await this.#sleep(1000)
        continue
      }
      // `timeout` is the normal case: keep pumping without touching the status.
      if (task.status === 'needs_input' && task.pendingInput.length === 0) {
        task.status = 'running'
        task.updatedAt = this.#now()
        this.#notify()
      }
    }
  }

  /** Mark a task terminal and settle its summary. */
  async #finish(task: McpTask, status: 'completed' | 'failed', reason: string): Promise<void> {
    task.status = status
    task.reason = reason
    task.finishedAt = this.#now()
    task.updatedAt = task.finishedAt
    if (status === 'completed') {
      task.finalText = task.finalText.trim().length > 0 ? task.finalText : task.lastText
      this.#refreshChanges(task)
    } else {
      task.error = reason
    }
    // Wake waiters first: the durable record is bookkeeping, not progress.
    this.#notify()
    await this.#recordFinish(task)
  }

  /**
   * Write one Session's creation into the durable record.
   *
   * The record is a convenience for cleanup, never a reason to fail work, so a
   * read-only home logs a warning and the task continues.
   *
   * @param task the task whose Session was just created.
   */
  async #remember(task: McpTask): Promise<void> {
    if (this.#history === undefined || task.sessionId.length === 0) return
    try {
      await this.#history.record({
        sessionId: task.sessionId,
        taskId: task.id,
        title: task.title,
        cwd: task.cwd,
        createdAt: this.#now(),
      })
    } catch (error) {
      this.#logger.warn('mcp: cannot record Session %s for cleanup: %s', task.sessionId, messageOf(error))
    }
  }

  /**
   * Announce one freshly created Session to whoever needs to prepare it.
   *
   * The hook is a convenience for the rest of the bundle (the Git feature
   * records the folder policy of an MCP chat there), so a failing hook logs a
   * warning and the task goes on: the caller's work must not fail because a
   * local preference could not be written.
   *
   * @param sessionId the Session this server just created.
   */
  async #announce(sessionId: string): Promise<void> {
    if (this.#onSessionCreated === undefined) return
    try {
      await this.#onSessionCreated(sessionId)
    } catch (error) {
      this.#logger.warn('mcp: cannot announce the created Session %s: %s', sessionId, messageOf(error))
    }
  }

  /** Write one Session's terminal status into the durable record. */
  async #recordFinish(task: McpTask): Promise<void> {
    if (this.#history === undefined || task.sessionId.length === 0) return
    try {
      await this.#history.finish(task.sessionId, task.status, task.finishedAt ?? this.#now())
    } catch (error) {
      this.#logger.warn('mcp: cannot record the end of Session %s: %s', task.sessionId, messageOf(error))
    }
    try {
      this.#onTaskFinished?.()
    } catch (error) {
      this.#logger.warn('mcp: the task-finished hook failed: %s', messageOf(error))
    }
  }

  /** Read the changed-file summary at the last workspace cursor. */
  #refreshChanges(task: McpTask): void {
    if (task.sessionId.length === 0) return
    try {
      const summary: ChangeSummary | undefined = this.#driver.summary(task.sessionId, task.changesSeq ?? task.cursor)
      if (summary === undefined) return
      task.changedFiles = (summary.files ?? [])
        .map((file) => {
          const path = typeof file.display === 'string' && file.display.length > 0
            ? file.display
            : typeof file.path === 'string' ? file.path : ''
          return {
            path,
            ...(typeof file.added === 'number' ? { added: file.added } : {}),
            ...(typeof file.deleted === 'number' ? { removed: file.deleted } : {}),
          }
        })
        .filter((file) => file.path.length > 0)
    } catch (error) {
      this.#logger.warn('mcp: cannot read the change summary: %s', messageOf(error))
    }
  }

  /** Fold one event into a task's counters and transcript ring. */
  #digest(task: McpTask, event: SessionEvent | undefined): void {
    if (event === undefined || typeof event.type !== 'string') return
    const seq = typeof event.seq === 'number' ? event.seq : 0
    if (seq > 0 && seq <= task.cursor) return
    const at = this.#now()
    if (event.type === 'assistant/message' && isAppendEvent(event)) {
      const text = assistantText(event)
      if (text.length > 0) {
        task.assistantMessages += 1
        task.lastText = text.slice(-2000)
        task.finalText = text
        this.#pushEntry(task, { seq, type: event.type, at, summary: oneLine(text, 200) })
      }
    } else if (event.type === 'tool/call') {
      task.toolCalls += 1
      const name = typeof event.data?.name === 'string' ? event.data.name : 'tool'
      this.#pushEntry(task, { seq, type: event.type, at, summary: oneLine(name, 80) })
    } else if (event.type === 'workspace/changes') {
      task.changesSeq = seq
      this.#pushEntry(task, { seq, type: event.type, at, summary: 'workspace changes' })
    }
    if (seq > task.cursor) task.cursor = seq
    task.updatedAt = at
    this.#notify()
  }

  /** Append to the transcript ring, dropping the oldest entries. */
  #pushEntry(task: McpTask, entry: McpTranscriptEntry): void {
    task.transcript.push(entry)
    if (task.transcript.length > TRANSCRIPT_LIMIT) {
      task.transcript.splice(0, task.transcript.length - TRANSCRIPT_LIMIT)
    }
  }

  /** Drop finished tasks past the TTL or over the count cap. */
  #prune(): void {
    const cutoff = this.#now() - this.#taskTtlMs
    const finished = [...this.#tasks.values()]
      .filter((task) => isTerminal(task.status))
      .sort((left, right) => (left.finishedAt ?? left.updatedAt) - (right.finishedAt ?? right.updatedAt))
    for (const task of finished) {
      const expired = (task.finishedAt ?? task.updatedAt) < cutoff
      const overCap = this.#tasks.size > this.#maxTasks
      if (!expired && !overCap) break
      this.#tasks.delete(task.id)
    }
  }

  /** Wake every waiter and check again. */
  #notify(): void {
    for (const waiter of this.#waiters.splice(0)) {
      try {
        waiter()
      } catch {
        // A waiter owns its own promise; a throw here must not block others.
      }
    }
  }

  /** Wait for the next registry change or the deadline, whichever comes first. */
  async #waitForSignal(deadline: number): Promise<void> {
    const remaining = deadline - this.#now()
    if (remaining <= 0) return
    await new Promise<void>((resolve) => {
      let settled = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish = (): void => {
        if (settled) return
        settled = true
        if (timer !== undefined) clearTimeout(timer)
        const index = this.#waiters.indexOf(finish)
        if (index >= 0) this.#waiters.splice(index, 1)
        resolve()
      }
      this.#waiters.push(finish)
      timer = setTimeout(finish, Math.min(remaining, 5000))
      timer.unref?.()
    })
  }

  /** Throw when the registry was disposed. */
  #assertOpen(): void {
    if (this.#disposed) throw new Error('the MCP server is shutting down')
  }

  /** Read one task or throw a caller-facing error. */
  #requireTask(taskId: string): McpTask {
    const task = this.#tasks.get(taskId)
    if (task === undefined) throw new Error(`Unknown task: ${taskId}`)
    return task
  }

  /** Read one task's snapshot or throw. */
  #requireSnapshot(taskId: string): McpTaskView {
    return this.snapshot(this.#requireTask(taskId))
  }

  /** Read one task's view, async only for the live state. */
  async #requireView(taskId: string): Promise<McpTaskView> {
    return await this.status(taskId)
  }
}

/** Whether a status is terminal. */
export function isTerminal(status: McpTaskStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled'
}

/** The first non-empty line of a prompt, used as a title. */
function firstLine(text: string): string {
  const line = text.split(/\r?\n/).find((candidate) => candidate.trim().length > 0) ?? text
  return line.trim()
}

/** Collapse whitespace into one bounded line. */
function oneLine(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`
}

/** One unique task id. */
function defaultId(): string {
  return `task_${globalThis.crypto.randomUUID()}`
}

/**
 * Keep only a complete configured route.
 *
 * A half-filled pair is a typo, not a default: it would silently pin an
 * unrelated model, so it means "no default" instead.
 *
 * @param selection the configured selection, if any.
 */
function usableSelection(selection: McpModelSelection | undefined): McpModelSelection | undefined {
  const provider = selection?.provider.trim() ?? ''
  const model = selection?.model.trim() ?? ''
  if (provider.length === 0 || model.length === 0) return undefined
  const effort = selection?.reasoningEffort?.trim() ?? ''
  return {
    provider,
    model,
    ...(effort.length === 0 ? {} : { reasoningEffort: effort }),
  }
}

/** The message of an unknown thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
