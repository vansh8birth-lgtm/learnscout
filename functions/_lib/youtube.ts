import { cacheGetJson, cachePutJson } from './cache'
import { AppError } from './errors'
import { fetchWithTimeout, readJsonSafely } from './http'
import { compactText, normalizeIsoDate } from './utils'

export interface YouTubeResult {
  videoId: string
  title: string
  url: string
  description: string
  channelTitle: string
  publishedDate: string | null
  thumbnailUrl: string | null
  durationMinutes: number | null
  viewCount: number | null
}

interface SearchItem {
  id?: { videoId?: unknown }
  snippet?: {
    title?: unknown
    description?: unknown
    channelTitle?: unknown
    publishedAt?: unknown
    liveBroadcastContent?: unknown
    thumbnails?: { medium?: { url?: unknown }; high?: { url?: unknown } }
  }
}

interface VideoDetails {
  id?: unknown
  contentDetails?: { duration?: unknown }
  statistics?: { viewCount?: unknown }
}

const CACHE_TTL_SECONDS = 12 * 60 * 60
const MIN_DURATION_SECONDS = 180

export function parseIsoDuration(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value)
  if (!match) return null

  const weeks = Number(match[1] ?? 0)
  const days = Number(match[2] ?? 0)
  const hours = Number(match[3] ?? 0)
  const minutes = Number(match[4] ?? 0)
  const seconds = Number(match[5] ?? 0)
  const total = weeks * 604800 + days * 86400 + hours * 3600 + minutes * 60 + seconds
  return Number.isFinite(total) && total > 0 ? total : null
}

function safeThumbnailUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return null
    if (!url.hostname.endsWith('ytimg.com')) return null
    return url.toString()
  } catch {
    return null
  }
}

function googleErrorReason(body: unknown): string {
  if (!body || typeof body !== 'object') return ''
  const error = (body as { error?: { errors?: Array<{ reason?: unknown }> } }).error
  const reason = error?.errors?.[0]?.reason
  return typeof reason === 'string' ? reason.slice(0, 60) : ''
}

export async function searchYouTube(
  query: string,
  apiKey: string,
  deadline: number,
  relevanceLanguage: string | null,
  maxResults = 8,
): Promise<YouTubeResult[]> {
  const cacheKey = `youtube:v2:${maxResults}:${relevanceLanguage ?? 'any'}:${query.toLowerCase()}`
  const cached = await cacheGetJson<YouTubeResult[]>(cacheKey)
  if (cached) return cached

  const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search')
  searchUrl.searchParams.set('part', 'snippet')
  searchUrl.searchParams.set('type', 'video')
  searchUrl.searchParams.set('q', query)
  searchUrl.searchParams.set('maxResults', String(Math.min(10, Math.max(3, maxResults))))
  searchUrl.searchParams.set('safeSearch', 'strict')
  searchUrl.searchParams.set('videoEmbeddable', 'true')
  searchUrl.searchParams.set('order', 'relevance')
  searchUrl.searchParams.set('key', apiKey)
  if (relevanceLanguage) {
    searchUrl.searchParams.set('relevanceLanguage', relevanceLanguage)
  }

  let searchResponse: Response
  try {
    searchResponse = await fetchWithTimeout(
      searchUrl.toString(),
      { method: 'GET', headers: { Accept: 'application/json' } },
      { timeoutMs: 10_000, deadline, label: 'YouTube search' },
    )
  } catch (error) {
    if (error instanceof Error && error.name === 'FetchTimeoutError') {
      throw new AppError({
        code: 'video_unavailable',
        status: 504,
        message: 'The video search service took too long to respond. Please try again.',
        service: 'youtube',
        logDetail: 'YouTube request timed out',
      })
    }
    throw new AppError({
      code: 'video_unavailable',
      status: 502,
      message: 'The video search service could not be reached. Please try again shortly.',
      service: 'youtube',
      logDetail: 'YouTube network failure',
    })
  }

  if (!searchResponse.ok) {
    const errorBody = await readJsonSafely(searchResponse)
    const reason = googleErrorReason(errorBody)

    if (searchResponse.status === 400 || reason === 'keyInvalid') {
      throw new AppError({
        code: 'config',
        status: 503,
        message:
          'The video search service rejected LearnScout’s credentials. The site owner needs to check the YOUTUBE_API_KEY setting.',
        service: 'youtube',
        logDetail: `YouTube credential error ${searchResponse.status} ${reason}`,
      })
    }
    if (searchResponse.status === 403 || searchResponse.status === 429) {
      throw new AppError({
        code: 'video_unavailable',
        status: 503,
        message:
          'YouTube search is temporarily unavailable — the daily API quota may be exhausted. Please try again later or choose a non-video format.',
        service: 'youtube',
        logDetail: `YouTube quota/rate error ${searchResponse.status} ${reason}`,
      })
    }
    throw new AppError({
      code: 'video_unavailable',
      status: 502,
      message: 'The video search service returned an error. Please try again shortly.',
      service: 'youtube',
      logDetail: `YouTube responded with status ${searchResponse.status}`,
    })
  }

  const searchBody = await readJsonSafely(searchResponse)
  const items = (searchBody as { items?: SearchItem[] } | null)?.items
  if (!Array.isArray(items)) {
    throw new AppError({
      code: 'video_unavailable',
      status: 502,
      message: 'The video search service returned an unreadable response.',
      service: 'youtube',
      logDetail: 'YouTube search response had no items array',
    })
  }

  const baseResults: Array<Omit<YouTubeResult, 'durationMinutes' | 'viewCount'>> = []

  for (const item of items.slice(0, 10)) {
    const videoId = item?.id?.videoId
    const snippet = item?.snippet
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) continue
    if (!snippet) continue
    if (snippet.liveBroadcastContent === 'live' || snippet.liveBroadcastContent === 'upcoming') {
      continue
    }

    const title = compactText(snippet.title, 220)
    if (title.length < 3) continue

    baseResults.push({
      videoId,
      title,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      description: compactText(snippet.description, 700),
      channelTitle: compactText(snippet.channelTitle, 120) || 'YouTube channel',
      publishedDate: normalizeIsoDate(snippet.publishedAt),
      thumbnailUrl: safeThumbnailUrl(snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.high?.url),
    })
  }

  if (baseResults.length === 0) {
    await cachePutJson(cacheKey, [], 30 * 60)
    return []
  }

  let durationById = new Map<string, number>()
  let viewsById = new Map<string, number>()

  try {
    const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos')
    detailsUrl.searchParams.set('part', 'contentDetails,statistics')
    detailsUrl.searchParams.set('id', baseResults.map((result) => result.videoId).join(','))
    detailsUrl.searchParams.set('key', apiKey)

    const detailsResponse = await fetchWithTimeout(
      detailsUrl.toString(),
      { method: 'GET', headers: { Accept: 'application/json' } },
      { timeoutMs: 8000, deadline, label: 'YouTube details' },
    )

    if (detailsResponse.ok) {
      const detailsBody = await readJsonSafely(detailsResponse)
      const detailItems = (detailsBody as { items?: VideoDetails[] } | null)?.items
      if (Array.isArray(detailItems)) {
        const durations = new Map<string, number>()
        const views = new Map<string, number>()
        for (const detail of detailItems) {
          if (typeof detail.id !== 'string') continue
          const seconds = parseIsoDuration(detail.contentDetails?.duration)
          if (seconds !== null) durations.set(detail.id, seconds)
          const viewCount = Number(detail.statistics?.viewCount)
          if (Number.isFinite(viewCount) && viewCount >= 0) views.set(detail.id, viewCount)
        }
        durationById = durations
        viewsById = views
      }
    }
  } catch {
    // Duration and view counts are optional enrichment; search results remain usable.
  }

  const results: YouTubeResult[] = []
  for (const result of baseResults) {
    const seconds = durationById.get(result.videoId)
    if (seconds !== undefined && seconds < MIN_DURATION_SECONDS) continue
    results.push({
      ...result,
      durationMinutes: seconds !== undefined ? Math.round(seconds / 60) : null,
      viewCount: viewsById.get(result.videoId) ?? null,
    })
  }

  await cachePutJson(cacheKey, results, CACHE_TTL_SECONDS)
  return results
}
