import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readHostModelCatalog, readModelCatalogFrom } from '../src/lib/model-catalog.ts'

test('the DSH 0.3 modelController catalog wins over the legacy sessionController member', async () => {
  let legacyCalled = false
  const modern = {
    async catalog() {
      return { groups: [{ id: 'modern', models: [{ id: 'm1' }] }], failures: [] }
    },
  }
  const legacy = {
    async modelCatalog() {
      legacyCalled = true
      return { groups: [{ id: 'legacy', models: [] }], failures: [] }
    },
  }
  const catalog = await readModelCatalogFrom<{ groups: Array<{ id: string }> }>(modern, legacy)
  assert.equal(catalog.groups[0]?.id, 'modern')
  assert.equal(legacyCalled, false)
})

test('a Host without modelController still reads the legacy sessionController catalog', async () => {
  const legacy = {
    async modelCatalog() {
      return { groups: [{ id: 'legacy', models: [{ id: 'old' }] }], failures: [] }
    },
  }
  const catalog = await readHostModelCatalog<{ groups: Array<{ id: string }> }>({ get: () => undefined }, legacy)
  assert.equal(catalog.groups[0]?.id, 'legacy')
})

test('a Host with neither catalog path reports a clear error', async () => {
  await assert.rejects(() => readModelCatalogFrom(undefined, undefined), /no model catalog/i)
  await assert.rejects(() => readModelCatalogFrom({}, {}), /no model catalog/i)
})

test('the plugin context resolves modelController by service name', async () => {
  const catalog = await readHostModelCatalog<{ default: { provider: string } }>({
    get(name: string) {
      return name === 'modelController' ? { catalog: async () => ({ default: { provider: 'opencode-go' } }) } : undefined
    },
  } as never, undefined)
  assert.equal(catalog.default.provider, 'opencode-go')
})
