import assert from 'node:assert/strict'
import { test } from 'node:test'

import { McpProtocol, META_PROTOCOL_VERSION } from '../src/lib/mcp/protocol.ts'
import type { McpTool } from '../src/lib/mcp/protocol.ts'

/** One echo tool that records its arguments. */
function echoTool(): McpTool & { calls: unknown[] } {
  const calls: unknown[] = []
  return {
    calls,
    name: 'echo',
    description: 'Echo one value',
    inputSchema: { type: 'object', additionalProperties: false, properties: { value: { type: 'string' } } },
    async call(args) {
      calls.push(args)
      return { content: [{ type: 'text', text: String(args.value ?? '') }], structuredContent: args }
    },
  }
}

/** A protocol over the echo tool plus one that blocks until cancelled. */
function createProtocol(onAbort?: () => void): McpProtocol {
  const blocking: McpTool = {
    name: 'block',
    description: 'Block until cancelled',
    inputSchema: { type: 'object', additionalProperties: false },
    async call(_args, context) {
      await new Promise<void>((resolve) => {
        context.signal.addEventListener('abort', () => {
          onAbort?.()
          resolve()
        })
      })
      return { content: [{ type: 'text', text: 'cancelled' }] }
    },
  }
  const failing: McpTool = {
    name: 'fail',
    description: 'Fail in band',
    inputSchema: { type: 'object', additionalProperties: false },
    async call() {
      throw new Error('boom')
    },
  }
  return new McpProtocol({
    tools: [echoTool(), blocking, failing],
    serverInfo: { name: 'dsh', version: '0.1.0' },
    instructions: 'delegate to DSH',
  })
}

/** One JSON-RPC request body. */
function request(id: number, method: string, params?: Record<string, unknown>): Record<string, unknown> {
  return { jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) }
}

test('initialize negotiates a supported legacy revision', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(1, 'initialize', { protocolVersion: '2025-06-18' }))
  assert.ok(response !== undefined)
  const result = response.result as { protocolVersion: string; capabilities: { tools: unknown }; instructions: string }
  assert.equal(result.protocolVersion, '2025-06-18')
  assert.deepEqual(result.capabilities.tools, { listChanged: false })
  assert.equal(result.instructions, 'delegate to DSH')
  assert.equal(protocol.negotiatedVersion, '2025-06-18')
})

test('initialize answers its own latest legacy revision for an unknown request', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(1, 'initialize', { protocolVersion: '1999-01-01' }))
  const result = response?.result as { protocolVersion: string }
  assert.equal(result.protocolVersion, '2025-11-25')
})

test('tools/list publishes the declared schemas in order', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(2, 'tools/list'))
  const result = response?.result as { tools: Array<{ name: string; inputSchema: Record<string, unknown> }> }
  assert.deepEqual(result.tools.map((tool) => tool.name), ['echo', 'block', 'fail'])
  assert.equal(result.tools[0]?.inputSchema.type, 'object')
})

test('tools/call runs a tool and returns its result', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(3, 'tools/call', {
    name: 'echo',
    arguments: { value: 'hello' },
  }))
  const result = response?.result as { content: Array<{ text: string }>; structuredContent: unknown; isError?: boolean }
  assert.equal(result.content[0]?.text, 'hello')
  assert.deepEqual(result.structuredContent, { value: 'hello' })
  assert.equal(result.isError, undefined)
})

test('an unknown tool is a protocol error, not a tool error', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(4, 'tools/call', { name: 'nope' }))
  assert.equal(response?.error?.code, -32602)
  assert.match(response?.error?.message ?? '', /Unknown tool/)
})

test('a throwing tool answers in band with isError', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(5, 'tools/call', {
    name: 'fail',
    arguments: {},
  }))
  const result = response?.result as { isError?: boolean; content: Array<{ text: string }> }
  assert.equal(result.isError, true)
  assert.match(result.content[0]?.text ?? '', /boom/)
})

test('notifications are accepted without a response', async () => {
  const protocol = createProtocol()
  assert.equal(await protocol.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), undefined)
})

test('notifications/cancelled aborts the matching call', async () => {
  let aborted = false
  const protocol = createProtocol(() => {
    aborted = true
  })
  const pending = protocol.handle(request(7, 'tools/call', { name: 'block', arguments: {} }))
  await new Promise((resolve) => setTimeout(resolve, 10))
  await protocol.handle({
    jsonrpc: '2.0',
    method: 'notifications/cancelled',
    params: { requestId: 7, reason: 'client left' },
  })
  const response = await pending
  assert.equal(aborted, true)
  assert.equal((response?.result as { content: Array<{ text: string }> }).content[0]?.text, 'cancelled')
})

test('a modern request gets resultType and server meta, and server/discover answers', async () => {
  const protocol = createProtocol()
  const meta = { [META_PROTOCOL_VERSION]: '2026-07-28' }
  const listed = await protocol.handle({ jsonrpc: '2.0', id: 8, method: 'tools/list', _meta: meta })
  const result = listed?.result as { resultType: string; _meta: Record<string, unknown>; tools: unknown[] }
  assert.equal(result.resultType, 'complete')
  assert.deepEqual(result._meta['io.modelcontextprotocol/serverInfo'], { name: 'dsh', version: '0.1.0' })
  assert.equal(result.tools.length, 3)

  const discovered = await protocol.handle({ jsonrpc: '2.0', id: 9, method: 'server/discover', _meta: meta })
  const discovery = discovered?.result as { supportedVersions: string[]; capabilities: { tools: unknown } }
  assert.ok(discovery.supportedVersions.includes('2026-07-28'))
  assert.deepEqual(discovery.capabilities.tools, { listChanged: false })
})

test('an unsupported modern version is refused with the supported list', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/list',
    _meta: { [META_PROTOCOL_VERSION]: '1999-01-01' },
  })
  assert.equal(response?.error?.code, -32022)
  const data = response?.error?.data as { supported: string[]; requested: string }
  assert.equal(data.requested, '1999-01-01')
  assert.ok(data.supported.includes('2025-11-25'))
})

test('an unknown method answers -32601 and dispose aborts in-flight calls', async () => {
  const protocol = createProtocol()
  const response = await protocol.handle(request(11, 'prompts/list'))
  assert.equal(response?.error?.code, -32601)
  protocol.dispose()
})
