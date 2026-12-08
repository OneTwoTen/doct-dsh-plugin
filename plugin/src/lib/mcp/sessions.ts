/**
 * The durable record of the chats this MCP server created.
 *
 * The task registry is in-memory: a restart forgets every task, while the
 * Sessions stay in the harness history and their checkouts stay in the
 * repository. Cleanup therefore needs its own durable list, otherwise a chat
 * created yesterday can never be found again.
 *
 * Only Sessions the server created are recorded. A caller that continues a
 * Session it already owns must not have its own chat archived later, so a
 * `session_id` passed to `dsh_execute` is deliberately left out.
 */
import type { McpCleanupKept, McpCleanupReport } from '../../shared/protocol.ts'
import { JsonStateStore } from '../state-store.ts'
import type { McpTaskStatus } from './tasks.ts'

/** What one cleanup did to one recorded Session, kept for the card. */
export interface McpSessionCleanupOutcome {
  at: number
  archived: boolean
  worktreeRemoved: number
  branchesDeleted: string[]
  kept: McpCleanupKept[]
}

/** One Session this server created. */
export interface McpSessionEntry {
  sessionId: string
  taskId: string
  title: string
  cwd: string
  /** Last known task status; `running` means the task had not finished when written. */
  status: McpTaskStatus
  createdAt: number
  updatedAt: number
  finishedAt?: number
  /** Set once a cleanup pass handled this Session; a repeat pass leaves it alone. */
  cleanedAt?: number
  /** The last cleanup outcome, when one ran. */
  cleanup?: McpSessionCleanupOutcome
}

/** The file's shape. */
export interface McpSessionRegistryState {
  version: number
  last: McpCleanupReport | null
  sessions: Record<string, McpSessionEntry>
}

/** What recording one Session needs. */
export interface McpSessionRecordInput {
  sessionId: string
  taskId: string
  title: string
  cwd: string
  createdAt: number
}

/** How long the record may grow; the oldest entries are dropped past this. */
const DEFAULT_MAX_ENTRIES = 500

/** The durable list of MCP-created Sessions. */
export class McpSessionRegistry {
  readonly #store: JsonStateStore<McpSessionRegistryState>
  readonly #maxEntries: number

  constructor(file: string, options: { maxEntries?: number } = {}) {
    this.#store = new JsonStateStore<McpSessionRegistryState>(file, {
      version: 1,
      last: null,
      sessions: {},
    })
    this.#maxEntries = Math.max(10, options.maxEntries ?? DEFAULT_MAX_ENTRIES)
  }

  /** Load the file once; later reads reuse it. */
  async load(): Promise<McpSessionRegistryState> {
    return await this.#store.load()
  }

  /** Record a Session this server just created. */
  async record(input: McpSessionRecordInput): Promise<void> {
    const at = input.createdAt
    await this.#store.update((state) => {
      state.sessions[input.sessionId] = {
        sessionId: input.sessionId,
        taskId: input.taskId,
        title: input.title,
        cwd: input.cwd,
        status: 'running',
        createdAt: at,
        updatedAt: at,
      }
      this.#prune(state)
    })
  }

  /** Record the terminal status of one Session, when it is known. */
  async finish(sessionId: string, status: McpTaskStatus, at: number): Promise<void> {
    await this.#store.update((state) => {
      const entry = state.sessions[sessionId]
      if (entry === undefined) return
      entry.status = status
      entry.updatedAt = at
      if (isTerminalStatus(status)) entry.finishedAt = at
    })
  }

  /** Record a cleanup outcome and mark the Session handled. */
  async markCleaned(sessionId: string, outcome: McpSessionCleanupOutcome): Promise<void> {
    await this.#store.update((state) => {
      const entry = state.sessions[sessionId]
      if (entry === undefined) return
      entry.cleanedAt = outcome.at
      entry.updatedAt = outcome.at
      entry.cleanup = outcome
    })
  }

  /**
   * Settle Sessions a previous process left running.
   *
   * The task runner is in-memory, so a Session still marked `running` when this
   * process mounts cannot be running any more: its task died with the old
   * process. Marking it `cancelled` lets cleanup find it instead of treating it
   * as forever active.
   *
   * @param at the mount time, stored as the update time.
   * @returns how many Sessions were settled.
   */
  async reconcileRunning(at: number): Promise<number> {
    let settled = 0
    await this.#store.update((state) => {
      for (const entry of Object.values(state.sessions)) {
        if (entry.status !== 'running') continue
        entry.status = 'cancelled'
        entry.finishedAt = entry.updatedAt || at
        entry.updatedAt = at
        settled += 1
      }
    })
    return settled
  }

  /** Persist the last report so the card can show it after a restart. */
  async setLast(report: McpCleanupReport): Promise<void> {
    await this.#store.update((state) => {
      state.last = report
    })
  }

  /** Every recorded Session, oldest first. */
  async entries(): Promise<McpSessionEntry[]> {
    const state = await this.#store.load()
    return Object.values(state.sessions).sort((left, right) => left.createdAt - right.createdAt)
  }

  /** The last cleanup report, when one ran. */
  async last(): Promise<McpCleanupReport | null> {
    const state = await this.#store.load()
    return state.last
  }

  /** Find one Session by id. */
  async findSession(sessionId: string): Promise<McpSessionEntry | undefined> {
    const state = await this.#store.load()
    return state.sessions[sessionId]
  }

  /** Find the Session one task id created. */
  async findTask(taskId: string): Promise<McpSessionEntry | undefined> {
    const state = await this.#store.load()
    return Object.values(state.sessions).find((entry) => entry.taskId === taskId)
  }

  /** Finished Sessions a cleanup pass has not handled yet. */
  async pending(): Promise<McpSessionEntry[]> {
    const entries = await this.entries()
    return entries.filter((entry) => entry.cleanedAt === undefined && isTerminalStatus(entry.status))
  }

  /** Keep the record bounded, dropping handled entries first. */
  #prune(state: McpSessionRegistryState): void {
    const entries = Object.values(state.sessions)
    if (entries.length <= this.#maxEntries) return
    const removable = entries
      .filter((entry) => entry.cleanedAt !== undefined)
      .sort((left, right) => (left.cleanedAt ?? 0) - (right.cleanedAt ?? 0))
    let excess = entries.length - this.#maxEntries
    for (const entry of removable) {
      if (excess <= 0) break
      delete state.sessions[entry.sessionId]
      excess -= 1
    }
    if (excess <= 0) return
    const oldest = entries
      .filter((entry) => state.sessions[entry.sessionId] !== undefined)
      .sort((left, right) => left.createdAt - right.createdAt)
    for (const entry of oldest) {
      if (excess <= 0) break
      delete state.sessions[entry.sessionId]
      excess -= 1
    }
  }
}

/** Whether a task status means the task can no longer change. */
export function isTerminalStatus(status: McpTaskStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled'
}
