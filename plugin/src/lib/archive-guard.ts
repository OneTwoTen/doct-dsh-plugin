/**
 * Telling the plugin's own archive actions apart from the user's.
 *
 * `workspace/session-archived` fires for every archive: the sidebar's archive
 * button, an automatic-archive pass, a merged-PR cleanup, and an MCP cleanup.
 * Each of those paths removes the chat's checkout with its own rules, so only
 * an archive the user asked for should fall through to the generic cleanup.
 * A path marks the Session for the length of its `archiveSession` call; the
 * listener runs inside that call, sees the mark, and stays out of the way.
 *
 * The set is process-local on purpose: it describes a call in flight, never a
 * durable fact about a Session.
 */

/** Sessions a plugin feature is archiving right now. */
const marking = new Set<string>()

/**
 * Mark one Session as being archived by the plugin itself.
 *
 * @param sessionId the Session the plugin is about to archive.
 * @returns the release function; call it when the archive call settles.
 */
export function markPluginArchive(sessionId: string): () => void {
  marking.add(sessionId)
  return () => {
    marking.delete(sessionId)
  }
}

/**
 * Whether a plugin feature is archiving this Session right now.
 *
 * @param sessionId the Session the archive event names.
 */
export function isPluginArchive(sessionId: string): boolean {
  return marking.has(sessionId)
}
