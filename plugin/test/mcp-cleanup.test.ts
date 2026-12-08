import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { createMcpCleanup } from '../src/lib/mcp/cleanup.ts'
import type { McpCleanupRequest, McpCleanupRuntime } from '../src/lib/mcp/cleanup.ts'
import { McpSessionRegistry } from '../src/lib/mcp/sessions.ts'
import type { McpCleanupConfig } from '../src/lib/config.ts'

const quietLogger = { info: () => {}, warn: () => {}, error: () => {} }
const NOW = 1_800_000_000_000
const HOUR = 3_600_000

/** The cleanup settings a test starts from. */
const settings: McpCleanupConfig = {
  enabled: true,
  afterHours: 24,
  checkMs: 60000,
  archiveSession: true,
  removeWorktree: true,
  deleteBranch: true,
  stopActivity: false,
}

/** One temporary registry file per test. */
async function withRegistry(run: (registry: McpSessionRegistry, home: string) => Promise<void>): Promise<void> {
  const home = await mkdtemp(join(tmpdir(), 'personal-hub-mcp-cleanup-'))
  try {
    await run(new McpSessionRegistry(join(home, 'sessions.json')), home)
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
}

/** A runtime that records what cleanup asked of it. */
function fakeRuntime(): {
  runtime: McpCleanupRuntime
  archived: string[]
  archiveOptions: Array<{ sessionId: string; stopActivity: boolean }>
  removed: Array<{ sessionId: string; deleteBranch: boolean; force: boolean }>
} {
  const archived: string[] = []
  const archiveOptions: Array<{ sessionId: string; stopActivity: boolean }> = []
  const removed: Array<{ sessionId: string; deleteBranch: boolean; force: boolean }> = []
  return {
    archived,
    archiveOptions,
    removed,
    runtime: {
      async archive(sessionId, options) {
        archived.push(sessionId)
        archiveOptions.push({ sessionId, stopActivity: options.stopActivity })
        return { archived: true }
      },
      async removeCheckouts(sessionId, options) {
        removed.push({ sessionId, deleteBranch: options.deleteBranch, force: options.force })
        return { removed: 1, branchesDeleted: ['dsh-branch'], kept: [] }
      },
    },
  }
}

/** Record one finished chat. */
async function seed(
  registry: McpSessionRegistry,
  options: { sessionId: string; taskId: string; finishedAt?: number; status?: 'completed' | 'cancelled' | 'running' },
): Promise<void> {
  const createdAt = NOW - 48 * HOUR
  await registry.record({
    sessionId: options.sessionId,
    taskId: options.taskId,
    title: `Task ${options.taskId}`,
    cwd: '/repo',
    createdAt,
  })
  if (options.status !== 'running') {
    await registry.finish(options.sessionId, options.status ?? 'completed', options.finishedAt ?? NOW - 25 * HOUR)
  }
}

test('a finished chat is cleaned once it is old enough', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived, removed } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    await seed(registry, { sessionId: 'session-old', taskId: 'task-old' })
    await seed(registry, { sessionId: 'session-new', taskId: 'task-new', finishedAt: NOW - HOUR })

    const report = await cleanup.runDue()
    assert.ok(report)
    assert.deepEqual(report.items.map((item) => item.session_id), ['session-old'])
    assert.equal(report.cleaned, 1)
    assert.deepEqual(archived, ['session-old'])
    assert.deepEqual(removed, [{ sessionId: 'session-old', deleteBranch: true, force: false }])

    // The pass marked it, so a second tick has nothing to do.
    assert.equal(await cleanup.runDue(), null)
    const pending = await registry.pending()
    assert.deepEqual(pending.map((entry) => entry.sessionId), ['session-new'])
  })
})

test('automatic cleanup leaves a chat alone until its delay has passed', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived } = fakeRuntime()
    const cleanup = createMcpCleanup({
      registry,
      runtime,
      settings: { ...settings, afterHours: 48 },
      logger: quietLogger,
      now: () => NOW,
    })
    await seed(registry, { sessionId: 'session-a', taskId: 'task-a' })
    assert.equal(await cleanup.runDue(), null)
    assert.deepEqual(archived, [])
  })
})

test('a disabled schedule never runs on its own but an explicit call still works', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived } = fakeRuntime()
    const cleanup = createMcpCleanup({
      registry,
      runtime,
      settings: { ...settings, enabled: false },
      logger: quietLogger,
      now: () => NOW,
    })
    await seed(registry, { sessionId: 'session-a', taskId: 'task-a' })
    assert.equal(await cleanup.runDue(), null)
    assert.deepEqual(archived, [])

    const report = await cleanup.run({ all: true })
    assert.equal(report.cleaned, 1)
    assert.deepEqual(archived, ['session-a'])
  })
})

test('an unfinished chat is skipped unless the caller forces it', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived, archiveOptions, removed } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    await seed(registry, { sessionId: 'session-live', taskId: 'task-live', status: 'running' })

    const skipped = await cleanup.run({ taskIds: ['task-live'] })
    assert.equal(skipped.skipped, 1)
    assert.equal(skipped.items[0]?.skipped, 'task-active')
    assert.deepEqual(archived, [])

    const forced = await cleanup.run({ taskIds: ['task-live'], force: true })
    assert.equal(forced.cleaned, 1)
    assert.deepEqual(archived, ['session-live'])
    assert.deepEqual(archiveOptions, [{ sessionId: 'session-live', stopActivity: true }])
    assert.equal(removed[0]?.force, true)
  })
})

test('a Session this server did not create is reported, not guessed at', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    const report = await cleanup.run({ sessionIds: ['session-foreign'] })
    assert.equal(report.skipped, 1)
    assert.equal(report.items[0]?.session_id, 'session-foreign')
    assert.equal(report.items[0]?.skipped, 'not-created-by-mcp')
    assert.deepEqual(archived, [])
  })
})

test('a dry run reports the selection without changing anything', async () => {
  await withRegistry(async (registry) => {
    const { runtime, archived, removed } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    await seed(registry, { sessionId: 'session-a', taskId: 'task-a' })

    const report = await cleanup.run({ all: true, dryRun: true })
    assert.equal(report.dry_run, true)
    assert.equal(report.skipped, 1)
    assert.equal(report.items[0]?.skipped, 'dry-run')
    assert.deepEqual(archived, [])
    assert.deepEqual(removed, [])
    assert.deepEqual((await registry.pending()).map((entry) => entry.sessionId), ['session-a'])
  })
})

test('an explicit selection can clean a browser branch and keeps a dirty checkout', async () => {
  await withRegistry(async (registry) => {
    const runtime: McpCleanupRuntime = {
      async archive() {
        return { archived: true }
      },
      async removeCheckouts() {
        return {
          removed: 0,
          branchesDeleted: [],
          kept: [{ branch: 'dsh-a', reason: 'the checkout still holds uncommitted work' }],
        }
      },
    }
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    await seed(registry, { sessionId: 'session-a', taskId: 'task-a' })
    const report = await cleanup.run({ sessionIds: ['session-a'], deleteBranch: false })
    assert.equal(report.cleaned, 1)
    assert.deepEqual(report.items[0]?.kept, [{ branch: 'dsh-a', reason: 'the checkout still holds uncommitted work' }])
    const entry = await registry.findSession('session-a')
    assert.ok(entry?.cleanedAt)
    assert.equal(entry?.cleanup?.kept.length, 1)
  })
})

test('the record survives a restart and keeps the last report', async () => {
  await withRegistry(async (registry, home) => {
    const { runtime } = fakeRuntime()
    await seed(registry, { sessionId: 'session-a', taskId: 'task-a' })
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    const report = await cleanup.run({ all: true })

    const reopened = new McpSessionRegistry(join(home, 'sessions.json'))
    const entries = await reopened.entries()
    assert.equal(entries.length, 1)
    assert.equal(entries[0]?.sessionId, 'session-a')
    assert.ok(entries[0]?.cleanedAt)
    assert.deepEqual(await reopened.last(), report)
    assert.deepEqual(await reopened.pending(), [])
  })
})

test('a request that names nothing is refused', async () => {
  await withRegistry(async (registry) => {
    const { runtime } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    const empty: McpCleanupRequest = {}
    await assert.rejects(() => cleanup.run(empty), /task_ids.*session_ids.*all/)
  })
})

test('an archive failure leaves the checkout in place', async () => {
  await withRegistry(async (registry) => {
    const removed: string[] = []
    const runtime: McpCleanupRuntime = {
      async archive() {
        return { archived: false, active: true, error: 'the chat still has running work; cancel the task first' }
      },
      async removeCheckouts(sessionId) {
        removed.push(sessionId)
        return { removed: 1, branchesDeleted: [], kept: [] }
      },
    }
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    await seed(registry, { sessionId: 'session-live', taskId: 'task-live' })
    const report = await cleanup.run({ taskIds: ['task-live'] })
    assert.equal(report.failed, 1)
    assert.match(String(report.items[0]?.error), /running work/)
    assert.equal(report.items[0]?.archived, false)
    assert.deepEqual(removed, [], 'a chat that could not be archived keeps its checkout')
    assert.ok((await registry.findSession('session-live'))?.cleanedAt === undefined)
  })
})

test('an empty "all" selection is not an error', async () => {
  await withRegistry(async (registry) => {
    const { runtime } = fakeRuntime()
    const cleanup = createMcpCleanup({ registry, runtime, settings, logger: quietLogger, now: () => NOW })
    const report = await cleanup.run({ all: true })
    assert.equal(report.cleaned, 0)
    assert.deepEqual(report.items, [])
  })
})

test('a Session left running by a previous process is settled and becomes cleanable', async () => {
  await withRegistry(async (registry, home) => {
    await seed(registry, { sessionId: 'session-stale', taskId: 'task-stale', status: 'running' })
    const reopened = new McpSessionRegistry(join(home, 'sessions.json'))
    assert.equal(await reopened.reconcileRunning(NOW), 1)
    const entry = await reopened.findSession('session-stale')
    assert.equal(entry?.status, 'cancelled')
    assert.ok(entry?.finishedAt)

    const { runtime, archived } = fakeRuntime()
    const cleanup = createMcpCleanup({
      registry: reopened,
      runtime,
      settings: { ...settings, afterHours: 0 },
      logger: quietLogger,
      now: () => NOW,
    })
    const report = await cleanup.runDue()
    assert.equal(report?.cleaned, 1)
    assert.deepEqual(archived, ['session-stale'])
  })
})
