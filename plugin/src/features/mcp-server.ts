/**
 * MCP server: other coding agents call into DSH.
 *
 * The server is local-only and opt-in. It borrows the harness web server when
 * the composition mounts one (the Desktop case), otherwise it opens a private
 * loopback listener. Every task becomes a real DSH Session, so the user sees
 * and can take over the same work in the GUI.
 *
 * Protocol core: `lib/mcp/protocol.ts`. Tools: `lib/mcp/tools.ts`. Task runner:
 * `lib/mcp/tasks.ts`. Trust gate and carriers: `lib/mcp/http.ts`.
 */
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { DshContext, Disposer, Logger, WebServerService } from '../host/dsh.ts'
import type { McpConfig } from '../lib/config.ts'
import { createCommandRunner } from '../lib/git-run.ts'
import { gitStateStore } from '../lib/git-state.ts'
import { keepSessionFolder } from '../lib/checkout-policy.ts'
import { markPluginArchive } from '../lib/archive-guard.ts'
import { removeChatCheckouts } from '../lib/session-checkout.ts'
import {
  createMcpFetchHandler,
  isLoopbackHost,
  registerWebServerRoute,
  startMcpListener,
} from '../lib/mcp/http.ts'
import type { FetchHandler } from '../lib/mcp/http.ts'
import { McpProtocol, SUPPORTED_PROTOCOL_VERSIONS } from '../lib/mcp/protocol.ts'
import { createDshDriver } from '../lib/mcp/driver.ts'
import type { McpModelSelection } from '../lib/mcp/driver.ts'
import { createMcpCleanup } from '../lib/mcp/cleanup.ts'
import type { McpCleanup, McpCleanupRuntime } from '../lib/mcp/cleanup.ts'
import { McpSessionRegistry } from '../lib/mcp/sessions.ts'
import { MCP_INSTRUCTIONS, createMcpTools } from '../lib/mcp/tools.ts'
import { McpTaskManager } from '../lib/mcp/tasks.ts'
import type { SessionEvent } from '../lib/turn-report.ts'
import { expandHome, pluginDataDir } from '../lib/paths.ts'
import { writeJsonFile } from '../lib/state-store.ts'
import type { McpCleanupStateView, McpServerStatusView, McpSettingsView } from '../shared/protocol.ts'
import { mountMcpRoutes } from './mcp-routes.ts'

/** Identity this server publishes in `initialize` and `server/discover`. */
export const MCP_SERVER_INFO = {
  name: 'dsh',
  title: 'DeepSeek Harness',
  version: '0.1.0',
  description: 'Delegate coding tasks to DeepSeek Harness Sessions and read their results.',
}

/** Credential reference the token is also stored under, when the store is writable. */
export const MCP_TOKEN_CREDENTIAL = 'DSH_MCP_TOKEN'

/** How long one Git checkout removal may take before it is reported as a failure. */
const CHECKOUT_TIMEOUT_MS = 120000

/** The `workspaceRegistry` surface cleanup calls. */
interface WorkspaceRegistryLike {
  archiveSession?(sessionId: string, options?: { stopActivity?: boolean }): Promise<unknown>
}

/** What the feature receives. */
export interface McpServerDeps {
  logger: Logger
}

/** The published runtime status, written to `status.json` for debugging. */
interface McpStatus {
  state: 'starting' | 'listening' | 'error' | 'stopped'
  transport: 'web-server' | 'listener'
  url: string | null
  path: string
  protocolVersions: string[]
  pid: number
  startedAt: string
  updatedAt: string
  tokenFile: string
  tasks: { total: number; running: number }
  lastError: string | null
}

/**
 * Mount the MCP server feature.
 *
 * @param ctx harness plugin context.
 * @param config the normalized `mcp` slice.
 * @param deps logger.
 * @returns disposer that withdraws the route and the settings card, stops the listener, and aborts tasks.
 */
export function mountMcpServer(ctx: DshContext, config: McpConfig, deps: McpServerDeps): Disposer {
  const logger = deps.logger
  const dataDir = config.dataDir.length > 0
    ? expandHome(config.dataDir)
    : join(pluginDataDir('personal-hub'), 'mcp')
  const endpointFile = join(dataDir, 'endpoint.json')
  const statusFile = join(dataDir, 'status.json')
  const tokenFile = join(dataDir, 'token')

  const startedAt = new Date().toISOString()
  const status: McpStatus = {
    state: 'starting',
    transport: 'listener',
    url: null,
    path: config.path,
    protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
    pid: process.pid,
    startedAt,
    updatedAt: startedAt,
    tokenFile,
    tasks: { total: 0, running: 0 },
    lastError: null,
  }

  let disposed = false
  const sessionDriver = createDshDriver(ctx, { logger, defaultCwd: config.defaultCwd })
  if (sessionDriver === undefined) {
    if (config.enabled) logger.error('mcp: sessionController is absent; the server stays off')
    else logger.info('mcp: sessionController is absent; the settings card has no Host side')
    return () => {}
  }

  /** The live model settings; the card may rewrite them without a remount. */
  const settings: McpSettingsView = {
    enabled: config.enabled,
    provider: config.provider,
    model: config.model,
    reasoningEffort: config.reasoningEffort,
  }
  const cleanupSettings = { ...config.cleanup }
  /** The bearer token this process serves, once generated or read back from disk. */
  let bearerToken: string | null = null
  const sessionRegistry = new McpSessionRegistry(join(dataDir, 'sessions.json'))
  // A task can only run in this process, so anything the previous process left
  // marked `running` is interrupted and must become cleanable.
  const registryReady = sessionRegistry.load()
    .then(async () => {
      const settled = await sessionRegistry.reconcileRunning(Date.now())
      if (settled > 0) logger.info('mcp: settled %d interrupted MCP chat(s) from a previous run', settled)
    })
    .catch((error: unknown) => {
      logger.warn('mcp: cannot reconcile the MCP session record: %s', messageOf(error))
    })
  const gitRunner = createCommandRunner({ ctx, logger, timeoutMs: CHECKOUT_TIMEOUT_MS })
  const cleanupRuntime = createCleanupRuntime(ctx, logger, gitRunner)
  let cleanupRunner: McpCleanup | undefined

  const defaultSelection = defaultSelectionOf(settings)
  const manager = new McpTaskManager({
    driver: sessionDriver,
    logger,
    maxConcurrent: config.maxConcurrent,
    maxTasks: config.maxTasks,
    taskTtlHours: config.taskTtlHours,
    defaultApproval: config.approval,
    executeTimeoutMs: config.executeTimeoutMs,
    waitTimeoutMs: config.waitTimeoutMs,
    history: sessionRegistry,
    onSessionCreated: async (sessionId) => {
      // Only Sessions this server created reach this hook, so pinning one to the
      // directory its caller passed is safe; a caller-owned chat keeps its own
      // policy. With `worktree` on, the Git feature keeps its usual first-message
      // rule instead.
      if (config.worktree) return
      await keepSessionFolder(gitStateStore(), sessionId)
      logger.info('mcp: chat %s keeps the folder its caller chose', sessionId)
    },
    onTaskFinished: () => {
      // A finished task may already be past its delay (afterHours: 0), so try
      // right away instead of waiting for the next schedule tick.
      void cleanupRunner?.runDue().catch((error: unknown) => {
        logger.warn('mcp: cleanup after a finished task failed: %s', messageOf(error))
      })
    },
    ...(defaultSelection === undefined ? {} : { defaultModel: defaultSelection }),
  })
  cleanupRunner = createMcpCleanup({
    registry: sessionRegistry,
    runtime: cleanupRuntime,
    settings: cleanupSettings,
    logger,
  })

  const cleanupView = (): McpCleanupStateView => ({
    pending: 0,
    settings: {
      enabled: cleanupSettings.enabled,
      afterHours: cleanupSettings.afterHours,
      archiveSession: cleanupSettings.archiveSession,
      removeWorktree: cleanupSettings.removeWorktree,
      deleteBranch: cleanupSettings.deleteBranch,
    },
    last: null,
  })
  const cleanupState = async (): Promise<McpCleanupStateView> => {
    const pending = await sessionRegistry.pending()
    const last = await sessionRegistry.last()
    return { ...cleanupView(), pending: pending.length, last }
  }

  const serverView = (): McpServerStatusView => ({
    enabled: config.enabled,
    state: config.enabled ? status.state : 'disabled',
    transport: config.enabled ? status.transport : null,
    url: config.enabled ? status.url : null,
    lastError: config.enabled ? status.lastError : null,
    tasks: {
      total: manager.list({ limit: 1, offset: 0 }).total,
      running: manager.list({ status: 'running', limit: 100, offset: 0 }).total,
    },
  })

  // The card exists even while the server is off: it is how the user picks a
  // default model before opening the loopback door.
  const routesDisposer = mountMcpRoutes(ctx, {
    logger,
    settings: () => ({ ...settings }),
    applySettings: (next) => {
      settings.enabled = next.enabled
      settings.provider = next.provider
      settings.model = next.model
      settings.reasoningEffort = next.reasoningEffort
      manager.setDefaultModel(defaultSelectionOf(settings))
    },
    catalog: () => sessionDriver.modelCatalog(),
    server: serverView,
    token: async () => {
      if (bearerToken !== null) return bearerToken
      try {
        // A mount that starts switched off still lets the card show the token an
        // earlier run generated, so the client configuration can be prepared.
        const stored = (await readFile(tokenFile, 'utf8')).trim()
        if (stored.length > 0) bearerToken = stored
      } catch {
        // No token exists until the server is switched on for the first time.
      }
      return bearerToken
    },
    cleanup: {
      state: cleanupState,
      applySettings: (next) => {
        cleanupSettings.enabled = next.enabled
        cleanupSettings.afterHours = next.afterHours
        // Enabling takes effect now; disabling clears the interval but keeps
        // the runner so the card can turn the schedule back on in this mount.
        if (cleanupSettings.enabled) cleanupRunner?.start()
        else cleanupRunner?.stop()
      },
      run: async (request) => await cleanupRunner!.run(request),
    },
  })
  // Settle interrupted records before any automatic pass can read them.
  void registryReady.then(() => cleanupRunner?.start())
  const shutdown = (): void => {
    cleanupRunner?.dispose()
    routesDisposer()
    manager.dispose()
  }
  if (!config.enabled) {
    logger.info('mcp: disabled by configuration')
    return shutdown
  }
  if (!isLoopbackHost(config.host)) {
    logger.error('mcp: host "%s" is not a loopback address; the server stays off', config.host)
    status.state = 'error'
    status.lastError = `host "${config.host}" is not a loopback address`
    return shutdown
  }

  const tools = createMcpTools({
    driver: sessionDriver,
    manager,
    maxResultChars: config.maxResultChars,
    executeTimeoutMs: config.executeTimeoutMs,
    waitTimeoutMs: config.waitTimeoutMs,
    defaultModel: () => manager.defaultModel,
    cleanup: cleanupRunner,
  })
  const protocol = new McpProtocol({
    tools,
    serverInfo: MCP_SERVER_INFO,
    instructions: MCP_INSTRUCTIONS,
  })

  let handler: FetchHandler | undefined
  let unregisterRoute: Disposer | undefined
  let closeListener: (() => Promise<void>) | undefined
  let detachEvents: Disposer | undefined

  const publish = async (patch: Partial<McpStatus>): Promise<void> => {
    if (disposed && patch.state !== 'stopped') return
    Object.assign(status, patch, {
      updatedAt: new Date().toISOString(),
      tasks: {
        total: manager.list({ limit: 1, offset: 0 }).total,
        running: manager.list({ status: 'running', limit: 100, offset: 0 }).total,
      },
      protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
    })
    try {
      await writeJsonFile(statusFile, status)
    } catch (error) {
      logger.warn('mcp: cannot write status file: %s', messageOf(error))
    }
  }

  const initialize = async (): Promise<void> => {
    await registryReady
    await mkdir(dataDir, { recursive: true })
    const token = await resolveToken(ctx, tokenFile, logger)
    bearerToken = token
    handler = createMcpFetchHandler({
      protocol,
      token,
      path: config.path,
      allowedOrigins: config.allowedOrigins,
      logger,
    })

    const webServer = config.transport === 'auto' ? ctx.get<WebServerService>('webServer') : undefined
    if (webServer !== undefined && typeof webServer.register === 'function' && typeof webServer.getOrigin === 'function') {
      unregisterRoute = registerWebServerRoute(webServer, handler, config.path, logger)
      status.transport = 'web-server'
      status.url = `${webServer.getOrigin().replace(/\/+$/, '')}${config.path}`
      logger.info('mcp: serving %s on the harness web server', status.url)
    } else {
      const listener = await startMcpListener({
        handler,
        host: config.host,
        port: config.port,
        logger,
      })
      closeListener = listener.close
      status.transport = 'listener'
      status.url = `${listener.url}${config.path}`
      logger.info('mcp: listening on %s', status.url)
    }
    status.state = 'listening'
    status.lastError = null
    await writeJsonFile(endpointFile, {
      version: 1,
      transport: status.transport,
      url: status.url,
      path: config.path,
      protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
      pid: process.pid,
      startedAt,
      tokenFile,
    })
    await publish({ state: 'listening' })

    if (typeof ctx.on === 'function') {
      try {
        const register = ctx.on as unknown as (
          event: string,
          listener: (session: { id?: string }, event: SessionEvent) => void,
        ) => Disposer
        detachEvents = register('session/event', (session, event) => {
          if (typeof session?.id === 'string') manager.onSessionEvent(session.id, event)
        })
      } catch (error) {
        logger.warn('mcp: cannot observe session events, progress will be coarser: %s', messageOf(error))
      }
    }
    if (disposed) await teardown()
  }

  const teardown = async (): Promise<void> => {
    manager.dispose()
    protocol.dispose()
    try {
      detachEvents?.()
    } catch {
      // The owning fiber already withdrew it.
    }
    detachEvents = undefined
    try {
      unregisterRoute?.()
    } catch {
      // The route table is already gone.
    }
    unregisterRoute = undefined
    try {
      await closeListener?.()
    } catch {
      // The listener is already closed.
    }
    closeListener = undefined
    try {
      await rm(endpointFile, { force: true })
    } catch {
      // A missing endpoint file is already torn down.
    }
    status.state = 'stopped'
    await publish({ state: 'stopped' })
  }

  const ready = initialize().catch(async (error: unknown) => {
    status.state = 'error'
    status.lastError = messageOf(error)
    logger.error('mcp: cannot start: %s', messageOf(error))
    await publish({ state: 'error', lastError: messageOf(error) }).catch(() => {})
  })

  return () => {
    if (disposed) return
    disposed = true
    cleanupRunner?.dispose()
    routesDisposer()
    void ready.then(() => teardown()).catch((error: unknown) => {
      logger.warn('mcp: teardown failed: %s', messageOf(error))
    })
  }
}

/**
 * Load the bearer token, generating and persisting one on first mount.
 *
 * The token reaches the user through the credential store when it is writable,
 * and always through a private file the stdio shim reads.
 */
async function resolveToken(ctx: DshContext, tokenFile: string, logger: Logger): Promise<string> {
  const credentials = ctx.get<{
    resolve?(ref: string): Promise<{ value?: string } | undefined>
    set?(ref: string, value: string): Promise<unknown>
  }>('credentials')
  let token = ''
  try {
    token = (await readFile(tokenFile, 'utf8')).trim()
  } catch {
    token = ''
  }
  if (token.length === 0 && typeof credentials?.resolve === 'function') {
    try {
      const stored = await credentials.resolve(MCP_TOKEN_CREDENTIAL)
      if (typeof stored?.value === 'string') token = stored.value.trim()
    } catch (error) {
      logger.warn('mcp: cannot read the token credential: %s', messageOf(error))
    }
  }
  if (token.length === 0) token = randomBytes(32).toString('hex')
  try {
    await writeFile(tokenFile, `${token}\n`, { encoding: 'utf8', mode: 0o600 })
  } catch (error) {
    logger.warn('mcp: cannot write the token file: %s', messageOf(error))
  }
  if (typeof credentials?.set === 'function') {
    try {
      await credentials.set(MCP_TOKEN_CREDENTIAL, token)
    } catch {
      // The file is the fallback; a read-only store is not fatal.
    }
  }
  return token
}

/** The message of an unknown thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Turn the model settings into the selection the runner understands.
 * @param settings the live card settings.
 */
function defaultSelectionOf(settings: McpSettingsView): McpModelSelection | undefined {
  const provider = settings.provider.trim()
  const model = settings.model.trim()
  if (provider.length === 0 || model.length === 0) return undefined
  const effort = settings.reasoningEffort.trim()
  return {
    provider,
    model,
    ...(effort.length === 0 ? {} : { reasoningEffort: effort }),
  }
}

/**
 * Build the Host/Git half of a cleanup pass.
 *
 * The archive service may mount after this row, so it is resolved at call time
 * instead of captured here. Checkouts come from the Git feature's own store, so
 * the panel, automatic archive, and MCP cleanup always agree on which checkout a
 * chat owns.
 *
 * @param ctx harness plugin context.
 * @param logger the bundle's logger.
 * @param runner Git command runner.
 */
function createCleanupRuntime(
  ctx: DshContext,
  logger: Logger,
  runner: ReturnType<typeof createCommandRunner>,
): McpCleanupRuntime {
  return {
    async archive(sessionId, options) {
      const registry = ctx.get<WorkspaceRegistryLike>('workspaceRegistry')
      if (typeof registry?.archiveSession !== 'function') {
        return { archived: false, error: 'this harness build exposes no chat archive API' }
      }
      // This pass removes the checkout itself with the caller's `force` and
      // `deleteBranch` choices, so the manual-archive listener must not act on
      // the same Session behind its back.
      const release = markPluginArchive(sessionId)
      try {
        await registry.archiveSession(sessionId, options.stopActivity ? { stopActivity: true } : {})
        return { archived: true }
      } catch (error) {
        // The registry refuses a chat with running work unless the caller asked
        // to stop it; that is a protection, not an unexpected failure.
        if (errorName(error) === 'WorkspaceActiveSessionError') {
          return { archived: false, active: true, error: 'the chat still has running work; cancel the task first' }
        }
        return { archived: false, error: messageOf(error) }
      } finally {
        release()
      }
    },

    async removeCheckouts(sessionId, options) {
      const store = gitStateStore()
      // The chat is being cleaned up, so the folder policy recorded when it was
      // created is spent; keeping one per MCP task would grow `git.json` without
      // bound. A failure here must not stop the checkout removal below.
      await store.update((state) => {
        if (state.worktreeRequests !== undefined) delete state.worktreeRequests[sessionId]
      }).catch((error: unknown) => {
        logger.warn('mcp: cannot drop the folder policy of %s: %s', sessionId, messageOf(error))
      })
      const removal = await removeChatCheckouts(runner, {
        store,
        sessionId,
        timeoutMs: CHECKOUT_TIMEOUT_MS,
        force: options.force,
        deleteBranch: options.deleteBranch,
      })
      if (removal.removed > 0 || removal.deleted.length > 0) {
        logger.info('mcp: cleanup removed the checkout(s) of %s', sessionId)
      }
      return {
        removed: removal.removed,
        branchesDeleted: removal.deleted,
        kept: removal.kept,
      }
    },
  }
}

/** The class name of a thrown value, for the archive refusal. */
function errorName(error: unknown): string {
  const name = (error as { name?: unknown } | null | undefined)?.name
  return typeof name === 'string' ? name : ''
}
