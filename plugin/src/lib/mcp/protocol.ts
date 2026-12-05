/**
 * MCP JSON-RPC core: the transport-agnostic half of the server.
 *
 * Two protocol eras are served from one implementation:
 *
 * - legacy (2025-11-25 and earlier): an `initialize` handshake, then
 *   `tools/list` and `tools/call`;
 * - modern (2026-07-28): no handshake, every request carries its protocol
 *   version in `_meta`, and `server/discover` replaces `initialize`.
 *
 * The core never touches HTTP or the harness: `lib/mcp/http.ts` maps a Fetch
 * request onto `handle`, and `lib/mcp/tools.ts` supplies the tools.
 */

/** Legacy revisions this server answers with the handshake. */
export const LEGACY_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const

/** The modern, stateless revision. */
export const MODERN_PROTOCOL_VERSION = '2026-07-28'

/** Every revision this server can serve. */
export const SUPPORTED_PROTOCOL_VERSIONS: readonly string[] = [
  MODERN_PROTOCOL_VERSION,
  ...LEGACY_PROTOCOL_VERSIONS,
]

/** Meta keys the modern revision defines for per-request context. */
export const META_PROTOCOL_VERSION = 'io.modelcontextprotocol/protocolVersion'
export const META_CLIENT_CAPABILITIES = 'io.modelcontextprotocol/clientCapabilities'
export const META_CLIENT_INFO = 'io.modelcontextprotocol/clientInfo'
export const META_SERVER_INFO = 'io.modelcontextprotocol/serverInfo'

/** JSON-RPC error codes this server emits. */
export const PARSE_ERROR = -32700
export const INVALID_REQUEST = -32600
export const METHOD_NOT_FOUND = -32601
export const INVALID_PARAMS = -32602
export const INTERNAL_ERROR = -32603
/** Modern revision: the requested protocol version is not supported. */
export const UNSUPPORTED_PROTOCOL_VERSION = -32022
/** Modern revision: a required header disagrees with the request body. */
export const HEADER_MISMATCH = -32020

/** One JSON-RPC id. */
export type JsonRpcId = string | number | null

/** A JSON-RPC error body. */
export interface JsonRpcErrorBody {
  code: number
  message: string
  data?: unknown
}

/** A JSON-RPC response. */
export interface JsonRpcResponse {
  jsonrpc: '2.0'
  id: JsonRpcId
  result?: unknown
  error?: JsonRpcErrorBody
}

/** One tool result, as `tools/call` returns it. */
export interface McpToolResult {
  content: Array<{ type: 'text'; text: string }>
  structuredContent?: unknown
  isError?: boolean
}

/** What one tool call receives from the protocol core. */
export interface McpToolCallContext {
  /** Aborted when the peer sends `notifications/cancelled`. */
  signal: AbortSignal
  /** The JSON-RPC id of the owning request, when it had one. */
  requestId: JsonRpcId
}

/** One tool this server publishes. */
export interface McpTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  call(args: Record<string, unknown>, context: McpToolCallContext): Promise<McpToolResult>
}

/** The implementation block every MCP result may carry. */
export interface McpServerInfo {
  name: string
  title?: string
  version: string
  description?: string
}

/** Everything the core needs to run. */
export interface McpProtocolOptions {
  tools: readonly McpTool[]
  serverInfo: McpServerInfo
  /** Server-wide guidance clients show their model; omit for none. */
  instructions?: string
}

/** One parsed inbound message. */
interface IncomingMessage {
  id: JsonRpcId
  method: string
  params: Record<string, unknown>
  /** The modern per-request version, when the peer sent one. */
  modernVersion?: string
  isRequest: boolean
}

/**
 * The protocol core: one instance per server, safe across peers.
 *
 * Nothing here is per-connection except the in-flight cancellation table, so a
 * stateless HTTP carrier can share one instance.
 */
export class McpProtocol {
  readonly #tools: readonly McpTool[]
  readonly #serverInfo: McpServerInfo
  readonly #instructions: string | undefined
  /** Abort controllers of running requests, keyed by String(id). */
  readonly #inFlight = new Map<string, AbortController>()
  #version: string | undefined

  constructor(options: McpProtocolOptions) {
    this.#tools = options.tools
    this.#serverInfo = options.serverInfo
    this.#instructions = options.instructions
  }

  /** The revision last negotiated, when a legacy peer initialized. */
  get negotiatedVersion(): string | undefined {
    return this.#version
  }

  /** Names of the tools this server publishes, in their declared order. */
  get toolNames(): string[] {
    return this.#tools.map((tool) => tool.name)
  }

  /**
   * Serve one inbound JSON-RPC message.
   *
   * @param payload the parsed body: a request or a notification.
   * @returns the response to send, or `undefined` for a notification.
   */
  async handle(payload: unknown): Promise<JsonRpcResponse | undefined> {
    const message = parseMessage(payload)
    if (message === undefined) {
      return errorResponse(null, INVALID_REQUEST, 'Invalid Request')
    }
    if (!message.isRequest) {
      this.#handleNotification(message)
      return undefined
    }

    if (message.modernVersion !== undefined && !SUPPORTED_PROTOCOL_VERSIONS.includes(message.modernVersion)) {
      return errorResponse(message.id, UNSUPPORTED_PROTOCOL_VERSION, 'Unsupported protocol version', {
        supported: SUPPORTED_PROTOCOL_VERSIONS,
        requested: message.modernVersion,
      })
    }

    try {
      const result = await this.#dispatch(message)
      if (result === undefined) {
        return errorResponse(message.id, METHOD_NOT_FOUND, `Method not found: ${message.method}`)
      }
      return { jsonrpc: '2.0', id: message.id, result: this.#decorate(result, message.modernVersion !== undefined) }
    } catch (error) {
      if (error instanceof RpcError) {
        return errorResponse(message.id, error.code, error.message, error.data)
      }
      return errorResponse(message.id, INTERNAL_ERROR, messageOf(error))
    }
  }

  /** Abort every request currently running; used by transport teardown. */
  dispose(): void {
    for (const controller of this.#inFlight.values()) {
      try {
        controller.abort()
      } catch {
        // Abort is best effort during teardown.
      }
    }
    this.#inFlight.clear()
  }

  /** Route one request to its handler. */
  async #dispatch(message: IncomingMessage): Promise<unknown | undefined> {
    switch (message.method) {
      case 'initialize':
        return this.#initialize(message)
      case 'server/discover':
        return this.#discover()
      case 'ping':
        return {}
      case 'tools/list':
        return { tools: this.#tools.map(schemaOf) }
      case 'tools/call':
        return this.#callTool(message)
      default:
        return undefined
    }
  }

  /** Legacy handshake: negotiate a version the peer can speak. */
  #initialize(message: IncomingMessage): unknown {
    const requested = typeof message.params.protocolVersion === 'string'
      ? message.params.protocolVersion
      : ''
    const version = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : LEGACY_PROTOCOL_VERSIONS[0]
    this.#version = version
    return {
      protocolVersion: version,
      capabilities: { tools: { listChanged: false } },
      serverInfo: this.#serverInfo,
      ...(this.#instructions === undefined ? {} : { instructions: this.#instructions }),
    }
  }

  /** Modern discovery: what this server is and which revisions it serves. */
  #discover(): unknown {
    return {
      supportedVersions: SUPPORTED_PROTOCOL_VERSIONS,
      capabilities: { tools: { listChanged: false } },
      serverInfo: this.#serverInfo,
      ...(this.#instructions === undefined ? {} : { instructions: this.#instructions }),
    }
  }

  /** Execute one tool with cancellation and the in-band error convention. */
  async #callTool(message: IncomingMessage): Promise<McpToolResult> {
    const name = typeof message.params.name === 'string' ? message.params.name : ''
    const tool = this.#tools.find((candidate) => candidate.name === name)
    if (tool === undefined) {
      throw new RpcError(INVALID_PARAMS, `Unknown tool: ${name}`)
    }
    const rawArguments = message.params.arguments
    const args = isRecord(rawArguments) ? rawArguments : {}
    const controller = new AbortController()
    const key = String(message.id)
    this.#inFlight.set(key, controller)
    try {
      return await tool.call(args, { signal: controller.signal, requestId: message.id })
    } catch (error) {
      return {
        content: [{ type: 'text', text: messageOf(error) }],
        isError: true,
      }
    } finally {
      this.#inFlight.delete(key)
    }
  }

  /** Side-effect-only messages: initialized and cancellation. */
  #handleNotification(message: IncomingMessage): void {
    if (message.method === 'notifications/cancelled') {
      const id = message.params.requestId
      const key = id === undefined || id === null ? '' : String(id)
      this.#inFlight.get(key)?.abort()
      return
    }
    // `notifications/initialized` and unknown notifications need no state here:
    // the legacy handshake is already complete once `initialize` answered.
  }

  /** Modern results carry their completion marker and the implementation block. */
  #decorate(result: unknown, modern: boolean): unknown {
    if (!modern) return result
    if (!isRecord(result)) return { resultType: 'complete', value: result }
    const meta = isRecord(result._meta) ? result._meta : {}
    return {
      ...result,
      resultType: 'complete',
      _meta: { ...meta, [META_SERVER_INFO]: this.#serverInfo },
    }
  }
}

/** A protocol-level failure that becomes a JSON-RPC error. */
class RpcError extends Error {
  readonly code: number
  readonly data: unknown

  constructor(code: number, message: string, data?: unknown) {
    super(message)
    this.code = code
    this.data = data
  }
}

/** Build one JSON-RPC error response. */
export function errorResponse(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: { code, message, ...(data === undefined ? {} : { data }) },
  }
}

/** The public schema of one tool, as `tools/list` publishes it. */
function schemaOf(tool: McpTool): Record<string, unknown> {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }
}

/** Read one request or notification; `undefined` when the body is not one. */
function parseMessage(payload: unknown): IncomingMessage | undefined {
  if (!isRecord(payload)) return undefined
  const method = payload.method
  if (typeof method !== 'string' || method.length === 0) return undefined
  const id = typeof payload.id === 'string' || typeof payload.id === 'number' ? payload.id : null
  const isRequest = Object.prototype.hasOwnProperty.call(payload, 'id')
  const params = isRecord(payload.params) ? payload.params : {}
  const meta = isRecord(payload._meta) ? payload._meta : undefined
  const modernVersion = typeof meta?.[META_PROTOCOL_VERSION] === 'string'
    ? meta[META_PROTOCOL_VERSION] as string
    : undefined
  return { id, method, params, modernVersion, isRequest }
}

/** Whether one unknown value is a plain object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** The message of an unknown thrown value. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
