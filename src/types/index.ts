/* ---------------------------------------------------------------------------
   Shared types used by both the React app and the Cloudflare Functions.
   Keeping them in one place prevents the frontend and backend from drifting
   apart as the project grows.
--------------------------------------------------------------------------- */

export type Level = 'complete-beginner' | 'beginner' | 'intermediate' | 'advanced'

export type Goal =
  | 'understand-fundamentals'
  | 'learn-skill'
  | 'build-project'
  | 'exam-prep'
  | 'career'
  | 'other'

export type ResourcePreference = 'videos' | 'documentation' | 'articles' | 'courses' | 'mixed'

export type Budget = 'free' | 'paid' | 'mixed'

export type LanguageChoice = 'english' | 'hindi' | 'other'

export type DurationPreference = 'short' | 'medium' | 'in-depth' | 'any'

export type ResourceFormat = 'video' | 'documentation' | 'article' | 'course' | 'other'

export type Cost = 'free' | 'paid' | 'freemium' | 'unknown'

export type LinkStatus = 'verified' | 'unverified' | 'unavailable' | 'not-checked'

export type ResearchMode = 'initial' | 'next-stage'

export type FreshnessMode = 'fast-changing' | 'stable'

export const SCORING_CRITERIA = [
  {
    key: 'goalAndLevel',
    label: 'Goal and level relevance',
    max: 3,
    description: 'How closely the resource matches your topic, goal and current level.',
  },
  {
    key: 'credibility',
    label: 'Source credibility',
    max: 2,
    description: 'Whether the publisher or creator is a recognised, accountable source.',
  },
  {
    key: 'coverage',
    label: 'Coverage and depth',
    max: 2,
    description: 'How completely and coherently the resource teaches the subject.',
  },
  {
    key: 'freshness',
    label: 'Freshness and maintenance',
    max: 1,
    description: 'Whether the material is current — weighted by how fast the topic changes.',
  },
  {
    key: 'preferenceMatch',
    label: 'Preference match',
    max: 1,
    description: 'Format, language, budget and duration compared with your choices.',
  },
  {
    key: 'evidence',
    label: 'Evidence and link quality',
    max: 1,
    description: 'Whether the recommendation is supported by real, reachable source data.',
  },
] as const

export type ScoreKey = (typeof SCORING_CRITERIA)[number]['key']

export type ScoreBreakdown = Record<ScoreKey, number>

export interface NextStageContext {
  /** Names of roadmap stages the learner has already worked through. */
  completedStages: string[]
  /** Key concepts already covered, used to avoid repeating material. */
  completedConcepts: string[]
  /** Every URL already recommended, so it is never shown twice. */
  previousResourceUrls: string[]
  /** Titles already recommended, used to catch the same resource on a new URL. */
  previousResourceTitles: string[]
  /** 1-based counter: the stage number being generated now. */
  stageNumber: number
}

export interface ResearchRequest {
  topic: string
  level: Level
  goal: Goal
  /** Required when goal is "other". */
  goalDetail?: string
  resourcePreference: ResourcePreference
  budget: Budget
  language: LanguageChoice
  /** Required when language is "other". */
  otherLanguage?: string
  resourceCount: 1 | 2 | 3
  duration: DurationPreference
  additionalInfo?: string
  mode?: ResearchMode
  context?: NextStageContext
}

export interface ScoreNote {
  goalAndLevel?: string
  credibility?: string
  coverage?: string
  freshness?: string
  preferenceMatch?: string
  evidence?: string
}

export interface Resource {
  id: string
  rank: number
  title: string
  url: string
  domain: string
  author: string
  authorLabel: 'Channel' | 'Publisher'
  format: ResourceFormat
  language: string
  cost: Cost
  costNote: string | null
  publishedDate: string | null
  teaches: string
  whySelected: string
  bestFor: string
  advantages: string[]
  limitations: string[]
  prerequisites: string[]
  score: number
  breakdown: ScoreBreakdown
  scoreNote?: ScoreNote
  linkStatus: LinkStatus
  linkStatusDetail: string
  source: 'tavily' | 'youtube'
  thumbnailUrl: string | null
  durationMinutes: number | null
  viewCount: number | null
}

export interface RoadmapStage {
  id: string
  order: number
  name: string
  objective: string
  concepts: string[]
  resourceIds: string[]
  practice: string
  miniProject: string
  progressCriteria: string[]
  estimatedTime: string | null
}

export interface Roadmap {
  title: string
  overview: string
  stages: RoadmapStage[]
  totalEstimatedTime: string | null
}

export interface ResearchSummary {
  topic: string
  candidateCount: number
  selectedCount: number
  queriesUsed: number
  servicesUsed: string[]
  generatedAt: string
  stageNumber: number
  freshnessMode: FreshnessMode
  notes: string[]
}

export interface ResearchResponse {
  request: ResearchRequest
  summary: ResearchSummary
  resources: Resource[]
  roadmap: Roadmap | null
  message: string | null
  warnings: string[]
}

export interface ApiErrorBody {
  code: string
  message: string
  service?: string
  requestId?: string
  fields?: Record<string, string>
}

export interface ApiErrorResponse {
  error: ApiErrorBody
}

export interface StageHistoryEntry {
  stageNumber: number
  stageNames: string[]
  resourceUrls: string[]
  resourceTitles: string[]
  concepts: string[]
}

export interface SavedResult {
  id: string
  savedAt: string
  response: ResearchResponse
}
