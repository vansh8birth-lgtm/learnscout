import type {
  LinkStatus,
  Level,
  LevelFit,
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
  pruneCandidatesForEvaluation,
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
import {
  capBreakdown,
  computeScore,
  credibilityCapForChannel,
  freshnessCapFor,
  hasLinkPenalty,
  isLevelCompatible,
  levelFitFor,
  normalizeBreakdown,
} from './scoring'
import { searchTavily } from './tavily'
import { searchYouTubeQueries, type YouTubeDiscovery } from './youtube'
import { isKnownFreeHost, isSafePublicUrl } from './url'

// Cloudflare returns a 524 once a request runs close to 100 seconds, so the
// whole pipeline (search + AI evaluation + link checks) stays under that ceiling.
const REQUEST_BUDGET_MS = 88_000
// Popular normalized queries are served from cache for six hours with zero
// provider calls. Degraded responses use shorter TTLs so recovery is faster.
const CACHE_TTL_SECONDS = 6 * 60 * 60
const EMPTY_CACHE_TTL_SECONDS = 5 * 60
// Keep quota/transient-video fallback responses brief so live video search is
// retried after the provider recovers instead of being hidden for six hours.
const QUOTA_FALLBACK_CACHE_TTL_SECONDS = 10 * 60
// Heuristic fallback results are still real sources, but cache them briefly so
// the next request can try the AI models again sooner.
const HEURISTIC_CACHE_TTL_SECONDS = 2 * 60
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'
// Evaluating more than this many candidates adds latency and makes a single
// JSON response harder for Gemini to finish without truncation.
const MAX_AI_CANDIDATES = 10
// Server-side quality floor. Gemini's judgement is a signal, not the final word:
// a resource must pass these gates even if the model selected it. The overall
// floor is intentionally forgiving so real, relevant guides scoring ~6.5/10 are
// shown instead of returning zero results, while relevance and evidence minimums
// still guard against weak or unverifiable material.
const MIN_MATCH_SCORE = 5.5
const MIN_RELEVANCE = 2
const MIN_EVIDENCE = 0.5

interface Discovery {
  candidates: Candidate[]
  servicesUsed: string[]
  queryCount: number
  providerWarnings: string[]
  /** True when YouTube quota or a transient failure paused live video search. */
  youtubeQuotaPaused: boolean
}

function normalizeCacheText(value: string | undefined): string {
  return (value ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()
}

function normalizeCacheList(values: string[] | undefined): string[] {
  return (values ?? [])
    .map((value) => normalizeCacheText(value))
    .filter(Boolean)
    .sort()
}

/**
 * Stable cache key for the final API response. Topic casing/whitespace and
 * list ordering do not create duplicate cache entries, while every option that
 * changes recommendations remains part of the key.
 */
function researchCacheKey(request: ResearchRequest, model: string): string {
  const context = request.context
  const canonical = {
    topic: normalizeCacheText(request.topic),
    level: request.level,
    goal: request.goal,
    goalDetail: normalizeCacheText(request.goalDetail),
    resourcePreference: request.resourcePreference,
    budget: request.budget,
    language: request.language,
    otherLanguage: normalizeCacheText(request.otherLanguage),
    resourceCount: request.resourceCount,
    duration: request.duration,
    additionalInfo: normalizeCacheText(request.additionalInfo),
    mode: request.mode ?? 'initial',
    context: context
      ? {
          completedStages: normalizeCacheList(context.completedStages),
          completedConcepts: normalizeCacheList(context.completedConcepts),
          previousResourceUrls: normalizeCacheList(context.previousResourceUrls),
          previousResourceTitles: normalizeCacheList(context.previousResourceTitles),
          stageNumber: context.stageNumber,
        }
      : null,
    model: normalizeCacheText(model),
  }
  return `research:v8:${JSON.stringify(canonical)}`
}

interface RankedSelection {
  candidate: Candidate
  evaluation: GeminiEvaluation
  cost: Cost
  breakdown: ReturnType<typeof normalizeBreakdown>
  score: number
  levelFit: LevelFit
  modelSelected: boolean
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
    fallback: null,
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
  targetLevel: Level,
  fastChanging: boolean,
): {
  selections: RankedSelection[]
  rejected: string[]
  levelRejected: number
  qualityRejected: number
  budgetRejected: number
} {
  const candidateById = new Map(candidates.map((candidate) => [candidate.id, candidate]))
  const evaluationById = new Map(
    gemini.evaluations.map((evaluation) => [evaluation.id, evaluation]),
  )
  const modelSelected = new Set(gemini.selectedIds.map((id) => id.trim()))
  const selections: RankedSelection[] = []
  const rejected: string[] = []
  let levelRejected = 0
  let qualityRejected = 0
  let budgetRejected = 0

  for (const candidate of candidateById.values()) {
    const evaluation = evaluationById.get(candidate.id)
    if (!evaluation) continue
    // Gemini remains the chooser. The server only verifies that its choices pass
    // independent evidence, level and score gates; it never substitutes a
    // candidate the evaluator rejected. In heuristic fallback mode the server
    // itself produced the ranking while the AI service was busy.
    if (!gemini.heuristic && !modelSelected.has(candidate.id)) continue

    if (!evaluation.languageMatch) {
      rejected.push(
        `"${candidate.title}" was not confirmed to match the requested language.`,
      )
      continue
    }
    if (evaluation.formatMatch === false) {
      rejected.push(
        `"${candidate.title}" did not match the requested format (${request.resourcePreference}).`,
      )
      continue
    }

    const cost = resolveCost(candidate, evaluation.cost)
    // In heuristic fallback mode, pricing is not evaluated by AI. An unknown
    // price is shown as "Cost not confirmed" rather than silently hidden, so
    // the fallback still returns real candidates for a free-only brief.
    const unconfirmedFreeFallback =
      gemini.heuristic && request.budget === 'free' && cost === 'unknown'
    if (!allowedByBudget(request, cost) && !unconfirmedFreeFallback) {
      budgetRejected += 1
      rejected.push(
        `A candidate was excluded because it could not be confirmed as free for your free-only budget (${candidate.domain}).`,
      )
      continue
    }

    if (request.resourcePreference === 'videos' && candidate.source !== 'youtube') continue
    if (request.resourcePreference === 'documentation' && candidate.format === 'video') continue

    const fit = gemini.heuristic
      ? 'unknown'
      : levelFitFor(targetLevel, evaluation.difficulty)
    if (!gemini.heuristic && !isLevelCompatible(targetLevel, evaluation.difficulty)) {
      levelRejected += 1
      rejected.push(
        `"${candidate.title}" was assessed as ${evaluation.difficulty} difficulty rather than the target level (${targetLevel}).`,
      )
      continue
    }

    if (candidate.source === 'youtube') {
      const officialChannel = candidate.channelCredibility === 'official'

      if (candidate.durationMinutes === null || candidate.durationMinutes < 3) {
        qualityRejected += 1
        rejected.push(`"${candidate.title}" was too short to be a learning resource.`)
        continue
      }
      if (candidate.viewCount === null || candidate.viewCount <= 0) {
        qualityRejected += 1
        rejected.push(`"${candidate.title}" had no verifiable view statistics.`)
        continue
      }
      if (
        candidate.viewCount >= 1000 &&
        candidate.likeCount === 0 &&
        candidate.commentCount === 0 &&
        !officialChannel
      ) {
        qualityRejected += 1
        rejected.push(`"${candidate.title}" showed no credible audience engagement.`)
        continue
      }
    }

    const rawBreakdown = normalizeBreakdown({
      goalAndLevel: evaluation.relevance,
      credibility: evaluation.credibility,
      coverage: evaluation.coverage,
      freshness: evaluation.freshness,
      preferenceMatch: evaluation.preference,
      evidence: evaluation.evidence,
    })

    const caps: Partial<Record<ScoreKey, number>> = {
      freshness: freshnessCapFor(fastChanging, candidate.publishedDate),
    }

    if (candidate.source === 'youtube') {
      caps.credibility = credibilityCapForChannel(
        candidate.channelCredibility ?? 'unknown',
      )
      // Missing real statistics weaken the evidence criterion; they are never
      // replaced with guessed numbers.
      if (
        candidate.likeCount === null ||
        candidate.commentCount === null ||
        candidate.viewCount === null ||
        candidate.durationMinutes === null
      ) {
        caps.evidence = 0.25
      }
    }

    const breakdown = capBreakdown(rawBreakdown, caps)
    const score = computeScore(breakdown)

    const failedGates: string[] = []
    if (evaluation.relevance < MIN_RELEVANCE) {
      failedGates.push(
        `relevance ${evaluation.relevance.toFixed(1)}/3 is below the ${MIN_RELEVANCE} minimum`,
      )
    }
    if (evaluation.evidence < MIN_EVIDENCE) {
      failedGates.push(
        `evidence ${evaluation.evidence.toFixed(1)}/1 is below the ${MIN_EVIDENCE} minimum`,
      )
    }
    if (score < MIN_MATCH_SCORE) {
      failedGates.push(
        `match score ${score.toFixed(1)}/10 is below the ${MIN_MATCH_SCORE}/10 floor`,
      )
    }
    if (failedGates.length > 0) {
      qualityRejected += 1
      rejected.push(`"${candidate.title}" was excluded: ${failedGates.join('; ')}.`)
      continue
    }

    selections.push({
      candidate,
      evaluation,
      cost,
      breakdown,
      score,
      levelFit: fit,
      modelSelected: modelSelected.has(candidate.id),
    })
  }

  selections.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (Number(b.modelSelected) !== Number(a.modelSelected)) {
      return Number(b.modelSelected) - Number(a.modelSelected)
    }
    if (b.evaluation.relevance !== a.evaluation.relevance) {
      return b.evaluation.relevance - a.evaluation.relevance
    }
    return b.candidate.discoveryScore - a.candidate.discoveryScore
  })

  const picked: RankedSelection[] = []
  const usedKeys = new Set<string>()

  for (const selection of selections) {
    if (picked.length >= request.resourceCount) break
    const key =
      selection.candidate.source === 'youtube'
        ? `channel:${selection.candidate.author.toLowerCase()}`
        : `domain:${selection.candidate.domain}`
    if (usedKeys.has(key)) continue
    usedKeys.add(key)
    picked.push(selection)
  }

  // A mixed brief should show a real mix when both providers produced a
  // qualifying resource. The replaced item still passed every quality gate.
  if (request.resourcePreference === 'mixed' && picked.length >= 2) {
    const hasVideo = picked.some((selection) => selection.candidate.source === 'youtube')
    if (!hasVideo) {
      const bestVideo = selections.find(
        (selection) =>
          selection.candidate.source === 'youtube' && !picked.includes(selection),
      )
      if (bestVideo) picked[picked.length - 1] = bestVideo
    }
  }

  return { selections: picked, rejected, levelRejected, qualityRejected, budgetRejected }
}

function mapResources(selections: RankedSelection[], linkResults: Map<string, LinkCheckResult>): Resource[] {
  return selections
    .filter((selection) => isSafePublicUrl(selection.candidate.url))
    .map((selection, index) => {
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
      likeCount: candidate.likeCount,
      commentCount: candidate.commentCount,
      channelSubscribers: candidate.channelSubscribers,
      channelVideoCount: candidate.channelVideoCount,
      channelCredibility: candidate.channelCredibility,
      engagementRate: candidate.engagementRate,
      difficulty: evaluation.difficulty,
      levelFit: selection.levelFit,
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

    // Best link must point at a real selected resource id. Invalid or invented
    // ids are dropped rather than guessed.
    const bestLinkId =
      stage.bestLinkId && validIds.has(stage.bestLinkId.trim())
        ? stage.bestLinkId.trim()
        : null
    const resourceIds = bestLinkId ? [bestLinkId] : []
    stages.push({
      id: `stage-${stages.length + 1}`,
      order: stages.length + 1,
      name,
      goal: stage.goal.trim(),
      whyItMatters: stage.whyItMatters.trim(),
      concepts: stage.concepts.map((concept) => concept.trim()).filter(Boolean),
      bestLinkId,
      resourceIds,
      practice: stage.practice.trim(),
      miniProject: stage.miniProject.trim(),
      progressCriteria: stage.progressCriteria.map((item) => item.trim()).filter(Boolean),
      estimatedTime: stage.estimatedTime?.trim() || null,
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
  let youtubeQuotaPaused = false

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

    let discovery: YouTubeDiscovery
    try {
      discovery = await searchYouTubeQueries(
        plan.youtube,
        youtubeKey,
        deadline,
        plan.relevanceLanguage,
      )
    } catch (error) {
      if (canDegrade && tavilyKey) {
        providerWarnings.push(
          'Video search did not respond, so this result uses web search only. Consider retrying for videos.',
        )
        return
      }
      if (error instanceof AppError) throw error
      throw new AppError({
        code: 'video_unavailable',
        status: 502,
        message: 'The video search service returned no usable response. Please try again.',
        service: 'youtube',
        logDetail: 'YouTube discovery failed unexpectedly',
      })
    }

    queryCount += discovery.searchCalls
    providerWarnings.push(...discovery.warnings)
    if (discovery.quotaPaused) youtubeQuotaPaused = true

    const seen = new Set<string>()
    for (const result of discovery.results) {
      if (seen.has(result.videoId)) continue
      seen.add(result.videoId)
      const candidate = videoResultToCandidate(result)
      if (candidate) candidates.push(candidate)
    }

    if (!discovery.quotaPaused) {
      servicesUsed.push('YouTube Data API')
      if (discovery.results.length === 0) {
        providerWarnings.push(
          'YouTube returned no videos that passed the duration, traction and engagement gates for this brief.',
        )
      }
    }
  }

  // Both providers run in parallel to stay inside the request budget.
  await Promise.all([tavilyTask(), youtubeTask()])

  // When YouTube quota is exhausted on a videos-only request, run one web
  // fallback search so the learner still gets real non-video resources instead
  // of a full-page error. Mixed requests already ran their web search above.
  if (youtubeQuotaPaused && plan.tavily.length === 0 && tavilyKey) {
    const fallbackQuery = `${request.topic} learning guide`.replace(/\s+/g, ' ').trim()
    try {
      const results = await searchTavily(fallbackQuery, tavilyKey, deadline)
      queryCount += 1
      const seen = new Set(candidates.map((candidate) => candidate.url.toLowerCase()))
      for (const result of results) {
        const key = result.url.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const candidate = webResultToCandidate(result)
        if (candidate) candidates.push(candidate)
      }
      if (results.length > 0) servicesUsed.push('Tavily Search')
      if (candidates.length === 0) {
        providerWarnings.push(
          'The web fallback also returned no usable pages while video search was paused.',
        )
      }
    } catch {
      providerWarnings.push(
        'Live video search is paused and the web fallback did not respond either. Please try again later.',
      )
    }
  }

  return { candidates, servicesUsed, queryCount, providerWarnings, youtubeQuotaPaused }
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

  const cacheKey = researchCacheKey(request, model)
  const cached = await cacheGetJson<ResearchResponse>(cacheKey)
  if (cached) {
    return { response: cached, cached: true }
  }

  const deadline = Date.now() + REQUEST_BUDGET_MS
  const discovery = await discover(env, request, plan, deadline)

  // If YouTube quota pauses a videos-only request, evaluate the web fallback as
  // a mixed brief so real non-video pages are not rejected by the format gate.
  // The original request is still returned to the client and the warning explains
  // why the results are not videos.
  const evaluationRequest: ResearchRequest =
    discovery.youtubeQuotaPaused && request.resourcePreference === 'videos'
      ? { ...request, resourcePreference: 'mixed' }
      : request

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

  const ranked = filterAndRankCandidates(discovery.candidates, { request: evaluationRequest })
  // Final pre-AI hygiene: remove duplicates and low-signal entries, then keep
  // the strongest candidates so the prompt and expected JSON stay compact.
  const pruned = pruneCandidatesForEvaluation(ranked, evaluationRequest).slice(0, MAX_AI_CANDIDATES)
  discovery.candidates = pruned

  if (pruned.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      'Search found real pages and videos, but none matched your format, language or previous-stage exclusions closely enough. LearnScout did not lower its standards to fill the list.',
      [
        'Candidates were removed because they were duplicates, previously recommended, in an incompatible format, in a different language, too low-signal, or not plausibly relevant.',
      ],
      false,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  // Check reachability before spending AI tokens, and reuse these results for
  // the final cards. Clearly dead links (404/410/451) are dropped here.
  const linkResults = await verifyResourceLinks(
    pruned.map((candidate) => candidate.url),
    deadline,
  )
  const filtered = pruned.filter(
    (candidate) => linkResults.get(candidate.url)?.status !== 'unavailable',
  )
  discovery.candidates = filtered

  if (filtered.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      'Real search results were found, but every candidate link failed the automated reachability check. LearnScout did not replace them with invented links.',
      ['All candidate links returned a dead-page status (404, 410 or 451) during the pre-check.'],
      false,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  const gemini = await evaluateWithGemini({
    apiKey: geminiKey,
    model,
    request: evaluationRequest,
    candidates: filtered,
    stageNumber: plan.nextLevel
      ? request.mode === 'next-stage'
        ? (request.context?.stageNumber ?? 2)
        : 1
      : 1,
    freshnessMode: plan.fastChanging ? 'fast-changing' : 'stable',
    languageName: plan.languageName,
    targetLevel: plan.nextLevel,
    deadline,
  })

  const { selections, rejected } = selectResources(
    evaluationRequest,
    filtered,
    gemini,
    plan.nextLevel,
    plan.fastChanging,
  )

  if (selections.length === 0) {
    const response = emptyResponse(
      request,
      plan,
      discovery,
      gemini.heuristic
        ? 'AI evaluation was unavailable and the heuristic fallback could not find a candidate that met every hard constraint of your brief.'
        : 'Real candidates were found and evaluated, but none met every hard constraint of your brief. LearnScout returned no recommendation rather than a weak one.',
      [
        ...gemini.warnings,
        ...rejected.slice(0, 3),
        'Hard constraints include language, format, budget and previous-stage exclusions.',
      ],
      !gemini.heuristic,
    )
    await cachePutJson(cacheKey, response, EMPTY_CACHE_TTL_SECONDS)
    return { response, cached: false }
  }

  const resources = mapResources(selections, linkResults)
  const roadmap = mapRoadmap(gemini.roadmap, selections)

  const summary = baseSummary(request, plan, discovery, !gemini.heuristic)
  summary.selectedCount = resources.length
  if (gemini.heuristic) summary.fallback = 'heuristic'

  const notes: string[] = [
    freshnessNote(plan.fastChanging),
    `${filtered.length} real candidate${filtered.length === 1 ? '' : 's'} were reviewed; ${resources.length} met every hard constraint.`,
  ]
  if (discovery.youtubeQuotaPaused && request.resourcePreference === 'videos') {
    notes.push(
      'Live video search was temporarily paused, so the videos-only preference was relaxed for this request and the best matching web guides were kept instead of returning no results.',
    )
  }
  if (gemini.heuristic) {
    notes.push(
      'Heuristic fallback: all configured AI models were unavailable or busy, so scores are based on topic relevance and source signals only — not full AI evaluation.',
    )
  }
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

  await cachePutJson(
    cacheKey,
    response,
    discovery.youtubeQuotaPaused
      ? QUOTA_FALLBACK_CACHE_TTL_SECONDS
      : gemini.heuristic
        ? HEURISTIC_CACHE_TTL_SECONDS
        : CACHE_TTL_SECONDS,
  )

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
      heuristicFallback: Boolean(gemini.heuristic),
    }),
  )

  return { response, cached: false }
}
