/**
 * The one in-memory handle on this plugin's `git.json`.
 *
 * Two features touch that file: the Git panel owns the checkouts, and automatic
 * archive removes them when it hides a chat. A second `JsonStateStore` over the
 * same path would cache its own copy, so a write from either side would silently
 * undo the other. Both features therefore share one store per file path.
 */
import { join } from 'node:path'

import type { CleanupRunResult, WorktreeRecord, WorktreeRequest } from '../shared/protocol.ts'
import type { MergeStoreState } from './merge-watch.ts'
import { pluginDataDir } from './paths.ts'
import { JsonStateStore } from './state-store.ts'

/** The durable state the Git feature keeps between restarts. */
export type GitState = MergeStoreState & {
  worktrees?: Record<string, WorktreeRecord>
  /** What the next message of a Session should do about its own checkout. */
  worktreeRequests?: Record<string, WorktreeRequest>
  probe?: { at: number; sessionId: string; directory: string; root: string; supported: boolean }
  cleanup?: CleanupRunResult | null
  runtime?: { mountedAt: number; routes: number; backend: string }
}

/** Stores already handed out, keyed by resolved file path. */
const stores = new Map<string, JsonStateStore<GitState>>()

/**
 * The shared `git.json` store.
 *
 * The key is the file path, so a process that changes `DSH_HOME` (a test, an
 * embedded profile) gets the store that belongs to the new home instead of a
 * cache from the previous one.
 *
 * @returns the store both the Git panel and automatic archive write through.
 */
export function gitStateStore(): JsonStateStore<GitState> {
  const file = join(pluginDataDir('personal-hub'), 'git.json')
  let store = stores.get(file)
  if (store === undefined) {
    store = new JsonStateStore<GitState>(file, { worktrees: {}, pulls: {} })
    stores.set(file, store)
  }
  return store
}
