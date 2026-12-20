/**
 * Live subagent model policy from an OpenCode Go-style LLM catalog.
 *
 * Older DSH releases recorded one `subagent/model-selection-policy` event per
 * Session holding exact provider/model routes. Since DSH 0.2.2-rc.3 the
 * delegation tools read the Host setting `subagent-model-selection-settings`
 * at each call through `ctx.subagentModelSelection.allowedRoutes()`, and
 * recorded policy events are ignored. The feature therefore keeps that setting
 * in step with the provider's live `listModels()` answer on DSH 0.3+, and keeps
 * the per-Session event path only for older Hosts that have no
 * `subagentModelSelection` service.
 *
 * The feature deliberately does not own an LLM route. `dsh-opencode-go` stays
 * the adapter; this only feeds its live catalog into the subagent policy.
 */
import type { DshContext, Disposer, Logger } from '../host/dsh.ts'

/** One exact provider/model route in a subagent policy. */
export interface ModelRoute {
  provider: string
  model: string
}

/** The configuration slice driving this feature. */
export interface OpencodeSubagentFeatureConfig {
  enabled: boolean
  provider: string
}

/** The small piece of `ctx.llm` this feature uses. */
interface LlmCatalogService {
  listModels?(provider: string): Promise<readonly { id?: unknown; provider?: unknown }[]>
}

/** One Session event as the projection reads it. */
interface PolicyEvent {
  type?: string
  data?: { allowedModels?: unknown }
}

/** The Session surface needed by the legacy policy sampler. */
interface PolicySession {
  header?: { origin?: string; parentSession?: string; [key: string]: unknown }
  append?(type: string, data: unknown): void
  snapshotEvents?(): readonly PolicyEvent[]
}

/** Payload of `agent/created`. */
interface AgentCreated {
  agent?: { session?: PolicySession }
}

/** The DSH 0.2.3+ Host setting owner read by model-selectable subagent tools. */
interface SubagentModelSelectionService {
  allowedRoutes(): readonly unknown[] | undefined
}

/** The `settings` service slice used to persist the live allowlist. */
interface SettingsService {
  update(ns: string, patch: object, expectedRevision?: number): Promise<void>
}

/** Profile entry id of DSH's subagent model-selection setting. */
export const SUBAGENT_SETTINGS_NAMESPACE = 'subagent-model-selection-settings'

/** Legacy Session event carrying a per-Session allowlist. */
const POLICY_EVENT = 'subagent/model-selection-policy'

/**
 * Turn one live catalog answer into unique, non-empty exact routes.
 * Exported for a focused unit test without mounting a Host.
 */
export function allowedModelsFrom(models: readonly unknown[], provider: string): ModelRoute[] {
  const seen = new Set<string>()
  const routes: ModelRoute[] = []
  for (const entry of models) {
    if (typeof entry !== 'object' || entry === null) continue
    const id = (entry as { id?: unknown }).id
    if (typeof id !== 'string' || id.length === 0 || seen.has(id)) continue
    seen.add(id)
    routes.push({ provider, model: id })
  }
  return routes
}

/** Whether two route lists name the same exact routes in the same order. */
export function sameAllowedRoutes(left: readonly ModelRoute[], right: readonly ModelRoute[]): boolean {
  if (left.length !== right.length) return false
  return left.every((route, index) => route.provider === right[index]?.provider && route.model === right[index]?.model)
}

/** Narrow an unknown allowlist to exact routes. */
function routesOf(value: unknown): ModelRoute[] | undefined {
  if (!Array.isArray(value)) return undefined
  const routes: ModelRoute[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue
    const provider = (item as { provider?: unknown }).provider
    const model = (item as { model?: unknown }).model
    if (typeof provider !== 'string' || provider.length === 0) continue
    if (typeof model !== 'string' || model.length === 0) continue
    routes.push({ provider, model })
  }
  return routes
}

/** Read an already recorded policy from a Session log, if any (legacy path). */
function recordedPolicy(session: PolicySession | undefined): ModelRoute[] | undefined {
  const events = session?.snapshotEvents?.() ?? []
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]
    if (event?.type !== POLICY_EVENT) continue
    const allowed = event.data?.allowedModels
    if (!Array.isArray(allowed)) return undefined
    const routes: ModelRoute[] = []
    const seen = new Set<string>()
    for (const raw of allowed) {
      if (typeof raw !== 'object' || raw === null) continue
      const provider = (raw as { provider?: unknown }).provider
      const model = (raw as { model?: unknown }).model
      if (typeof provider !== 'string' || provider.length === 0) continue
      if (typeof model !== 'string' || model.length === 0) continue
      const key = `${provider}\0${model}`
      if (seen.has(key)) continue
      seen.add(key)
      routes.push({ provider, model })
    }
    return routes.length > 0 ? routes : undefined
  }
  return undefined
}

/**
 * @param ctx Harness plugin context.
 * @param config normalized slice for this feature.
 * @param deps shared feature dependencies.
 */
export function mountOpencodeSubagent(
  ctx: DshContext,
  config: OpencodeSubagentFeatureConfig,
  deps: { logger: Logger },
): Disposer {
  const { logger } = deps
  const llm = ctx.get<LlmCatalogService>('llm')
  const selection = ctx.get<SubagentModelSelectionService>('subagentModelSelection')
  if (typeof selection?.allowedRoutes === 'function') {
    const settings = ctx.get<SettingsService>('settings')
    const listModels = llm?.listModels
    if (typeof listModels !== 'function' || typeof settings?.update !== 'function') {
      logger.warn('personal-hub: subagent model selection is present but llm.listModels or settings is unavailable; the allowlist is left unchanged')
      return () => {}
    }
    return mountModelSelectionSync(ctx, config, { listModels: listModels.bind(llm) }, selection, settings, logger)
  }
  return mountLegacyPolicySampler(ctx, config, llm, logger)
}

/**
 * DSH 0.2.3+: keep the global `subagent-model-selection-settings` allowlist in
 * step with the provider's live catalog. The setting is sampled at every
 * delegation call, so an edit applies to running, restored and child Sessions.
 */
function mountModelSelectionSync(
  ctx: DshContext,
  config: OpencodeSubagentFeatureConfig,
  llm: LlmCatalogService & { listModels(provider: string): Promise<readonly { id?: unknown; provider?: unknown }[]> },
  selection: SubagentModelSelectionService,
  settings: SettingsService,
  logger: Logger,
): Disposer {
  let disposed = false
  let lastKnown: ModelRoute[] = []
  let queue: Promise<void> = Promise.resolve()
  const listModels = llm.listModels

  const readLive = async (): Promise<ModelRoute[]> => {
    const models = await listModels.call(llm, config.provider)
    const routes = allowedModelsFrom(models, config.provider)
    if (routes.length === 0) throw new Error(`no models advertised by ${config.provider}`)
    lastKnown = routes
    return routes
  }

  const currentRoutes = (): ModelRoute[] | undefined => {
    try {
      return routesOf(selection.allowedRoutes())
    } catch {
      // Enabled but empty/malformed: the next successful sync repairs it.
      return undefined
    }
  }

  const sync = async (): Promise<void> => {
    if (disposed) return
    let routes: ModelRoute[]
    try {
      routes = await readLive()
    } catch (error) {
      if (lastKnown.length === 0) {
        logger.warn('personal-hub: cannot read %s models for subagents: %s', config.provider, String(error))
        return
      }
      routes = lastKnown
      logger.warn('personal-hub: using last known %s models for subagents: %s', config.provider, String(error))
    }
    if (disposed) return
    const current = currentRoutes()
    if (current !== undefined && sameAllowedRoutes(current, routes)) return
    try {
      await settings.update(SUBAGENT_SETTINGS_NAMESPACE, { enabled: true, allowedModels: routes })
      if (!disposed) logger.info('personal-hub: subagent models synced from %s (%d)', config.provider, routes.length)
    } catch (error) {
      logger.warn('personal-hub: cannot update %s from %s: %s', SUBAGENT_SETTINGS_NAMESPACE, config.provider, String(error))
    }
  }

  /** Serialize catalog reads and settings writes; a failed pass never blocks the next. */
  const schedule = (): void => {
    queue = queue.then(sync, sync).catch((error: unknown) => {
      logger.warn('personal-hub: subagent model sync failed: %s', String(error))
    })
  }

  const offs: Disposer[] = []
  if (typeof ctx.on === 'function') {
    try {
      offs.push(ctx.on('agent/created' as never, ((payload: AgentCreated) => {
        // Child Sessions inherit the global setting; only a top-level Agent is a refresh point.
        if (payload?.agent?.session?.header?.origin === 'subagent') return
        schedule()
      }) as never))
    } catch (error) {
      logger.warn('personal-hub: cannot watch agent/created for subagent model sync: %s', String(error))
    }
    try {
      offs.push(ctx.on('llm/models-updated' as never, ((provider: string) => {
        if (provider === config.provider) schedule()
      }) as never))
    } catch (error) {
      logger.warn('personal-hub: cannot watch llm/models-updated for subagent model sync: %s', String(error))
    }
    try {
      offs.push(ctx.on('llm/adapters-updated' as never, (() => schedule()) as never))
    } catch (error) {
      logger.warn('personal-hub: cannot watch llm/adapters-updated for subagent model sync: %s', String(error))
    }
  }

  // Reconcile once shortly after the plugin loads, so a catalog that refreshed
  // while DSH was closed is applied without waiting for the next chat, and so
  // the settings row is edited after profile boot has settled.
  const initialSync = setTimeout(schedule, 250)
  initialSync.unref?.()

  return () => {
    disposed = true
    clearTimeout(initialSync)
    for (const off of offs) {
      try {
        off()
      } catch {
        // The owning fiber already withdrew the listener.
      }
    }
  }
}

/**
 * Pre-0.2.3 DSH: append the live allowlist to every fresh top-level Session as
 * its durable policy event. Kept only for Hosts without
 * `ctx.subagentModelSelection`.
 */
function mountLegacyPolicySampler(
  ctx: DshContext,
  config: OpencodeSubagentFeatureConfig,
  llm: LlmCatalogService | undefined,
  logger: Logger,
): Disposer {
  if (llm?.listModels === undefined) {
    logger.warn('personal-hub: llm.listModels unavailable; subagent models keep their existing policy')
    return () => {}
  }
  const sessions = ctx.get<{ get(sessionId: string): PolicySession | undefined }>('sessions')
  let disposed = false
  let lastKnown: ModelRoute[] = []
  const listModels = llm.listModels

  const readLive = async (): Promise<ModelRoute[]> => {
    const models = await listModels.call(llm, config.provider)
    const routes = allowedModelsFrom(models, config.provider)
    if (routes.length === 0) throw new Error(`no models advertised by ${config.provider}`)
    lastKnown = routes
    return routes
  }

  const onAgentCreated = async (payload: AgentCreated): Promise<void> => {
    if (disposed) return
    const session = payload?.agent?.session
    if (session?.append === undefined) return
    if (recordedPolicy(session) !== undefined) return

    // Children inherit the exact routes their parent was admitted with.
    if (session.header?.origin === 'subagent') {
      const parentId = session.header.parentSession
      const inherited = typeof parentId === 'string'
        ? recordedPolicy(sessions?.get(parentId))
        : undefined
      if (inherited !== undefined) {
        session.append(POLICY_EVENT, { allowedModels: inherited })
        return
      }
    }

    let allowedModels: ModelRoute[]
    try {
      allowedModels = await readLive()
    } catch (error) {
      if (lastKnown.length === 0) {
        logger.warn('personal-hub: cannot read %s models for subagents: %s', config.provider, String(error))
        return
      }
      allowedModels = lastKnown
      logger.warn('personal-hub: using last known %s models for subagents: %s', config.provider, String(error))
    }
    if (disposed) return
    session.append(POLICY_EVENT, { allowedModels })
    logger.info('personal-hub: subagent models synced from %s (%d)', config.provider, allowedModels.length)
  }

  const off = ctx.on?.('agent/created' as never, onAgentCreated as never)
  return () => {
    disposed = true
    off?.()
  }
}
