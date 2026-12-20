/**
 * The HTTP carriers for the MCP server.
 *
 * One Fetch-shaped handler serves both carriers:
 *
 * - the harness web server, when the composition mounts one (the Desktop case):
 *   the route lives on the GUI port and no new listener appears;
 * - a private loopback listener, when there is no web server to borrow.
 *
 * The harness web server requires its own browser admission by default, which
 * an external MCP client cannot present. The exact route therefore opts out of
 * that admission and authenticates every request here instead: a bearer token,
 * an `Origin` allow list, and loopback-only deployment.
 */
import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

import type { Disposer, Logger } from '../../host/dsh.ts'
import {
  HEADER_MISMATCH,
  META_PROTOCOL_VERSION,
  PARSE_ERROR,
  SUPPORTED_PROTOCOL_VERSIONS,
  UNSUPPORTED_PROTOCOL_VERSION,
  errorResponse,
  isRecord,
  messageOf,
} from './protocol.ts'
import type { McpProtocol } from './protocol.ts'

/** Largest request body accepted; a prompt is the biggest legitimate message. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024

/** One Fetch-shaped MCP endpoint. */
export type FetchHandler = (request: Request) => Promise<Response>

/** What one HTTP carrier needs. */
export interface McpHttpOptions {
  protocol: McpProtocol
  token: string
  /** Route the carrier serves, e.g. `/mcp`. */
  path: string
  /** Extra accepted `Origin` values; an empty list accepts origin-less calls only. */
  allowedOrigins: readonly string[]
  logger: Logger
}

/** A private listener with its URL and teardown. */
export interface McpListener {
  url: string
  close(): Promise<void>
}

/**
 * Build the Fetch-shaped endpoint.
 * @param options protocol core and the trust knobs.
 */
export function createMcpFetchHandler(options: McpHttpOptions): FetchHandler {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    if (url.pathname !== options.path) {
      return new Response('Not Found', { status: 404 })
    }
    if (!originAllowed(request, options.allowedOrigins)) {
      options.logger.warn('mcp: rejected a request from an untrusted Origin')
      return new Response('Forbidden', { status: 403 })
    }
    if (!tokenMatches(request, options.token)) {
      return new Response('Unauthorized', {
        status: 401,
        headers: { 'www-authenticate': 'Bearer' },
      })
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } })
    }
    if (request.method === 'DELETE') {
      // The server keeps no per-peer state, so ending a session is a no-op.
      return new Response(null, { status: 204 })
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { allow: 'POST, DELETE, OPTIONS' } })
    }
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } })
    }

    const body = await readBody(request)
    if (body === TOO_LARGE) {
      return jsonResponse(errorResponse(null, PARSE_ERROR, `Request body exceeds ${MAX_BODY_BYTES} bytes`), 413)
    }
    let payload: unknown
    try {
      payload = body.trim().length === 0 ? undefined : JSON.parse(body)
    } catch {
      return jsonResponse(errorResponse(null, PARSE_ERROR, 'Parse error'), 400)
    }
    if (payload === undefined) {
      return jsonResponse(errorResponse(null, PARSE_ERROR, 'Empty request body'), 400)
    }

    const versionCheck = checkModernVersion(request, payload)
    if (versionCheck !== undefined) {
      return jsonResponse(versionCheck, 400)
    }

    const response = await options.protocol.handle(payload)
    if (response === undefined) {
      // A notification: accepted, no response body.
      return new Response(null, { status: 202 })
    }
    return jsonResponse(response, 200)
  }
}

/**
 * Read one Node request into a Fetch `Request`.
 * @param request the incoming message.
 * @param origin the origin the carrier serves, used to build the URL.
 */
export async function requestFromNode(request: IncomingMessage, origin: string): Promise<Request> {
  const headers = new Headers()
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) headers.append(name, item)
    } else {
      headers.set(name, value)
    }
  }
  const method = (request.method ?? 'GET').toUpperCase()
  const url = `${origin.replace(/\/+$/, '')}${request.url ?? '/'}`
  const hasBody = method !== 'GET' && method !== 'HEAD'
  const body = hasBody ? await readNodeBody(request) : undefined
  return new Request(url, {
    method,
    headers,
    ...(body === TOO_LARGE ? {} : body === undefined ? {} : { body }),
  })
}

/** Answer one Node request through the Fetch handler. */
export async function serveNodeRequest(
  request: IncomingMessage,
  response: ServerResponse,
  handler: FetchHandler,
  origin: string,
  logger: Logger,
): Promise<void> {
  try {
    const inbound = await requestFromNode(request, origin)
    const answer = await handler(inbound)
    const headers: Record<string, string> = {}
    answer.headers.forEach((value, name) => {
      headers[name] = value
    })
    response.writeHead(answer.status, headers)
    const body = Buffer.from(await answer.arrayBuffer())
    response.end(body)
  } catch (error) {
    logger.warn('mcp: request failed: %s', messageOf(error))
    if (!response.headersSent) {
      response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    }
    response.end('Internal Server Error')
  }
}

/**
 * Start a private loopback listener.
 * @param options handler plus bind address, port, and logger.
 */
export async function startMcpListener(options: {
  handler: FetchHandler
  host: string
  port: number
  logger: Logger
}): Promise<McpListener> {
  const origin = `http://${options.host}:0`
  const server = createServer((request, response) => {
    void serveNodeRequest(request, response, options.handler, origin, options.logger)
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(options.port, options.host, () => {
      server.off('error', reject)
      resolve()
    })
  })
  const address = server.address() as AddressInfo | null
  const port = address !== null && typeof address === 'object' ? address.port : options.port
  return {
    url: `http://${options.host}:${port}`,
    async close(): Promise<void> {
      await new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
    },
  }
}

/** Register the endpoint on the harness web server when it exposes one. */
export function registerWebServerRoute(
  webServer: { register(route: { kind: 'exact'; path: string; auth: 'anonymous'; handler(request: unknown, response: unknown): void | Promise<void> }): Disposer; getOrigin(): string },
  handler: FetchHandler,
  path: string,
  logger: Logger,
): Disposer {
  const origin = webServer.getOrigin()
  return webServer.register({
    kind: 'exact',
    path,
    // The MCP handler below enforces its own bearer token and Origin policy.
    // DSH 0.3 defaults WebRoute auth to 'required'; external MCP clients have
    // no DSH browser session, so the carrier must admit them to this handler.
    auth: 'anonymous',
    handler(request, response): void {
      void serveNodeRequest(
        request as IncomingMessage,
        response as ServerResponse,
        handler,
        origin,
        logger,
      )
    },
  })
}

/** Whether a bind host is a loopback literal this server may listen on. */
export function isLoopbackHost(host: string): boolean {
  const value = host.trim().toLowerCase()
  if (value === 'localhost' || value === '::1' || value === '[::1]') return true
  const ipv4 = /^127\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value)
  if (ipv4 === null) return false
  return Number(ipv4[1]) <= 255 && Number(ipv4[2]) <= 255 && Number(ipv4[3]) <= 255
}

/** A token comparison that does not leak length-independent timing. */
export function tokenMatches(request: Request, token: string): boolean {
  const header = request.headers.get('authorization')
  if (header === null || token.length === 0) return false
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  if (match === null) return false
  const provided = Buffer.from(match[1], 'utf8')
  const expected = Buffer.from(token, 'utf8')
  if (provided.length !== expected.length) return false
  return timingSafeEqual(provided, expected)
}

/** Whether the request's Origin (when it has one) is allowed. */
export function originAllowed(request: Request, allowed: readonly string[]): boolean {
  const origin = request.headers.get('origin')
  if (origin === null || origin.length === 0) return true
  return allowed.some((candidate) => candidate === origin)
}

/** Sentinel for an over-limit body. */
const TOO_LARGE = Symbol('too-large')

/** Read a Fetch request body with a hard cap. */
async function readBody(request: Request): Promise<string | typeof TOO_LARGE> {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return TOO_LARGE
  if (request.body === null) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (value === undefined) continue
    total += value.byteLength
    if (total > MAX_BODY_BYTES) {
      await reader.cancel()
      return TOO_LARGE
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8')
}

/** Read a Node request body with a hard cap. */
async function readNodeBody(request: IncomingMessage): Promise<string | typeof TOO_LARGE> {
  const declared = Number(request.headers['content-length'] ?? '0')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return TOO_LARGE
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)
    total += buffer.byteLength
    if (total > MAX_BODY_BYTES) {
      request.destroy()
      return TOO_LARGE
    }
    chunks.push(buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** The modern revision's header/body agreement check. */
function checkModernVersion(request: Request, payload: unknown): ReturnType<typeof errorResponse> | undefined {
  if (!isRecord(payload)) return undefined
  const meta = isRecord(payload._meta) ? payload._meta : undefined
  const version = typeof meta?.[META_PROTOCOL_VERSION] === 'string'
    ? meta[META_PROTOCOL_VERSION] as string
    : undefined
  if (version === undefined) return undefined
  const id = typeof payload.id === 'string' || typeof payload.id === 'number' ? payload.id : null
  if (!SUPPORTED_PROTOCOL_VERSIONS.includes(version)) {
    return errorResponse(id, UNSUPPORTED_PROTOCOL_VERSION, 'Unsupported protocol version', {
      supported: SUPPORTED_PROTOCOL_VERSIONS,
      requested: version,
    })
  }
  const header = request.headers.get('mcp-protocol-version')
  if (header !== null && header !== version) {
    return errorResponse(id, HEADER_MISMATCH, 'MCP-Protocol-Version header does not match the request body')
  }
  return undefined
}

/** Answer one JSON-RPC body with the given status. */
function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}
