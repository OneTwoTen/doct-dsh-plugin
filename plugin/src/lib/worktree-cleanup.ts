/**
 * Removing checkouts nobody uses any more.
 *
 * Only checkouts this plugin created are eligible. The decision is a pure
 * function of the checkout's facts, so every rule can be tested without a
 * repository, a clock, or a session; the runner around it gathers the facts
 * with Git and applies the removal.
 */
import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'

import type { CleanupSettings, WorktreeRecord } from '../shared/protocol.ts'
import { writeContext, type ContextRecord } from './context.ts'
import { locateRepository } from './git-run.ts'
import type { GitRunner } from './worktree.ts'
import { isInside, poolParent, readCheckoutKind, removeWorktree } from './worktree.ts'

/** The longest a cleanup pass may wait; a shorter setting is raised to this. */
const MIN_CHECK_MS = 300000
const DAY_MS = 86400000
const HOUR_MS = 3600000

/** The stored worktree fields a cleanup pass reads. */
export interface CleanupRecord extends Partial<WorktreeRecord> {
  /** The branch the checkout started from, as older records spell it. */
  base?: string
  /** The ref the checkout started from. */
  start?: string
}

/** One checkout's current state, as the decision rules read it. */
export interface CleanupFacts {
  active?: boolean
  /** The chat already worked in another tool's checkout when this one was made. */
  redundant?: boolean
  ageMs: number
  localFiles: number
  trackedChanges: number
  commitsAhead: number
}

/** What inspecting one checkout found. */
export interface WorktreeFacts {
  missing: boolean
  ageMs: number
  localFiles: number
  trackedChanges: number
  commitsAhead: number
}

/** One checkout's fate. */
export interface CleanupDecision {
  remove: boolean
  reason: string
}

/** One checkout a cleanup pass removed. */
export interface CleanupRemoval {
  sessionId: string
  branch?: string | null
  reason: string
}

/** One checkout a cleanup pass kept, and why. */
export interface CleanupKeep {
  sessionId: string
  branch?: string | null
  reason: string
  error?: string
}

/** What one cleanup pass did. */
export interface WorktreeCleanupReport {
  at: number
  removed: CleanupRemoval[]
  kept: CleanupKeep[]
}

/** The store a cleanup pass loads, reads, and updates. */
export interface CleanupStore {
  load(): Promise<unknown>
  state: Record<string, unknown>
  update(mutate: (state: Record<string, unknown>) => unknown): Promise<unknown>
}

/** The logger methods a cleanup pass calls. */
export interface CleanupLogger {
  info(...args: unknown[]): void
  warn(...args: unknown[]): void
}

/** The live-Session check that keeps a checkout in use, and the chat's origin. */
export interface CleanupRuntime {
  isSessionActive(sessionId: string, record: CleanupRecord): boolean
  /**
   * The folder the chat started in, which is the immutable Session header cwd.
   *
   * Used to tell a checkout the chat needed from one that repeated isolation the
   * chat already had. A build that cannot read it simply skips that rule.
   */
  originalDirectory?(sessionId: string, record: CleanupRecord): string | undefined | Promise<string | undefined>
}

/** The configuration a cleanup pass reads. */
export interface CleanupSourceConfig {
  worktree?: { cleanup?: Partial<CleanupSettings> & { checkMs?: number } }
  worktreeTimeoutMs?: number
}

/** What one cleanup runner is built from. */
export interface WorktreeCleanupOptions {
  runner: GitRunner
  config: CleanupSourceConfig
  logger: CleanupLogger
  store: CleanupStore
  runtime: CleanupRuntime
  now?: () => number
}

/** The handle one cleanup runner answers. */
export interface WorktreeCleanup {
  start(): void
  stop(): void
  runOnce(): Promise<WorktreeCleanupReport | null>
}

/**
 * Decide one checkout's fate.
 *
 * A live Session always wins: its checkout is never removed, because the Agent
 * is working in it. Then a checkout the chat never needed because it already
 * worked in another tool's checkout goes as soon as it holds no work of its own.
 * Then the configured protection for uncommitted work, then the two age rules.
 *
 * @param settings cleanup configuration.
 * @param facts one checkout's current state.
 */
export function cleanupDecision(
  settings: Partial<CleanupSettings> | null | undefined,
  facts: CleanupFacts,
): CleanupDecision {
  const config: Partial<CleanupSettings> = settings ?? {}
  if (config.enabled !== true) return { remove: false, reason: 'disabled' }
  if (facts.active === true) return { remove: false, reason: 'session-active' }

  const keep = String(config.keepChanges ?? 'tracked')
  // A chat that already worked in another tool's checkout only received this
  // one because older builds did not notice. Its age is irrelevant, but work
  // done in it is reported instead of discarded: any local file or unmerged
  // commit keeps it until a person decides, whatever the age rules allow.
  if (facts.redundant === true) {
    if (facts.localFiles > 0) return { remove: false, reason: 'redundant-work' }
    if (facts.commitsAhead > 0) return { remove: false, reason: 'redundant-commits' }
    return { remove: true, reason: 'redundant-isolation' }
  }

  if (keep === 'any' && facts.localFiles > 0) return { remove: false, reason: 'local-files' }
  if (keep === 'tracked' && facts.trackedChanges > 0) return { remove: false, reason: 'uncommitted-changes' }

  const inactiveDays = Number(config.inactiveDays) || 0
  if (inactiveDays > 0 && facts.ageMs >= inactiveDays * DAY_MS) {
    return { remove: true, reason: 'inactive' }
  }
  const noCommitsHours = Number(config.noCommitsAfterHours) || 0
  if (config.whenNoCommits === true && facts.commitsAhead === 0 && noCommitsHours > 0
    && facts.ageMs >= noCommitsHours * HOUR_MS) {
    return { remove: true, reason: 'no-commits' }
  }
  return { remove: false, reason: 'kept' }
}

/**
 * Gather one checkout's facts: how old it is, whether it holds local files, and
 * how far its branch moved beyond the commit it started from.
 *
 * @param runner command runner.
 * @param record the stored worktree record.
 * @param at the current time, for an injectable clock.
 */
export async function inspectWorktree(runner: GitRunner, record: CleanupRecord, at: number = Date.now()): Promise<WorktreeFacts> {
  const path = String(record?.path ?? '')
  const created = Number(record?.createdAt) || at
  const info = await stat(path).catch(() => undefined)
  if (info === undefined) {
    return { missing: true, ageMs: at - created, localFiles: 0, trackedChanges: 0, commitsAhead: 0 }
  }

  const status = await runner.run('git', ['status', '--porcelain=v1', '-z'], { cwd: path })
  const entries = status.code === 0 ? String(status.stdout ?? '').split('\0').filter((entry) => entry.length > 0) : []
  const trackedChanges = entries.filter((entry) => !entry.startsWith('??')).length

  const start = String(record?.start ?? '').length > 0
    ? String(record.start)
    : String(record?.base ?? '').length > 0
      ? `refs/heads/${String(record.base)}`
      : 'HEAD'
  // Exactly the commits the checkout has that its start ref does not, hence
  // `..` and not `...`: a start ref that moved ahead since the checkout was
  // made is not work the checkout produced, so it must not look like commits
  // of its own and keep the checkout alive.
  const count = await runner.run('git', ['rev-list', '--count', `${start}..HEAD`], { cwd: path })
  const commitsAhead = count.code === 0 ? Number.parseInt(String(count.stdout ?? '').trim(), 10) || 0 : 0

  return {
    missing: false,
    ageMs: Math.max(at - created, at - info.mtimeMs),
    localFiles: entries.length,
    trackedChanges,
    commitsAhead,
  }
}

/**
 * Whether one checkout repeats isolation its chat already had.
 *
 * A caller such as T3 Code, Codex, or an editor starts a task in its own linked
 * checkout and hands that folder to the plugin. Builds before this rule did not
 * notice and created a second checkout of the same repository. The duplicate is
 * recognisable from the folder the chat started in: when it resolves to a
 * linked checkout of the same repository, outside this plugin's pool, the chat
 * was already isolated and the recorded checkout holds nothing it needs.
 *
 * @param runner command runner.
 * @param record the stored checkout.
 * @param originalDirectory the folder the chat started in, when it is known.
 */
export async function isRedundantCheckout(
  runner: GitRunner,
  record: CleanupRecord,
  originalDirectory: string | undefined,
): Promise<boolean> {
  if (record.kind === 'context') return false
  const path = String(record.path ?? '')
  const original = String(originalDirectory ?? '').trim()
  if (path.length === 0 || original.length === 0) return false
  const [root, originalKind, checkoutKind] = await Promise.all([
    locateRepository(runner, original).catch(() => null),
    readCheckoutKind(runner, { path: original }).catch(() => null),
    readCheckoutKind(runner, { path }).catch(() => null),
  ])
  if (root === null || originalKind?.linked !== true) return false
  if (originalKind.commonDir === null || checkoutKind?.commonDir === null || checkoutKind === null) return false
  // Both checkouts must belong to one repository, and the chat's must not be a
  // checkout this plugin made earlier (those live in its pool).
  if (resolve(originalKind.commonDir) !== resolve(checkoutKind.commonDir)) return false
  return !isInside(poolParent(path), root)
}

/**
 * Run cleanup passes over the checkouts this plugin created.
 *
 * @param options the runner, configuration, logger, store, and live-Session check.
 */
export function createWorktreeCleanup(
  { runner, config, logger, store, runtime, now = Date.now }: WorktreeCleanupOptions,
): WorktreeCleanup {
  const settings: Partial<CleanupSettings> & { checkMs?: number } = config?.worktree?.cleanup ?? {}
  const timeoutMs = Number(config?.worktreeTimeoutMs) || 120000
  const interval = Math.max(MIN_CHECK_MS, Number(settings.checkMs) || 3600000)
  let timer: ReturnType<typeof setInterval> | undefined
  let running = false
  let disposed = false

  /** One pass over every recorded checkout. */
  async function runOnce(): Promise<WorktreeCleanupReport | null> {
    if (disposed || running) return storedCleanup(store?.state?.cleanup)
    if (settings.enabled !== true) return storedCleanup(store?.state?.cleanup)
    running = true
    const removed: CleanupRemoval[] = []
    const kept: CleanupKeep[] = []
    try {
      await store.load()
      const records = worktreeRecords(store.state)
      for (const [sessionId, value] of Object.entries(records)) {
        if (value === null || typeof value !== 'object') continue
        const record = value as CleanupRecord
        if (record.kind === 'context') {
          // A context owns one checkout per repository; clean each on its own
          // facts, then persist the shrunken record. The context directory
          // itself stays: an empty one costs nothing and can be reused.
          let changed = false
          const active = runtime.isSessionActive(sessionId, record)
          for (const [repoId, raw] of Object.entries(record.repos ?? {})) {
            const checkout = raw as {
              path?: string
              branch?: string
              repositoryRoot?: string
              materializedAt?: number
              start?: string
              base?: string
            }
            try {
              const facts = await inspectWorktree(runner, {
                path: checkout.path,
                branch: checkout.branch,
                repositoryRoot: checkout.repositoryRoot,
                createdAt: checkout.materializedAt ?? record.createdAt,
                start: checkout.start,
                base: checkout.base,
              }, now())
              const decision = cleanupDecision(settings, { ...facts, active })
              if (!decision.remove) {
                kept.push({ sessionId, branch: checkout.branch, reason: decision.reason })
                continue
              }
              await removeWorktree(runner, {
                repoRoot: String(checkout.repositoryRoot ?? ''),
                path: String(checkout.path ?? ''),
                branch: checkout.branch,
                deleteBranch: settings.deleteBranch === true,
                // The decision above already applied `keepChanges`, so a
                // checkout it lets go may still hold untracked files (or
                // tracked ones under `none`); Git needs the force to remove it.
                force: true,
                timeoutMs,
              })
              delete (record.repos as Record<string, unknown>)[repoId]
              changed = true
              removed.push({ sessionId, branch: checkout.branch, reason: decision.reason })
              logger.info('git: cleanup removed %s of %s (%s)', String(checkout.branch ?? ''), repoId, decision.reason)
            } catch (error: unknown) {
              const reason = error instanceof Error ? error.message : String(error)
              kept.push({ sessionId, branch: checkout.branch, reason: 'failed', error: reason })
              logger.warn('git: cleanup kept %s of %s: %s', String(checkout.branch ?? ''), repoId, reason)
            }
          }
          if (changed) {
            await store.update((state) => {
              const worktrees: unknown = state.worktrees ?? {}
              state.worktrees = worktrees
              if (worktrees !== null && typeof worktrees === 'object') {
                ;(worktrees as Record<string, unknown>)[sessionId] = record
              }
            })
            // git.json and the context's own `.dsh/checkout.json` must agree:
            // the JSON store shrank above, so rewrite the manifest too.
            await syncContextManifest(record)
          }
          continue
        }
        try {
          const facts = await inspectWorktree(runner, record, now())
          const original = typeof runtime.originalDirectory === 'function'
            ? await Promise.resolve(runtime.originalDirectory(sessionId, record)).catch(() => undefined)
            : undefined
          const redundant = original === undefined
            ? false
            : await isRedundantCheckout(runner, record, original).catch(() => false)
          const decision = cleanupDecision(settings, {
            ...facts,
            redundant,
            active: runtime.isSessionActive(sessionId, record),
          })
          if (!decision.remove) {
            kept.push({ sessionId, branch: record.branch, reason: decision.reason })
            continue
          }
          await removeWorktree(runner, {
            repoRoot: String(record.repositoryRoot ?? ''),
            path: String(record.path ?? ''),
            branch: record.branch,
            deleteBranch: settings.deleteBranch === true,
            // `keepChanges` already decided whether local work blocks the
            // removal; forcing here lets the pass finish the removal it chose.
            force: true,
            timeoutMs,
          })
          await store.update((state) => {
            const worktrees: unknown = state.worktrees ?? {}
            state.worktrees = worktrees
            if (worktrees !== null && typeof worktrees === 'object') {
              delete (worktrees as Record<string, unknown>)[sessionId]
            }
          })
          removed.push({ sessionId, branch: record.branch, reason: decision.reason })
          logger.info('git: cleanup removed %s (%s)', String(record.branch ?? ''), decision.reason)
        } catch (error: unknown) {
          const reason = error instanceof Error ? error.message : String(error)
          kept.push({ sessionId, branch: record?.branch, reason: 'failed', error: reason })
          logger.warn('git: cleanup kept %s: %s', String(record?.branch ?? ''), reason)
        }
      }
      const result = { at: now(), removed, kept }
      await store.update((state) => {
        state.cleanup = result
      })
      return result
    } finally {
      running = false
    }
  }

  return {
    runOnce,
    start(): void {
      if (timer !== undefined || disposed) return
      if (settings.enabled !== true) {
        logger.info('git: worktree cleanup is off')
        return
      }
      timer = setInterval(() => {
        void runOnce()
      }, interval)
      timer.unref?.()
      logger.info('git: worktree cleanup runs every %d ms', interval)
    },
    stop(): void {
      disposed = true
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
    },
  }
}

/**
 * Rewrite a context's `.dsh/checkout.json` after a checkout was removed.
 *
 * The record in the JSON store is the source of truth for the cleanup pass;
 * the context directory keeps an identical copy. A context whose directory is
 * already gone needs no rewrite, and a manifest we cannot write must not fail
 * the whole pass.
 */
async function syncContextManifest(record: CleanupRecord): Promise<void> {
  if (record.kind !== 'context' || typeof record.path !== 'string' || record.path.length === 0) return
  const info = await stat(record.path).catch(() => undefined)
  if (info?.isDirectory() !== true) return
  const context: ContextRecord = {
    kind: 'context',
    sessionId: String(record.sessionId ?? ''),
    workspaceRoot: String(record.workspaceRoot ?? record.repositoryRoot ?? ''),
    path: record.path,
    name: String(record.name ?? ''),
    createdAt: Number(record.createdAt) || 0,
    repos: (record.repos ?? {}) as ContextRecord['repos'],
  }
  await writeContext(context).catch(() => undefined)
}

/** The worktrees a store state records, or an empty set. */
function worktreeRecords(state: Record<string, unknown>): Record<string, unknown> {
  const value: unknown = state.worktrees ?? {}
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {}
}

/** The last cleanup report a store holds, as this module wrote it. */
function storedCleanup(value: unknown): WorktreeCleanupReport | null {
  return value === undefined || value === null ? null : value as WorktreeCleanupReport
}
