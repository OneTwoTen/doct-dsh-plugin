import assert from 'node:assert/strict'
import { test } from 'node:test'

import { projectedModelRoute, resolveSessionModelRoute } from '../src/lib/session-model.ts'

const session = { id: 'session-1', header: {} }

function context(services: Record<string, unknown>) {
  return {
    get<T = unknown>(name: string): T | undefined {
      return services[name] as T | undefined
    },
  }
}

test('DSH 0.3 modelSelection projection reads next before lastUsed', () => {
  assert.deepEqual(projectedModelRoute({
    next: { provider: 'opencode-go', model: 'new-model', reasoningEffort: 'high' },
    lastUsed: { provider: 'opencode-go', model: 'old-model' },
  }), { provider: 'opencode-go', model: 'new-model' })
  assert.deepEqual(projectedModelRoute({
    next: null,
    lastUsed: { provider: 'opencode-go', model: 'old-model' },
  }), { provider: 'opencode-go', model: 'old-model' })
})

test('the legacy pending shape still resolves', () => {
  assert.deepEqual(projectedModelRoute({
    pending: { provider: 'demo', model: 'pending-model' },
    lastUsed: { provider: 'demo', model: 'old-model' },
  }), { provider: 'demo', model: 'pending-model' })
  assert.equal(projectedModelRoute(null), null)
  assert.equal(projectedModelRoute({ next: { provider: '', model: 'x' } }), null)
})

test('the resolver uses getProjections(session, [modelSelection]) on DSH 0.3', () => {
  const seen: unknown[] = []
  const ctx = context({
    sessionProjections: {
      getProjections(subject: unknown, keys: unknown) {
        seen.push(subject, keys)
        return { values: { modelSelection: { next: { provider: 'opencode-go', model: 'v4' }, lastUsed: null } } }
      },
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'fallback', model: 'never' }) },
  })
  assert.deepEqual(resolveSessionModelRoute(ctx, session), { provider: 'opencode-go', model: 'v4' })
  assert.deepEqual(seen, [session, ['modelSelection']])
})

test('the resolver falls back to agentDefaultModel and tolerates a stopped projection', () => {
  const ctx = context({
    sessionProjections: {
      getProjections() {
        throw new Error('projection stopped')
      },
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'opencode-go', model: 'default-model', reasoningEffort: 'high' }) },
  })
  assert.deepEqual(resolveSessionModelRoute(ctx, session), { provider: 'opencode-go', model: 'default-model' })
})

test('an older Host without getProjections still uses stateOf', () => {
  const ctx = context({
    sessionProjections: {
      stateOf(subject: unknown, key: string) {
        assert.equal(subject, session)
        assert.equal(key, 'modelSelection')
        return { pending: { provider: 'demo', model: 'legacy-pending' }, lastUsed: null }
      },
    },
  })
  assert.deepEqual(resolveSessionModelRoute(ctx, session), { provider: 'demo', model: 'legacy-pending' })
})
