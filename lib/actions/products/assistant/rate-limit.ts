/**
 * @file lib/actions/products/assistant/rate-limit.ts
 * @role Small in-memory limiters for the product assistant's paid AI calls:
 *       a sliding-window request limit per user and a per-provider circuit
 *       breaker. Pure functions over module state, with an injectable clock so
 *       they can be unit tested.
 *
 * @note State lives in the memory of one server instance. On serverless
 *       platforms each instance counts separately, so this is a safety net
 *       against loops and accidental floods, not a billing guarantee. Put a
 *       shared store (Redis, database) behind the same functions when a hard
 *       cap is needed.
 */

export interface RateLimitRule {
  /** Requests allowed inside the window. */
  limit: number
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  /** Milliseconds until the next request would be allowed (0 when allowed). */
  retryAfterMs: number
}

/** 20 requests per minute and 300 per day, per user. */
export const PRODUCT_ASSISTANT_RATE_RULES: readonly RateLimitRule[] = [
  { limit: 20, windowMs: 60_000 },
  { limit: 300, windowMs: 24 * 60 * 60_000 },
]

const hits = new Map<string, number[]>()
const MAX_TRACKED_KEYS = 5_000

function touchHitEntry(key: string, timestamps: number[]): void {
  hits.delete(key)
  if (timestamps.length > 0) {
    hits.set(key, timestamps)
  }
}

/**
 * Records one request for `key` and says whether it may go ahead. A rejected
 * request is not recorded, so a blocked caller does not extend its own block.
 */
export function checkRateLimit(
  key: string,
  rules: readonly RateLimitRule[] = PRODUCT_ASSISTANT_RATE_RULES,
  now: number = Date.now()
): RateLimitResult {
  if (rules.length === 0) {
    return { allowed: true, retryAfterMs: 0 }
  }

  const longest = Math.max(...rules.map((rule) => rule.windowMs))
  const recent = (hits.get(key) ?? []).filter(
    (timestamp) => now - timestamp < longest
  )

  for (const rule of rules) {
    const inWindow = recent.filter(
      (timestamp) => now - timestamp < rule.windowMs
    )
    if (inWindow.length >= rule.limit) {
      const oldest = Math.min(...inWindow)
      touchHitEntry(key, recent)
      return {
        allowed: false,
        retryAfterMs: Math.max(0, oldest + rule.windowMs - now),
      }
    }
  }

  recent.push(now)
  touchHitEntry(key, recent)

  // Keep memory bounded: drop the least recently used keys.
  while (hits.size > MAX_TRACKED_KEYS) {
    const oldestKey = hits.keys().next().value
    if (oldestKey === undefined) break
    hits.delete(oldestKey)
  }

  return { allowed: true, retryAfterMs: 0 }
}

// ---------------------------------------------------------------------------
// Circuit breaker
// ---------------------------------------------------------------------------

const BREAKER_FAILURE_THRESHOLD = 3
const BREAKER_OPEN_MS = 60_000

const breakers = new Map<string, { failures: number; openUntil: number }>()

/** Remaining milliseconds while circuit is open (0 when closed). */
export function getCircuitRetryAfterMs(
  key: string,
  now: number = Date.now()
): number {
  const state = breakers.get(key)
  if (!state || state.openUntil <= now) return 0
  return state.openUntil - now
}

/** True while a provider is being skipped after repeated failures. */
export function isCircuitOpen(key: string, now: number = Date.now()): boolean {
  return getCircuitRetryAfterMs(key, now) > 0
}

export function recordProviderSuccess(key: string): void {
  breakers.delete(key)
}

export function recordProviderFailure(
  key: string,
  now: number = Date.now()
): void {
  const state = breakers.get(key) ?? { failures: 0, openUntil: 0 }
  // After the open period ends, one more failure re-opens it immediately.
  const failures =
    state.openUntil && state.openUntil <= now
      ? BREAKER_FAILURE_THRESHOLD
      : state.failures + 1
  breakers.set(key, {
    failures,
    openUntil:
      failures >= BREAKER_FAILURE_THRESHOLD ? now + BREAKER_OPEN_MS : 0,
  })
}

/** Test helper. */
export function resetProductAssistantLimiters(): void {
  hits.clear()
  breakers.clear()
}