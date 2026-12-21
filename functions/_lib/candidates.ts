import type { ChannelCredibility, ResearchRequest, ResourceFormat } from '../../src/types'
import type { TavilyResult } from './tavily'
import { youtubeDiscoveryScore, type YouTubeResult } from './youtube'
import {
  domainOf,
  isSafePublicUrl,
  isKnownFreeHost,
  normalizeUrlForComparison,
  parseSafeUrl,
  titlesAreSimilar,
} from './url'
import { compactText } from './utils'

export interface Candidate {
  id: string
  title: string
  url: string
  snippet: string
  source: 'tavily' | 'youtube'
  format: ResourceFormat
  author: string
  authorLabel: 'Channel' | 'Publisher'
  publishedDate: string | null
  domain: string
  score: number
  durationMinutes: number | null
  viewCount: number | null
  likeCount: number | null
  commentCount: number | null
  channelId: string | null
  channelSubscribers: number | null
  channelVideoCount: number | null
  channelCredibility: ChannelCredibility | null
  engagementRate: number | null
  tags: string[]
  /** Pre-AI discovery quality used only to order candidates, never as the match score. */
  discoveryScore: number
  thumbnailUrl: string | null
}

const MAX_CANDIDATES = 16
const DOC_HOSTS = [
  'developer.mozilla.org',
  'docs.python.org',
  'react.dev',
  'nodejs.org',
  'learn.microsoft.com',
  'developer.apple.com',
  'docs.oracle.com',
  'cppreference.com',
  'w3.org',
  'kubernetes.io',
  'docs.docker.com',
  'cloud.google.com',
  'developers.cloudflare.com',
]
const COURSE_HOSTS = [
  'udemy.com',
  'coursera.org',
  'edx.org',
  'khanacademy.org',
  'freecodecamp.org',
  'udacity.com',
  'pluralsight.com',
  'datacamp.com',
  'codecademy.com',
  'futurelearn.com',
  'openstax.org',
  'class-central.com',
  'alison.com',
  'open.edu',
  'ocw.mit.edu',
  'oyc.yale.edu',
  'saylor.org',
  'nptel.ac.in',
  'swayam.gov.in',
]

/**
 * Reference sites that teach a subject directly (notes, textbook chapters,
 * formula guides). They satisfy an academic "documentation" preference even
 * though they are not software documentation hosts.
 */
const ACADEMIC_REFERENCE_HOSTS = [
  'tutorial.math.lamar.edu',
  'mathcentre.ac.uk',
  'math.mit.edu',
  'libretexts.org',
  'hyperphysics.phy-astr.gsu.edu',
  'physicsclassroom.com',
  'betterexplained.com',
  'mathsisfun.com',
  'mathigon.org',
  'ck12.org',
  'masterorganicchemistry.com',
]

/**
 * Platforms whose primary catalogue is paid. When the learner asks for a free
 * budget and enough free alternatives exist, these are removed so paid SEO
 * landing pages do not crowd out genuinely free material.
 */
const PAID_PLATFORM_HOSTS = [
  'udemy.com',
  'pluralsight.com',
  'datacamp.com',
  'skillshare.com',
  'masterclass.com',
  'linkedin.com',
  'lynda.com',
  'udacity.com',
  'alison.com',
]

function isLikelyPaidPlatform(domain: string): boolean {
  return PAID_PLATFORM_HOSTS.some((host) => domain === host || domain.endsWith(`.${host}`))
}

function isOfficialDocumentationHost(domain: string): boolean {
  return DOC_HOSTS.some((host) => domain === host || domain.endsWith(`.${host}`))
}

function isAcademicReferenceHost(domain: string): boolean {
  return ACADEMIC_REFERENCE_HOSTS.some(
    (host) => domain === host || domain.endsWith(`.${host}`),
  )
}

function isYouTubeHost(hostname: string): boolean {
  return (
    hostname === 'youtube.com' ||
    hostname === 'youtu.be' ||
    hostname.endsWith('.youtube.com') ||
    hostname === 'm.youtube.com'
  )
}

export function inferWebFormat(url: string, title: string): ResourceFormat {
  const host = domainOf(url)
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase()
    } catch {
      return ''
    }
  })()
  const lowerTitle = title.toLowerCase()

  if (DOC_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) {
    return 'documentation'
  }
  if (
    host.startsWith('docs.') ||
    path.includes('/docs') ||
    path.includes('/documentation') ||
    path.includes('/reference') ||
    path.includes('/manual') ||
    lowerTitle.includes('documentation') ||
    lowerTitle.includes('api reference')
  ) {
    return 'documentation'
  }
  if (COURSE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) {
    return 'course'
  }
  if (isAcademicReferenceHost(host)) {
    return 'documentation'
  }
  if (
    lowerTitle.includes('course') ||
    lowerTitle.includes('curriculum') ||
    path.includes('/course') ||
    path.includes('/courses')
  ) {
    return 'course'
  }
  if (
    host.includes('medium.com') ||
    host.includes('dev.to') ||
    host.includes('hashnode') ||
    host.includes('substack') ||
    path.includes('/blog') ||
    lowerTitle.includes('article')
  ) {
    return 'article'
  }
  return 'article'
}

function hasMostlyDevanagari(text: string): boolean {
  const letters = text.match(/[\p{L}]/gu)?.length ?? 0
  if (letters < 12) return false
  const devanagari = text.match(/[\u0900-\u097F]/g)?.length ?? 0
  return devanagari / letters > 0.2
}

/**
 * Catches titles that explicitly advertise a different language, such as
 * "SQL joins tutorial in Hindi". This is intentionally narrow: it only rejects
 * a clear language marker, never a title that merely contains a language name.
 */
const EXPLICIT_NON_ENGLISH_TITLE =
  /\b(?:in|with|using)\s+(hindi|urdu|tamil|telugu|bengali|marathi|gujarati|kannada|malayalam|punjabi|spanish|french|german|arabic|chinese|japanese|korean|russian|portuguese|italian|dutch|turkish|vietnamese|thai|indonesian)\b/i

function advertisesNonEnglish(title: string): boolean {
  return EXPLICIT_NON_ENGLISH_TITLE.test(title)
}

function suitableForFormat(candidate: Candidate, preference: ResearchRequest['resourcePreference']): boolean {
  if (candidate.source === 'youtube') {
    return preference === 'videos' || preference === 'mixed'
  }
  if (preference === 'videos') return false
  return true
}

export function webResultToCandidate(result: TavilyResult): Candidate | null {
  if (!isSafePublicUrl(result.url)) return null
  const url = parseSafeUrl(result.url)
  if (!url) return null
  if (isYouTubeHost(url.hostname)) return null

  const domain = domainOf(result.url)
  if (!domain) return null

  const title = compactText(result.title, 220)
  const snippet = compactText(result.snippet, 1500)
  if (title.length < 3 || snippet.length < 40) return null

  return {
    id: '',
    title,
    url: result.url,
    snippet,
    source: 'tavily',
    format: inferWebFormat(result.url, title),
    author: domain,
    authorLabel: 'Publisher',
    publishedDate: result.publishedDate,
    domain,
    score: result.score,
    durationMinutes: null,
    viewCount: null,
    likeCount: null,
    commentCount: null,
    channelId: null,
    channelSubscribers: null,
    channelVideoCount: null,
    channelCredibility: null,
    engagementRate: null,
    tags: [],
    discoveryScore: result.score,
    thumbnailUrl: null,
  }
}

export function videoResultToCandidate(result: YouTubeResult): Candidate | null {
  if (!isSafePublicUrl(result.url)) return null
  if (!result.videoId) return null

  return {
    id: '',
    title: compactText(result.title, 220),
    url: result.url,
    snippet: compactText(
      [
        result.description || 'No description supplied by YouTube.',
        result.durationMinutes ? `Duration: about ${result.durationMinutes} minutes.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      1500,
    ),
    source: 'youtube',
    format: 'video',
    author: result.channelTitle,
    authorLabel: 'Channel',
    publishedDate: result.publishedDate,
    domain: 'youtube.com',
    score: 0,
    durationMinutes: result.durationMinutes,
    viewCount: result.viewCount,
    likeCount: result.likeCount,
    commentCount: result.commentCount,
    channelId: result.channelId,
    channelSubscribers: result.channelSubscribers,
    channelVideoCount: result.channelVideoCount,
    channelCredibility: result.channelCredibility,
    engagementRate: result.engagementRate,
    tags: result.tags,
    discoveryScore: youtubeDiscoveryScore(result),
    thumbnailUrl: result.thumbnailUrl,
  }
}

interface FilterOptions {
  request: ResearchRequest
}

/**
 * Removes unsafe, duplicate, incompatible, previously recommended and
 * implausible candidates before any AI tokens are spent on them.
 */
export function filterAndRankCandidates(
  candidates: Candidate[],
  { request }: FilterOptions,
): Candidate[] {
  const previousUrls = new Set(
    (request.context?.previousResourceUrls ?? [])
      .map((url) => normalizeUrlForComparison(url))
      .filter(Boolean),
  )
  const previousTitles = request.context?.previousResourceTitles ?? []

  const web: Candidate[] = []
  const video: Candidate[] = []

  for (const candidate of candidates) {
    if (!isSafePublicUrl(candidate.url)) continue
    if (!suitableForFormat(candidate, request.resourcePreference)) continue
    if (previousUrls.has(normalizeUrlForComparison(candidate.url))) continue
    if (previousTitles.some((title) => titlesAreSimilar(title, candidate.title))) continue

    if (
      request.language === 'english' &&
      (hasMostlyDevanagari(`${candidate.title} ${candidate.snippet}`) ||
        advertisesNonEnglish(candidate.title))
    ) {
      continue
    }

    if (candidate.source === 'youtube') video.push(candidate)
    else web.push(candidate)
  }

  const sortAndDedupe = (input: Candidate[]): Candidate[] => {
    const sorted = [...input].sort((a, b) => {
      if (a.source === 'youtube' && b.source === 'youtube') {
        return (b.discoveryScore || b.viewCount || 0) - (a.discoveryScore || a.viewCount || 0)
      }
      return b.score - a.score
    })

    const seenUrls = new Set<string>()
    const kept: Candidate[] = []

    for (const candidate of sorted) {
      const urlKey = normalizeUrlForComparison(candidate.url)
      if (seenUrls.has(urlKey)) continue
      if (kept.some((existing) => titlesAreSimilar(existing.title, candidate.title))) continue
      seenUrls.add(urlKey)
      kept.push(candidate)
    }

    return kept
  }

  const uniqueWebAll = sortAndDedupe(web)
  let uniqueWeb = uniqueWebAll
  if (request.budget === 'free') {
    const freeAlternatives = uniqueWebAll.filter(
      (candidate) => !isLikelyPaidPlatform(candidate.domain),
    )
    // Only remove paid-first platforms when enough free alternatives remain.
    if (freeAlternatives.length >= 4) uniqueWeb = freeAlternatives
  }
  const uniqueVideo = sortAndDedupe(video)

  // At most one page per domain first; official documentation may take a second
  // slot if the pool is otherwise too small. A second pass allows two per domain
  // only when necessary, so one website cannot fill the shortlist.
  const selectDiverseWeb = (input: Candidate[], limit: number): Candidate[] => {
    const picked: Candidate[] = []
    const domainCounts = new Map<string, number>()
    const firstPassLimit = (domain: string): number =>
      isOfficialDocumentationHost(domain) || isAcademicReferenceHost(domain) ? 2 : 1

    for (const candidate of input) {
      if (picked.length >= limit) break
      const count = domainCounts.get(candidate.domain) ?? 0
      if (count >= firstPassLimit(candidate.domain)) continue
      picked.push(candidate)
      domainCounts.set(candidate.domain, count + 1)
    }

    if (picked.length < limit) {
      for (const candidate of input) {
        if (picked.length >= limit) break
        if (picked.includes(candidate)) continue
        const count = domainCounts.get(candidate.domain) ?? 0
        if (count >= 2) continue
        picked.push(candidate)
        domainCounts.set(candidate.domain, count + 1)
      }
    }

    return picked
  }

  // Alternate web and video so a mixed request cannot be filled by one provider
  // alone (the previous implementation sliced web first and dropped every video).
  const takeBalanced = (
    webPool: Candidate[],
    videoPool: Candidate[],
    limit: number,
  ): Candidate[] => {
    const picked: Candidate[] = []
    let webIndex = 0
    let videoIndex = 0
    while (picked.length < limit && (webIndex < webPool.length || videoIndex < videoPool.length)) {
      const web = webPool[webIndex]
      if (web) {
        picked.push(web)
        webIndex += 1
      }
      if (picked.length < limit) {
        const video = videoPool[videoIndex]
        if (video) {
          picked.push(video)
          videoIndex += 1
        }
      }
    }
    return picked
  }

  let selected: Candidate[]
  if (request.resourcePreference === 'videos') {
    selected = uniqueVideo.slice(0, 12)
  } else if (request.resourcePreference === 'mixed') {
    selected = takeBalanced(
      selectDiverseWeb(uniqueWeb, 12),
      uniqueVideo.slice(0, 8),
      12,
    )
  } else {
    selected = selectDiverseWeb(uniqueWeb, MAX_CANDIDATES)
  }

  return selected.map((candidate, index) => ({ ...candidate, id: `c${index + 1}` }))
}

/**
 * Final pre-AI hygiene pass: re-check URL safety, remove duplicates and drop
 * low-signal entries (thin snippets, tiny titles, unusable video metadata)
 * before any prompt tokens are spent.
 */
export function pruneCandidatesForEvaluation(
  candidates: Candidate[],
  request: ResearchRequest,
): Candidate[] {
  const seenUrls = new Set<string>()
  const kept: Candidate[] = []

  for (const candidate of candidates) {
    if (!isSafePublicUrl(candidate.url)) continue
    if (!suitableForFormat(candidate, request.resourcePreference)) continue

    const urlKey = normalizeUrlForComparison(candidate.url)
    if (seenUrls.has(urlKey)) continue

    const title = candidate.title.trim()
    if (title.length < 4) continue

    if (candidate.source === 'youtube') {
      if (candidate.durationMinutes !== null && candidate.durationMinutes < 3) continue
      if (candidate.viewCount !== null && candidate.viewCount <= 0) continue
    } else if (candidate.snippet.trim().length < 60) {
      continue
    }

    if (kept.some((existing) => titlesAreSimilar(existing.title, title))) continue

    seenUrls.add(urlKey)
    kept.push(candidate)
  }

  return kept
}

export function isFreeCandidate(candidate: Candidate, cost: string): boolean {
  if (candidate.source === 'youtube') return true
  if (cost === 'free') return true
  if (cost === 'freemium') return true
  if (cost === 'unknown' && isKnownFreeHost(candidate.domain)) return true
  return false
}

export function candidateCostNote(cost: string): string {
  switch (cost) {
    case 'free':
      return 'No payment is indicated by the available evidence. Confirm on the source.'
    case 'paid':
      return 'This resource appears to be paid. Confirm the current price at the source.'
    case 'freemium':
      return 'Free content may be available with paid upgrades. Confirm what is included before paying.'
    default:
      return 'Pricing could not be confirmed from the available evidence. Check the source before committing.'
  }
}
