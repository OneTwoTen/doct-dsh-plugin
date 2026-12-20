/**
 * Resolve the model route a Session is using for plugin-generated drafts.
 *
 * DSH records the route in the `modelSelection` projection. The projection's
 * view is `{ next, lastUsed }` since DSH 0.2.3; older builds exposed
 * `{ pending, lastUsed }`. `getProjections()` is the current read face and
 * `stateOf()` is kept only as a fallback for older Hosts. When neither yields
 * a route the deployment default is used.
 */
import type { DshContext, SessionLike } from '../host/dsh.ts'

/** One exact provider/model route. */
export interface SessionModelRoute {
  provider: string
  model: string
}

/** The fields of a projected model selection this resolver understands. */
interface ProjectedSelection {
  /** DSH 0.2.3+: route the next model step will use. */
  next?: unknown
  /** DSH 0.2: selection pending for the next step. */
  pending?: unknown
  /** Route used by the latest recorded request. */
  lastUsed?: unknown
}

/** The `sessionProjections` surface the resolver reads. */
interface SessionProjectionsLike {
  getProjections?(session: SessionLike, keys?: readonly string[]): { values?: Record<string, unknown> } | undefined
  stateOf?(session: SessionLike, key: string): unknown
}

/** The `agentDefaultModel` surface used when the Session has no route yet. */
interface AgentDefaultModelLike {
  currentSelection?(): { provider?: string; model?: string } | null | undefined
}

/** Narrow one unknown selection to a concrete provider/model pair. */
function routeOf(value: unknown): SessionModelRoute | null {
  if (value === null || typeof value !== 'object') return null
  const record = value as { provider?: unknown; model?: unknown }
  if (typeof record.provider !== 'string' || typeof record.model !== 'string') return null
  if (record.provider.length === 0 || record.model.length === 0) return null
  return { provider: record.provider, model: record.model }
}

/**
 * Pick the active route from one projected `modelSelection` view.
 *
 * @param value the projection value, in either the new or legacy shape.
 * @returns the preferred route, or null when the view carries none.
 */
export function projectedModelRoute(value: unknown): SessionModelRoute | null {
  if (value === null || typeof value !== 'object') return null
  const selection = value as ProjectedSelection
  return routeOf(selection.next) ?? routeOf(selection.pending) ?? routeOf(selection.lastUsed)
}

/**
 * Read a Session's route from the projection registry, then the deployment
 * default. Projection read failures never break a draft: they fall through.
 *
 * @param ctx plugin context exposing `get(name)`.
 * @param session the live Session whose route is wanted, when available.
 * @returns an exact provider/model route, or null when none is known.
 */
export function resolveSessionModelRoute(ctx: Pick<DshContext, 'get'>, session: SessionLike | undefined): SessionModelRoute | null {
  if (session !== undefined) {
    const projections = ctx.get<SessionProjectionsLike>('sessionProjections')
    try {
      if (typeof projections?.getProjections === 'function') {
        const snapshot = projections.getProjections(session, ['modelSelection'])
        const routed = projectedModelRoute(snapshot?.values?.modelSelection)
        if (routed !== null) return routed
      } else if (typeof projections?.stateOf === 'function') {
        const routed = projectedModelRoute(projections.stateOf(session, 'modelSelection'))
        if (routed !== null) return routed
      }
    } catch {
      // A composition without that projection falls back to the default route.
    }
  }
  const defaults = ctx.get<AgentDefaultModelLike>('agentDefaultModel')
  if (typeof defaults?.currentSelection === 'function') {
    return routeOf(defaults.currentSelection())
  }
  return null
}
