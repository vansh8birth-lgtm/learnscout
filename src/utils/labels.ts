import type {
  Budget,
  Cost,
  Difficulty,
  DurationPreference,
  Goal,
  LanguageChoice,
  Level,
  LevelFit,
  LinkStatus,
  ResourceFormat,
  ResourcePreference,
} from '@/types'

export const LEVEL_LABELS: Record<Level, string> = {
  'complete-beginner': 'Complete beginner',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export const DIFFICULTY_LABELS: Record<Exclude<Difficulty, 'unknown'>, string> = {
  'complete-beginner': 'Starts from zero',
  beginner: 'Beginner level',
  intermediate: 'Intermediate level',
  advanced: 'Advanced level',
}

export const LEVEL_FIT_LABELS: Record<LevelFit, string> = {
  'within-level': 'Matches your level',
  'too-easy': 'Easier than your level',
  'too-advanced': 'More advanced than your level',
  unknown: 'Level not confirmed',
}

export const GOAL_LABELS: Record<Goal, string> = {
  'understand-fundamentals': 'Understand fundamentals',
  'learn-skill': 'Learn a specific skill',
  'build-project': 'Build a practical project',
  'exam-prep': 'Prepare for an examination',
  career: 'Career development',
  other: 'Something else',
}

export const FORMAT_LABELS: Record<ResourcePreference, string> = {
  videos: 'Videos',
  documentation: 'Documentation',
  articles: 'Articles',
  courses: 'Online courses',
  mixed: 'Mixed formats',
}

export const BUDGET_LABELS: Record<Budget, string> = {
  free: 'Completely free',
  paid: 'Paid is okay',
  mixed: 'Free and paid mix',
}

export const LANGUAGE_LABELS: Record<LanguageChoice, string> = {
  english: 'English',
  hindi: 'Hindi',
  other: 'Other language',
}

export const DURATION_LABELS: Record<DurationPreference, string> = {
  short: 'Short',
  medium: 'Medium',
  'in-depth': 'In-depth',
  any: 'No preference',
}

export const COST_LABELS: Record<Cost, string> = {
  free: 'Free',
  paid: 'Paid',
  freemium: 'Free tier / paid',
  unknown: 'Cost not confirmed',
}

export const LINK_STATUS_LABELS: Record<LinkStatus, string> = {
  verified: 'Link checked',
  unverified: 'Not automatically verified',
  unavailable: 'Link may be unavailable',
  'not-checked': 'Link not checked',
}

export const FORMAT_DISPLAY: Record<ResourceFormat, string> = {
  video: 'Video',
  documentation: 'Documentation',
  article: 'Article',
  course: 'Course',
  other: 'Resource',
}

export function languageLabel(language: LanguageChoice, otherLanguage?: string): string {
  if (language === 'other') return otherLanguage?.trim() || 'Other language'
  return LANGUAGE_LABELS[language]
}
