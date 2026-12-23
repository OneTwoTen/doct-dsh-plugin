/**
 * Rate-limit protection for code-host reads and writes.
 *
 * Follows T3 Code's mechanism in a smaller form: a pause is shared by every
 * request to one host with one credential, honours `Retry-After` and the
 * rate-limit reset header, falls back to exponential backoff, and leaves a
 * slice of the GitHub quota for interactive refreshes and writes.
 */
import { createHash } from 'node:crypto'

/** First pause when the host did not say when the quota resets. */
const FALLBACK_COOLDOWN_MS = 30_000
/** Longest automatic pause after repeated limit responses without a reset time. */
const MAX_FALLBACK_COOLDOWN_MS = 15 * 60_000
/** Share of a GitHub quota kept for interactive requests. */
const RESERVE_RATIO = 0.1

/** A read-only header bag: browser `Headers`, a test double, or nothing. */
export interface HeaderReader {
  get(name: string): string | null | undefined
}

/** A request was not sent because the host or its quota is paused. */
export class RateLimitPaused extends Error {
  readonly retryAt: number

  constructor(retryAt: number) {
    super('The code host is temporarily rate limited')
    this.name = 'RateLimitPaused'
    this.retryAt = retryAt
  }
}

/** Read one response header without assuming every test double has `Headers`. */
export function headerOf(headers: HeaderReader | null | undefined, name: string): string | null {
  if (headers === null || headers === undefined || typeof headers.get !== 'function') return null
  const value = headers.get(name)
  return typeof value === 'string' ? value : null
}

/**
 * Parse `Retry-After`: either delta seconds or an HTTP date.
 * @param value header value.
 * @param now current epoch milliseconds.
 * @returns epoch milliseconds when the host named a future retry, otherwise undefined.
 */
export function retryAtFromHeader(value: string | null | undefined, now: number): number | undefined {
  if (value === null || value === undefined) return undefined
  const normalized = value.trim()
  if (normalized.length === 0) return undefined
  if (/^\d+$/u.test(normalized)) {
    const retryAt = now + Number(normalized) * 1_000
    return Number.isSafeInteger(retryAt) ? retryAt : undefined
  }
  const retryAt = Date.parse(normalized)
  return Number.isFinite(retryAt) && retryAt > now ? retryAt : undefined
}

/**
 * Whether one GitHub answer is a primary, secondary, or REST rate-limit refusal.
 * @param input status, remaining-quota header, and response body when it had to be read.
 */
export function isGitHubRateLimited(input: { status: number; remaining?: string | null; body?: string | null }): boolean {
  const { status } = input
  const remaining = String(input.remaining ?? '').trim()
  if (status === 429) return true
  if (status !== 403) return false
  return remaining === '0' || /rate limit|abuse detection mechanism/i.test(String(input.body ?? ''))
}

/**
 * When a rate-limited GitHub answer says the next attempt may go through.
 * @param headers response headers.
 * @param now current epoch milliseconds.
 */
export function githubRetryAt(headers: HeaderReader | null | undefined, now: number): number | undefined {
  const fromRetryAfter = retryAtFromHeader(headerOf(headers, 'retry-after'), now)
  if (fromRetryAfter !== undefined) return fromRetryAfter
  const raw = headerOf(headers, 'x-ratelimit-reset')
  if (raw === null || raw.trim().length === 0) return undefined
  const seconds = Number(raw)
  const retryAt = seconds * 1_000
  return Number.isFinite(retryAt) && retryAt > now ? retryAt : undefined
}

/** Stable, non-reversible credential identity used only in in-memory keys. */
export function credentialFingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16)
}

interface RateLimitEntry {
  attempt: number
  generation: number
  retryAt: number
}

function fallbackCooldownMs(attempt: number): number {
  return Math.min(FALLBACK_COOLDOWN_MS * 2 ** Math.max(0, attempt - 1), MAX_FALLBACK_COOLDOWN_MS)
}

/**
 * Host-and-credential pause shared by concurrent requests.
 *
 * A lease couples a refusal or a success to the generation that sent it, so a
 * slow successful request cannot erase a pause recorded by a newer refusal.
 */
export class RateLimitGate {
  private readonly entries = new Map<string, RateLimitEntry>()

  /**
   * Reserve a lease for one request.
   * @param key provider, host, and credential scope.
   * @param options interactive requests may pass an active pause.
   * @param now current epoch milliseconds.
   * @throws RateLimitPaused when a background request is not allowed through yet.
   */
  check(key: string, options: { allowPaused?: boolean } = {}, now = Date.now()): number {
    const entry = this.entries.get(key)
    if (entry !== undefined && entry.retryAt > now && options.allowPaused !== true) {
      throw new RateLimitPaused(entry.retryAt)
    }
    return entry?.generation ?? 0
  }

  /**
   * Record one rate-limit refusal and return the pause end that now applies.
   * @param key provider, host, and credential scope.
   * @param lease value returned by {@link check}.
   * @param retryAt retry time named by the host, when it named one.
   * @param now current epoch milliseconds.
   */
  recordRateLimit(key: string, lease: number, retryAt?: number, now = Date.now()): number {
    const previous = this.entries.get(key)
    if (previous !== undefined && previous.generation > lease) {
      if (previous.retryAt <= now && (retryAt === undefined || retryAt <= now)) return previous.retryAt
      const extended = retryAt !== undefined && retryAt > previous.retryAt ? retryAt : previous.retryAt
      if (extended === previous.retryAt) return previous.retryAt
      this.entries.set(key, { ...previous, retryAt: extended })
      return extended
    }
    const attempt = (previous?.attempt ?? 0) + 1
    const proposed = retryAt !== undefined && retryAt > now ? retryAt : now + fallbackCooldownMs(attempt)
    const effective = previous !== undefined && previous.retryAt > now
      ? Math.max(previous.retryAt, proposed)
      : proposed
    this.entries.set(key, {
      attempt,
      generation: Math.max(previous?.generation ?? 0, lease) + 1,
      retryAt: effective,
    })
    return effective
  }

  /**
   * Record one successful request. Only the generation that owns the entry may
   * reset the fallback attempts, and never while a pause is still active.
   * @param key provider, host, and credential scope.
   * @param lease value returned by {@link check}.
   * @param now current epoch milliseconds.
   */
  recordSuccess(key: string, lease: number, now = Date.now()): void {
    const previous = this.entries.get(key)
    if (previous === undefined || previous.generation !== lease || previous.retryAt > now) return
    this.entries.set(key, { attempt: 0, generation: previous.generation, retryAt: 0 })
  }
}

interface QuotaSnapshot {
  limit: number
  remaining: number
  resetAtMs: number
}

/**
 * The last quota snapshot GitHub reported for each host, resource, and credential.
 *
 * Snapshots come from response headers rather than local debits: 304 answers and
 * requests rejected before reaching GitHub spend no quota, so a local counter
 * would drift. When a background read reaches the reserved share the caller is
 * paused until the reported reset.
 */
export class GitHubQuota {
  private readonly snapshots = new Map<string, QuotaSnapshot>()

  /**
   * Remember the quota headers of one answer.
   * @param scope host and credential key.
   * @param headers response headers.
   */
  observe(scope: string, headers: HeaderReader | null | undefined): void {
    const resource = (headerOf(headers, 'x-ratelimit-resource') ?? '').trim()
    const limit = Number(headerOf(headers, 'x-ratelimit-limit'))
    const remaining = Number(headerOf(headers, 'x-ratelimit-remaining'))
    const reset = Number(headerOf(headers, 'x-ratelimit-reset'))
    if (
      resource.length === 0
      || !Number.isFinite(limit)
      || limit <= 0
      || !Number.isFinite(remaining)
      || remaining < 0
      || !Number.isFinite(reset)
      || reset <= 0
    ) return
    const key = `${scope}\0${resource}`
    const snapshot: QuotaSnapshot = { limit, remaining, resetAtMs: reset * 1_000 }
    const previous = this.snapshots.get(key)
    // Regional answers can raise the balance inside one window; an older window never replaces a newer one.
    if (previous !== undefined && snapshot.resetAtMs < previous.resetAtMs) return
    this.snapshots.set(key, snapshot)
  }

  /**
   * Refuse a request that would dip into the reserved quota.
   * @param scope host and credential key.
   * @param resource GitHub quota resource, `core` for REST.
   * @param options interactive requests may spend the reserve down to one request.
   * @param now current epoch milliseconds.
   * @throws RateLimitPaused until the reported reset.
   */
  admit(scope: string, resource: string, options: { allowReserve?: boolean } = {}, now = Date.now()): void {
    const snapshot = this.snapshots.get(`${scope}\0${resource}`)
    if (snapshot === undefined || snapshot.resetAtMs <= now) return
    const floor = options.allowReserve === true ? 1 : snapshot.limit * RESERVE_RATIO
    if (snapshot.remaining >= floor) return
    throw new RateLimitPaused(snapshot.resetAtMs)
  }
}
