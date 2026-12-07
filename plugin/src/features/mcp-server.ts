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
import { MCP_INSTRUCTIONS, createMcpTools } from '../lib/mcp/tools.ts'
import { McpTaskManager } from '../lib/mcp/tasks.ts'
import type { SessionEvent } from '../lib/turn-report.ts'
import { expandHome, pluginDataDir } from '../lib/paths.ts'
import { writeJsonFile } from '../lib/state-store.ts'
import type { McpServerStatusView, McpSettingsView } from '../shared/protocol.ts'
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
    ...(defaultSelection === undefined ? {} : { defaultModel: defaultSelection }),
  })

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
      settings.provider = next.provider
      settings.model = next.model
      settings.reasoningEffort = next.reasoningEffort
      manager.setDefaultModel(defaultSelectionOf(settings))
    },
    catalog: () => sessionDriver.modelCatalog(),
    server: serverView,
  })
  if (!config.enabled) {
    logger.info('mcp: disabled by configuration')
    return () => {
      routesDisposer()
      manager.dispose()
    }
  }
  if (!isLoopbackHost(config.host)) {
    logger.error('mcp: host "%s" is not a loopback address; the server stays off', config.host)
    status.state = 'error'
    status.lastError = `host "${config.host}" is not a loopback address`
    return () => {
      routesDisposer()
      manager.dispose()
    }
  }

  const tools = createMcpTools({
    driver: sessionDriver,
    manager,
    maxResultChars: config.maxResultChars,
    executeTimeoutMs: config.executeTimeoutMs,
    waitTimeoutMs: config.waitTimeoutMs,
    defaultModel: () => manager.defaultModel,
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
    await mkdir(dataDir, { recursive: true })
    const token = await resolveToken(ctx, tokenFile, logger)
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
