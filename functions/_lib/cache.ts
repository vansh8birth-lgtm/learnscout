import { sha256Hex } from './utils'

interface CacheLike {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

interface MemoryEntry {
  value: unknown
  expiresAt: number
}

/**
 * Fast, per-isolate memory cache. Cloudflare may reuse a Worker isolate for many
 * requests, so identical searches can be served without another provider call.
 * It is deliberately small and TTL-bound so it cannot grow without limit.
 */
const MEMORY_LIMIT = 100
const memory = new Map<string, MemoryEntry>()

function memoryGet<T>(key: string): T | null {
  const entry = memory.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    memory.delete(key)
    return null
  }

  // Refresh insertion order so frequently used searches survive eviction.
  memory.delete(key)
  memory.set(key, entry)
  return entry.value as T
}

function memoryPut(key: string, value: unknown, ttlSeconds: number): void {
  const ttl = Math.max(30, Math.floor(ttlSeconds))
  memory.delete(key)
  memory.set(key, { value, expiresAt: Date.now() + ttl * 1000 })

  while (memory.size > MEMORY_LIMIT) {
    const oldest = memory.keys().next().value
    if (typeof oldest !== 'string') break
    memory.delete(oldest)
  }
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
  const memoryHit = memoryGet<T>(key)
  if (memoryHit !== null) return memoryHit

  const cache = getCache()
  if (!cache) return null

  try {
    const hashed = await sha256Hex(key)
    const response = await cache.match(cacheRequest(hashed))
    if (!response) return null
    const value = (await response.json()) as T
    // Promote an edge-cache hit into memory for the rest of this isolate's life.
    memoryPut(key, value, 60)
    return value
  } catch {
    // Caching is an optimisation. A cache failure must never fail a request.
    return null
  }
}

export async function cachePutJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  memoryPut(key, value, ttlSeconds)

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
