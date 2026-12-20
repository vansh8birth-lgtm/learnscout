import {
  SCORING_CRITERIA,
  type ApiErrorBody,
  type ResearchRequest,
  type ResearchResponse,
  type SavedResult,
  type StageHistoryEntry,
} from '@/types'

/**
 * Runtime validation for data that crosses a trust boundary: the HTTP response
 * from the research API and anything read back from localStorage/sessionStorage.
 *
 * TypeScript types disappear at runtime, so a malformed or tampered payload
 * would otherwise reach components and crash on calls such as `score.toFixed`
 * or `advantages.map`. These guards reject the whole payload instead.
 */

type UnknownRecord = Record<string, unknown>

export function isPlainObject(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const LEVELS = new Set(['complete-beginner', 'beginner', 'intermediate', 'advanced'])
const GOALS = new Set([
  'understand-fundamentals',
  'learn-skill',
  'build-project',
  'exam-prep',
  'career',
  'other',
])
const PREFERENCES = new Set(['videos', 'documentation', 'articles', 'courses', 'mixed'])
const BUDGETS = new Set(['free', 'paid', 'mixed'])
const LANGUAGES = new Set(['english', 'hindi', 'other'])
const DURATIONS = new Set(['short', 'medium', 'in-depth', 'any'])
const COUNTS = new Set([1, 2, 3])
const MODES = new Set(['initial', 'next-stage'])
const FRESHNESS_MODES = new Set(['fast-changing', 'stable'])
const FORMATS = new Set(['video', 'documentation', 'article', 'course', 'other'])
const COSTS = new Set(['free', 'paid', 'freemium', 'unknown'])
const LINK_STATUSES = new Set(['verified', 'unverified', 'unavailable', 'not-checked'])
const AUTHOR_LABELS = new Set(['Channel', 'Publisher'])
const SOURCES = new Set(['tavily', 'youtube'])
const DIFFICULTIES = new Set([
  'complete-beginner',
  'beginner',
  'intermediate',
  'advanced',
  'unknown',
])
const LEVEL_FITS = new Set(['within-level', 'too-easy', 'too-advanced', 'unknown'])
const CHANNEL_CREDIBILITIES = new Set(['official', 'established', 'emerging', 'unknown'])
const NOTE_KEYS = [
  'goalAndLevel',
  'credibility',
  'coverage',
  'freshness',
  'preferenceMatch',
  'evidence',
] as const

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string')
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value)
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 800) return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

function isNullableHttpUrl(value: unknown): boolean {
  return value === null || isHttpUrl(value)
}

function isEnum(value: unknown, allowed: Set<string>): boolean {
  return typeof value === 'string' && allowed.has(value)
}

function isNextStageContext(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return (
    isStringArray(value.completedStages) &&
    isStringArray(value.completedConcepts) &&
    isStringArray(value.previousResourceUrls) &&
    isStringArray(value.previousResourceTitles) &&
    isFiniteNumber(value.stageNumber)
  )
}

export function isResearchRequest(value: unknown): value is ResearchRequest {
  if (!isPlainObject(value)) return false
  if (!isString(value.topic) || value.topic.trim().length === 0) return false
  if (!isEnum(value.level, LEVELS)) return false
  if (!isEnum(value.goal, GOALS)) return false
  if (!isEnum(value.resourcePreference, PREFERENCES)) return false
  if (!isEnum(value.budget, BUDGETS)) return false
  if (!isEnum(value.language, LANGUAGES)) return false
  if (!isFiniteNumber(value.resourceCount) || !COUNTS.has(value.resourceCount)) return false
  if (!isEnum(value.duration, DURATIONS)) return false

  if (value.goalDetail !== undefined && !isString(value.goalDetail)) return false
  if (value.otherLanguage !== undefined && !isString(value.otherLanguage)) return false
  if (value.additionalInfo !== undefined && !isString(value.additionalInfo)) return false
  if (value.mode !== undefined && !isEnum(value.mode, MODES)) return false
  if (value.context !== undefined && !isNextStageContext(value.context)) return false

  return true
}

function isScoreBreakdown(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return SCORING_CRITERIA.every((criterion) => isFiniteNumber(value[criterion.key]))
}

function isScoreNote(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return NOTE_KEYS.every((key) => value[key] === undefined || isString(value[key]))
}

function isResource(value: unknown): boolean {
  if (!isPlainObject(value)) return false

  return (
    isString(value.id) &&
    isFiniteNumber(value.rank) &&
    isString(value.title) &&
    isHttpUrl(value.url) &&
    isString(value.domain) &&
    isString(value.author) &&
    isEnum(value.authorLabel, AUTHOR_LABELS) &&
    isEnum(value.format, FORMATS) &&
    isString(value.language) &&
    isEnum(value.cost, COSTS) &&
    isNullableString(value.costNote) &&
    isNullableString(value.publishedDate) &&
    isString(value.teaches) &&
    isString(value.whySelected) &&
    isString(value.bestFor) &&
    isStringArray(value.advantages) &&
    isStringArray(value.limitations) &&
    isStringArray(value.prerequisites) &&
    isFiniteNumber(value.score) &&
    isScoreBreakdown(value.breakdown) &&
    (value.scoreNote === undefined || isScoreNote(value.scoreNote)) &&
    isEnum(value.linkStatus, LINK_STATUSES) &&
    isString(value.linkStatusDetail) &&
    isEnum(value.source, SOURCES) &&
    isNullableHttpUrl(value.thumbnailUrl) &&
    isNullableNumber(value.durationMinutes) &&
    isNullableNumber(value.viewCount) &&
    (value.likeCount === undefined || isNullableNumber(value.likeCount)) &&
    (value.commentCount === undefined || isNullableNumber(value.commentCount)) &&
    (value.channelSubscribers === undefined || isNullableNumber(value.channelSubscribers)) &&
    (value.channelVideoCount === undefined || isNullableNumber(value.channelVideoCount)) &&
    (value.engagementRate === undefined || isNullableNumber(value.engagementRate)) &&
    (value.channelCredibility === undefined ||
      value.channelCredibility === null ||
      isEnum(value.channelCredibility, CHANNEL_CREDIBILITIES)) &&
    (value.difficulty === undefined || isEnum(value.difficulty, DIFFICULTIES)) &&
    (value.levelFit === undefined || isEnum(value.levelFit, LEVEL_FITS))
  )
}

function isRoadmapStage(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return (
    isString(value.id) &&
    isFiniteNumber(value.order) &&
    isString(value.name) &&
    isString(value.goal) &&
    isString(value.whyItMatters) &&
    isStringArray(value.concepts) &&
    isNullableString(value.bestLinkId) &&
    isStringArray(value.resourceIds) &&
    isString(value.practice) &&
    isString(value.miniProject) &&
    isStringArray(value.progressCriteria) &&
    isNullableString(value.estimatedTime)
  )
}

function isRoadmap(value: unknown): boolean {
  if (value === null) return true
  if (!isPlainObject(value)) return false
  return (
    isString(value.title) &&
    isString(value.overview) &&
    Array.isArray(value.stages) &&
    value.stages.every(isRoadmapStage) &&
    isNullableString(value.totalEstimatedTime)
  )
}

function isResearchSummary(value: unknown): boolean {
  if (!isPlainObject(value)) return false
  return (
    isString(value.topic) &&
    isFiniteNumber(value.candidateCount) &&
    isFiniteNumber(value.selectedCount) &&
    isFiniteNumber(value.queriesUsed) &&
    isStringArray(value.servicesUsed) &&
    isString(value.generatedAt) &&
    isFiniteNumber(value.stageNumber) &&
    isEnum(value.freshnessMode, FRESHNESS_MODES) &&
    (value.fallback === undefined ||
      value.fallback === null ||
      value.fallback === 'heuristic') &&
    isStringArray(value.notes)
  )
}

export function isResearchResponse(value: unknown): value is ResearchResponse {
  if (!isPlainObject(value)) return false
  return (
    isResearchRequest(value.request) &&
    isResearchSummary(value.summary) &&
    Array.isArray(value.resources) &&
    value.resources.every(isResource) &&
    isRoadmap(value.roadmap) &&
    isNullableString(value.message) &&
    isStringArray(value.warnings)
  )
}

export function isSavedResult(value: unknown): value is SavedResult {
  if (!isPlainObject(value)) return false
  return (
    isString(value.id) &&
    isString(value.savedAt) &&
    isResearchResponse(value.response)
  )
}

export function isStageHistoryEntry(value: unknown): value is StageHistoryEntry {
  if (!isPlainObject(value)) return false
  return (
    isFiniteNumber(value.stageNumber) &&
    isStringArray(value.stageNames) &&
    isStringArray(value.resourceUrls) &&
    isStringArray(value.resourceTitles) &&
    isStringArray(value.concepts)
  )
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!isPlainObject(value)) return false
  if (!isString(value.code) || !isString(value.message)) return false
  if (value.service !== undefined && !isString(value.service)) return false
  if (value.requestId !== undefined && !isString(value.requestId)) return false
  if (value.fields !== undefined) {
    if (!isPlainObject(value.fields)) return false
    if (!Object.values(value.fields).every((field) => typeof field === 'string')) return false
  }
  return true
}
