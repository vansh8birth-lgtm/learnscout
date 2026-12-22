import { cacheGetJson, cachePutJson } from './cache'
import { readPositiveInt } from './env'
import type { Env } from './env'
import { sha256Hex } from './utils'

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSeconds: number
  reason?: 'cooldown' | 'limit'
}

interface Counter {
  count: number
  resetAt: number
  lastRequestAt?: number
}

const WINDOW_SECONDS = 600
const DEFAULT_COOLDOWN_SECONDS = 2

/**
 * Best-effort, privacy-preserving rate limiting.
 *
 * The raw IP is never stored: only a salted one-way hash is used as a cache key.
 * Cloudflare's Cache API is per-data-centre, so this is a speed bump that
 * protects free API quotas — not a billing-grade firewall. A short per-IP
 * cooldown blunts refresh loops, and a longer fixed window caps total spend.
 */
export async function checkRateLimit(env: Env, request: Request): Promise<RateLimitResult> {
  const limit = readPositiveInt(env.RATE_LIMIT_PER_10_MIN, 8, 100)
  const cooldownSeconds = readPositiveInt(
    env.RATE_LIMIT_COOLDOWN_SECONDS,
    DEFAULT_COOLDOWN_SECONDS,
    60,
  )
  const connectingIp =
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown'
  const salt = env.RATE_LIMIT_SALT?.trim() || 'learnscout-local-salt'
  const bucket = await sha256Hex(`${salt}:${connectingIp}`)
  const key = `ratelimit:${bucket}`

  const now = Date.now()
  const existing = await cacheGetJson<Counter>(key)

  if (existing && existing.resetAt > now) {
    if (existing.lastRequestAt !== undefined) {
      const cooldownRemainingMs = existing.lastRequestAt + cooldownSeconds * 1000 - now
      if (cooldownRemainingMs > 0) {
        return {
          allowed: false,
          limit,
          remaining: Math.max(0, limit - existing.count),
          retryAfterSeconds: Math.max(1, Math.ceil(cooldownRemainingMs / 1000)),
          reason: 'cooldown',
        }
      }
    }

    const nextCount = existing.count + 1
    const remaining = Math.max(0, limit - nextCount)
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))

    if (nextCount > limit) {
      return { allowed: false, limit, remaining: 0, retryAfterSeconds, reason: 'limit' }
    }

    await cachePutJson(
      key,
      { count: nextCount, resetAt: existing.resetAt, lastRequestAt: now } satisfies Counter,
      retryAfterSeconds,
    )
    return { allowed: true, limit, remaining, retryAfterSeconds }
  }

  const resetAt = now + WINDOW_SECONDS * 1000
  await cachePutJson(
    key,
    { count: 1, resetAt, lastRequestAt: now } satisfies Counter,
    WINDOW_SECONDS,
  )
  return { allowed: true, limit, remaining: limit - 1, retryAfterSeconds: WINDOW_SECONDS }
}
