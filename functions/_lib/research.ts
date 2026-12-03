import type {
  LinkStatus,
  ResearchRequest,
  ResearchResponse,
  Resource,
  Roadmap,
  RoadmapStage,
  Cost,
  ScoreKey,
  ScoreNote,
} from '../../src/types'
import { cacheGetJson, cachePutJson } from './cache'
import {
  candidateCostNote,
  filterAndRankCandidates,
  webResultToCandidate,
  videoResultToCandidate,
  type Candidate,
} from './candidates'
import { readSecret, type Env } from './env'
import { AppError } from './errors'
import {
  evaluateWithGemini,
  type GeminiEvaluation,
  type GeminiOutput,
  type GeminiRoadmap,
} from './gemini'
import { verifyResourceLinks, type LinkCheckResult } from './links'
import { buildQueryPlan, publicRequest } from './queries'
import { computeScore, hasLinkPenalty, normalizeBreakdown } from './scoring'
import { searchTavily } from './tavily'
import { searchYouTube } from './youtube'
import { isKnownFreeHost } from './url'
import { remainingMs } from './utils'

// Cloudflare returns a 524 once a request runs close to 100 seconds, so the
// whole pipeline (search + AI evaluation + link checks) stays under that ceiling.
const REQUEST_BUDGET_MS = 88_000
const CACHE_TTL_SECONDS = 15 * 60
const EMPTY_CACHE_TTL_SECONDS = 5 * 60
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'
// Evaluating more than this many candidates adds latency and makes a single
// JSON response harder for Gemini to finish without truncation.
const MAX_AI_CANDIDATES = 10

interface Discovery {
  candidates: Candidate[]
  servicesUsed: string[]
  queryCount: number
  providerWarnings: string[]
}

interface RankedSelection {
  candidate: Candidate
  evaluation: GeminiEvaluation
  cost: Cost
  breakdown: ReturnType<typeof normalizeBreakdown>
  score: number
}

function baseSummary(
  request: ResearchRequest,
  plan: ReturnType<typeof buildQueryPlan>,
  discovery: Discovery,
  geminiUsed: boolean,
): ResearchResponse['summary'] {
  return {
    topic: request.topic,
    candidateCount: discovery.candidates.length,
    selectedCount: 0,
    queriesUsed: discovery.queryCount,
    // Only list Gemini when an evaluation call was actually made.
    servicesUsed: geminiUsed
      ? [...discovery.servicesUsed, 'Google Gemini']
      : [...discovery.servicesUsed],
    generatedAt: new Date().toISOString(),
    stageNumber: request.mode === 'next-stage' ? (request.context?.stageNumber ?? 2) : 1,
    freshnessMode: plan.fastChanging ? 'fast-changing' : 'stable',
    notes: [],
  }
}

function freshnessNote(fastChanging: boolean): string {
  return fastChanging
    ? 'This looks like a fast-changing subject, so current or actively maintained material was preferred. A recent date was not treated as proof of quality.'
    : 'This looks like a stable subject, so older, clearer, well-established material was not penalised for age. Date alone was not treated as a quality score.'
}

function resolveCost(candidate: Candidate, stated: GeminiEvaluation['cost']): Cost {
  if (candidate.source === 'youtube') return 'free'
  if (stated === 'free' || stated === 'paid' || stated === 'freemium') return stated
  return isKnownFreeHost(candidate.domain) ? 'free' : 'unknown'
}

function allowedByBudget(request: ResearchRequest, cost: Cost): boolean {
  if (request.budget === 'paid') return true
  if (request.budget === 'mixed') return true
  // Free-only: unknown pricing cannot be promised as free, so it is excluded.
  return cost === 'free' || cost === 'freemium'
}

function scoreNoteFromRecord(record: Record<string, string>): ScoreNote {
  const keys: ScoreKey[] = [
    'goalAndLevel',
    'credibility',
    'coverage',
    'freshness',
    'preferenceMatch',
    'evidence',
  ]
  const note: ScoreNote = {}
  for (const key of keys) {
    const value = record[key]?.trim()
    if (value) note[key] = value
  }
  return note
}

function selectResources(
  request: ResearchRequest,
  candidates: Candidate[],
  gemini: GeminiOutput,
): { selections: RankedSelection[]; rejected: string[] } {
  const candidateById = new Map(candidates.map((candidate) => [candidate.id, candidate]))
  const evaluationById = new Map(
    gemini.evaluations.map((evaluation) => [evaluation.id, evaluation]),
  )
  const selections: RankedSelection[] = []
  const rejected: string[] = []
  const usedIds = new Set<string>()

  for (const rawId of gemini.selectedIds) {
    if (selections.length >= request.resourceCount) break
    const id = rawId.trim()
    if (!id || usedIds.has(id)) continue
    usedIds.add(id)

    const candidate = candidateById.get(id)
    const evaluation = evaluationById.get(id)
    if (!candidate || !evaluation) {
      rejected.push('The AI referenced a candidate that was not in the researched list.')
      continue
    }

    if (!evaluation.languageMatch) continue
    if (evaluation.formatMatch === false) continue

    const cost = resolveCost(candidate, evaluation.cost)
    if (!allowedByBudget(request, cost)) {
      rejected.push(
        `A candidate was excluded because it could not be confirmed as free for your free-only budget (${candidate.domain}).`,
      )
      continue
    }

    if (request.resourcePreference === 'videos' && candidate.source !== 'youtube') continue
    if (request.resourcePreference === 'documentation' && candidate.format === 'video') continue

    const breakdown = normalizeBreakdown({
      goalAndLevel: evaluation.relevance,
      credibility: evaluation.credibility,
      coverage: evaluation.coverage,
      freshness: evaluation.freshness,
      preferenceMatch: evaluation.preference,
      evidence: evaluation.evidence,
    })

    selections.push({
      candidate,
      evaluation,
      cost,
      breakdown,
      score: computeScore(breakdown),
    })
  }

  return { selections, rejected }
}

function mapResources(selections: RankedSelection[], linkResults: Map<string, LinkCheckResult>): Resource[] {
  return selections.map((selection, index) => {
    const { candidate, evaluation, cost, breakdown } = selection
    const link = linkResults.get(candidate.url)
    const linkStatus: LinkStatus = link?.status ?? 'not-checked'
    const evidencePenalty = hasLinkPenalty(linkStatus)
    const adjustedBreakdown = evidencePenalty
      ? { ...breakdown, evidence: Math.min(breakdown.evidence, 0.5) }
      : breakdown
    const score = computeScore(adjustedBreakdown)

    const format =
      candidate.source === 'youtube'
        ? 'video'
        : evaluation.format !== 'other' && evaluation.format !== 'video'
          ? evaluation.format
          : candidate.format

    return {
      id: candidate.id,
      rank: index + 1,
      title: candidate.title,
      url: candidate.url,
      domain: candidate.domain,
      author: candidate.author,
      authorLabel: candidate.authorLabel,
      format,
      language: evaluation.languageMatch ? 'Matches your requested language' : 'Language not confirmed',
      cost,
      costNote: candidateCostNote(cost),
      publishedDate: candidate.publishedDate,
      teaches: evaluation.teaches || 'Not confirmed by the available evidence.',
      whySelected: evaluation.whySelected || 'Selected as a match for your stated brief.',
      bestFor: evaluation.bestFor || 'The audience described in your request.',
      advantages: evaluation.advantages,
      limitations: evaluation.limitations,
      prerequisites: evaluation.prerequisites,
      score,
      breakdown: adjustedBreakdown,
      scoreNote: scoreNoteFromRecord(evaluation.scoreNote),
      linkStatus,
      linkStatusDetail:
        link?.detail ??
        'This link was not automatically checked. It came from a real search result, but reachability was not confirmed.',
      source: candidate.source,
      thumbnailUrl: candidate.source === 'youtube' ? candidate.thumbnailUrl : null,
      durationMinutes: candidate.durationMinutes,
      viewCount: candidate.viewCount,
    }
  })
}

function mapRoadmap(
  roadmap: GeminiRoadmap | null,
  selections: RankedSelection[],
): Roadmap | null {
  if (!roadmap || roadmap.stages.length === 0) return null
  const validIds = new Set(selections.map((selection) => selection.candidate.id))
  const usedStageNames = new Set<string>()

  const stages: RoadmapStage[] = []
  roadmap.stages.forEach((stage) => {
    const name = stage.name.trim()
    if (!name || usedStageNames.has(name.toLowerCase())) return
    usedStageNames.add(name.toLowerCase())

    const resourceIds = Array.from(new Set(stage.resourceIds.filter((id) => validIds.has(id))))
    stages.push({
      id: `stage-${stages.length + 1}`,
      order: stages.length + 1,
      name,
      objective: stage.objective,
      concepts: stage.concepts,
      resourceIds,
      practice: stage.practice,
      miniProject: stage.miniProject,
      progressCriteria: stage.progressCriteria,
      estimatedTime: stage.estimatedTime,
    })
  })

  if (stages.length === 0) return null

  return {
    title: roadmap.title || 'Your learning roadmap',
    overview: roadmap.overview,
    stages,
    totalEstimatedTime: roadmap.totalEstimatedTime,
  }
}

async function discover(
  env: Env,
  request: ResearchRequest,
  plan: ReturnType<typeof buildQueryPlan>,
  deadline: number,
): Promise<Discovery> {
  const tavilyKey = readSecret(env.TAVILY_API_KEY)
  const youtubeKey = readSecret(env.YOUTUBE_API_KEY)
  const needsTavily = plan.tavily.length > 0
  const needsYouTube = plan.youtube.length > 0
  const canDegrade = request.resourcePreference === 'mixed'
  const servicesUsed: string[] = []
  const providerWarnings: string[] = []
  const candidates: Candidate[] = []
  let queryCount = 0

  if (!needsTavily && !needsYouTube) {
    throw new AppError({
      code: 'config',
      status: 503,
      message: 'LearnScout could not build any search queries for this request.',
      logDetail: 'Query plan was empty',
    })
  }

  if (needsTavily && !tavilyKey && (!canDegrade || !youtubeKey)) {
    throw new AppError({
      code: 'config',
      status: 503,
      message:
        'Web search is not configured on this deployment. The site owner needs to set TAVILY_API_KEY.',
      service: 'tavily',
      logDetail: 'TAVILY_API_KEY is missing',
    })
  }

  if (needsYouTube && !youtubeKey && (!canDegrade || !tavilyKey)) {
    throw new AppError({
      code: 'config',
      status: 503,
      message:
        'Video search is not configured on this deployment. The site owner needs to set YOUTUBE_API_KEY, or you can choose a non-video format.',
      service: 'youtube',
      logDetail: 'YOUTUBE_API_KEY is missing',
    })
  }

  const tavilyTask = async (): Promise<void> => {
    if (!needsTavily) return
    if (!tavilyKey) {
      providerWarnings.push(
        'Video search was used without web search because TAVILY_API_KEY is not configured on this deployment.',
      )
      return
    }

    const settled = await Promise.allSettled(
      plan.tavily.map((query) => searchTavily(query, tavilyKey, deadline)),
    )
    queryCount += plan.tavily.length
    let fulfilled = 0
    let firstError: AppError | null = null
    const seen = new Set<string>()

    for (const outcome of settled) {
      if (outcome.status === 'rejected') {
        if (!firstError && outcome.reason instanceof AppError) firstError = outcome.reason
        continue
      }
      fulfilled += 1
      for (const result of outcome.value) {
        const key = result.url.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const candidate = webResultToCandidate(result)
        if (candidate) candidates.push(candidate)
      }
    }

    if (fulfilled === 0) {
      if (canDegrade && youtubeKey) {
        providerWarnings.push(
          'Web search did not respond, so this result uses video search only. Consider retrying for a broader mix.',
        )
        return
      }
      throw (
        firstError ??
        new AppError({
          code: 'search_unavailable',
          status: 502,
          message: 'The web search service returned no usable response. Please try again.',
          service: 'tavily',
          logDetail: 'All Tavily queries failed',
        })
      )
    }

    servicesUsed.push('Tavily Search')
    if (candidates.length === 0) {
      providerWarnings.push('The web search service returned no usable pages for this brief.')
    }
    if (fulfilled < settled.length) {
      providerWarnings.push(
        'Some web searches did not complete, so the candidate pool is smaller than usual.',
      )
    }
  }

  const youtubeTask = async (): Promise<void> => {
    if (!needsYouTube) return
    if (!youtubeKey) {
      providerWarnings.push(
        'Video search was skipped because YOUTUBE_API_KEY is not configured on this deployment.',
      )
      return
    }

    const settled = await Promise.allSettled(
      plan.youtube.map((query) =>
        searchYouTube(query, youtubeKey, deadline, plan.relevanceLanguage),
      ),
    )
    queryCount += plan.youtube.length
    let fulfilled = 0
    let firstError: AppError | null = null
    const seen = new Set<string>()

    for (const outcome of settled) {
      if (outcome.status === 'rejected') {
        if (!firstError && outcome.reason instanceof AppError) firstError = outcome.reason
        continue
      }
      fulfilled += 1
      for (const result of outcome.value) {
        if (seen.has(result.videoId)) continue
        seen.add(result.videoId)
        const candidate = videoResultToCandidate(result)
        if (candidate) candidates.push(candidate)
      }
    }

    if (fulfilled === 0) {
      if (canDegrade && tavilyKey) {
        providerWarnings.push(
          'Video search did not respond, so this result uses web search only. Consider retrying for videos.',
        )
        return
      }
      throw (
        firstError ??
        new AppError({
          code: 'video_unavailable',
          status: 502,
          message: 'The video search service returned no usable response. Please try again.',
          service: 'youtube',
          logDetail: 'All YouTube queries failed',
        })
      )
    }

    servicesUsed.push('YouTube Data API')
    if (candidates.every((candidate) => candidate.source !== 'youtube')) {
      providerWarnings.push(
        'YouTube returned no videos longer than three minutes for this brief. Very short or live videos were excluded.',
      )
    }
    if (fulfilled < settled.length) {
      providerWarnings.push('Some video searches did not complete, so fewer videos were reviewed.')
    }
  }

  // Both providers run in parallel to stay inside the request budget.
  await Promise.all([tavilyTask(), youtubeTask()])

  return { candidates, servicesUsed, queryCount, providerWarnings }
}

function emptyResponse(
  request: ResearchRequest,
  plan: ReturnType<typeof buildQueryPlan>,
  discovery: Discovery,
  message: string,
  extraWarnings: string[],
  geminiUsed: boolean,
): ResearchResponse {
  const summary = baseSummary(request, plan, discovery, geminiUsed)
  summary.notes = [freshnessNote(plan.fastChanging)]
  return {
    request: publicRequest(request),
    summary,
    resources: [],
    roadmap: null,
    message,
    warnings: [...discovery.providerWarnings, ...extraWarnings],
  }
}

/**
 * The full research pipeline. Every URL, title, author and date in the output is
 * copied from a real search result. Gemini only ever contributes evaluations and
 * candidate ids, which are mapped back here.
 */
export async function runResearch(
  env: Env,
  request: ResearchRequest,
  requestId: string,
): Promise<{ response: ResearchResponse; cached: boolean }> {
  const geminiKey = readSecret(env.GEMINI_API_KEY)
  if (!geminiKey) {
    throw new AppError({
      code: 'config',
      status: 503,
      message:
        'AI evaluation is not configured on this deployment. The site owner needs to set GEMINI_API_KEY.',
      service: 'gemini',
      logDetail: 'GEMINI_API_KEY is missing',
    })
  }

  const model = readSecret(env.GEMINI_MODEL) ?? DEFAULT_GEMINI_MODEL
  const plan = buildQueryPlan(request)

  const cacheKey = `research:v3:${JSON.stringify({
    request,
    model,
  })}`
  const cached = await cacheGetJson<ResearchResponse>(cacheKey)
  if (cached) {
    return { response: cached, cached: true }
  }

  const deadline = Date.now() + REQUEST_BUDGET_MS
  const discovery = await discover(env, request, plan, deadline)

  if (discovery.candidates.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      'No real candidates were found for this brief. LearnScout will not invent resources to fill the gap. Try a broader topic, a different format, or a less restrictive budget.',
      [],
      false,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  const ranked = filterAndRankCandidates(discovery.candidates, { request })
  // Keep the prompt and the expected JSON response compact. The list is already
  // ranked, so the strongest candidates are the ones sent for evaluation.
  const filtered = ranked.slice(0, MAX_AI_CANDIDATES)
  discovery.candidates = filtered

  if (filtered.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      'Search found real pages and videos, but none matched your format, language or previous-stage exclusions closely enough. LearnScout did not lower its standards to fill the list.',
      [
        'Candidates were removed because they were duplicates, previously recommended, in an incompatible format, in a different language, or not plausibly relevant.',
      ],
      false,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  if (remainingMs(deadline) < 8000) {
    throw new AppError({
      code: 'timeout',
      status: 504,
      message: 'Search took too long, so the AI evaluation could not run. Please try again.',
      logDetail: 'Deadline exhausted before Gemini evaluation',
    })
  }

  const gemini = await evaluateWithGemini({
    apiKey: geminiKey,
    model,
    request,
    candidates: filtered,
    stageNumber: plan.nextLevel
      ? request.mode === 'next-stage'
        ? (request.context?.stageNumber ?? 2)
        : 1
      : 1,
    freshnessMode: plan.fastChanging ? 'fast-changing' : 'stable',
    languageName: plan.languageName,
    deadline,
  })

  const { selections, rejected } = selectResources(request, filtered, gemini)

  if (selections.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      'Real candidates were found and evaluated, but none met every hard constraint of your brief. LearnScout returned no recommendation rather than a weak one.',
      [
        ...gemini.warnings,
        ...rejected.slice(0, 3),
        'Hard constraints include language, format, budget and previous-stage exclusions.',
      ],
      true,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  const linkResults = await verifyResourceLinks(
    selections.map((selection) => selection.candidate.url),
    deadline,
  )

  const resources = mapResources(selections, linkResults)
  const roadmap = mapRoadmap(gemini.roadmap, selections)

  const summary = baseSummary(request, plan, discovery, true)
  summary.selectedCount = resources.length

  const notes: string[] = [
    freshnessNote(plan.fastChanging),
    `${filtered.length} real candidate${filtered.length === 1 ? '' : 's'} were reviewed; ${resources.length} met every hard constraint.`,
  ]
  if (gemini.summary) notes.push(gemini.summary)
  if (resources.length < request.resourceCount) {
    notes.push(
      `You asked for ${request.resourceCount} resources. Only ${resources.length} were strong enough to recommend without padding the list.`,
    )
  }
  const unconfirmedCost = resources.filter((resource) => resource.cost === 'unknown').length
  if (unconfirmedCost > 0) {
    notes.push(
      `Pricing could not be confirmed for ${unconfirmedCost} resource${unconfirmedCost === 1 ? '' : 's'}. Check the source before paying.`,
    )
  }
  const unchecked = resources.filter(
    (resource) => resource.linkStatus !== 'verified' && resource.linkStatus !== 'unavailable',
  ).length
  if (unchecked > 0) {
    notes.push(
      `${unchecked} link${unchecked === 1 ? '' : 's'} could not be automatically confirmed. That does not mean the link is broken.`,
    )
  }
  summary.notes = notes

  const warnings = [...discovery.providerWarnings, ...gemini.warnings, ...rejected.slice(0, 3)]
  for (const resource of resources) {
    if (resource.linkStatus === 'unavailable') {
      warnings.push(
        `The automated check could not reach "${resource.title}" (${resource.linkStatusDetail}). The link may have moved or the site may be blocking automated requests.`,
      )
    }
  }

  const response: ResearchResponse = {
    request: publicRequest(request),
    summary,
    resources,
    roadmap,
    message: null,
    warnings,
  }

  if (request.mode === 'next-stage') {
    summary.notes.push(
      `Stage ${summary.stageNumber} specifically excluded resources and topics from earlier stages.`,
    )
  }

  await cachePutJson(cacheKey, response, CACHE_TTL_SECONDS)

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'research_complete',
      requestId,
      candidates: filtered.length,
      selected: resources.length,
      stage: summary.stageNumber,
      fastChanging: plan.fastChanging,
      queries: summary.queriesUsed,
    }),
  )

  return { response, cached: false }
}
