/**
 * Cleaning up what an MCP task leaves behind.
 *
 * One task is one DSH Session, and the Git feature may give that Session its own
 * checkout. A caller that delegates twenty tasks therefore leaves twenty chats,
 * twenty checkouts, and twenty branches behind. This module turns the durable
 * session record into a cleanup pass:
 *
 * - the chat is archived, which hides it from the Session list but keeps it
 *   restorable (DSH has no delete-session API);
 * - the checkout the chat owns is removed;
 * - the local branch is deleted only when it holds no unmerged commits, and a
 *   checkout holding uncommitted work is kept instead of discarded.
 *
 * The rules are pure so they can be tested without a Host, a repository, or a
 * clock; the runner around them gathers the facts and applies the removal.
 */
import type { McpCleanupKept, McpCleanupReport, McpCleanupItemView } from '../../shared/protocol.ts'
import type { McpCleanupConfig } from '../config.ts'
import type { Logger } from '../../host/dsh.ts'
import type { McpSessionEntry } from './sessions.ts'
import { isTerminalStatus } from './sessions.ts'
import type { McpSessionRegistry } from './sessions.ts'

/** One hour, for the age rule. */
const HOUR_MS = 3600000

/** Longest report kept in memory before the card shows it stale; not enforced here. */
const MAX_ITEMS_PER_RUN = 200

/** What cleaning one Session asks of the Host and of Git. */
export interface McpCleanupRuntime {
  /** Archive one chat; `stopActivity` stops a turn that still runs. */
  archive(sessionId: string, options: { stopActivity: boolean }): Promise<{
    archived: boolean
    alreadyArchived?: boolean
    active?: boolean
    error?: string
  }>
  /** Remove the checkouts the chat owns and delete their branches when safe. */
  removeCheckouts(sessionId: string, options: { deleteBranch: boolean; force: boolean }): Promise<{
    removed: number
    branchesDeleted: string[]
    kept: McpCleanupKept[]
    error?: string
  }>
}

/** One cleanup selection. */
export interface McpCleanupRequest {
  /** Tasks created by this server, by task id. */
  taskIds?: readonly string[]
  /** Sessions created by this server, by Session id. */
  sessionIds?: readonly string[]
  /** Every finished MCP chat that has not been cleaned yet. */
  all?: boolean
  /** Report what would be cleaned without changing anything. */
  dryRun?: boolean
  /** Archive the chat; defaults to the configured setting. */
  archiveSession?: boolean
  /** Remove the checkout; defaults to the configured setting. */
  removeWorktree?: boolean
  /** Delete the local branch when safe; defaults to the configured setting. */
  deleteBranch?: boolean
  /** Allow cleaning a chat whose task has not settled, and a dirty checkout. */
  force?: boolean
  /** Stop a chat's running work when archiving; defaults to the configured setting. */
  stopActivity?: boolean
}

/** The cleanup handle the tools, the card, and the schedule share. */
export interface McpCleanup {
  /** Clean one explicit selection. */
  run(request: McpCleanupRequest): Promise<McpCleanupReport>
  /** Clean every finished chat that has waited long enough; null when nothing was due. */
  runDue(): Promise<McpCleanupReport | null>
  /** Start the automatic pass. */
  start(): void
  /** Stop the automatic pass, keeping the runner ready to start again. */
  stop(): void
  /** Stop the automatic pass for good; called when the feature unmounts. */
  dispose(): void
}

/** Everything the cleanup runner is built from. */
export interface McpCleanupOptions {
  registry: McpSessionRegistry
  runtime: McpCleanupRuntime
  settings: McpCleanupConfig
  logger: Logger
  now?: () => number
}

/** One resolved target: the recorded Session, when it is one of ours. */
interface Target {
  sessionId: string
  entry?: McpSessionEntry
  /** The caller named this target instead of asking for everything. */
  explicit: boolean
}

/**
 * Build the cleanup runner.
 *
 * @param options the durable record, the Host/Git runtime, and the live settings.
 */
export function createMcpCleanup({ registry, runtime, settings, logger, now = Date.now }: McpCleanupOptions): McpCleanup {
  let timer: ReturnType<typeof setInterval> | undefined
  let disposed = false
  let running = false

  /** Whether one entry has waited past the configured delay. */
  function due(entry: McpSessionEntry, at: number): boolean {
    if (entry.cleanedAt !== undefined) return false
    if (!isTerminalStatus(entry.status)) return false
    if (entry.finishedAt === undefined) return false
    return at - entry.finishedAt >= Math.max(0, settings.afterHours) * HOUR_MS
  }

  /** Resolve the request into the Sessions it names. */
  async function targetsOf(request: McpCleanupRequest): Promise<Target[]> {
    const entries = await registry.entries()
    const bySession = new Map(entries.map((entry) => [entry.sessionId, entry]))
    const byTask = new Map(entries.map((entry) => [entry.taskId, entry]))
    const targets: Target[] = []
    const seen = new Set<string>()
    const push = (target: Target): void => {
      if (seen.has(target.sessionId)) return
      seen.add(target.sessionId)
      targets.push(target)
    }

    for (const sessionId of request.sessionIds ?? []) {
      push({ sessionId, entry: bySession.get(sessionId), explicit: true })
    }
    for (const taskId of request.taskIds ?? []) {
      const entry = byTask.get(taskId)
      push({ sessionId: entry?.sessionId ?? `task:${taskId}`, entry, explicit: true })
    }
    if (request.all === true) {
      for (const entry of entries) {
        if (entry.cleanedAt === undefined && isTerminalStatus(entry.status)) {
          push({ sessionId: entry.sessionId, entry, explicit: false })
        }
      }
    }
    if (targets.length === 0) {
      // "All" with nothing pending is a valid, empty selection; an explicit id
      // that matches nothing is still reported per id below.
      if (request.all === true) return []
      throw new Error('Pass "task_ids", "session_ids", or "all": true; there is nothing to clean')
    }
    return targets.slice(0, MAX_ITEMS_PER_RUN)
  }

  /** Apply one cleanup selection. */
  async function run(request: McpCleanupRequest): Promise<McpCleanupReport> {
    const at = now()
    const archiveSession = request.archiveSession ?? settings.archiveSession
    const removeWorktree = request.removeWorktree ?? settings.removeWorktree
    const deleteBranch = removeWorktree && (request.deleteBranch ?? settings.deleteBranch)
    const force = request.force === true
    // Forcing a chat whose task has not settled has to stop that work, or the
    // registry would refuse the archive and the checkout would stay behind.
    const stopActivity = request.stopActivity ?? (force || settings.stopActivity)
    const items: McpCleanupItemView[] = []

    for (const target of await targetsOf(request)) {
      const entry = target.entry
      const item: McpCleanupItemView = {
        session_id: target.sessionId,
        ...(entry === undefined ? {} : { title: entry.title, status: entry.status }),
        archived: false,
        worktree_removed: 0,
        branches_deleted: [],
        kept: [],
      }
      items.push(item)

      if (entry === undefined) {
        item.skipped = 'not-created-by-mcp'
        continue
      }
      if (entry.cleanedAt !== undefined && !target.explicit) {
        item.skipped = 'already-cleaned'
        continue
      }
      if (!isTerminalStatus(entry.status) && !force) {
        item.skipped = 'task-active'
        continue
      }
      if (request.dryRun === true) {
        item.skipped = 'dry-run'
        continue
      }
      if (!archiveSession && !removeWorktree) {
        item.skipped = 'nothing-to-do'
        continue
      }

      if (archiveSession) {
        try {
          const result = await runtime.archive(target.sessionId, { stopActivity })
          item.archived = result.archived
          if (result.error !== undefined) item.error = result.error
        } catch (error) {
          item.error = messageOf(error)
        }
      }
      if (removeWorktree && item.error === undefined) {
        try {
          const result = await runtime.removeCheckouts(target.sessionId, { deleteBranch, force })
          item.worktree_removed = result.removed
          item.branches_deleted = result.branchesDeleted
          item.kept = result.kept
          if (result.error !== undefined) item.error ??= result.error
        } catch (error) {
          item.error ??= messageOf(error)
        }
      }
      if (item.error === undefined) {
        await registry.markCleaned(entry.sessionId, {
          at,
          archived: item.archived,
          worktreeRemoved: item.worktree_removed,
          branchesDeleted: item.branches_deleted,
          kept: item.kept,
        }).catch((error: unknown) => {
          logger.warn('mcp: cannot record the cleanup of %s: %s', entry.sessionId, messageOf(error))
        })
      }
    }

    const report: McpCleanupReport = {
      at,
      dry_run: request.dryRun === true,
      items,
      cleaned: items.filter((item) => item.skipped === undefined && item.error === undefined).length,
      skipped: items.filter((item) => item.skipped !== undefined).length,
      failed: items.filter((item) => item.error !== undefined).length,
    }
    if (report.dry_run !== true) {
      await registry.setLast(report).catch((error: unknown) => {
        logger.warn('mcp: cannot save the cleanup report: %s', messageOf(error))
      })
    }
    return report
  }

  /** One automatic pass over the chats that waited long enough. */
  async function runDue(): Promise<McpCleanupReport | null> {
    if (disposed || running || settings.enabled !== true) return null
    const at = now()
    const entries = await registry.entries()
    const ready = entries.filter((entry) => due(entry, at))
    if (ready.length === 0) return null
    running = true
    try {
      const report = await run({
        sessionIds: ready.map((entry) => entry.sessionId),
        archiveSession: settings.archiveSession,
        removeWorktree: settings.removeWorktree,
        deleteBranch: settings.deleteBranch,
        stopActivity: settings.stopActivity,
      })
      if (report.cleaned > 0 || report.failed > 0) {
        logger.info(
          'mcp: automatic cleanup handled %d chat(s), kept %d, failed %d',
          report.cleaned,
          report.skipped,
          report.failed,
        )
      }
      return report
    } finally {
      running = false
    }
  }

  return {
    run,
    runDue,
    start(): void {
      if (timer !== undefined || disposed || settings.enabled !== true) return
      timer = setInterval(() => {
        void runDue().catch((error: unknown) => {
          logger.warn('mcp: automatic cleanup failed: %s', messageOf(error))
        })
      }, Math.max(60000, settings.checkMs))
      timer.unref?.()
      logger.info(
        'mcp: automatic cleanup runs every %d ms; chats are cleaned %d hour(s) after they finish',
        settings.checkMs,
        settings.afterHours,
      )
    },
    stop(): void {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
    },
    dispose(): void {
      disposed = true
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
    },
  }
}

/** Message of an unknown thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
