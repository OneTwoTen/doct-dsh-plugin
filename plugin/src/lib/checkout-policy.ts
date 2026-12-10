/**
 * Keeping a Session in the folder it was started in.
 *
 * The MCP server creates chats for another agent, which already passed the
 * directory the work belongs to. Giving such a chat a checkout of this plugin's
 * own would nest a second isolation layer, move the task away from the tree it
 * was handed, and leave a `dsh-*` branch behind for every delegated task. The
 * MCP feature therefore records a durable "keep this folder" request in the Git
 * feature's own store before the first prompt, and the Git feature reads that
 * request before it decides to create anything.
 */
import type { WorktreeRequest } from '../shared/protocol.ts'

/** The slice of the Git store this policy writes. */
export interface CheckoutPolicyState {
  /** What the next message of a Session should do about its own checkout. */
  worktreeRequests?: Record<string, WorktreeRequest>
}

/** The store surface the policy needs, narrowed from the Git feature's store. */
export interface CheckoutPolicyStore<S extends CheckoutPolicyState> {
  /** Apply one mutation to the loaded state and persist it. */
  update(mutate: (state: S) => unknown): Promise<unknown>
}

/**
 * Record that one Session must keep the folder it was created in.
 *
 * The record is the same one the New Session toggle writes, so every reader
 * (the first-message listener, the panel, and the Git state card) agrees
 * without knowing that the MCP server set it. An existing record keeps its
 * creation time; the request itself is always rewritten to "disabled".
 *
 * @param store the Git feature's store.
 * @param sessionId the Session the MCP server just created.
 * @param options `at` for a caller with its own clock.
 */
export async function keepSessionFolder<S extends CheckoutPolicyState>(
  store: CheckoutPolicyStore<S>,
  sessionId: string,
  options: { at?: number } = {},
): Promise<void> {
  const at = options.at ?? Date.now()
  await store.update((state) => {
    const previous = state.worktreeRequests?.[sessionId]
    state.worktreeRequests ??= {}
    state.worktreeRequests[sessionId] = {
      enabled: false,
      base: typeof previous?.base === 'string' ? previous.base : '',
      source: previous?.source === 'local' ? 'local' : 'remote',
      explicit: false,
      error: null,
      createdAt: typeof previous?.createdAt === 'number' ? previous.createdAt : at,
      updatedAt: at,
    }
  })
}
