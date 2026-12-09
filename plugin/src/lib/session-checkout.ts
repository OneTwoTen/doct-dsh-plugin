/**
 * Removing the checkouts an archived chat owns, and the local branches behind
 * them.
 *
 * Automatic archive hides a chat but the chat's checkout and branch live on in
 * the repository, so an operator who archives a chat a day ends up with a pool
 * of dead branches. This module turns one stored `git.json` record into the
 * checkouts it names and removes them; nothing here decides *which* chat is
 * archived.
 *
 * Deleting a branch needs its checkout gone first, because Git refuses to
 * delete a branch that is still checked out. Uncommitted changes keep a checkout
 * unless the caller sets `force`; commits its base never received always keep
 * it, because the branch would be the only copy of that work. In both cases the
 * caller reports the branch as kept with the reason instead of silently
 * discarding it.
 */
import { stat } from 'node:fs/promises'

import type { RepoCheckoutRecord, WorktreeRecord } from '../shared/protocol.ts'
import { writeContext, type ContextRecord } from './context.ts'
import { CommandError, type GitRunner } from './git-run.ts'
import { removeWorktree } from './worktree.ts'

/** One checkout a stored record says a chat owns. */
export interface SessionCheckout {
  /** Repository id inside a context record; empty for a single checkout. */
  repoId: string
  /** The repository's main checkout, where the branch lives. */
  repositoryRoot: string
  /** The checkout directory to remove. */
  path: string
  /** The local branch the checkout was opened on, when the record names one. */
  branch: string
  /** The base commit the branch started from, when the record names one. */
  start?: string
}

/** What removing one checkout did. */
export interface SessionCheckoutRemoval extends SessionCheckout {
  /** The checkout directory is gone (or already missing) and Git was pruned. */
  removed: boolean
  branchDeleted: boolean
  /** Why the branch was kept, when the record named one and it survives. */
  reason?: string
  /** The Git error behind a failed removal. */
  error?: string
}

/**
 * Every checkout one stored record names.
 *
 * A single record describes one checkout. A `context` record describes the
 * chat's own folder, whose repositories live in `repos`; the folder itself is
 * not a checkout and is never returned.
 *
 * @param record one `git.json` worktree record.
 */
export function sessionCheckouts(record: Partial<WorktreeRecord> | null | undefined): SessionCheckout[] {
  if (record === null || record === undefined || typeof record !== 'object') return []
  if (record.kind === 'context') {
    const checkouts: SessionCheckout[] = []
    for (const [repoId, raw] of Object.entries((record.repos ?? {}) as Record<string, Partial<RepoCheckoutRecord>>)) {
      const checkout = raw
      if (checkout === null || checkout === undefined || typeof checkout !== 'object') continue
      const path = String(checkout.path ?? '')
      if (path.length === 0) continue
      checkouts.push({
        repoId,
        repositoryRoot: String(checkout.repositoryRoot ?? ''),
        path,
        branch: String(checkout.branch ?? ''),
        ...(typeof checkout.start === 'string' && checkout.start.length > 0 ? { start: checkout.start } : {}),
      })
    }
    return checkouts
  }
  const path = String(record.path ?? '')
  if (path.length === 0) return []
  return [{
    repoId: '',
    repositoryRoot: String(record.repositoryRoot ?? ''),
    path,
    branch: String(record.branch ?? ''),
    ...(typeof record.start === 'string' && record.start.length > 0 ? { start: record.start } : {}),
  }]
}

/**
 * Remove one chat's checkouts and delete their local branches.
 *
 * A failing checkout never stops the others: each outcome is reported per
 * checkout. A checkout holding uncommitted work is kept with its reason unless
 * `force` is set, and one whose branch still has commits the base never received
 * is always kept: deleting the branch would leave only the reflog as a copy of
 * that work.
 *
 * @param runner command runner.
 * @param options the checkouts, a timeout, and cancellation.
 */
export async function removeSessionCheckouts(
  runner: GitRunner,
  { checkouts, timeoutMs, force = false, protectCommits = true, deleteBranch = true, signal }: {
    checkouts: readonly SessionCheckout[]
    timeoutMs?: number
    /** Remove even a checkout holding uncommitted work. */
    force?: boolean
    /** Keep a branch that still has commits its base never received. */
    protectCommits?: boolean
    /** Delete the checkout's local branch; off keeps the branch even when the checkout is gone. */
    deleteBranch?: boolean
    signal?: AbortSignal
  },
): Promise<SessionCheckoutRemoval[]> {
  const results: SessionCheckoutRemoval[] = []
  for (const checkout of checkouts) {
    if (checkout.repositoryRoot.length === 0) {
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: 'the record names no repository to remove the checkout from',
      })
      continue
    }
    // A branch that is already safe from deletion needs no commit check: the
    // checkout can go while the branch keeps its work.
    const ahead = protectCommits && deleteBranch ? await commitsAhead(runner, checkout, timeoutMs, signal) : 0
    if (ahead > 0) {
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: `the branch still has ${ahead} commit${ahead === 1 ? '' : 's'} its base never received`,
      })
      continue
    }
    try {
      const removal = await removeWorktree(runner, {
        repoRoot: checkout.repositoryRoot,
        path: checkout.path,
        branch: checkout.branch,
        deleteBranch,
        force,
        timeoutMs,
        signal,
      })
      const named = checkout.branch.length > 0
      // A branch already absent is a success, not a refusal: older records can
      // outlive a hand-deleted branch, and the checkout is gone either way.
      const branchDeleted = deleteBranch
        && (removal.branchDeleted || (named && !(await branchExists(runner, checkout, timeoutMs, signal))))
      results.push({
        ...checkout,
        removed: removal.removed,
        branchDeleted,
        // A record that names no branch kept nothing: there was nothing to delete.
        ...(deleteBranch && named && !branchDeleted ? { reason: 'Git refused to delete the branch' } : {}),
      })
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error))
      const dirty = error instanceof CommandError && error.code === 'worktree/dirty'
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: dirty
          ? 'the checkout still holds uncommitted work'
          : 'the checkout could not be removed',
        error: failure.message,
      })
    }
  }
  return results
}

/** What removing one chat's checkouts did, for the caller's report. */
export interface ChatCheckoutRemoval {
  /** Checkouts the removal took out of the repository. */
  removed: number
  /** Local branches the removal deleted, one per removed checkout at most. */
  deleted: string[]
  /** Checkouts the removal kept, each with the reason it did not happen. */
  kept: Array<{ branch?: string; reason: string }>
}

/** The store slice removing one chat's checkouts reads and prunes. */
export interface ChatCheckoutStore<S> {
  /** Load the state when the store has not read its file yet. */
  load?(): Promise<unknown>
  state: S
  update(mutate: (state: S) => unknown): Promise<unknown>
}

/**
 * Remove every checkout one stored chat record names, then prune the record.
 *
 * The record is read from the Git feature's own store, so the panel, automatic
 * archive, MCP cleanup, and the manual-archive listener always agree on which
 * checkout a chat owns. A chat with no record (or no checkout) has nothing to
 * remove and answers an empty result instead of failing.
 *
 * @param runner command runner.
 * @param options the store, the chat, the removal policy, and cancellation.
 */
export async function removeChatCheckouts<S>(
  runner: GitRunner,
  { store, sessionId, timeoutMs, force = false, protectCommits = true, deleteBranch = true, signal }: {
    store: ChatCheckoutStore<S>
    sessionId: string
    timeoutMs?: number
    /** Remove even a checkout holding uncommitted work. */
    force?: boolean
    /** Keep a branch that still has commits its base never received. */
    protectCommits?: boolean
    /** Delete the checkout's local branch; off keeps the branch even when the checkout is gone. */
    deleteBranch?: boolean
    signal?: AbortSignal
  },
): Promise<ChatCheckoutRemoval> {
  await store.load?.()
  const state = store.state as { worktrees?: Record<string, WorktreeRecord> }
  const record = state.worktrees?.[sessionId]
  if (record === undefined) return { removed: 0, deleted: [], kept: [] }
  const checkouts = sessionCheckouts(record)
  if (checkouts.length === 0) return { removed: 0, deleted: [], kept: [] }

  const removals = await removeSessionCheckouts(runner, {
    checkouts,
    timeoutMs,
    force,
    protectCommits,
    deleteBranch,
    signal,
  })
  const pruned = pruneSessionCheckouts(record, removals)
  if (pruned !== record) {
    await store.update((current) => {
      const target = current as { worktrees?: Record<string, WorktreeRecord> }
      target.worktrees ??= {}
      if (pruned === undefined) delete target.worktrees[sessionId]
      else target.worktrees[sessionId] = pruned
    })
    if (pruned !== undefined) await syncContextManifest(pruned)
  }
  return {
    removed: removals.filter((removal) => removal.removed).length,
    deleted: removals.filter((removal) => removal.branchDeleted).map((removal) => removal.branch),
    kept: removals
      .filter((removal) => removal.reason !== undefined)
      .map((removal) => ({
        ...(removal.branch.length > 0 ? { branch: removal.branch } : {}),
        reason: removal.error === undefined ? String(removal.reason) : `${String(removal.reason)}: ${removal.error}`,
      })),
  }
}

/**
 * How many commits a checkout's branch has that its recorded base never got.
 *
 * A record without a start ref cannot answer the question; zero keeps the old
 * behaviour and lets the removal proceed.
 *
 * @param runner command runner.
 * @param checkout one stored checkout.
 * @param timeoutMs how long the count may take.
 * @param signal cancellation.
 */
async function commitsAhead(
  runner: GitRunner,
  checkout: SessionCheckout,
  timeoutMs?: number,
  signal?: AbortSignal,
): Promise<number> {
  const start = String(checkout.start ?? '').trim()
  const branch = checkout.branch.trim()
  if (start.length === 0 || branch.length === 0) return 0
  const result = await runner.run('git', ['rev-list', '--count', `${start}..refs/heads/${branch}`], {
    cwd: checkout.repositoryRoot,
    timeoutMs,
    signal,
  }).catch(() => undefined)
  if (result === undefined || result.code !== 0) return 0
  return Number.parseInt(String(result.stdout ?? '').trim(), 10) || 0
}

/**
 * Whether a checkout's local branch still exists.
 *
 * @param runner command runner.
 * @param checkout one stored checkout.
 * @param timeoutMs how long the check may take.
 * @param signal cancellation.
 */
async function branchExists(
  runner: GitRunner,
  checkout: SessionCheckout,
  timeoutMs?: number,
  signal?: AbortSignal,
): Promise<boolean> {
  if (checkout.branch.length === 0) return false
  const result = await runner.run('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${checkout.branch}`], {
    cwd: checkout.repositoryRoot,
    timeoutMs,
    signal,
  }).catch(() => undefined)
  return result !== undefined && result.code === 0
}

/**
 * The record without the checkouts the removal took out.
 *
 * A context record survives with its remaining repositories, so the chat's
 * folder stays a place a later prompt can use. A single record whose only
 * checkout is gone is dropped entirely.
 *
 * @param record the stored record the checkouts came from.
 * @param removals what removing them reported.
 * @returns the record to store, or `undefined` when it should be dropped.
 */
export function pruneSessionCheckouts(
  record: WorktreeRecord,
  removals: readonly SessionCheckoutRemoval[],
): WorktreeRecord | undefined {
  const removed = new Set(removals.filter((removal) => removal.removed).map((removal) => removal.repoId))
  if (record.kind !== 'context') return removed.has('') ? undefined : record
  const repos = { ...(record.repos ?? {}) }
  let changed = false
  for (const repoId of removed) {
    if (repoId.length === 0 || repos[repoId] === undefined) continue
    delete repos[repoId]
    changed = true
  }
  return changed ? { ...record, repos } : record
}

/**
 * Rewrite a context's `.dsh/checkout.json` after its checkouts were removed.
 *
 * The JSON store is what the plugin reads; the manifest inside the chat's
 * folder is the copy a restored Session still finds, and both must agree. A
 * missing folder needs no rewrite, and a manifest that cannot be written must
 * not fail the cleanup.
 *
 * @param record the record after pruning.
 */
export async function syncContextManifest(record: WorktreeRecord): Promise<void> {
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
