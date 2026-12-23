import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  GitHubQuota,
  githubRetryAt,
  isGitHubRateLimited,
  RateLimitGate,
  RateLimitPaused,
  retryAtFromHeader,
} from '../src/lib/forge-limits.ts'

test('Retry-After is read as seconds or an HTTP date', () => {
  assert.equal(retryAtFromHeader('120', 1_000), 121_000)
  assert.equal(retryAtFromHeader('Thu, 01 Jan 1970 00:02:01 GMT', 1_000), 121_000)
  assert.equal(retryAtFromHeader('later', 1_000), undefined)
  assert.equal(retryAtFromHeader('', 1_000), undefined)
  assert.equal(retryAtFromHeader('Thu, 01 Jan 1970 00:00:00 GMT', 1_000), undefined)
})

test('GitHub retry time prefers Retry-After and falls back to the quota reset', () => {
  const headers = new Map<string, string>([['retry-after', '120'], ['x-ratelimit-reset', '200']])
  assert.equal(githubRetryAt({ get: (name) => headers.get(name) }, 1_000), 121_000)
  assert.equal(githubRetryAt({ get: (name) => name === 'x-ratelimit-reset' ? '200' : null }, 1_000), 200_000)
  assert.equal(githubRetryAt(undefined, 1_000), undefined)
})

test('primary, secondary, and REST rate-limit refusals are recognized', () => {
  assert.equal(isGitHubRateLimited({ status: 429 }), true)
  assert.equal(isGitHubRateLimited({ status: 403, remaining: '0' }), true)
  assert.equal(isGitHubRateLimited({ status: 403, remaining: '59', body: 'API rate limit exceeded' }), true)
  assert.equal(isGitHubRateLimited({ status: 403, remaining: '59', body: 'You have exceeded a secondary rate limit' }), true)
  assert.equal(isGitHubRateLimited({ status: 403, remaining: '59', body: 'You have triggered an abuse detection mechanism' }), true)
  assert.equal(isGitHubRateLimited({ status: 403, remaining: '59', body: 'Resource not accessible by integration' }), false)
  assert.equal(isGitHubRateLimited({ status: 500, remaining: '0' }), false)
})

test('the gate pauses a host and backs off exponentially without a reset time', () => {
  const gate = new RateLimitGate()
  const key = 'github|api.github.com|account-a'
  const first = gate.check(key, {}, 1_000)
  assert.equal(first, 0)
  assert.equal(gate.recordRateLimit(key, first, undefined, 1_000), 31_000)
  assert.throws(() => gate.check(key, {}, 1_100), (error: unknown) => error instanceof RateLimitPaused && error.retryAt === 31_000)
  // Interactive requests may pass a pause recorded by background reads.
  const interactive = gate.check(key, { allowPaused: true }, 1_100)
  assert.equal(interactive, 1)
  gate.recordSuccess(key, interactive, 1_100)
  assert.throws(() => gate.check(key, {}, 1_200), (error: unknown) => error instanceof RateLimitPaused && error.retryAt === 31_000)

  const second = gate.check(key, {}, 31_000)
  assert.equal(gate.recordRateLimit(key, second, undefined, 31_000), 91_000)
  // The reset named by the host wins; a different account is unaffected.
  const third = gate.check(key, {}, 91_000)
  assert.equal(gate.recordRateLimit(key, third, 200_000, 91_000), 200_000)
  assert.equal(gate.check('github|api.github.com|account-b', {}, 91_000), 0)
})

test('an older concurrent success cannot clear a newer pause', () => {
  const gate = new RateLimitGate()
  const key = 'github|cli:gh|ada'
  const first = gate.check(key, {}, 1_000)
  const concurrent = gate.check(key, {}, 1_000)
  gate.recordRateLimit(key, first, undefined, 1_000)
  gate.recordSuccess(key, concurrent, 1_000)
  assert.throws(() => gate.check(key, {}, 1_000), (error: unknown) => error instanceof RateLimitPaused && error.retryAt === 31_000)

  const after = gate.check(key, {}, 31_000)
  gate.recordSuccess(key, after, 31_000)
  assert.equal(gate.check(key, {}, 31_000), after)
})

test('GitHub quota keeps a reserve for interactive requests until the reset', () => {
  const quota = new GitHubQuota()
  const scope = 'github|api.github.com|account-a'
  const headers = (remaining: number, reset: number) => {
    const values = new Map<string, string>([
      ['x-ratelimit-resource', 'core'],
      ['x-ratelimit-limit', '60'],
      ['x-ratelimit-remaining', String(remaining)],
      ['x-ratelimit-reset', String(reset)],
    ])
    return { get: (name: string) => values.get(name) }
  }

  quota.observe(scope, null)
  assert.doesNotThrow(() => quota.admit(scope, 'core', {}, 1_000))

  quota.observe(scope, headers(6, 100))
  assert.doesNotThrow(() => quota.admit(scope, 'core', {}, 1_000))
  assert.doesNotThrow(() => quota.admit(scope, 'core', { allowReserve: true }, 1_000))

  quota.observe(scope, headers(5, 100))
  assert.throws(() => quota.admit(scope, 'core', {}, 1_000), (error: unknown) => error instanceof RateLimitPaused && error.retryAt === 100_000)
  assert.doesNotThrow(() => quota.admit(scope, 'core', { allowReserve: true }, 1_000))
  assert.doesNotThrow(() => quota.admit(scope, 'core', {}, 100_000))
})
