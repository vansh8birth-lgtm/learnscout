import type { ChannelCredibility } from '../../src/types'
import { cacheGetJson, cachePutJson } from './cache'
import { AppError } from './errors'
import { fetchWithTimeout, readJsonSafely } from './http'
import { compactText, normalizeIsoDate } from './utils'

export interface YouTubeResult {
  videoId: string
  title: string
  url: string
  description: string
  channelId: string | null
  channelTitle: string
  channelSubscribers: number | null
  channelVideoCount: number | null
  channelCredibility: ChannelCredibility
  publishedDate: string | null
  thumbnailUrl: string | null
  durationSeconds: number | null
  durationMinutes: number | null
  viewCount: number | null
  likeCount: number | null
  commentCount: number | null
  /** likes / views, as a 0–1 ratio. Null when either value is unavailable. */
  engagementRate: number | null
  tags: string[]
}

export interface YouTubeDiscovery {
  results: YouTubeResult[]
  warnings: string[]
  rejected: {
    live: number
    short: number
    noMetrics: number
    lowTraction: number
  }
  fallbackUsed: boolean
  /** True when YouTube quota or a transient failure paused live search. */
  quotaPaused: boolean
  /** Number of search.list calls made by this invocation (cache hits report 0). */
  searchCalls: number
}

export interface VideoQualityInput {
  durationSeconds: number | null
  viewCount: number | null
  likeCount: number | null
  commentCount: number | null
  channelCredibility: ChannelCredibility
}

interface SearchItem {
  id?: { videoId?: unknown }
  snippet?: {
    title?: unknown
    description?: unknown
    channelId?: unknown
    channelTitle?: unknown
    publishedAt?: unknown
    liveBroadcastContent?: unknown
    tags?: unknown
    thumbnails?: { medium?: { url?: unknown }; high?: { url?: unknown } }
  }
}

interface VideoDetails {
  id?: unknown
  snippet?: {
    title?: unknown
    description?: unknown
    channelId?: unknown
    channelTitle?: unknown
    publishedAt?: unknown
    tags?: unknown
    thumbnails?: { medium?: { url?: unknown }; high?: { url?: unknown } }
  }
  contentDetails?: { duration?: unknown }
  statistics?: { viewCount?: unknown; likeCount?: unknown; commentCount?: unknown }
}

interface ChannelDetails {
  id?: unknown
  statistics?: { subscriberCount?: unknown; videoCount?: unknown }
}

interface RawVideo {
  videoId: string
  title: string
  description: string
  channelId: string | null
  channelTitle: string
  publishedDate: string | null
  thumbnailUrl: string | null
  tags: string[]
}

interface ChannelStats {
  subscribers: number | null
  videoCount: number | null
}

const CACHE_TTL_SECONDS = 12 * 60 * 60
const QUOTA_CACHE_TTL_SECONDS = 5 * 60
const MIN_DURATION_SECONDS = 180
const MIN_TRACTION_VIEWS = 1_000
const ZERO_ENGAGEMENT_VIEWS = 1_000
const MAX_VIDEO_IDS = 15
// One search.list request per user search. YouTube's default quota allows only
// 100 search.list calls per day, so variant fan-out must be avoided.
const MAX_QUERIES = 1
const MAX_SEARCH_RESULTS_PER_QUERY = 10
const QUOTA_PAUSED_WARNING =
  'Live YouTube search is temporarily paused until the daily API quota resets. Showing web learning resources instead.'
const SERVICE_PAUSED_WARNING =
  'Live YouTube search is temporarily paused because the video service is unavailable. Showing web learning resources instead.'

function isPausableYouTubeError(error: unknown): error is AppError {
  return (
    error instanceof AppError &&
    (error.quotaExceeded || error.code === 'video_unavailable')
  )
}

/**
 * Conservative, transparent channel heuristics. YouTube Data API v3 does not
 * expose a public "verified badge" field, so this combines recognised official
 * brand names with real subscriber/video counts. It never affects the URL,
 * title, author or date that LearnScout displays.
 */
const OFFICIAL_CHANNEL_PATTERNS = [
  /\bofficial\b/i,
  /\bgoogle\b/i,
  /\bmicrosoft\b/i,
  /\bmozilla\b/i,
  /\bpython software foundation\b/i,
  /\bfreecodecamp\b/i,
  /\bmit opencourseware\b/i,
  /\bmit\b/i,
  /\bharvard\b/i,
  /\bstanford\b/i,
  /\byale\b/i,
  /\bprinceton\b/i,
  /\bcaltech\b/i,
  /\buc berkeley\b/i,
  /\boxford\b/i,
  /\bcambridge\b/i,
  /\bibm\b/i,
  /\baws\b/i,
  /\bamazon web services\b/i,
  /\bmeta\b/i,
  /\bapple\b/i,
  /\boracle\b/i,
  /\bjetbrains\b/i,
  /\bdatacamp\b/i,
  /\bcoursera\b/i,
  /\bedx\b/i,
  /\budacity\b/i,
  /\blinux foundation\b/i,
  /\bcloudflare\b/i,
  /\bdocker\b/i,
  /\bkubernetes\b/i,
  /\bw3c\b/i,
  /\bmdn\b/i,
  // Recognised educational publishers and educators. The "official" label is
  // only applied when real subscriber counts also support it.
  /\bkhan academy\b/i,
  /\bcrash ?course\b/i,
  /\b3blue1brown\b/i,
  /\bprofessor dave\b/i,
  /\borganic chemistry tutor\b/i,
  /\bted-?ed\b/i,
  /\bnumberphile\b/i,
  /\bcomputerphile\b/i,
  /\bveritasium\b/i,
  /\bkurzgesagt\b/i,
  /\bopenstax\b/i,
  /\bsaylor\b/i,
  /\bnptel\b/i,
  /\bphysics wallah\b/i,
  /\bunacademy\b/i,
]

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

function parseCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.round(value)
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }
  return null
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

function safeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => compactText(tag, 40))
    .filter(Boolean)
    .slice(0, 12)
}

function googleErrorReason(body: unknown): string {
  if (!body || typeof body !== 'object') return ''
  const error = (body as { error?: { errors?: Array<{ reason?: unknown }> } }).error
  const reason = error?.errors?.[0]?.reason
  return typeof reason === 'string' ? reason.slice(0, 60) : ''
}

function channelCredibilityOf(
  channelTitle: string,
  subscribers: number | null,
  videoCount: number | null,
): ChannelCredibility {
  const isOfficialName = OFFICIAL_CHANNEL_PATTERNS.some((pattern) => pattern.test(channelTitle))
  if (isOfficialName && subscribers !== null && subscribers >= 10_000) return 'official'
  if (subscribers !== null && subscribers >= 100_000 && (videoCount === null || videoCount >= 25)) {
    return 'established'
  }
  if (subscribers !== null && subscribers >= 10_000) return 'emerging'
  return 'unknown'
}

export { channelCredibilityOf }

export function passesStrictVideoGate(input: VideoQualityInput): boolean {
  if (input.durationSeconds === null || input.durationSeconds < MIN_DURATION_SECONDS) return false
  if (input.viewCount === null || input.viewCount <= 0) return false

  // Only an official organisation/documentation channel is exempt from the
  // traction gate. Popularity alone is not proof that a low-view upload is good.
  const officialChannel = input.channelCredibility === 'official'

  // A new upload with no traction is not evidence of a good learning resource.
  if (input.viewCount < MIN_TRACTION_VIEWS && !officialChannel) return false

  const knownLikes = input.likeCount !== null
  const knownComments = input.commentCount !== null
  if (
    input.viewCount >= ZERO_ENGAGEMENT_VIEWS &&
    knownLikes &&
    knownComments &&
    input.likeCount === 0 &&
    input.commentCount === 0 &&
    !officialChannel
  ) {
    return false
  }

  return true
}

export function passesRelaxedVideoGate(input: VideoQualityInput): boolean {
  if (input.durationSeconds === null || input.durationSeconds < MIN_DURATION_SECONDS) return false
  if (input.viewCount === null || input.viewCount <= 0) return false

  const likes = input.likeCount ?? 0
  const comments = input.commentCount ?? 0
  // Only used for genuinely narrow topics with fewer than three strict matches.
  // It still requires real, positive engagement — never a zero-traction upload.
  return likes + comments > 0
}

export function youtubeDiscoveryScore(result: YouTubeResult): number {
  const views = Math.log10((result.viewCount ?? 0) + 1)
  const likes = Math.log10((result.likeCount ?? 0) + 1)
  const subscribers = Math.log10((result.channelSubscribers ?? 0) + 1)
  const engagement = Math.min(3, (result.engagementRate ?? 0) * 100)
  const duration = Math.min(2, (result.durationMinutes ?? 0) / 60)
  const credibilityBonus =
    result.channelCredibility === 'official'
      ? 2
      : result.channelCredibility === 'established'
        ? 1
        : result.channelCredibility === 'emerging'
          ? 0.5
          : 0

  return Math.round(
    (views * 1.8 + likes * 0.9 + subscribers * 1.1 + engagement + duration + credibilityBonus) * 100,
  ) / 100
}

async function throwYouTubeHttpError(response: Response, action: string): Promise<never> {
  const errorBody = await readJsonSafely(response)
  const reason = googleErrorReason(errorBody)

  if (response.status === 400 || reason === 'keyInvalid') {
    throw new AppError({
      code: 'config',
      status: 503,
      message:
        'The video search service rejected LearnScout’s credentials. The site owner needs to check the YOUTUBE_API_KEY setting.',
      service: 'youtube',
      logDetail: `YouTube credential error during ${action} ${response.status} ${reason}`,
    })
  }
  const quotaReason =
    reason === 'quotaExceeded' ||
    reason === 'dailyLimitExceeded' ||
    reason === 'rateLimitExceeded' ||
    reason === 'userRateLimitExceeded'
  if (response.status === 403 || response.status === 429 || quotaReason) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'youtube_quota_exceeded',
        action,
        status: response.status,
        reason,
      }),
    )
    throw new AppError({
      code: 'video_unavailable',
      status: 503,
      message:
        'Live YouTube search is temporarily paused until the daily API quota resets. Please use web resources for now.',
      service: 'youtube',
      logDetail: `YouTube quota/rate error during ${action} ${response.status} ${reason}`,
      quotaExceeded: true,
    })
  }
  throw new AppError({
    code: 'video_unavailable',
    status: 502,
    message: 'The video search service returned an error. Please try again shortly.',
    service: 'youtube',
    logDetail: `YouTube responded with status ${response.status} during ${action}`,
  })
}

function networkError(action: string, timedOut: boolean): AppError {
  return new AppError({
    code: 'video_unavailable',
    status: timedOut ? 504 : 502,
    message: timedOut
      ? 'The video search service took too long to respond. Please try again.'
      : 'The video search service could not be reached. Please try again shortly.',
    service: 'youtube',
    logDetail: `YouTube ${action} ${timedOut ? 'timed out' : 'network failure'}`,
  })
}

async function fetchSearchPage(
  query: string,
  order: 'relevance' | 'viewCount',
  apiKey: string,
  deadline: number,
  relevanceLanguage: string | null,
): Promise<{ videos: RawVideo[]; live: number }> {
  const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search')
  searchUrl.searchParams.set('part', 'snippet')
  searchUrl.searchParams.set('type', 'video')
  searchUrl.searchParams.set('q', query)
  searchUrl.searchParams.set('maxResults', String(MAX_SEARCH_RESULTS_PER_QUERY))
  searchUrl.searchParams.set('safeSearch', 'strict')
  searchUrl.searchParams.set('videoEmbeddable', 'true')
  searchUrl.searchParams.set('order', order)
  searchUrl.searchParams.set('key', apiKey)
  if (relevanceLanguage) searchUrl.searchParams.set('relevanceLanguage', relevanceLanguage)

  let response: Response
  try {
    response = await fetchWithTimeout(
      searchUrl.toString(),
      { method: 'GET', headers: { Accept: 'application/json' } },
      { timeoutMs: 10_000, deadline, label: 'YouTube search' },
    )
  } catch (error) {
    throw networkError('search', error instanceof Error && error.name === 'FetchTimeoutError')
  }

  if (!response.ok) await throwYouTubeHttpError(response, 'search')

  const body = await readJsonSafely(response)
  const items = (body as { items?: SearchItem[] } | null)?.items
  if (!Array.isArray(items)) {
    throw new AppError({
      code: 'video_unavailable',
      status: 502,
      message: 'The video search service returned an unreadable response.',
      service: 'youtube',
      logDetail: 'YouTube search response had no items array',
    })
  }

  const videos: RawVideo[] = []
  let live = 0

  for (const item of items.slice(0, MAX_SEARCH_RESULTS_PER_QUERY)) {
    const videoId = item?.id?.videoId
    const snippet = item?.snippet
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) continue
    if (!snippet) continue
    if (snippet.liveBroadcastContent === 'live' || snippet.liveBroadcastContent === 'upcoming') {
      live += 1
      continue
    }

    const title = compactText(snippet.title, 220)
    if (title.length < 3) continue

    videos.push({
      videoId,
      title,
      description: compactText(snippet.description, 1500),
      channelId:
        typeof snippet.channelId === 'string' && snippet.channelId.trim()
          ? snippet.channelId.trim()
          : null,
      channelTitle: compactText(snippet.channelTitle, 120) || 'YouTube channel',
      publishedDate: normalizeIsoDate(snippet.publishedAt),
      thumbnailUrl: safeThumbnailUrl(snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.high?.url),
      tags: safeTags(snippet.tags),
    })
  }

  return { videos, live }
}

async function fetchVideoDetails(
  ids: string[],
  apiKey: string,
  deadline: number,
): Promise<Map<string, VideoDetails>> {
  const detailsById = new Map<string, VideoDetails>()
  if (ids.length === 0) return detailsById

  const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos')
  // One batched call for every candidate, including the full description/tags.
  detailsUrl.searchParams.set('part', 'snippet,statistics,contentDetails')
  detailsUrl.searchParams.set('id', ids.slice(0, 50).join(','))
  detailsUrl.searchParams.set('key', apiKey)

  let response: Response
  try {
    response = await fetchWithTimeout(
      detailsUrl.toString(),
      { method: 'GET', headers: { Accept: 'application/json' } },
      { timeoutMs: 10_000, deadline, label: 'YouTube details' },
    )
  } catch (error) {
    throw networkError('details', error instanceof Error && error.name === 'FetchTimeoutError')
  }

  if (!response.ok) await throwYouTubeHttpError(response, 'details')

  const body = await readJsonSafely(response)
  const items = (body as { items?: VideoDetails[] } | null)?.items
  if (!Array.isArray(items)) {
    throw new AppError({
      code: 'video_unavailable',
      status: 502,
      message: 'Video statistics could not be read, so videos were not treated as verified.',
      service: 'youtube',
      logDetail: 'YouTube details response had no items array',
    })
  }

  for (const item of items) {
    if (typeof item.id === 'string') detailsById.set(item.id, item)
  }
  return detailsById
}

async function fetchChannelDetails(
  channelIds: string[],
  apiKey: string,
  deadline: number,
): Promise<Map<string, ChannelStats>> {
  const statsById = new Map<string, ChannelStats>()
  if (channelIds.length === 0) return statsById

  const channelsUrl = new URL('https://www.googleapis.com/youtube/v3/channels')
  // One batched call for every unique channel. Subscriber and video counts are
  // the real evidence used to distinguish established educators from spam.
  channelsUrl.searchParams.set('part', 'statistics')
  channelsUrl.searchParams.set('id', channelIds.slice(0, 50).join(','))
  channelsUrl.searchParams.set('key', apiKey)

  let response: Response
  try {
    response = await fetchWithTimeout(
      channelsUrl.toString(),
      { method: 'GET', headers: { Accept: 'application/json' } },
      { timeoutMs: 8_000, deadline, label: 'YouTube channels' },
    )
  } catch {
    return statsById
  }

  if (!response.ok) return statsById

  const body = await readJsonSafely(response)
  const items = (body as { items?: ChannelDetails[] } | null)?.items
  if (!Array.isArray(items)) return statsById

  for (const item of items) {
    if (typeof item.id !== 'string') continue
    statsById.set(item.id, {
      subscribers: parseCount(item.statistics?.subscriberCount),
      videoCount: parseCount(item.statistics?.videoCount),
    })
  }

  return statsById
}

/**
 * Runs ONE targeted YouTube search per user request, caches the normalized
 * query for 12 hours, then enriches every unique video id with one batched
 * videos.list call (statistics + contentDetails + snippet/tags). Traction,
 * duration and engagement gates still run before any AI sees a video.
 */
export async function searchYouTubeQueries(
  queries: string[],
  apiKey: string,
  deadline: number,
  relevanceLanguage: string | null,
): Promise<YouTubeDiscovery> {
  const normalizedQueries = Array.from(
    new Set(
      queries
        .map((query) => query.normalize('NFKC').replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    ),
  ).slice(0, MAX_QUERIES)

  const empty: YouTubeDiscovery = {
    results: [],
    warnings: [],
    rejected: { live: 0, short: 0, noMetrics: 0, lowTraction: 0 },
    fallbackUsed: false,
    quotaPaused: false,
    searchCalls: 0,
  }
  if (normalizedQueries.length === 0) return empty

  const query = normalizedQueries[0] as string
  const cacheKey = `youtube:v5:${relevanceLanguage ?? 'any'}:${query.toLowerCase()}`
  const cached = await cacheGetJson<YouTubeDiscovery>(cacheKey)
  if (cached) {
    // A cache hit spends no search.list quota, so report zero calls for this run.
    return { ...cached, searchCalls: 0 }
  }

  const pausedDiscovery = async (
    warning: string,
    event: string,
    detail: string,
  ): Promise<YouTubeDiscovery> => {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event,
        query: query.slice(0, 120),
        detail: detail.slice(0, 200),
      }),
    )
    const discovery: YouTubeDiscovery = {
      ...empty,
      warnings: [warning],
      quotaPaused: true,
      searchCalls: 1,
    }
    await cachePutJson(cacheKey, discovery, QUOTA_CACHE_TTL_SECONDS)
    return discovery
  }

  let page: { videos: RawVideo[]; live: number }
  try {
    // One relevance-ordered search is a better quota trade-off than firing every
    // query variant in parallel. The first planned query is the primary intent.
    page = await fetchSearchPage(query, 'relevance', apiKey, deadline, relevanceLanguage)
  } catch (error) {
    if (isPausableYouTubeError(error)) {
      return pausedDiscovery(
        error.quotaExceeded ? QUOTA_PAUSED_WARNING : SERVICE_PAUSED_WARNING,
        error.quotaExceeded ? 'youtube_quota_fallback' : 'youtube_service_fallback',
        error.logDetail ?? error.message,
      )
    }
    throw error
  }

  const warnings: string[] = []
  const rawById = new Map<string, RawVideo>()
  for (const video of page.videos) {
    if (!rawById.has(video.videoId)) rawById.set(video.videoId, video)
  }
  const live = page.live

  const rawVideos = Array.from(rawById.values()).slice(0, MAX_VIDEO_IDS)
  if (rawVideos.length === 0) {
    const discovery: YouTubeDiscovery = {
      ...empty,
      warnings,
      quotaPaused: false,
      searchCalls: 1,
    }
    await cachePutJson(cacheKey, discovery, 30 * 60)
    return discovery
  }

  let detailsById: Map<string, VideoDetails>
  try {
    detailsById = await fetchVideoDetails(
      rawVideos.map((video) => video.videoId),
      apiKey,
      deadline,
    )
  } catch (error) {
    // Quota or an outage can hit between search.list and videos.list. Discard
    // the unverified search page and fall back to web results rather than fail.
    if (isPausableYouTubeError(error)) {
      return pausedDiscovery(
        error.quotaExceeded ? QUOTA_PAUSED_WARNING : SERVICE_PAUSED_WARNING,
        error.quotaExceeded ? 'youtube_quota_fallback' : 'youtube_service_fallback',
        error.logDetail ?? error.message,
      )
    }
    throw error
  }

  const channelIds = Array.from(
    new Set(
      rawVideos
        .map((video) => detailsById.get(video.videoId)?.snippet?.channelId ?? video.channelId)
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0),
    ),
  )

  const channelStats = await fetchChannelDetails(channelIds, apiKey, deadline)
  if (channelIds.length > 0 && channelStats.size === 0) {
    warnings.push(
      'Channel statistics could not be loaded, so channel credibility was treated as unconfirmed.',
    )
  }

  const rejected = { live, short: 0, noMetrics: 0, lowTraction: 0 }
  const all: YouTubeResult[] = []

  for (const raw of rawVideos) {
    const details = detailsById.get(raw.videoId)
    if (!details) {
      rejected.noMetrics += 1
      continue
    }

    const durationSeconds = parseIsoDuration(details.contentDetails?.duration)
    const viewCount = parseCount(details.statistics?.viewCount)
    const likeCount = parseCount(details.statistics?.likeCount)
    const commentCount = parseCount(details.statistics?.commentCount)
    if (durationSeconds === null || viewCount === null) {
      rejected.noMetrics += 1
      continue
    }

    const channelId =
      typeof details.snippet?.channelId === 'string'
        ? details.snippet.channelId
        : raw.channelId
    const channelTitle =
      compactText(details.snippet?.channelTitle, 120) || raw.channelTitle
    const channel = channelId ? channelStats.get(channelId) : undefined
    const channelSubscribers = channel?.subscribers ?? null
    const channelVideoCount = channel?.videoCount ?? null
    const credibility = channelCredibilityOf(
      channelTitle,
      channelSubscribers,
      channelVideoCount,
    )

    const result: YouTubeResult = {
      videoId: raw.videoId,
      title: compactText(details.snippet?.title, 220) || raw.title,
      url: `https://www.youtube.com/watch?v=${raw.videoId}`,
      description: compactText(details.snippet?.description, 1500) || raw.description,
      channelId,
      channelTitle,
      channelSubscribers,
      channelVideoCount,
      channelCredibility: credibility,
      publishedDate:
        normalizeIsoDate(details.snippet?.publishedAt) ?? raw.publishedDate,
      thumbnailUrl:
        safeThumbnailUrl(
          details.snippet?.thumbnails?.medium?.url ??
            details.snippet?.thumbnails?.high?.url ??
            raw.thumbnailUrl,
        ),
      durationSeconds,
      durationMinutes: Math.round(durationSeconds / 60),
      viewCount,
      likeCount,
      commentCount,
      engagementRate:
        viewCount > 0 && likeCount !== null
          ? Math.round((likeCount / viewCount) * 10_000) / 10_000
          : null,
      tags: safeTags(details.snippet?.tags).length > 0
        ? safeTags(details.snippet?.tags)
        : raw.tags,
    }

    if (durationSeconds < MIN_DURATION_SECONDS) {
      rejected.short += 1
      continue
    }

    all.push(result)
  }

  const strict = all.filter((result) => passesStrictVideoGate(result))
  let selected: YouTubeResult[]
  let fallbackUsed = false

  if (strict.length >= 3) {
    selected = strict
  } else {
    const strictIds = new Set(strict.map((result) => result.videoId))
    const relaxed = all.filter(
      (result) => !strictIds.has(result.videoId) && passesRelaxedVideoGate(result),
    )
    fallbackUsed = relaxed.length > 0
    selected = [...strict, ...relaxed]
  }

  rejected.lowTraction = all.length - selected.length
  selected.sort((a, b) => youtubeDiscoveryScore(b) - youtubeDiscoveryScore(a))

  const filteredCount = rejected.short + rejected.noMetrics + rejected.lowTraction
  if (filteredCount > 0) {
    warnings.push(
      `YouTube quality gates excluded ${filteredCount} video${filteredCount === 1 ? '' : 's'}: ${rejected.short} under three minutes, ${rejected.noMetrics} without verifiable duration/statistics, and ${rejected.lowTraction} with insufficient credible traction.`,
    )
  }
  if (fallbackUsed) {
    warnings.push(
      'Fewer than three videos passed the strict traction gate, so the video pool was widened cautiously for this niche topic. Micro-clips and zero-engagement uploads were still excluded.',
    )
  }

  const discovery: YouTubeDiscovery = {
    results: selected.slice(0, 18),
    warnings,
    rejected,
    fallbackUsed,
    quotaPaused: false,
    searchCalls: 1,
  }
  await cachePutJson(cacheKey, discovery, CACHE_TTL_SECONDS)
  return discovery
}
