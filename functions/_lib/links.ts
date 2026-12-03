import type { LinkStatus } from '../../src/types'
import { fetchWithTimeout, type FetchTimeoutError } from './http'
import { isSafePublicUrl, parseSafeUrl } from './url'
import { errorName, remainingMs } from './utils'

export interface LinkCheckResult {
  status: LinkStatus
  detail: string
}

const USER_AGENT = 'LearnScoutLinkChecker/1.0 (automated reachability check)'
const MAX_REDIRECTS = 5

class UnsafeRedirectError extends Error {
  constructor() {
    super('A redirect target failed the public-URL safety check')
    this.name = 'UnsafeRedirectError'
  }
}

class RedirectLimitError extends Error {
  constructor() {
    super('The link exceeded the redirect limit')
    this.name = 'RedirectLimitError'
  }
}

const UNSAFE_REDIRECT_RESULT: LinkCheckResult = {
  status: 'unverified',
  detail:
    'The link redirected to an address that did not pass LearnScout’s public-URL safety rules. The redirect was not followed, so the link could not be confirmed.',
}

const REDIRECT_LIMIT_RESULT: LinkCheckResult = {
  status: 'unverified',
  detail:
    'The link redirected too many times to check safely. It may still open normally in your browser.',
}

function isRedirectStatus(status: number): boolean {
  return [301, 302, 303, 307, 308].includes(status)
}

function statusDetail(status: number, method: 'HEAD' | 'GET'): LinkCheckResult {
  if (status >= 200 && status < 300) {
    return {
      status: 'verified',
      detail: `An automated ${method} request received HTTP ${status}. This confirms reachability at check time, not content quality or safety.`,
    }
  }
  if (status === 404 || status === 410 || status === 451) {
    return {
      status: 'unavailable',
      detail: `The site returned HTTP ${status} during the automated check. The resource may have moved, been removed, or be restricted.`,
    }
  }
  if (status === 401 || status === 403) {
    return {
      status: 'unverified',
      detail: `The site returned HTTP ${status} to an automated request. It may still open normally in your browser.`,
    }
  }
  if (status === 429) {
    return {
      status: 'unverified',
      detail: 'The site rate-limited the automated check (HTTP 429). The link was not confirmed either way.',
    }
  }
  if (status >= 500) {
    return {
      status: 'unverified',
      detail: `The site returned a server error (HTTP ${status}) during the check. It may be temporary.`,
    }
  }
  return {
    status: 'unverified',
    detail: `The automated check received HTTP ${status}, which does not confirm that the page is usable.`,
  }
}

/**
 * Follows redirects manually so every hop is checked with parseSafeUrl before
 * it is requested. Using `redirect: 'follow'` would let an external site point
 * the server at a private or otherwise unsafe address after the initial check.
 */
async function requestOnce(
  url: string,
  method: 'HEAD' | 'GET',
  deadline: number,
): Promise<Response> {
  let current = url

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!parseSafeUrl(current)) throw new UnsafeRedirectError()

    const response = await fetchWithTimeout(
      current,
      {
        method,
        redirect: 'manual',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5',
          ...(method === 'GET' ? { Range: 'bytes=0-0' } : {}),
        },
      },
      { timeoutMs: method === 'HEAD' ? 4000 : 5000, deadline, label: `Link check (${method})` },
    )

    if (!isRedirectStatus(response.status)) return response

    const location = response.headers.get('Location')
    void response.body?.cancel()
    if (!location) return response

    let next: URL
    try {
      next = new URL(location, current)
    } catch {
      throw new UnsafeRedirectError()
    }
    if (!parseSafeUrl(next.toString())) throw new UnsafeRedirectError()
    current = next.toString()
  }

  throw new RedirectLimitError()
}

/**
 * Safe reachability check. A failed HEAD request is never enough to call a link
 * broken: it falls back to a ranged GET, and distinguishes blocked, unavailable,
 * timed-out and unchecked states.
 */
export async function checkResourceLink(url: string, deadline: number): Promise<LinkCheckResult> {
  if (!isSafePublicUrl(url)) {
    return {
      status: 'not-checked',
      detail: 'The URL did not pass LearnScout’s public-URL safety rules, so it was not requested.',
    }
  }

  if (remainingMs(deadline) < 2500) {
    return {
      status: 'not-checked',
      detail: 'Link checking was skipped to keep this request within its time limit.',
    }
  }

  let headResponse: Response | null = null
  try {
    headResponse = await requestOnce(url, 'HEAD', deadline)
    if (headResponse.status >= 200 && headResponse.status < 300) {
      void headResponse.body?.cancel()
      return statusDetail(headResponse.status, 'HEAD')
    }
  } catch (error) {
    // HEAD is frequently blocked. Fall through to GET before drawing a conclusion,
    // except when a redirect was explicitly rejected for safety.
    if (errorName(error) === 'UnsafeRedirectError') return UNSAFE_REDIRECT_RESULT
    if (errorName(error) === 'RedirectLimitError') return REDIRECT_LIMIT_RESULT
  }

  void headResponse?.body?.cancel()

  if (remainingMs(deadline) < 1800) {
    return {
      status: 'not-checked',
      detail: 'The HEAD request did not confirm the link and there was no time left for a fallback check.',
    }
  }

  try {
    const getResponse = await requestOnce(url, 'GET', deadline)
    const result = statusDetail(getResponse.status, 'GET')
    void getResponse.body?.cancel()
    return result
  } catch (error) {
    if (errorName(error) === 'UnsafeRedirectError') return UNSAFE_REDIRECT_RESULT
    if (errorName(error) === 'RedirectLimitError') return REDIRECT_LIMIT_RESULT

    const isTimeout = errorName(error) === 'FetchTimeoutError' || errorName(error) === 'AbortError'
    return {
      status: 'unverified',
      detail: isTimeout
        ? 'The site did not respond to the automated check within the time limit. It may still open normally.'
        : 'The automated check could not connect to the site (a DNS or network error). It may still open normally.',
    }
  }
}

export async function verifyResourceLinks(
  urls: string[],
  deadline: number,
): Promise<Map<string, LinkCheckResult>> {
  const results = new Map<string, LinkCheckResult>()

  if (remainingMs(deadline) < 5000) {
    for (const url of urls) {
      results.set(url, {
        status: 'not-checked',
        detail: 'Link checking was skipped because the research request was close to its time limit.',
      })
    }
    return results
  }

  const checks = await Promise.all(
    urls.map(async (url) => {
      const result = await checkResourceLink(url, deadline)
      return [url, result] as const
    }),
  )

  for (const [url, result] of checks) {
    results.set(url, result)
  }

  return results
}

export type { FetchTimeoutError }
