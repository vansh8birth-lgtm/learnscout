import { sha256Hex } from './utils'

interface CacheLike {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

function getCache(): CacheLike | null {
  try {
    const storage = (globalThis as { caches?: { default?: CacheLike } }).caches
    return storage?.default ?? null
  } catch {
    return null
  }
}

function cacheRequest(key: string): Request {
  return new Request(`https://cache.learnscout.internal/${encodeURIComponent(key)}`, {
    method: 'GET',
  })
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const cache = getCache()
  if (!cache) return null

  try {
    const hashed = await sha256Hex(key)
    const response = await cache.match(cacheRequest(hashed))
    if (!response) return null
    return (await response.json()) as T
  } catch {
    // Caching is an optimisation. A cache failure must never fail a request.
    return null
  }
}

export async function cachePutJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const cache = getCache()
  if (!cache) return

  try {
    const hashed = await sha256Hex(key)
    const response = new Response(JSON.stringify(value), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${Math.max(30, Math.floor(ttlSeconds))}`,
      },
    })
    await cache.put(cacheRequest(hashed), response)
  } catch {
    // Ignore cache write failures.
  }
}
