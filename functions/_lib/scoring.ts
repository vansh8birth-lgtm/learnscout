import type { LinkStatus, ScoreBreakdown, ScoreKey } from '../../src/types'

/** Server-side copy of the published scoring maxima. */
export const SCORE_MAX: Record<ScoreKey, number> = {
  goalAndLevel: 3,
  credibility: 2,
  coverage: 2,
  freshness: 1,
  preferenceMatch: 1,
  evidence: 1,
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
