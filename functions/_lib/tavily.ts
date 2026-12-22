import { cacheGetJson, cachePutJson } from './cache'
import { AppError } from './errors'
import { fetchWithTimeout, readJsonSafely } from './http'
import { compactText, normalizeIsoDate } from './utils'

export interface TavilyResult {
  title: string
  url: string
  snippet: string
  score: number
  publishedDate: string | null
}

interface TavilyApiItem {
  title?: unknown
  url?: unknown
  content?: unknown
  score?: unknown
  published_date?: unknown
  publishedDate?: unknown
}

const TAVILY_ENDPOINT = 'https://api.tavily.com/search'
const CACHE_TTL_SECONDS = 6 * 60 * 60

export async function searchTavily(
  query: string,
  apiKey: string,
  deadline: number,
  maxResults = 7,
): Promise<TavilyResult[]> {
  const normalizedQuery = query.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()
  const cacheKey = `tavily:v4:${maxResults}:${normalizedQuery}`
  const cached = await cacheGetJson<TavilyResult[]>(cacheKey)
  if (cached) return cached

  let response: Response
  try {
    response = await fetchWithTimeout(
      TAVILY_ENDPOINT,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          query,
          search_depth: 'advanced',
          topic: 'general',
          max_results: Math.min(10, Math.max(3, maxResults)),
          include_answer: false,
          include_raw_content: false,
          include_images: false,
          include_domains: [],
          exclude_domains: [],
        }),
      },
      { timeoutMs: 10_000, deadline, label: 'Tavily search' },
    )
  } catch (error) {
    if (error instanceof Error && error.name === 'FetchTimeoutError') {
      throw new AppError({
        code: 'search_unavailable',
        status: 504,
        message: 'The web search service took too long to respond. Please try again.',
        service: 'tavily',
        logDetail: 'Tavily request timed out',
      })
    }
    throw new AppError({
      code: 'search_unavailable',
      status: 502,
      message: 'The web search service could not be reached. Please try again shortly.',
      service: 'tavily',
      logDetail: 'Tavily network failure',
    })
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AppError({
        code: 'config',
        status: 503,
        message:
          'The web search service rejected LearnScout’s credentials. The site owner needs to check the TAVILY_API_KEY setting.',
        service: 'tavily',
        logDetail: `Tavily authentication failed with status ${response.status}`,
      })
    }
    if (response.status === 429) {
      throw new AppError({
        code: 'search_unavailable',
        status: 503,
        message:
          'The web search service is temporarily rate-limited. Please wait a minute and try again.',
        service: 'tavily',
        logDetail: 'Tavily rate limit (429)',
      })
    }
    throw new AppError({
      code: 'search_unavailable',
      status: 502,
      message: 'The web search service returned an error. Please try again shortly.',
      service: 'tavily',
      logDetail: `Tavily responded with status ${response.status}`,
    })
  }

  const body = await readJsonSafely(response)
  if (!body || typeof body !== 'object' || !Array.isArray((body as { results?: unknown }).results)) {
    throw new AppError({
      code: 'search_unavailable',
      status: 502,
      message: 'The web search service returned an unreadable response. Please try again.',
      service: 'tavily',
      logDetail: 'Tavily response did not contain a results array',
    })
  }

  const results: TavilyResult[] = []
  for (const item of (body as { results: TavilyApiItem[] }).results) {
    if (!item || typeof item !== 'object') continue
    if (typeof item.title !== 'string' || typeof item.url !== 'string') continue

    const title = compactText(item.title, 220)
    // Advanced depth returns long page content; keep enough of it for Gemini to
    // judge syllabus depth, prerequisites and whether the resource is paywalled.
    const snippet = compactText(item.content, 1500)
    if (title.length < 3 || !snippet) continue

    const score = typeof item.score === 'number' && Number.isFinite(item.score) ? item.score : 0
    const publishedDate =
      normalizeIsoDate(item.published_date) ?? normalizeIsoDate(item.publishedDate)

    results.push({ title, url: item.url, snippet, score, publishedDate })
  }

  if (results.length > 0) {
    await cachePutJson(cacheKey, results, CACHE_TTL_SECONDS)
  }

  return results
}
