import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  allowedModelsFrom,
  mountOpencodeSubagent,
  sameAllowedRoutes,
  SUBAGENT_SETTINGS_NAMESPACE,
} from '../src/features/opencode-subagent.ts'
import { normalizeConfig } from '../src/lib/config.ts'

const quietLogger = { info() {}, warn() {}, error() {}, debug() {} }

async function waitUntil(predicate: () => boolean, timeoutMs = 1000): Promise<void> {
  const started = Date.now()
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error('timed out waiting for the subagent model sync')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

test('live catalog entries become unique exact routes', () => {
  assert.deepEqual(
    allowedModelsFrom(
      [
        { id: 'hy4', provider: 'dsh-opencode-go', name: 'Hy4' },
        { id: 'hy4', provider: 'dsh-opencode-go', name: 'duplicate' },
        { id: '', provider: 'dsh-opencode-go' },
        null,
        'not-a-model',
      ],
      'dsh-opencode-go',
    ),
    [{ provider: 'dsh-opencode-go', model: 'hy4' }],
  )
})

test('the live subagent feature defaults to the OpenCode Go route', () => {
  const config = normalizeConfig({})
  assert.equal(config.opencodeSubagent.enabled, true)
  assert.equal(config.opencodeSubagent.provider, 'dsh-opencode-go')
})

test('the live subagent feature can be disabled and pointed at another route', () => {
  const config = normalizeConfig({ opencodeSubagent: { enabled: false, provider: 'other-route' } })
  assert.equal(config.opencodeSubagent.enabled, false)
  assert.equal(config.opencodeSubagent.provider, 'other-route')
})

test('route lists compare by exact provider/model order', () => {
  const routes = [{ provider: 'dsh-opencode-go', model: 'hy4' }, { provider: 'dsh-opencode-go', model: 'glm' }]
  assert.equal(sameAllowedRoutes(routes, routes.map((route) => ({ ...route }))), true)
  assert.equal(sameAllowedRoutes(routes, [...routes].reverse()), false)
  assert.equal(sameAllowedRoutes(routes, routes.slice(0, 1)), false)
})

test('DSH 0.3 writes the live catalog into subagent-model-selection-settings instead of a Session event', async () => {
  let live = [
    { id: 'hy4', provider: 'dsh-opencode-go' },
    { id: 'glm-5.4', provider: 'dsh-opencode-go' },
  ]
  let current: unknown = undefined
  const updates: Array<{ ns: string; patch: { enabled?: boolean; allowedModels?: unknown } }> = []
  const listeners = new Map<string, (...args: unknown[]) => void>()
  const settings = {
    async update(ns: string, patch: { enabled?: boolean; allowedModels?: unknown }) {
      updates.push({ ns, patch })
      current = patch.allowedModels
    },
  }
  const ctx = {
    get(name: string): unknown {
      if (name === 'llm') return { listModels: async () => live }
      if (name === 'subagentModelSelection') return { allowedRoutes: () => current }
      if (name === 'settings') return settings
      return undefined
    },
    on(event: string, listener: (...args: unknown[]) => void) {
      listeners.set(event, listener)
      return () => listeners.delete(event)
    },
  }
  const dispose = mountOpencodeSubagent(
    ctx as never,
    { enabled: true, provider: 'dsh-opencode-go' },
    { logger: quietLogger },
  )
  try {
    await waitUntil(() => updates.length === 1)
    assert.equal(updates[0]?.ns, SUBAGENT_SETTINGS_NAMESPACE)
    assert.equal(updates[0]?.patch.enabled, true)
    assert.deepEqual(updates[0]?.patch.allowedModels, [
      { provider: 'dsh-opencode-go', model: 'hy4' },
      { provider: 'dsh-opencode-go', model: 'glm-5.4' },
    ])
    assert.equal(listeners.has('agent/created'), true)
    assert.equal(listeners.has('llm/models-updated'), true)

    // A catalog refresh for another provider changes nothing.
    listeners.get('llm/models-updated')?.('other-provider')
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(updates.length, 1)

    // The adapter's refreshed catalog replaces the allowlist without a restart.
    live = [{ id: 'new-model', provider: 'dsh-opencode-go' }]
    listeners.get('llm/models-updated')?.('dsh-opencode-go')
    await waitUntil(() => updates.length === 2)
    assert.deepEqual(updates[1]?.patch.allowedModels, [{ provider: 'dsh-opencode-go', model: 'new-model' }])

    // An unchanged catalog is not written again when a new chat starts.
    listeners.get('agent/created')?.({ agent: { session: { header: { origin: 'subagent', parentSession: 'parent' } } } })
    listeners.get('agent/created')?.({ agent: { session: { header: {}, append() {} } } })
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(updates.length, 2)
  } finally {
    dispose()
  }
})

test('an already matching allowlist is left untouched on mount', async () => {
  const routes = [{ provider: 'dsh-opencode-go', model: 'hy4' }]
  let updates = 0
  const ctx = {
    get(name: string): unknown {
      if (name === 'llm') return { listModels: async () => [{ id: 'hy4', provider: 'dsh-opencode-go' }] }
      if (name === 'subagentModelSelection') return { allowedRoutes: () => routes }
      if (name === 'settings') return { async update() { updates += 1 } }
      return undefined
    },
  }
  const dispose = mountOpencodeSubagent(ctx as never, { enabled: true, provider: 'dsh-opencode-go' }, { logger: quietLogger })
  try {
    await new Promise((resolve) => setTimeout(resolve, 320))
    assert.equal(updates, 0)
  } finally {
    dispose()
  }
})

test('an older Host without subagentModelSelection still records the per-Session policy event', async () => {
  const appended: Array<{ type: string; data: unknown }> = []
  let listener: ((payload: unknown) => Promise<void>) | undefined
  const ctx = {
    get(name: string): unknown {
      if (name === 'llm') return { listModels: async () => [{ id: 'hy4', provider: 'dsh-opencode-go' }] }
      if (name === 'sessions') return { get: () => undefined }
      return undefined
    },
    on(_event: string, handler: (payload: unknown) => Promise<void>) {
      listener = handler
      return () => {}
    },
  }
  const dispose = mountOpencodeSubagent(ctx as never, { enabled: true, provider: 'dsh-opencode-go' }, { logger: quietLogger })
  try {
    await listener?.({ agent: { session: { header: {}, append(type: string, data: unknown) { appended.push({ type, data }) }, snapshotEvents: () => [] } } })
    assert.deepEqual(appended, [{ type: 'subagent/model-selection-policy', data: { allowedModels: [{ provider: 'dsh-opencode-go', model: 'hy4' }] } }])
  } finally {
    dispose()
  }
})
