import { checkRateLimit } from '../_lib/rateLimit'
import { AppError, errorResponse, isAppError } from '../_lib/errors'
import type { Env } from '../_lib/env'
import { jsonResponse } from '../_lib/http'
import { runResearch } from '../_lib/research'
import { collectFieldErrors, researchRequestSchema } from '../_lib/schema'
import { errorMessage, errorName } from '../_lib/utils'

const MAX_BODY_BYTES = 32 * 1024

class BodyTooLargeError extends Error {
  constructor() {
    super('Request body exceeded the byte limit')
    this.name = 'BodyTooLargeError'
  }
}

/**
 * Reads the body with a hard byte cap. A missing Content-Length (for example a
 * chunked upload) must not let an oversized request be buffered in full first.
 */
async function readBodyWithLimit(request: Request, maxBytes: number): Promise<string> {
  const body = request.body
  if (!body) return ''

  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        try {
          await reader.cancel()
        } catch {
          // Cancelling an already-errored stream must still report the size error.
        }
        throw new BodyTooLargeError()
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

function requestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `req_${Date.now().toString(36)}`
  }
}

function rateLimitHeaders(limit: number, remaining: number, resetSeconds: number): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(Math.max(0, remaining)),
    'X-RateLimit-Reset': String(resetSeconds),
  }
}

export async function onRequest(context: {
  request: Request
  env: Env
}): Promise<Response> {
  const id = requestId()
  const { request, env } = context

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: 'POST, OPTIONS',
        'Cache-Control': 'no-store',
        'X-Request-Id': id,
      },
    })
  }

  if (request.method !== 'POST') {
    const headers: Record<string, string> = {
      Allow: 'POST, OPTIONS',
      'Cache-Control': 'no-store',
      'X-Request-Id': id,
    }
    return new Response(
      JSON.stringify({
        error: {
          code: 'method_not_allowed',
          message: 'Only POST requests are accepted at this endpoint.',
          requestId: id,
        },
      }),
      {
        status: 405,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
      },
    )
  }

  try {
    const declaredLength = Number(request.headers.get('content-length') ?? '0')
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new AppError({
        code: 'too_large',
        status: 413,
        message: 'Your request was too large. Please shorten the additional information and try again.',
        logDetail: `Declared body length ${declaredLength} exceeded limit`,
      })
    }

    let rawText: string
    try {
      rawText = await readBodyWithLimit(request, MAX_BODY_BYTES)
    } catch (error) {
      if (error instanceof BodyTooLargeError) {
        throw new AppError({
          code: 'too_large',
          status: 413,
          message: 'Your request was too large. Please shorten the additional information and try again.',
          logDetail: 'Streamed body exceeded the byte limit',
        })
      }
      throw new AppError({
        code: 'invalid_input',
        status: 400,
        message: 'The request body could not be read. Please try again.',
        logDetail: 'Failed to read request body',
      })
    }

    if (rawText.length > MAX_BODY_BYTES) {
      throw new AppError({
        code: 'too_large',
        status: 413,
        message: 'Your request was too large. Please shorten the additional information and try again.',
        logDetail: `Body length ${rawText.length} exceeded limit`,
      })
    }

    if (!rawText.trim()) {
      throw new AppError({
        code: 'invalid_input',
        status: 400,
        message: 'The request body was empty.',
        logDetail: 'Empty request body',
      })
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(rawText)
    } catch {
      throw new AppError({
        code: 'invalid_input',
        status: 400,
        message: 'The request was not valid JSON. Please reload the page and try again.',
        logDetail: 'Malformed JSON body',
      })
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new AppError({
        code: 'invalid_input',
        status: 400,
        message: 'The request must be a JSON object describing what you want to learn.',
        logDetail: 'Body was not a JSON object',
      })
    }

    const validation = researchRequestSchema.safeParse(parsed)
    if (!validation.success) {
      const failure = collectFieldErrors(validation.error)
      throw new AppError({
        code: 'invalid_input',
        status: 400,
        message: failure.message,
        fields: failure.fields,
        logDetail: `Validation failed: ${validation.error.issues
          .slice(0, 3)
          .map((issue) => issue.path.join('.'))
          .join(', ')}`,
      })
    }

    const rate = await checkRateLimit(env, request)
    const headers = rateLimitHeaders(rate.limit, rate.remaining, rate.retryAfterSeconds)

    if (!rate.allowed) {
      const waitMessage =
        rate.reason === 'cooldown' || rate.retryAfterSeconds < 60
          ? `Please wait ${rate.retryAfterSeconds} second${rate.retryAfterSeconds === 1 ? '' : 's'} before starting another search.`
          : `Please wait about ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) before starting another search.`
      throw new AppError({
        code: 'rate_limited',
        status: 429,
        message: `You are searching faster than LearnScout can protect its free API quota. ${waitMessage}`,
        headers: { ...headers, 'Retry-After': String(rate.retryAfterSeconds) },
        logDetail:
          rate.reason === 'cooldown' ? 'Per-IP request cooldown active' : 'Rate limit exceeded',
      })
    }

    const result = await runResearch(env, validation.data, id)

    return jsonResponse(result.response, 200, id, {
      ...headers,
      'X-LearnScout-Cache': result.cached ? 'HIT' : 'MISS',
    })
  } catch (error) {
    if (isAppError(error)) {
      console.error(
        JSON.stringify({
          level: 'warn',
          event: 'research_error',
          requestId: id,
          code: error.code,
          service: error.service ?? 'server',
          detail: error.logDetail ?? '',
        }),
      )
      return errorResponse(error, id)
    }

    console.error(
      JSON.stringify({
        level: 'error',
        event: 'unhandled_error',
        requestId: id,
        error: errorName(error),
        detail: errorMessage(error).slice(0, 300),
      }),
    )

    return errorResponse(
      new AppError({
        code: 'internal',
        status: 500,
        message:
          'LearnScout hit an unexpected problem while researching. Please try again. If it keeps happening, the site owner may need to check the server logs.',
        logDetail: 'Unhandled exception',
      }),
      id,
    )
  }
}

export default { onRequest }
