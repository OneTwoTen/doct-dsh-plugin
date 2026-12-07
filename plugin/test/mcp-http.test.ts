import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  createMcpFetchHandler,
  isLoopbackHost,
  originAllowed,
  tokenMatches,
} from '../src/lib/mcp/http.ts'
import { McpProtocol, META_PROTOCOL_VERSION } from '../src/lib/mcp/protocol.ts'

const quietLogger = { info() {}, warn() {}, error() {} }
const TOKEN = 'test-token-0123456789abcdef'

/** A handler over one trivial tool. */
function createHandler(options: { origins?: string[] } = {}): (request: Request) => Promise<Response> {
  const protocol = new McpProtocol({
    tools: [{
      name: 'echo',
      description: 'Echo',
      inputSchema: { type: 'object', additionalProperties: false },
      async call() {
        return { content: [{ type: 'text', text: 'ok' }] }
      },
    }],
    serverInfo: { name: 'dsh', version: '0.1.0' },
  })
  return createMcpFetchHandler({
    protocol,
    token: TOKEN,
    path: '/mcp',
    allowedOrigins: options.origins ?? [],
    logger: quietLogger,
  })
}

/** One POST with the bearer token and a JSON body. */
function post(body: unknown, options: { token?: string; origin?: string; headers?: Record<string, string> } = {}): Request {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(options.token === undefined || options.token === '' ? {} : { authorization: `Bearer ${options.token}` }),
    ...(options.origin === undefined ? {} : { origin: options.origin }),
    ...options.headers,
  }
  return new Request('http://127.0.0.1:50710/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
}

test('a request without a bearer token is refused', async () => {
  const handler = createHandler()
  const response = await handler(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { token: '' }))
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('www-authenticate'), 'Bearer')
})

test('a wrong bearer token is refused', async () => {
  const handler = createHandler()
  const response = await handler(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { token: 'nope' }))
  assert.equal(response.status, 401)
})

test('an untrusted Origin is refused even with a valid token', async () => {
  const handler = createHandler()
  const response = await handler(post(
    { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    { token: TOKEN, origin: 'https://evil.example' },
  ))
  assert.equal(response.status, 403)
})

test('a configured Origin is accepted', async () => {
  const handler = createHandler({ origins: ['http://127.0.0.1:50710'] })
  const response = await handler(post(
    { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    { token: TOKEN, origin: 'http://127.0.0.1:50710' },
  ))
  assert.equal(response.status, 200)
})

test('another path and a GET answer 404 and 405', async () => {
  const handler = createHandler()
  const wrongPath = await handler(new Request('http://127.0.0.1:50710/other', { method: 'POST' }))
  assert.equal(wrongPath.status, 404)
  const get = await handler(new Request('http://127.0.0.1:50710/mcp', {
    method: 'GET',
    headers: { authorization: `Bearer ${TOKEN}` },
  }))
  assert.equal(get.status, 405)
  assert.equal(get.headers.get('allow'), 'POST')
})

test('initialize answers with JSON and a notification answers 202', async () => {
  const handler = createHandler()
  const initialized = await handler(post(
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { token: TOKEN },
  ))
  assert.equal(initialized.status, 200)
  assert.match(initialized.headers.get('content-type') ?? '', /application\/json/)
  const body = await initialized.json() as { result: { protocolVersion: string } }
  assert.equal(body.result.protocolVersion, '2025-11-25')

  const notified = await handler(post(
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { token: TOKEN },
  ))
  assert.equal(notified.status, 202)
  assert.equal(await notified.text(), '')
})

test('a malformed body is a parse error', async () => {
  const handler = createHandler()
  const response = await handler(new Request('http://127.0.0.1:50710/mcp', {
    method: 'POST',
    headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
    body: '{not json',
  }))
  assert.equal(response.status, 400)
  const body = await response.json() as { error: { code: number } }
  assert.equal(body.error.code, -32700)
})

test('a modern version header that disagrees with the body is refused', async () => {
  const handler = createHandler()
  const response = await handler(post(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/list',
      _meta: { [META_PROTOCOL_VERSION]: '2026-07-28' },
    },
    { token: TOKEN, headers: { 'mcp-protocol-version': '2025-11-25' } },
  ))
  assert.equal(response.status, 400)
  const body = await response.json() as { error: { code: number } }
  assert.equal(body.error.code, -32020)
})

test('an unsupported modern version is refused before dispatch', async () => {
  const handler = createHandler()
  const response = await handler(post(
    { jsonrpc: '2.0', id: 4, method: 'tools/list', _meta: { [META_PROTOCOL_VERSION]: '1999-01-01' } },
    { token: TOKEN },
  ))
  assert.equal(response.status, 400)
  const body = await response.json() as { error: { code: number; data: { supported: string[] } } }
  assert.equal(body.error.code, -32022)
  assert.ok(body.error.data.supported.includes('2026-07-28'))
})

test('helper predicates keep the loopback and token rules honest', () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true)
  assert.equal(isLoopbackHost('127.1.2.3'), true)
  assert.equal(isLoopbackHost('localhost'), true)
  assert.equal(isLoopbackHost('::1'), true)
  assert.equal(isLoopbackHost('0.0.0.0'), false)
  assert.equal(isLoopbackHost('192.168.1.5'), false)
  assert.equal(isLoopbackHost('127.0.0.999'), false)

  assert.equal(tokenMatches(new Request('http://x/', { headers: { authorization: `Bearer ${TOKEN}` } }), TOKEN), true)
  assert.equal(tokenMatches(new Request('http://x/', { headers: { authorization: 'Basic abc' } }), TOKEN), false)
  assert.equal(tokenMatches(new Request('http://x/'), TOKEN), false)

  assert.equal(originAllowed(new Request('http://x/'), []), true)
  assert.equal(originAllowed(new Request('http://x/', { headers: { origin: 'http://a' } }), ['http://a']), true)
  assert.equal(originAllowed(new Request('http://x/', { headers: { origin: 'http://b' } }), ['http://a']), false)
})
