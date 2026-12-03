import type { ApiErrorBody, ApiErrorResponse, ResearchRequest, ResearchResponse } from '@/types'
import { isResearchResponse } from '@/utils/researchValidation'

// Must stay comfortably above the server's 88-second pipeline budget so the
// browser does not abort while the backend is still retrying Gemini.
const REQUEST_TIMEOUT_MS = 110_000

export class LearnScoutApiError extends Error {
  readonly code: string
  readonly service?: string
  readonly requestId?: string
  readonly fields?: Record<string, string>
  readonly status?: number

  constructor(body: ApiErrorBody, status?: number) {
    super(body.message)
    this.name = 'LearnScoutApiError'
    this.code = body.code
    this.service = body.service
    this.requestId = body.requestId
    this.fields = body.fields
    this.status = status
  }
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object') return false
  const error = (value as { error?: unknown }).error
  return Boolean(error) && typeof error === 'object' && typeof (error as ApiErrorBody).message === 'string'
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Some details of your request were not valid. Please review the form and try again.',
  413: 'Your request was too large. Please shorten the additional information and try again.',
  429: 'You have made several research requests in a short time. Please wait a few minutes.',
  500: 'The LearnScout server hit an unexpected problem. Please try again.',
  502: 'A research service could not respond. Please try again in a moment.',
  503: 'LearnScout research is temporarily unavailable. Please try again shortly.',
  504: 'The research request took too long. Please try again.',
  524: 'The research request took too long at the hosting edge. Please try again — a narrower topic often helps.',
}

/**
 * Calls the real Cloudflare Pages Function. No API keys ever reach the browser:
 * the request contains only the user's preferences.
 */
export async function requestRecommendations(
  payload: ResearchRequest,
  externalSignal?: AbortSignal,
): Promise<ResearchResponse> {
  const controller = new AbortController()
  const onExternalAbort = (): void => controller.abort()

  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'omit',
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
  } catch (error) {
    if (externalSignal?.aborted) {
      throw new LearnScoutApiError({
        code: 'cancelled',
        message: 'The research request was cancelled.',
      })
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LearnScoutApiError({
        code: 'timeout',
        message:
          'The research took too long to finish. Please try again — a narrower topic often helps.',
      })
    }
    throw new LearnScoutApiError({
      code: 'network',
      message:
        'LearnScout could not reach its research server. Check your internet connection and try again.',
    })
  } finally {
    window.clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }

  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  if (!response.ok) {
    if (isApiErrorResponse(body)) {
      throw new LearnScoutApiError(body.error, response.status)
    }
    throw new LearnScoutApiError(
      {
        code: 'server_error',
        message: FALLBACK_MESSAGES[response.status] ?? 'The research request failed. Please try again.',
      },
      response.status,
    )
  }

  if (!isResearchResponse(body)) {
    throw new LearnScoutApiError(
      {
        code: 'invalid_response',
        message:
          'The research server returned an unexpected response. Nothing was saved. Please try again.',
      },
      response.status,
    )
  }

  // The browser re-checks that every returned URL is a real http(s) address.
  for (const resource of body.resources) {
    try {
      const url = new URL(resource.url)
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Unsupported protocol')
      }
    } catch {
      throw new LearnScoutApiError({
        code: 'invalid_response',
        message: 'A recommended link was malformed, so the result was withheld for safety.',
      })
    }
  }

  return body
}
