import type { ResearchRequest, ResourceFormat } from '../../src/types'
import type { TavilyResult } from './tavily'
import type { YouTubeResult } from './youtube'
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
]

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
  const snippet = compactText(result.snippet, 700)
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
      700,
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
      hasMostlyDevanagari(`${candidate.title} ${candidate.snippet}`)
    ) {
      continue
    }

    if (candidate.source === 'youtube') video.push(candidate)
    else web.push(candidate)
  }

  const sortAndDedupe = (input: Candidate[]): Candidate[] => {
    const sorted = [...input].sort((a, b) => {
      if (a.source === 'youtube' && b.source === 'youtube') {
        return (b.viewCount ?? 0) - (a.viewCount ?? 0)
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

  const uniqueWeb = sortAndDedupe(web)
  const uniqueVideo = sortAndDedupe(video)

  let selected: Candidate[]
  if (request.resourcePreference === 'videos') {
    selected = uniqueVideo.slice(0, 12)
  } else if (request.resourcePreference === 'mixed') {
    selected = [...uniqueWeb.slice(0, 10), ...uniqueVideo.slice(0, 6)]
  } else {
    selected = uniqueWeb.slice(0, MAX_CANDIDATES)
  }

  return selected.map((candidate, index) => ({ ...candidate, id: `c${index + 1}` }))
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
