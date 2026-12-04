import type {
  ChannelCredibility,
  Difficulty,
  Level,
  LevelFit,
  LinkStatus,
  ScoreBreakdown,
  ScoreKey,
} from '../../src/types'

/** Server-side copy of the published scoring maxima. */
export const SCORE_MAX: Record<ScoreKey, number> = {
  goalAndLevel: 3,
  credibility: 2,
  coverage: 2,
  freshness: 1,
  preferenceMatch: 1,
  evidence: 1,
}

const LEVEL_ORDER: Difficulty[] = ['complete-beginner', 'beginner', 'intermediate', 'advanced']

/**
 * Strict level gate used after Gemini has assessed a candidate. A beginner who
 * asks for "Beginner" may still use a genuinely from-zero course, but every
 * other level must match exactly. Unknown difficulty is not accepted as proof.
 */
export function levelFitFor(requested: Level, assessed: Difficulty): LevelFit {
  if (assessed === 'unknown') return 'unknown'
  const requestedIndex = LEVEL_ORDER.indexOf(requested)
  const assessedIndex = LEVEL_ORDER.indexOf(assessed)
  if (requestedIndex === -1 || assessedIndex === -1) return 'unknown'

  if (requested === 'beginner' && assessed === 'complete-beginner') return 'within-level'
  if (requestedIndex === assessedIndex) return 'within-level'
  return assessedIndex < requestedIndex ? 'too-easy' : 'too-advanced'
}

export function isLevelCompatible(requested: Level, assessed: Difficulty): boolean {
  return levelFitFor(requested, assessed) === 'within-level'
}

export function credibilityCapForChannel(credibility: ChannelCredibility): number {
  switch (credibility) {
    case 'official':
      return 2
    case 'established':
      return 1.5
    case 'emerging':
      return 1
    default:
      return 0.5
  }
}

/**
 * Fast-changing topics should not earn full freshness marks for old material.
 * Stable subjects are not penalised for age; Gemini still judges obsolescence.
 */
export function freshnessCapFor(
  fastChanging: boolean,
  publishedDate: string | null,
  now = new Date(),
): number {
  if (!fastChanging) return 1
  if (!publishedDate) return 0.5

  const published = new Date(publishedDate)
  if (Number.isNaN(published.getTime())) return 0.5

  const ageYears = (now.getTime() - published.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  if (ageYears > 5) return 0
  if (ageYears > 3) return 0.25
  if (ageYears > 2.5) return 0.5
  return 1
}

export function capBreakdown(
  breakdown: ScoreBreakdown,
  caps: Partial<Record<ScoreKey, number>>,
): ScoreBreakdown {
  const capped: ScoreBreakdown = { ...breakdown }
  for (const key of Object.keys(SCORE_MAX) as ScoreKey[]) {
    const cap = caps[key]
    if (typeof cap === 'number' && Number.isFinite(cap)) {
      capped[key] = Math.min(capped[key], cap)
    }
  }
  return normalizeBreakdown(capped)
}

export function clampCriterion(key: ScoreKey, value: unknown): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : 0
  return Math.min(SCORE_MAX[key], Math.max(0, Math.round(number * 10) / 10))
}

export function normalizeBreakdown(input: Partial<Record<ScoreKey, number>>): ScoreBreakdown {
  return {
    goalAndLevel: clampCriterion('goalAndLevel', input.goalAndLevel),
    credibility: clampCriterion('credibility', input.credibility),
    coverage: clampCriterion('coverage', input.coverage),
    freshness: clampCriterion('freshness', input.freshness),
    preferenceMatch: clampCriterion('preferenceMatch', input.preferenceMatch),
    evidence: clampCriterion('evidence', input.evidence),
  }
}

export function computeScore(input: Partial<Record<ScoreKey, number>>): number {
  const breakdown = normalizeBreakdown(input)
  const total =
    breakdown.goalAndLevel +
    breakdown.credibility +
    breakdown.coverage +
    breakdown.freshness +
    breakdown.preferenceMatch +
    breakdown.evidence
  return Math.min(10, Math.round(total * 10) / 10)
}

/**
 * A link that could not be confirmed at all weakens the "evidence and link
 * quality" criterion. The cap is visible in the returned breakdown, so the
 * frontend's independent recalculation still agrees with the server.
 */
export function hasLinkPenalty(status: LinkStatus): boolean {
  return status !== 'verified'
}
