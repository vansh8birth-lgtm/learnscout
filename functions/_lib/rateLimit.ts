import { cacheGetJson, cachePutJson } from './cache'
import { readPositiveInt } from './env'
import type { Env } from './env'
import { sha256Hex } from './utils'

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSeconds: number
}

interface Counter {
  count: number
  resetAt: number
}

const WINDOW_SECONDS = 600

/**
 * Best-effort, privacy-preserving rate limiting.
 *
 * The raw IP is never stored: only a salted one-way hash is used as a cache key.
 * Cloudflare's Cache API is per-data-centre, so this is a speed bump that
 * protects free API quotas — not a billing-grade firewall.
 */
export async function checkRateLimit(env: Env, request: Request): Promise<RateLimitResult> {
  const limit = readPositiveInt(env.RATE_LIMIT_PER_10_MIN, 8, 100)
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
    const nextCount = existing.count + 1
    const remaining = Math.max(0, limit - nextCount)
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))

    if (nextCount > limit) {
      return { allowed: false, limit, remaining: 0, retryAfterSeconds }
    }

    await cachePutJson(
      key,
      { count: nextCount, resetAt: existing.resetAt } satisfies Counter,
      retryAfterSeconds,
    )
    return { allowed: true, limit, remaining, retryAfterSeconds }
  }

  const resetAt = now + WINDOW_SECONDS * 1000
  await cachePutJson(key, { count: 1, resetAt } satisfies Counter, WINDOW_SECONDS)
  return { allowed: true, limit, remaining: limit - 1, retryAfterSeconds: WINDOW_SECONDS }
}
