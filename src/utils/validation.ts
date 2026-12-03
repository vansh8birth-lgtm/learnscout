import type { ResearchRequest } from '@/types'

export const TOPIC_MIN = 2
export const TOPIC_MAX = 120
export const DETAIL_MAX = 200
export const ADDITIONAL_MAX = 500
export const LANGUAGE_MAX = 60

export type FormErrors = Partial<Record<string, string>>

const VALID_LEVELS = new Set(['complete-beginner', 'beginner', 'intermediate', 'advanced'])
const VALID_GOALS = new Set([
  'understand-fundamentals',
  'learn-skill',
  'build-project',
  'exam-prep',
  'career',
  'other',
])
const VALID_PREFERENCES = new Set(['videos', 'documentation', 'articles', 'courses', 'mixed'])
const VALID_BUDGETS = new Set(['free', 'paid', 'mixed'])
const VALID_LANGUAGES = new Set(['english', 'hindi', 'other'])
const VALID_DURATIONS = new Set(['short', 'medium', 'in-depth', 'any'])
const VALID_COUNTS = new Set([1, 2, 3])

/** Collapse repeated whitespace and remove control characters. */
export function cleanText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Client-side validation. The server validates exactly the same rules again with Zod —
 * never rely on browser validation alone.
 */
export function validateResearchRequest(input: Partial<ResearchRequest>): FormErrors {
  const errors: FormErrors = {}
  const topic = cleanText(input.topic ?? '')

  if (topic.length < TOPIC_MIN) {
    errors.topic = 'Enter a topic with at least 2 characters.'
  } else if (topic.length > TOPIC_MAX) {
    errors.topic = `Keep the topic under ${TOPIC_MAX} characters.`
  } else if (/^https?:\/\//i.test(topic) || /^www\./i.test(topic)) {
    errors.topic = 'Enter a subject to learn (for example "Python"), not a web address.'
  } else if (!/[\p{L}\p{N}]/u.test(topic)) {
    errors.topic = 'Enter a meaningful subject using letters or numbers.'
  }

  if (!input.level || !VALID_LEVELS.has(input.level)) {
    errors.level = 'Choose your current level.'
  }

  if (!input.goal || !VALID_GOALS.has(input.goal)) {
    errors.goal = 'Choose a learning goal.'
  }

  if (input.goal === 'other' && cleanText(input.goalDetail ?? '').length < 2) {
    errors.goalDetail = 'Describe your goal in a few words.'
  }

  if (!input.resourcePreference || !VALID_PREFERENCES.has(input.resourcePreference)) {
    errors.resourcePreference = 'Choose the resource format you prefer.'
  }

  if (!input.budget || !VALID_BUDGETS.has(input.budget)) {
    errors.budget = 'Choose a budget.'
  }

  if (!input.language || !VALID_LANGUAGES.has(input.language)) {
    errors.language = 'Choose a language.'
  }

  if (input.language === 'other' && cleanText(input.otherLanguage ?? '').length < 2) {
    errors.otherLanguage = 'Type the language you would like to learn in.'
  }

  if (input.resourceCount === undefined || !VALID_COUNTS.has(input.resourceCount)) {
    errors.resourceCount = 'Choose how many resources you want.'
  }

  if (!input.duration || !VALID_DURATIONS.has(input.duration)) {
    errors.duration = 'Choose a duration preference.'
  }

  if ((input.additionalInfo ?? '').length > ADDITIONAL_MAX) {
    errors.additionalInfo = `Keep additional information under ${ADDITIONAL_MAX} characters.`
  }

  if ((input.goalDetail ?? '').length > DETAIL_MAX) {
    errors.goalDetail = `Keep this under ${DETAIL_MAX} characters.`
  }

  if ((input.otherLanguage ?? '').length > LANGUAGE_MAX) {
    errors.otherLanguage = `Keep the language name under ${LANGUAGE_MAX} characters.`
  }

  return errors
}

/** Normalise user input into the exact shape the API expects. */
export function normalizeRequest(input: ResearchRequest): ResearchRequest {
  const topic = cleanText(input.topic)
  const additionalInfo = cleanText(input.additionalInfo ?? '')
  const goalDetail = cleanText(input.goalDetail ?? '')
  const otherLanguage = cleanText(input.otherLanguage ?? '')

  return {
    topic,
    level: input.level,
    goal: input.goal,
    ...(input.goal === 'other' && goalDetail ? { goalDetail } : {}),
    resourcePreference: input.resourcePreference,
    budget: input.budget,
    language: input.language,
    ...(input.language === 'other' && otherLanguage ? { otherLanguage } : {}),
    resourceCount: input.resourceCount,
    duration: input.duration,
    ...(additionalInfo ? { additionalInfo } : {}),
  }
}
