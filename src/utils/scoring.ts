import { SCORING_CRITERIA, type ScoreBreakdown, type ScoreKey } from '@/types'

/**
 * Scores are generated on the server from six fixed criteria (3 + 2 + 2 + 1 + 1 + 1 = 10).
 * This module mirrors that formula in the browser so every score can be independently
 * re-checked before it is displayed. If the two ever disagree, the UI shows a warning
 * instead of silently trusting the number.
 */

export const MAX_SCORE = 10

const MAX_BY_KEY: Record<ScoreKey, number> = SCORING_CRITERIA.reduce(
  (accumulator, criterion) => {
    accumulator[criterion.key] = criterion.max
    return accumulator
  },
  {} as Record<ScoreKey, number>,
)

export function clampCriterion(key: ScoreKey, value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(MAX_BY_KEY[key], Math.max(0, Math.round(value * 10) / 10))
}

export function normalizeBreakdown(input: Partial<Record<ScoreKey, number>>): ScoreBreakdown {
  return SCORING_CRITERIA.reduce((accumulator, criterion) => {
    accumulator[criterion.key] = clampCriterion(criterion.key, input[criterion.key] ?? 0)
    return accumulator
  }, {} as ScoreBreakdown)
}

/** Sum of the criteria, rounded to one decimal. Never above 10. */
export function scoreFromBreakdown(input: Partial<Record<ScoreKey, number>>): number {
  const breakdown = normalizeBreakdown(input)
  const total = SCORING_CRITERIA.reduce((sum, criterion) => sum + breakdown[criterion.key], 0)
  return Math.min(MAX_SCORE, Math.round(total * 10) / 10)
}

export function isScoreConsistent(score: number, breakdown: Partial<Record<ScoreKey, number>>): boolean {
  return Math.abs(scoreFromBreakdown(breakdown) - score) < 0.05
}

export interface ScoreBand {
  label: string
  tone: 'strong' | 'good' | 'fair' | 'limited'
  color: string
}

/**
 * Qualitative labels stay deliberately modest: a match score is a comparison aid,
 * not proof that a resource is good for every learner.
 */
export function scoreBand(score: number): ScoreBand {
  if (score >= 8.5) return { label: 'Excellent fit', tone: 'strong', color: 'var(--success)' }
  if (score >= 7) return { label: 'Strong fit', tone: 'good', color: 'var(--brand)' }
  if (score >= 5.5) return { label: 'Reasonable fit', tone: 'fair', color: 'var(--warning)' }
  return { label: 'Limited fit', tone: 'limited', color: 'var(--danger)' }
}
