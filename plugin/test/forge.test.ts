import assert from 'node:assert/strict'
import { test } from 'node:test'

import { normalizeConfig } from '../src/lib/config.ts'
import { createForge } from '../src/lib/forge.ts'
import type { ForgeRunner, ForgeRunResult } from '../src/lib/forge.ts'

/** The logger the forge accepts; tests do not inspect it. */
const logger = { info: () => {}, warn: () => {}, error: () => {} }

/** One recorded command. */
interface Call {
  program: string
  args: string[]
  stdin?: string
}

/** A runner that answers by the shape of the command it receives. */
function fakeRunner(answer: (program: string, args: string[], stdin?: string) => ForgeRunResult): ForgeRunner {
  const calls: Call[] = []
  return {
    backend: 'fake',
    async run(program, args, options) {
      calls.push({ program, args, stdin: options?.stdin })
      return answer(program, args, options?.stdin)
    },
  }
}

/** A Git config with the fields a forge test changes. */
function gitConfig(overrides: Record<string, unknown> = {}) {
  return normalizeConfig({ git: overrides }).git
}

test('a configured self-hosted GitLab host is detected and read through glab', async () => {
  const remote = {
    name: 'origin',
    host: 'gitlab.example.com',
    slug: 'group/sub/repo',
    provider: 'other',
  }
  const mergeRequest = {
    iid: 5,
    title: 'Add GitLab support',
    state: 'opened',
    web_url: 'https://gitlab.example.com/group/sub/repo/-/merge_requests/5',
    author: { name: 'Ada' },
    source_branch: 'feat/gitlab',
    target_branch: 'main',
    description: 'The body',
    changes_count: '2',
    detailed_merge_status: 'mergeable',
    user_notes_count: 1,
    head_pipeline: { id: 77, status: 'success', name: 'CI', web_url: 'https://gitlab.example.com/p/77' },
  }
  const calls: Call[] = []
  const runner = fakeRunner((program, args, stdin) => {
    calls.push({ program, args, stdin })
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.0.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to gitlab.example.com as ada', stderr: '', truncated: false }
    const endpoint = args[args.length - 1]
    if (args.includes('POST')) {
      return { code: 0, stdout: JSON.stringify(mergeRequest), stderr: '', truncated: false }
    }
    if (endpoint.endsWith('/merge_requests/5/notes?per_page=50&sort=asc')) {
      return { code: 0, stdout: JSON.stringify([{ author: { name: 'Grace' }, body: 'looks good', created_at: '2024-01-01T00:00:00Z' }, { system: true, body: 'changed' }]), stderr: '', truncated: false }
    }
    if (endpoint.endsWith('/merge_requests/5/changes')) {
      return { code: 0, stdout: JSON.stringify({ changes: [{ new_path: 'src/a.ts', diff: '+a\n-b\n' }] }), stderr: '', truncated: false }
    }
    if (endpoint.endsWith('/merge_requests/5/approvals')) {
      return { code: 0, stdout: JSON.stringify({ approved_by: [{ user: { name: 'Ada' } }], approvals_required: 1, approvals_left: 0 }), stderr: '', truncated: false }
    }
    if (endpoint.includes('/pipelines/77/jobs')) {
      return { code: 0, stdout: JSON.stringify([{ name: 'build', status: 'success', web_url: 'https://x/1', stage: 'test' }]), stderr: '', truncated: false }
    }
    if (endpoint.endsWith('/merge_requests/5')) {
      return { code: 0, stdout: JSON.stringify(mergeRequest), stderr: '', truncated: false }
    }
    if (endpoint.includes('/merge_requests?')) {
      return { code: 0, stdout: JSON.stringify([mergeRequest]), stderr: '', truncated: false }
    }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({
    runner,
    config: gitConfig({ gitlabHosts: ['https://gitlab.example.com'] }),
    logger,
    env: {},
  })

  const info = await forge.describe({ root: '/repo', remote })
  assert.equal(info.available, true)
  assert.equal(info.provider, 'gitlab')
  assert.equal(info.backend, 'cli')
  assert.equal(info.terminology?.short, 'MR')
  assert.ok(calls.some((call) => call.args[0] === 'auth' && call.args.includes('--hostname')))
  assert.ok(calls.some((call) => call.args[0] === 'auth' && call.args.includes('gitlab.example.com')))

  const pulls = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 10 })
  assert.equal(pulls.pulls?.[0].number, 5)
  assert.equal(pulls.pulls?.[0].checks.state, 'success')

  const detail = await forge.pullDetail({ root: '/repo', remote, number: 5 })
  if (detail.available !== true) throw new Error('the GitLab host should be available')
  assert.equal(detail.pull?.number, 5)
  assert.equal(detail.body, 'The body')
  assert.equal(detail.pull?.review, 'approved')
  assert.equal(detail.checks?.[0].name, 'build')
  assert.equal(detail.comments?.length, 1)
  assert.equal(detail.files?.[0].path, 'src/a.ts')
  assert.equal(detail.files?.[0].additions, 1)
  assert.equal(detail.files?.[0].deletions, 1)

  const created = await forge.createPull({
    root: '/repo',
    remote,
    head: 'feat/gitlab',
    base: 'main',
    title: 'Release',
    body: 'Body line\nwith newline',
  })
  assert.equal(created.number, 5)
  const post = calls.find((call) => call.args.includes('--method') && call.args.includes('POST'))
  assert.ok(post)
  assert.ok(post?.args.includes('--input'))
  assert.deepEqual(JSON.parse(post?.stdin ?? '{}'), {
    source_branch: 'feat/gitlab',
    target_branch: 'main',
    title: 'Release',
    description: 'Body line\nwith newline',
  })

  const state = await forge.pullState({ root: '/repo', remote, number: 5 })
  assert.deepEqual(state, { number: 5, state: 'open', url: mergeRequest.web_url, mergedAt: null })
})

test('a self-hosted GitLab host without glab falls back to the REST API token', async () => {
  const remote = {
    name: 'origin',
    host: 'git.company.test',
    slug: 'team/repo',
    provider: 'other',
  }
  const mergeRequest = {
    iid: 8,
    title: 'A merge request',
    state: 'opened',
    web_url: 'https://git.company.test/team/repo/-/merge_requests/8',
    author: { name: 'Grace' },
    source_branch: 'feat',
    target_branch: 'main',
    head_pipeline: { id: 3, status: 'failed' },
  }
  const calls: Array<{ url: string; init: { method?: string; body?: string; headers: Record<string, string> } }> = []
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: { method?: string; body?: string; headers: Record<string, string> }) => {
    calls.push({ url, init })
    const body = url.includes('/pipelines/3/jobs')
      ? [{ name: 'lint', status: 'failed', web_url: 'https://x/2', stage: 'test' }]
      : url.includes('/notes')
        ? [{ author: { username: 'ada' }, body: 'hi' }]
        : url.includes('/changes')
          ? { changes: [] }
          : url.includes('/approvals')
            ? { approved_by: [] }
            : url.includes('/merge_requests/8')
              ? mergeRequest
              : [mergeRequest]
    return { ok: true, status: 200, json: async () => body }
  }) as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'glab not found', truncated: false }))
    const forge = createForge({
      runner,
      config: gitConfig({ gitlabHosts: ['git.company.test'] }),
      logger,
      env: { GITLAB_TOKEN: 'secret-token' },
    })

    const info = await forge.describe({ root: '/repo', remote })
    assert.equal(info.available, true)
    assert.equal(info.provider, 'gitlab')
    assert.equal(info.backend, 'rest')
    assert.equal(info.authenticated, true)

    const pulls = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 10 })
    assert.equal(pulls.pulls?.[0].number, 8)
    assert.equal(pulls.pulls?.[0].checks.state, 'failure')

    const detail = await forge.pullDetail({ root: '/repo', remote, number: 8 })
    if (detail.available !== true) throw new Error('the REST fallback should be available')
    assert.equal(detail.checks?.[0].name, 'lint')
    assert.equal(detail.checks?.[0].state, 'failure')

    assert.ok(calls.some((call) => call.init.headers['private-token'] === 'secret-token'))
    assert.ok(calls.some((call) => call.url.startsWith('https://git.company.test/api/v4/projects/team%2Frepo/merge_requests')))
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('forcing gitlab treats a host whose name does not contain gitlab as GitLab', async () => {
  const remote = { name: 'origin', host: 'code.company.test', slug: 'team/repo', provider: 'other' }
  const runner = fakeRunner((_program, args) => {
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.0.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to code.company.test as ada', stderr: '', truncated: false }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({
    runner,
    config: gitConfig({ forge: 'gitlab', gitlabHosts: ['code.company.test'] }),
    logger,
    env: {},
  })
  const info = await forge.describe({ root: '/repo', remote })
  assert.equal(info.available, true)
  assert.equal(info.provider, 'gitlab')
})

test('merging a GitHub pull request uses gh, then reads the state and deletes the branch', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const calls: Call[] = []
  const runner = fakeRunner((_program, args, stdin) => {
    calls.push({ program: 'gh', args, stdin })
    if (args[0] === '--version') return { code: 0, stdout: 'gh version 2.60.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to github.com account ada', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'merge') return { code: 0, stdout: '✓ Squashed and merged pull request #12\n', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'view') {
      return {
        code: 0,
        stdout: JSON.stringify({
          state: 'MERGED',
          mergedAt: '2024-02-01T10:00:00Z',
          url: 'https://github.com/owner/repo/pull/12',
          mergeCommit: { oid: 'abc1234' },
          headRefName: 'feat/panel',
        }),
        stderr: '',
        truncated: false,
      }
    }
    return { code: 0, stdout: '', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })

  const result = await forge.mergePull({
    root: '/repo',
    remote,
    number: 12,
    method: 'squash',
    deleteBranch: true,
  })
  assert.equal(result.merged, true)
  assert.equal(result.state, 'merged')
  assert.equal(result.sha, 'abc1234')
  assert.equal(result.branchDeleted, true)
  assert.equal(result.url, 'https://github.com/owner/repo/pull/12')

  const merge = calls.find((call) => call.args[0] === 'pr' && call.args[1] === 'merge')
  assert.deepEqual(merge?.args, ['pr', 'merge', '12', '--repo', 'owner/repo', '--squash'])
  const deleted = calls.find((call) => call.args[0] === 'api')
  assert.ok(deleted?.args.includes('repos/owner/repo/git/refs/heads/feat/panel'))
})

test('an auto-merge answer is reported as requested, not merged', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const runner = fakeRunner((_program, args) => {
    if (args[0] === '--version') return { code: 0, stdout: 'gh version 2.60.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to github.com account ada', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'merge') return { code: 0, stdout: '✓ Enabled auto-merge (squash)\n', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'view') {
      return {
        code: 0,
        stdout: JSON.stringify({ state: 'OPEN', mergedAt: null, url: 'https://github.com/owner/repo/pull/9' }),
        stderr: '',
        truncated: false,
      }
    }
    return { code: 0, stdout: '', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })
  const result = await forge.mergePull({ root: '/repo', remote, number: 9, method: 'squash' })
  assert.equal(result.merged, false)
  assert.equal(result.state, 'open')
  assert.equal(result.branchDeleted, null)
})

test('a GitLab merge request is squashed through the API and reports its merge commit', async () => {
  const remote = { name: 'origin', host: 'gitlab.com', slug: 'group/repo', provider: 'gitlab' }
  const calls: Call[] = []
  const runner = fakeRunner((_program, args, stdin) => {
    calls.push({ program: 'glab', args, stdin })
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.40.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to gitlab.com as ada', stderr: '', truncated: false }
    if (args[0] === 'api') {
      return {
        code: 0,
        stdout: JSON.stringify({
          iid: 7,
          state: 'merged',
          web_url: 'https://gitlab.com/group/repo/-/merge_requests/7',
          squash_commit_sha: 'def5678',
          source_branch: 'feat/panel',
        }),
        stderr: '',
        truncated: false,
      }
    }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })

  const result = await forge.mergePull({
    root: '/repo',
    remote,
    number: 7,
    method: 'squash',
    deleteBranch: true,
  })
  assert.equal(result.merged, true)
  assert.equal(result.state, 'merged')
  assert.equal(result.sha, 'def5678')
  assert.equal(result.branchDeleted, true)
  assert.equal(result.provider, 'gitlab')

  const merge = calls.find((call) => call.args[0] === 'api' && call.args.includes('PUT'))
  assert.ok(merge?.args.includes('projects/group%2Frepo/merge_requests/7/merge'))
  assert.deepEqual(JSON.parse(merge?.stdin ?? '{}'), { squash: true, should_remove_source_branch: true })
  const deleted = calls.find((call) => call.args[0] === 'api' && call.args.includes('DELETE'))
  assert.ok(deleted?.args.includes('projects/group%2Frepo/repository/branches/feat%2Fpanel'))
})

test('rebase is refused for GitLab before any request is made', async () => {
  const remote = { name: 'origin', host: 'gitlab.com', slug: 'group/repo', provider: 'gitlab' }
  const runner = fakeRunner((_program, args) => {
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.40.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to gitlab.com as ada', stderr: '', truncated: false }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })
  await assert.rejects(
    () => forge.mergePull({ root: '/repo', remote, number: 7, method: 'rebase' }),
    (error: { code?: string }) => error.code === 'merge/unsupported',
  )
})

test('the GitHub REST fallback merges with the chosen method', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const calls: Array<{ url: string; init: { method?: string; body?: string; headers: Record<string, string> } }> = []
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: { method?: string; body?: string; headers: Record<string, string> }) => {
    calls.push({ url, init })
    const payload = url.endsWith('/pulls/3/merge') ? { merged: true, sha: 'feed123', message: 'Pull Request successfully merged' } : {}
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) }
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({}), logger, env: { GITHUB_TOKEN: 'secret' } })
    const result = await forge.mergePull({ root: '/repo', remote, number: 3, method: 'merge' })
    assert.equal(result.merged, true)
    assert.equal(result.sha, 'feed123')
    assert.equal(result.backend, 'rest')
    const merge = calls.find((call) => call.url.endsWith('/pulls/3/merge'))
    assert.equal(merge?.init.method, 'PUT')
    assert.deepEqual(JSON.parse(merge?.init.body ?? '{}'), { merge_method: 'merge' })
  } finally {
    globalThis.fetch = previousFetch
  }
})

/** A minimal Response for GitHub REST reads in tests. */
function githubResponse(body: string, status: number, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  }
}

/** The rate-limit headers GitHub reports on a successful core request. */
function rateHeaders(remaining: number, now = Date.now(), extra: Record<string, string> = {}): Record<string, string> {
  return {
    'x-ratelimit-resource': 'core',
    'x-ratelimit-limit': '60',
    'x-ratelimit-remaining': String(remaining),
    'x-ratelimit-reset': String(Math.ceil((now + 60_000) / 1_000)),
    ...extra,
  }
}

/** One open pull request as GitHub's REST list returns it. */
const githubPull = {
  number: 1,
  title: 'First change',
  state: 'open',
  draft: false,
  html_url: 'https://github.com/owner/repo/pull/1',
  user: { login: 'ada' },
  head: { ref: 'feat/panel' },
  base: { ref: 'main' },
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-02T00:00:00Z',
  comments: 0,
  labels: [],
}

/** Let the one-millisecond forge cache expire before the next poll. */
function expireForgeCache(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5))
}

test('GitHub REST revalidates a cached read with its ETag and reuses the 304 answer', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github', owner: 'owner' }
  const calls: Array<{ url: string; headers: Record<string, string> }> = []
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: { headers?: Record<string, string> }) => {
    calls.push({ url, headers: init.headers ?? {} })
    if (calls.length === 1) {
      return githubResponse(JSON.stringify([githubPull]), 200, rateHeaders(59, Date.now(), { etag: '"pulls-v1"' }))
    }
    return githubResponse('', 304, rateHeaders(59, Date.now(), { etag: '"pulls-v1"' }))
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({ cacheMs: 1 }), logger, env: { GITHUB_TOKEN: 'secret' } })
    const first = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })
    await expireForgeCache()
    const second = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })

    assert.equal(first.pulls?.[0].title, 'First change')
    assert.equal(second.pulls?.[0].title, 'First change')
    assert.equal(calls.length, 2)
    assert.equal(calls[0].headers['if-none-match'], undefined)
    assert.equal(calls[1].headers['if-none-match'], '"pulls-v1"')
    assert.match(calls[0].url, /\/repos\/owner\/repo\/pulls\?state=open&per_page=50/)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('the reserved GitHub quota pauses background reads and serves the last good answer', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github', owner: 'owner' }
  let calls = 0
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async () => {
    calls += 1
    // The first answer leaves the last public request; the refresh spends it.
    const remaining = calls === 1 ? 1 : 0
    const title = calls === 1 ? 'First change' : 'Refreshed change'
    return githubResponse(JSON.stringify([{ ...githubPull, title }]), 200, rateHeaders(remaining))
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({ cacheMs: 1 }), logger, env: { GITHUB_TOKEN: 'secret' } })

    const first = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })
    assert.equal(first.pulls?.[0].title, 'First change')
    assert.equal(calls, 1)

    // Below the 10% reserve: a background poll is not sent and the panel keeps the last answer.
    await expireForgeCache()
    const cached = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })
    assert.equal(cached.pulls?.[0].title, 'First change')
    assert.equal(calls, 1)

    // A manual refresh may spend the reserve, but still cannot go past zero.
    const refreshed = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50, refresh: true })
    assert.equal(refreshed.pulls?.[0].title, 'Refreshed change')
    assert.equal(calls, 2)

    await expireForgeCache()
    const afterRefresh = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })
    assert.equal(afterRefresh.pulls?.[0].title, 'Refreshed change')
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('a GitHub rate-limit refusal pauses later background reads and reports when to retry', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github', owner: 'owner' }
  let calls = 0
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async () => {
    calls += 1
    if (calls === 1) {
      return githubResponse(JSON.stringify({ message: 'You have exceeded a secondary rate limit' }), 429, {
        'retry-after': '120',
      })
    }
    return githubResponse(JSON.stringify([{ ...githubPull, title: 'After refresh' }]), 200, rateHeaders(59))
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({ cacheMs: 1 }), logger, env: { GITHUB_TOKEN: 'secret' } })
    const started = Date.now()

    await assert.rejects(
      () => forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 }),
      (error: { code?: string; message?: string; details?: { retryAt?: number } }) => {
        assert.equal(error.code, 'forge/rate-limited')
        assert.match(error.message ?? '', /GitHub tạm giới hạn lượt gọi, thử lại lúc/)
        assert.ok((error.details?.retryAt ?? 0) >= started + 119_000)
        assert.ok((error.details?.retryAt ?? 0) <= Date.now() + 121_000)
        return true
      },
    )
    // The next background poll fails fast instead of sending another request.
    await assert.rejects(
      () => forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 }),
      (error: { code?: string }) => error.code === 'forge/rate-limited',
    )
    assert.equal(calls, 1)

    // An explicit refresh may pass a background pause, and the answer is still cached.
    const refreshed = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50, refresh: true })
    assert.equal(refreshed.pulls?.[0].title, 'After refresh')
    assert.equal(calls, 2)

    // An older success never clears the active pause, but last-good data remains available.
    await expireForgeCache()
    const held = await forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 })
    assert.equal(held.pulls?.[0].title, 'After refresh')
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('a GitHub CLI rate limit pauses the next background poll without running gh again', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github', owner: 'owner' }
  let listCalls = 0
  const runner = fakeRunner((_program, args) => {
    if (args[0] === '--version') return { code: 0, stdout: 'gh version 2.60.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to github.com account ada', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'list') {
      listCalls += 1
      return { code: 1, stdout: '', stderr: 'GraphQL: API rate limit already exceeded for user ID 1.', truncated: false }
    }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({ cacheMs: 1 }), logger, env: {} })

  await assert.rejects(
    () => forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 }),
    (error: { code?: string; message?: string; details?: { retryAt?: number } }) => {
      assert.equal(error.code, 'forge/rate-limited')
      assert.match(error.message ?? '', /GitHub tạm giới hạn lượt gọi, thử lại lúc/)
      assert.equal(typeof error.details?.retryAt, 'number')
      return true
    },
  )
  await assert.rejects(
    () => forge.listPulls({ root: '/repo', remote, state: 'open', limit: 50 }),
    (error: { code?: string; message?: string }) => error.code === 'forge/rate-limited' && /thử lại lúc/.test(error.message ?? ''),
  )
  assert.equal(listCalls, 1)
})

test('GitHub CLI reviews and mark-ready call gh with the expected arguments', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const calls: Call[] = []
  let draft = true
  const runner = fakeRunner((_program, args) => {
    calls.push({ program: 'gh', args })
    if (args[0] === '--version') return { code: 0, stdout: 'gh version 2.60.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to github.com account ada', stderr: '', truncated: false }
    if (args[0] === 'pr' && args[1] === 'view') {
      return {
        code: 0,
        stdout: JSON.stringify({ isDraft: draft, title: 'A change', state: 'OPEN' }),
        stderr: '',
        truncated: false,
      }
    }
    if (args[0] === 'pr' && args[1] === 'ready') {
      draft = false
      return { code: 0, stdout: '', stderr: '', truncated: false }
    }
    return { code: 0, stdout: '✓ Review submitted\n', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })

  const approve = await forge.reviewPull({ root: '/repo', remote, number: 14, action: 'approve' })
  assert.deepEqual(approve, {
    action: 'approve',
    provider: 'github',
    backend: 'cli',
    state: 'approved',
    message: '✓ Review submitted',
  })
  assert.deepEqual(
    calls.find((call) => call.args[0] === 'pr' && call.args[1] === 'review')?.args,
    ['pr', 'review', '14', '--repo', 'owner/repo', '--approve'],
  )

  const changes = await forge.reviewPull({ root: '/repo', remote, number: 14, action: 'request_changes', body: '  Please fix  ' })
  assert.equal(changes.state, 'changes_requested')
  assert.deepEqual(
    calls.find((call) => call.args.includes('--request-changes'))?.args,
    ['pr', 'review', '14', '--repo', 'owner/repo', '--request-changes', '--body', 'Please fix'],
  )

  const comment = await forge.reviewPull({ root: '/repo', remote, number: 14, action: 'comment', body: 'Nice work' })
  assert.equal(comment.state, 'commented')
  assert.deepEqual(
    calls.find((call) => call.args[1] === 'comment')?.args,
    ['pr', 'comment', '14', '--repo', 'owner/repo', '--body', 'Nice work'],
  )

  await assert.rejects(
    () => forge.reviewPull({ root: '/repo', remote, number: 14, action: 'comment', body: '   ' }),
    (error: { code?: string }) => error.code === 'review/body-required',
  )

  const ready = await forge.markPullReady({ root: '/repo', remote, number: 14 })
  assert.deepEqual(ready, { provider: 'github', backend: 'cli', alreadyReady: false, state: 'open', title: 'A change' })
  assert.deepEqual(
    calls.find((call) => call.args[1] === 'ready')?.args,
    ['pr', 'ready', '14', '--repo', 'owner/repo'],
  )

  const again = await forge.markPullReady({ root: '/repo', remote, number: 14 })
  assert.equal(again.alreadyReady, true)
  assert.equal(again.state, 'open')
  assert.equal(calls.filter((call) => call.args[1] === 'ready').length, 1)
})

test('GitHub REST fallback submits reviews/comments and marks a draft ready through GraphQL', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const calls: Array<{ url: string; init: { method?: string; body?: string; headers: Record<string, string> } }> = []
  let draft = true
  let graphqlFailed = false
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: { method?: string; body?: string; headers: Record<string, string> }) => {
    calls.push({ url, init })
    if (url.endsWith('/graphql')) {
      if (graphqlFailed) {
        return githubResponse(JSON.stringify({ errors: [{ message: 'Resource not accessible by integration' }] }), 200)
      }
      draft = false
      return githubResponse(JSON.stringify({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } }), 200)
    }
    if (url.endsWith('/pulls/6')) {
      return githubResponse(JSON.stringify({
        number: 6,
        title: 'Draft change',
        state: 'open',
        draft,
        node_id: 'PR_123',
      }), 200, rateHeaders(59))
    }
    return githubResponse(JSON.stringify({ html_url: 'https://github.com/owner/repo/pull/6#discussion_r1', body: 'Done' }), 200)
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({}), logger, env: { GITHUB_TOKEN: 'secret' } })

    const changes = await forge.reviewPull({ root: '/repo', remote, number: 6, action: 'request_changes', body: 'Fix this' })
    assert.equal(changes.backend, 'rest')
    assert.equal(changes.state, 'changes_requested')
    assert.equal(changes.message, 'https://github.com/owner/repo/pull/6#discussion_r1')
    const reviewCall = calls.find((call) => call.url.endsWith('/pulls/6/reviews'))
    assert.equal(reviewCall?.init.method, 'POST')
    assert.deepEqual(JSON.parse(reviewCall?.init.body ?? '{}'), { event: 'REQUEST_CHANGES', body: 'Fix this' })

    const approve = await forge.reviewPull({ root: '/repo', remote, number: 6, action: 'approve' })
    assert.equal(approve.state, 'approved')
    const reviewBodies = calls.filter((call) => call.url.endsWith('/pulls/6/reviews')).map((call) => JSON.parse(call.init.body ?? '{}'))
    assert.deepEqual(reviewBodies, [
      { event: 'REQUEST_CHANGES', body: 'Fix this' },
      { event: 'APPROVE' },
    ])

    const commented = await forge.reviewPull({ root: '/repo', remote, number: 6, action: 'comment', body: 'Hello' })
    assert.equal(commented.state, 'commented')
    const issueCall = calls.find((call) => call.url.endsWith('/issues/6/comments'))
    assert.deepEqual(JSON.parse(issueCall?.init.body ?? '{}'), { body: 'Hello' })

    const ready = await forge.markPullReady({ root: '/repo', remote, number: 6 })
    assert.deepEqual(ready, { provider: 'github', backend: 'rest', alreadyReady: false, state: 'open', title: 'Draft change' })
    const graphql = calls.find((call) => call.url === 'https://api.github.com/graphql')
    assert.equal(graphql?.init.headers.authorization, 'Bearer secret')
    assert.deepEqual(JSON.parse(graphql?.init.body ?? '{}').variables, { id: 'PR_123' })

    const again = await forge.markPullReady({ root: '/repo', remote, number: 6 })
    assert.equal(again.alreadyReady, true)
    assert.equal(calls.filter((call) => call.url === 'https://api.github.com/graphql').length, 1)

    draft = true
    graphqlFailed = true
    await assert.rejects(
      () => forge.markPullReady({ root: '/repo', remote, number: 6 }),
      (error: { code?: string; message?: string }) => error.code === 'review/ready-failed' && /Resource not accessible/.test(error.message ?? ''),
    )
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('a GitHub review write refused with HTTP 405 is not reported as a merge failure', async () => {
  const remote = { name: 'origin', host: 'github.com', slug: 'owner/repo', provider: 'github' }
  const previousFetch = globalThis.fetch
  globalThis.fetch = (async (url: string) => {
    if (url.endsWith('/pulls/6/reviews')) {
      return githubResponse('Method Not Allowed', 405, rateHeaders(59))
    }
    return githubResponse(JSON.stringify({ html_url: 'https://github.com/owner/repo/pull/6', body: 'ok' }), 200, rateHeaders(59))
  }) as unknown as typeof fetch
  try {
    const runner = fakeRunner(() => ({ code: 1, stdout: '', stderr: 'gh not found', truncated: false }))
    const forge = createForge({ runner, config: gitConfig({}), logger, env: { GITHUB_TOKEN: 'secret' } })
    await assert.rejects(
      () => forge.reviewPull({ root: '/repo', remote, number: 6, action: 'approve' }),
      (error: { code?: string; message?: string }) => error.code === 'review/rejected' && /đánh giá/.test(error.message ?? ''),
    )
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('GitLab review actions post notes/approvals and refuse request_changes without a request', async () => {
  const remote = { name: 'origin', host: 'gitlab.com', slug: 'group/repo', provider: 'gitlab' }
  const calls: Call[] = []
  const runner = fakeRunner((_program, args, stdin) => {
    calls.push({ program: 'glab', args, stdin })
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.40.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to gitlab.com as ada', stderr: '', truncated: false }
    if (args[0] === 'api') return { code: 0, stdout: JSON.stringify({ body: 'ok' }), stderr: '', truncated: false }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })
  const apiCalls = () => calls.filter((call) => call.args[0] === 'api')

  await assert.rejects(
    () => forge.reviewPull({ root: '/repo', remote, number: 9, action: 'request_changes', body: 'Why' }),
    (error: { code?: string }) => error.code === 'review/unsupported',
  )
  assert.equal(apiCalls().length, 0)

  const comment = await forge.reviewPull({ root: '/repo', remote, number: 9, action: 'comment', body: 'Looks good' })
  assert.deepEqual(comment, { action: 'comment', provider: 'gitlab', backend: 'cli', state: 'commented', message: 'ok' })
  assert.equal(apiCalls().length, 1)
  assert.ok(apiCalls()[0].args.includes('projects/group%2Frepo/merge_requests/9/notes'))
  assert.deepEqual(JSON.parse(apiCalls()[0].stdin ?? '{}'), { body: 'Looks good' })

  const approve = await forge.reviewPull({ root: '/repo', remote, number: 9, action: 'approve', body: '  Ship it  ' })
  assert.equal(approve.state, 'approved')
  assert.equal(apiCalls().length, 3)
  assert.ok(apiCalls()[1].args.includes('projects/group%2Frepo/merge_requests/9/notes'))
  assert.deepEqual(JSON.parse(apiCalls()[1].stdin ?? '{}'), { body: 'Ship it' })
  assert.ok(apiCalls()[2].args.includes('projects/group%2Frepo/merge_requests/9/approve'))
  assert.deepEqual(JSON.parse(apiCalls()[2].stdin ?? '{}'), {})

  const approveEmpty = await forge.reviewPull({ root: '/repo', remote, number: 9, action: 'approve' })
  assert.equal(approveEmpty.state, 'approved')
  assert.equal(apiCalls().length, 4)
  assert.ok(apiCalls()[3].args.includes('projects/group%2Frepo/merge_requests/9/approve'))
})

test('GitLab mark-ready strips the Draft prefix and leaves already-ready MRs untouched', async () => {
  const remote = { name: 'origin', host: 'gitlab.com', slug: 'group/repo', provider: 'gitlab' }
  const calls: Call[] = []
  let title = 'Draft: Work in progress'
  const runner = fakeRunner((_program, args, stdin) => {
    calls.push({ program: 'glab', args, stdin })
    if (args[0] === '--version') return { code: 0, stdout: 'glab 1.40.0', stderr: '', truncated: false }
    if (args[0] === 'auth') return { code: 0, stdout: 'Logged in to gitlab.com as ada', stderr: '', truncated: false }
    if (args[0] === 'api' && args.includes('PUT')) {
      title = String(JSON.parse(stdin ?? '{}').title ?? title)
      return { code: 0, stdout: JSON.stringify({ iid: 11, state: 'opened', title }), stderr: '', truncated: false }
    }
    if (args[0] === 'api') return { code: 0, stdout: JSON.stringify({ iid: 11, state: 'opened', title }), stderr: '', truncated: false }
    return { code: 0, stdout: '[]', stderr: '', truncated: false }
  })
  const forge = createForge({ runner, config: gitConfig({}), logger, env: {} })

  const ready = await forge.markPullReady({ root: '/repo', remote, number: 11 })
  assert.deepEqual(ready, { provider: 'gitlab', backend: 'cli', alreadyReady: false, state: 'open', title: 'Work in progress' })
  const put = calls.find((call) => call.args[0] === 'api' && call.args.includes('PUT'))
  assert.ok(put?.args.includes('projects/group%2Frepo/merge_requests/11'))
  assert.deepEqual(JSON.parse(put?.stdin ?? '{}'), { title: 'Work in progress' })

  const before = calls.length
  const again = await forge.markPullReady({ root: '/repo', remote, number: 11 })
  assert.equal(again.alreadyReady, true)
  assert.equal(again.state, 'open')
  assert.equal(again.title, 'Work in progress')
  assert.equal(calls.length - before, 1)
  assert.equal(calls.slice(before).some((call) => call.args.includes('PUT')), false)
})
