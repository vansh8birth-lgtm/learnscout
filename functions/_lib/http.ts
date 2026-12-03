import { errorName, remainingMs } from './utils'

export class FetchTimeoutError extends Error {
  constructor(label: string) {
    super(`${label} timed out`)
    this.name = 'FetchTimeoutError'
  }
}

export interface FetchOptions {
  timeoutMs: number
  deadline: number
  label: string
}

/**
 * fetch() with a hard timeout that also respects the overall request deadline,
 * so one slow provider cannot consume the entire Cloudflare invocation.
 */
export async function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit,
  options: FetchOptions,
): Promise<Response> {
  const available = remainingMs(options.deadline)
  if (available < 1500) {
    throw new FetchTimeoutError(options.label)
  }

  const timeout = Math.min(options.timeoutMs, available - 500)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(500, timeout))

  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } catch (error) {
    if (controller.signal.aborted || errorName(error) === 'AbortError') {
      throw new FetchTimeoutError(options.label)
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export async function readJsonSafely(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export function jsonResponse(
  data: unknown,
  status: number,
  requestId: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Request-Id': requestId,
      ...extraHeaders,
    },
  })
}
