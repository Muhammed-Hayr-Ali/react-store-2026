/**
 * @file lib/actions/products/assistant/rate-limit.ts
 * @role Small in-memory limiters for the product assistant's paid AI calls:
 *       a sliding-window request limit per user and a per-provider circuit
 *       breaker. Pure functions over module state, with an injectable clock so
 *       they can be unit tested.
 */

export interface RateLimitRule {
  limit: number
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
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

  while (hits.size > MAX_TRACKED_KEYS) {
    const oldestKey = hits.keys().next().value
    if (oldestKey === undefined) break
    hits.delete(oldestKey)
  }

  return { allowed: true, retryAfterMs: 0 }
}

const BREAKER_FAILURE_THRESHOLD = 3
const BREAKER_OPEN_MS = 60_000

const breakers = new Map<string, { failures: number; openUntil: number }>()

export function getCircuitRetryAfterMs(
  key: string,
  now: number = Date.now()
): number {
  const state = breakers.get(key)
  if (!state || state.openUntil <= now) return 0
  return state.openUntil - now
}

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

export function resetProductAssistantLimiters(): void {
  hits.clear()
  breakers.clear()
}