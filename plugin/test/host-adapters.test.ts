import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createCommandRunner } from '../src/lib/git-run.ts'
import { registerWebServerRoute } from '../src/lib/mcp/http.ts'
import { createDshDriver } from '../src/lib/mcp/driver.ts'

const quietLogger = { info() {}, warn() {}, error() {}, debug() {} }

test('the MCP driver reads the DSH 0.3 modelController catalog', async () => {
  const ctx = {
    get(name: string): unknown {
      if (name === 'sessionController') return { create: async () => ({ sessionId: 's1' }), prompt: async () => ({ accepted: true }) }
      if (name === 'modelController') {
        return {
          async catalog() {
            return {
              default: { provider: 'opencode-go', model: 'm1', reasoningEffort: 'high' },
              routableProviders: ['opencode-go'],
              groups: [{ id: 'opencode-go', name: 'OpenCode Go', models: [{ id: 'm1', name: 'Model One', reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' } }] }],
              failures: [],
            }
          },
        }
      }
      return undefined
    },
  }
  const driver = createDshDriver(ctx as never, { logger: quietLogger, defaultCwd: 'C:\\work' })
  assert.ok(driver)
  const catalog = await driver.modelCatalog()
  assert.deepEqual(catalog.default, { provider: 'opencode-go', model: 'm1', reasoningEffort: 'high' })
  assert.equal(catalog.groups[0]?.id, 'opencode-go')
  assert.equal(catalog.groups[0]?.models[0]?.id, 'm1')
  assert.deepEqual(catalog.failures, [])
})

test('the MCP driver keeps the legacy sessionController catalog fallback', async () => {
  const ctx = {
    get(name: string): unknown {
      if (name === 'sessionController') {
        return {
          create: async () => ({ sessionId: 's1' }),
          prompt: async () => ({ accepted: true }),
          modelCatalog: async () => ({ groups: [{ id: 'legacy', name: 'Legacy', models: [{ id: 'old', name: 'Old' }] }], failures: [] }),
        }
      }
      return undefined
    },
  }
  const driver = createDshDriver(ctx as never, { logger: quietLogger, defaultCwd: 'C:\\work' })
  assert.ok(driver)
  const catalog = await driver.modelCatalog()
  assert.equal(catalog.groups[0]?.id, 'legacy')
})

test('the MCP web-server route opts out of DSH browser admission and enforces its own bearer token', async () => {
  const routes: Array<Record<string, unknown>> = []
  const webServer = {
    getOrigin: () => 'http://127.0.0.1:55839',
    register(route: Record<string, unknown>) {
      routes.push(route)
      return () => {}
    },
  }
  let handler: ((request: Request) => Promise<Response>) | undefined
  const dispose = registerWebServerRoute(webServer as never, ((request: Request) => {
    handler = undefined
    return Promise.resolve(new Response('handled'))
  }) as never, '/api/personal-hub-mcp/mcp', quietLogger)
  assert.equal(routes.length, 1)
  assert.equal(routes[0]?.kind, 'exact')
  assert.equal(routes[0]?.path, '/api/personal-hub-mcp/mcp')
  assert.equal(routes[0]?.auth, 'anonymous', 'DSH 0.3 would otherwise demand a browser session before the MCP bearer check')
  assert.equal(typeof routes[0]?.handler, 'function')
  dispose()
  void handler
})

test('git command output advances by the subprocess reader byte offset, not character count', async () => {
  const reads: number[] = []
  let completed = false
  const lines: Array<{ stream: string; line: string }> = []
  const subprocess = {
    async resolveExecutable(program: string) {
      return program
    },
    spawn() {
      let finish: (() => void) | undefined
      const done = new Promise<{ exitCode: number }>((resolve) => {
        finish = () => {
          completed = true
          resolve({ exitCode: 0 })
        }
      })
      const timer = setTimeout(() => finish?.(), 230)
      timer.unref?.()
      return {
        done,
        collected: {
          stdout: {
            readFrom(offset: number) {
              reads.push(offset)
              if (completed && offset === 0) return { text: 'café done', nextOffset: 10, lossy: false }
              if (offset === 0) return { text: 'café ', nextOffset: 6, lossy: false }
              if (offset === 6) return { text: 'done', nextOffset: 10, lossy: false }
              return { text: '', nextOffset: offset, lossy: false }
            },
          },
        },
      }
    },
  }
  const runner = createCommandRunner({ ctx: { get: () => subprocess } as never, logger: quietLogger, timeoutMs: 5000 })
  const result = await runner.run('git', ['status'], {
    cwd: process.cwd(),
    onLine: (stream, line) => lines.push({ stream, line }),
  })
  assert.equal(result.code, 0)
  assert.equal(reads.includes(6), true, `the reader resumed at byte offset 6: ${reads.join(',')}`)
  assert.equal(reads.includes(5), false, 'no character-count offset was requested')
  // Neither delta ends in a newline, so both join into the single trailing line;
  // a character-count offset would lose the second delta and emit only "café".
  assert.deepEqual(lines.filter((entry) => entry.stream === 'stdout').map((entry) => entry.line), ['café done'])
  assert.equal(result.stdout, 'café done')
})
