/**
 * The MCP card's Host routes.
 *
 * The MCP server is configured in the profile row, but the GUI cannot read the
 * profile from the browser. These exact POST routes are that door:
 *
 *   state        the model settings, the runtime status, the local bearer token, and whether the card may edit
 *   catalog      the Host model catalog the model picker renders
 *   settingsSet  persist the default provider/model and/or the on/off switch into the profile row
 *   cleanupSet   persist the automatic-cleanup rules into the profile row
 *   cleanup      clean the chats, checkouts, and branches this server created
 *
 * Configuration edits go through the configuration editor, which reloads the
 * plugin row through the normal Loader path; the settings fields converge on
 * the next mount.
 */
import type { ConfigEditorService, ConnectionService, DshContext, Disposer, FetchRoute, Logger } from '../host/dsh.ts'
import { jsonResponse, readJsonPayload } from '../lib/host-http.ts'
import { ProtocolError } from '../lib/remote-protocol.ts'
import type { McpCleanup } from '../lib/mcp/cleanup.ts'
import type {
  FailureInfo,
  McpCardState,
  McpCatalogView,
  McpCleanupReport,
  McpCleanupSettingsPatch,
  McpCleanupSettingsView,
  McpCleanupStateView,
  McpServerStatusView,
  McpSettingsPatch,
  McpSettingsView,
} from '../shared/protocol.ts'

/** The Host route prefix, relative to the page. */
export const MCP_PATH_PREFIX = '/api/personal-hub-mcp'

/** Every route this module registers, in one place so a rename stays in sync. */
export const MCP_ENDPOINTS = ['state', 'catalog', 'settingsSet', 'cleanupSet', 'cleanup'] as const

/** One endpoint name. */
type Endpoint = typeof MCP_ENDPOINTS[number]

/** The package name the profile row carries. */
const ROW_PACKAGE = '@onetwoten/doct-dsh-plugin'

/** Longest provider or model id the card may save. */
const MAX_ID = 200

/** Longest reasoning-effort id the card may save. */
const MAX_EFFORT = 100

/** What the routes read and drive in the mounted feature. */
export interface McpRouteDeps {
  logger: Logger
  /** The model settings this mount runs with. */
  settings(): McpSettingsView
  /** Adopt a saved edit without waiting for the row to remount. */
  applySettings(next: McpSettingsView): void
  /** The Host model catalog the picker renders. */
  catalog(): Promise<McpCatalogView>
  /** The runtime state of the server, for the card's status line. */
  server(): McpServerStatusView
  /**
   * The bearer token local MCP clients present, read from the private data
   * directory. Null until the server has generated it for the first time.
   */
  token(): Promise<string | null>
  /** What the cleanup section shows, and the pass it runs. */
  cleanup: {
    state(): Promise<McpCleanupStateView>
    /** Adopt a saved cleanup edit without waiting for the row to remount. */
    applySettings(next: McpCleanupSettingsView): void
    run: McpCleanup['run']
  }
}

/**
 * Mount the card's routes over the Connection service.
 *
 * @param ctx Harness plugin context, used for the configuration editor.
 * @param deps the mounted feature's settings, catalog, and status.
 * @returns disposer that withdraws the routes
 */
export function mountMcpRoutes(ctx: DshContext, deps: McpRouteDeps): Disposer {
  const connection = ctx.get<ConnectionService>('connection')
  if (connection?.fetch !== undefined && typeof connection.fetch.register === 'function') {
    return registerRoutes(ctx, connection.fetch.register.bind(connection.fetch), deps)
  }
  // A profile whose Connection loads after this row still gets the card:
  // `ctx.inject` runs the registration when the service arrives.
  if (typeof ctx.inject !== 'function') {
    deps.logger.info('mcp: the connection service is absent, so the settings card has no Host side')
    return () => {}
  }

  let routeDisposer: Disposer | undefined
  let fiber: { dispose?(): void } | undefined
  try {
    fiber = ctx.inject(['connection'], (scoped) => {
      const scopedConnection = scoped.get<ConnectionService>('connection')
      if (scopedConnection?.fetch === undefined || typeof scopedConnection.fetch.register !== 'function') {
        deps.logger.warn('mcp: the connection service exposes no Fetch routes; the settings card has no Host side')
        return
      }
      routeDisposer = registerRoutes(ctx, scopedConnection.fetch.register.bind(scopedConnection.fetch), deps)
    })
  } catch (error) {
    deps.logger.warn('mcp: cannot wait for the connection service: %s', messageOf(error))
    return () => {}
  }

  return () => {
    try {
      routeDisposer?.()
    } catch (error) {
      deps.logger.warn('mcp: route disposal failed: %s', messageOf(error))
    }
    routeDisposer = undefined
    try {
      fiber?.dispose?.()
    } catch {
      // The owning fiber is already gone when its parent disposes it.
    }
  }
}

/**
 * Register one exact POST route per endpoint.
 * @param ctx Harness plugin context.
 * @param register the Connection service's Fetch registrar.
 * @param deps the feature's settings, catalog, and status.
 */
function registerRoutes(
  ctx: DshContext,
  register: (route: FetchRoute) => Disposer,
  deps: McpRouteDeps,
): Disposer {
  const disposers: Disposer[] = []
  for (const endpoint of MCP_ENDPOINTS) {
    const route: FetchRoute = {
      path: `${MCP_PATH_PREFIX}/${endpoint}`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request: Request) => {
        const payload = await readJsonPayload(request)
        if (payload === undefined) {
          return jsonResponse(failure('input/invalid', 'The request body is not valid JSON'))
        }
        return jsonResponse(await dispatch(ctx, deps, endpoint, payload))
      },
    }
    try {
      disposers.push(register(route))
    } catch (error) {
      deps.logger.error('mcp: cannot register %s: %s', route.path, messageOf(error))
    }
  }

  if (disposers.length === 0) {
    deps.logger.error('mcp: no card route could be registered')
  } else {
    deps.logger.info('mcp: %d routes are open under %s for this browser', disposers.length, MCP_PATH_PREFIX)
  }

  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch (error) {
        deps.logger.warn('mcp: route dispose failed: %s', messageOf(error))
      }
    }
  }
}

/**
 * Run one card call, folding every failure into the envelope.
 * @param ctx Harness plugin context.
 * @param deps the feature's settings, catalog, and status.
 * @param endpoint route name.
 * @param payload call arguments.
 */
async function dispatch(
  ctx: DshContext,
  deps: McpRouteDeps,
  endpoint: Endpoint,
  payload: Record<string, unknown>,
): Promise<{ ok: true; value: unknown } | { ok: false; error: FailureInfo }> {
  try {
    switch (endpoint) {
      case 'state':
        return { ok: true, value: await cardState(ctx, deps) }
      case 'catalog':
        return { ok: true, value: await catalogOf(deps) }
      case 'settingsSet':
        return { ok: true, value: await settingsSet(ctx, deps, payload) }
      case 'cleanupSet':
        return { ok: true, value: await cleanupSet(ctx, deps, payload) }
      case 'cleanup':
        return { ok: true, value: await cleanupRun(deps, payload) }
      default:
        return failure('input/unknown-endpoint', `Unknown MCP route "${String(endpoint)}"`)
    }
  } catch (error) {
    deps.logger.warn('mcp: %s failed: %s', endpoint, messageOf(error))
    return failureOf(error)
  }
}

/** The model settings, the runtime status, and whether this composition may edit them. */
async function cardState(ctx: DshContext, deps: McpRouteDeps): Promise<McpCardState> {
  let cleanup: McpCleanupStateView
  try {
    cleanup = await deps.cleanup.state()
  } catch (error) {
    deps.logger.warn('mcp: cannot read the cleanup state: %s', messageOf(error))
    cleanup = {
      pending: 0,
      settings: {
        enabled: false,
        afterHours: 0,
        archiveSession: true,
        removeWorktree: true,
        deleteBranch: true,
      },
      last: null,
    }
  }
  return {
    writable: editorOf(ctx) !== undefined,
    settings: deps.settings(),
    server: deps.server(),
    token: await tokenOf(deps),
    cleanup,
  }
}

/**
 * Read the local bearer token for the card, folding a read failure into null.
 * @param deps the feature's token reader.
 */
async function tokenOf(deps: McpRouteDeps): Promise<string | null> {
  try {
    return await deps.token()
  } catch (error) {
    deps.logger.warn('mcp: cannot read the local token: %s', messageOf(error))
    return null
  }
}

/**
 * Run one cleanup pass from the card.
 *
 * The card sends no selection: "Dọn dẹp ngay" is the manual pass, so it cleans
 * every finished chat the registry still lists as pending — the same set the
 * card counts under the button. An explicit `sessionIds` limits the pass to
 * those chats; either way the profile's `mcp.cleanup` rules decide what happens
 * to each chat, and the configured `afterHours` delay only governs the
 * automatic pass, never this button.
 *
 * @param deps the feature's cleanup runner.
 * @param payload the card's request.
 */
async function cleanupRun(deps: McpRouteDeps, payload: Record<string, unknown>): Promise<McpCleanupReport> {
  const dryRun = payload.dryRun === undefined
    ? false
    : typeof payload.dryRun === 'boolean' ? payload.dryRun : invalid('dryRun must be true or false')
  const sessionIds = optionalIds(payload.sessionIds)
  // The runner asks for an explicit selection; with no ids named, that is
  // every finished chat still waiting, not an empty request.
  const selection = sessionIds === undefined || sessionIds.length === 0
    ? { all: true as const }
    : { sessionIds }
  return await deps.cleanup.run({ dryRun, ...selection })
}

/** One optional list of bounded ids. */
function optionalIds(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value)) return invalid('sessionIds must be an array of strings')
  if (value.length > 100) return invalid('sessionIds has more than 100 entries')
  return value.map((item) => {
    if (typeof item !== 'string' || item.trim().length === 0) {
      return invalid('sessionIds must contain non-empty strings')
    }
    return item.trim()
  })
}

/** Throw the card's validation failure. */
function invalid(message: string): never {
  throw new ProtocolError('input/invalid', message)
}

/**
 * The Host model catalog, with a readable failure instead of an empty picker.
 * @param deps the feature's catalog reader.
 */
async function catalogOf(deps: McpRouteDeps): Promise<McpCatalogView> {
  try {
    return await deps.catalog()
  } catch (error) {
    throw new ProtocolError('catalog/failed', `Cannot read the model catalog: ${messageOf(error)}`)
  }
}

/**
 * Persist the default route and/or the on/off switch into the profile's plugin row.
 *
 * Switching the server on or off changes `mcp.enabled`; the configuration
 * editor reloads the plugin row, so the new mount either opens the loopback
 * listener or withdraws it. Every other key in the row is left untouched.
 *
 * @param ctx Harness plugin context.
 * @param deps the feature's settings.
 * @param payload the edit the card sent.
 */
async function settingsSet(
  ctx: DshContext,
  deps: McpRouteDeps,
  payload: Record<string, unknown>,
): Promise<{ settings: McpSettingsView }> {
  const editor = editorOf(ctx)
  if (editor === undefined) {
    throw new ProtocolError('config/unavailable', 'This build cannot edit configuration from the UI')
  }
  const current = deps.settings()
  const next = mergeSettings(current, payload)
  // A reload of the plugin row restarts the server; an unchanged form should not.
  if (sameSettings(current, next)) return { settings: current }

  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE)
  if (entry === undefined) {
    throw new ProtocolError('config/unknown-entry', 'The plugin row is missing from this profile configuration')
  }
  await editor.edit(entry, (raw) => writeRow(raw, next))
  try {
    deps.applySettings(next)
  } catch (error) {
    deps.logger.warn('mcp: the saved settings could not be adopted in place: %s', messageOf(error))
  }
  return { settings: next }
}

/**
 * Persist the automatic-cleanup rules into the profile's plugin row.
 *
 * Turning the schedule on (or off) takes effect on this mount immediately, so
 * the operator does not have to wait for the row to reload; the pass itself
 * still follows the delay already configured.
 *
 * @param ctx Harness plugin context.
 * @param deps the feature's cleanup state.
 * @param payload the edit the card sent.
 */
async function cleanupSet(
  ctx: DshContext,
  deps: McpRouteDeps,
  payload: Record<string, unknown>,
): Promise<{ cleanup: McpCleanupStateView }> {
  const editor = editorOf(ctx)
  if (editor === undefined) {
    throw new ProtocolError('config/unavailable', 'This build cannot edit configuration from the UI')
  }
  const current = await deps.cleanup.state()
  const next = mergeCleanup(current.settings, payload)
  if (sameCleanup(current.settings, next)) return { cleanup: current }

  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE)
  if (entry === undefined) {
    throw new ProtocolError('config/unknown-entry', 'The plugin row is missing from this profile configuration')
  }
  await editor.edit(entry, (raw) => writeCleanupRow(raw, next))
  try {
    deps.cleanup.applySettings(next)
  } catch (error) {
    deps.logger.warn('mcp: the saved cleanup settings could not be adopted in place: %s', messageOf(error))
  }
  return { cleanup: { ...current, settings: next } }
}

/** Validate one cleanup edit, keeping every field the card left out. */
function mergeCleanup(
  current: McpCleanupSettingsView,
  payload: McpCleanupSettingsPatch & Record<string, unknown>,
): McpCleanupSettingsView {
  const enabled = payload.enabled === undefined ? current.enabled : asBoolean(payload.enabled, 'enabled')
  const afterHours = payload.afterHours === undefined
    ? current.afterHours
    : wholeNumber(payload.afterHours, 'afterHours', 0, 8760)
  return { ...current, enabled, afterHours }
}

/** One boolean field. */
function asBoolean(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') throw new ProtocolError('input/invalid', `${name} must be true or false`)
  return value
}

/** One bounded whole-number field. */
function wholeNumber(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new ProtocolError('input/invalid', `${name} must be a whole number`)
  }
  if (value < min || value > max) {
    throw new ProtocolError('input/invalid', `${name} must be between ${min} and ${max}`)
  }
  return value
}

/** Whether two cleanup snapshots ask for the same schedule. */
function sameCleanup(left: McpCleanupSettingsView, right: McpCleanupSettingsView): boolean {
  return left.enabled === right.enabled && left.afterHours === right.afterHours
}

/** The configuration editor, when this composition can rewrite the profile. */
function editorOf(ctx: DshContext): ConfigEditorService | undefined {
  const service = ctx.get<ConfigEditorService>('configEditor')
  return service !== undefined && typeof service.edit === 'function' && typeof service.entries === 'function'
    ? service
    : undefined
}

/**
 * Validate one edit against the current settings.
 *
 * The route is a pair: a provider without a model (or the reverse) cannot run
 * anything, so the card is refused instead of saving a half-filled default.
 *
 * @param current the settings this mount runs with.
 * @param payload the edit the card sent.
 */
function mergeSettings(current: McpSettingsView, payload: McpSettingsPatch & Record<string, unknown>): McpSettingsView {
  const enabled = payload.enabled === undefined ? current.enabled : asBoolean(payload.enabled, 'enabled')
  const provider = payload.provider === undefined ? current.provider : text(payload.provider, 'provider', MAX_ID)
  const model = payload.model === undefined ? current.model : text(payload.model, 'model', MAX_ID)
  const reasoningEffort = payload.reasoningEffort === undefined
    ? current.reasoningEffort
    : text(payload.reasoningEffort, 'reasoningEffort', MAX_EFFORT)
  if ((provider.length > 0) !== (model.length > 0)) {
    throw new ProtocolError('input/invalid', 'provider and model must be set together, or both cleared')
  }
  return { enabled, provider, model, reasoningEffort }
}

/** One string field with a length bound. */
function text(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string') throw new ProtocolError('input/invalid', `${name} must be a string`)
  const trimmed = value.trim()
  if (trimmed.length > max) {
    throw new ProtocolError('input/invalid', `${name} is longer than ${max} characters`)
  }
  return trimmed
}

/** Whether two settings snapshots ask for the same route and switch state. */
function sameSettings(left: McpSettingsView, right: McpSettingsView): boolean {
  return left.enabled === right.enabled
    && left.provider === right.provider
    && left.model === right.model
    && left.reasoningEffort === right.reasoningEffort
}

/**
 * Write the card's model fields and on/off switch into one profile row, leaving
 * every other key — the port, the approval policy, and every other feature — untouched.
 *
 * @param raw the row as the configuration editor holds it.
 * @param settings the next settings.
 */
function writeRow(raw: unknown, settings: McpSettingsView): Record<string, unknown> {
  const row = record(raw)
  return {
    ...row,
    mcp: {
      ...record(row.mcp),
      enabled: settings.enabled,
      provider: settings.provider,
      model: settings.model,
      reasoningEffort: settings.reasoningEffort,
    },
  }
}

/**
 * Write the card's cleanup schedule into one profile row, leaving the
 * archive/worktree/branch rules it does not edit — and every other key —
 * untouched.
 *
 * @param raw the row as the configuration editor holds it.
 * @param settings the next cleanup settings.
 */
function writeCleanupRow(raw: unknown, settings: McpCleanupSettingsView): Record<string, unknown> {
  const row = record(raw)
  const mcp = record(row.mcp)
  return {
    ...row,
    mcp: {
      ...mcp,
      cleanup: {
        ...record(mcp.cleanup),
        enabled: settings.enabled,
        afterHours: settings.afterHours,
      },
    },
  }
}

/** A plain object, or an empty one. */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

/** The Remote failure envelope. */
function failure(code: string, message: string): { ok: false; error: FailureInfo } {
  return { ok: false, error: { code, message } }
}

/** Turn a thrown value into the failure the card shows. */
function failureOf(error: unknown): { ok: false; error: FailureInfo } {
  if (error instanceof ProtocolError) return failure(error.code, error.message)
  return failure('system/failed', messageOf(error))
}

/** Message of an unknown thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
