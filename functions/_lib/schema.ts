import { z } from 'zod'
import type { ResearchRequest } from '../../src/types'

const levelEnum = z.enum(['complete-beginner', 'beginner', 'intermediate', 'advanced'], {
  error: 'Choose one of the available levels.',
})
const goalEnum = z.enum(
  ['understand-fundamentals', 'learn-skill', 'build-project', 'exam-prep', 'career', 'other'],
  { error: 'Choose one of the available goals.' },
)
const preferenceEnum = z.enum(['videos', 'documentation', 'articles', 'courses', 'mixed'], {
  error: 'Choose one of the available resource formats.',
})
const budgetEnum = z.enum(['free', 'paid', 'mixed'], { error: 'Choose one of the available budgets.' })
const languageEnum = z.enum(['english', 'hindi', 'other'], {
  error: 'Choose one of the available languages.',
})
const durationEnum = z.enum(['short', 'medium', 'in-depth', 'any'], {
  error: 'Choose one of the available durations.',
})

const contextSchema = z.object({
  completedStages: z.array(z.string().max(180)).max(12).default([]),
  completedConcepts: z.array(z.string().max(120)).max(80).default([]),
  previousResourceUrls: z.array(z.string().max(800)).max(40).default([]),
  previousResourceTitles: z.array(z.string().max(220)).max(40).default([]),
  stageNumber: z.number().int().min(1).max(8),
})

/**
 * Server-side mirror of the browser validation rules. The browser checks the
 * form for a good user experience; this schema is the actual security boundary.
 */
export const researchRequestSchema = z
  .object({
    topic: z
      .string()
      .trim()
      .min(2, 'Enter a topic with at least 2 characters.')
      .max(120, 'Keep the topic under 120 characters.')
      .refine((value) => !/^https?:\/\//i.test(value) && !/^www\./i.test(value), {
        message: 'Enter a subject to learn, not a web address.',
      })
      .refine((value) => /[\p{L}\p{N}]/u.test(value), {
        message: 'Enter a meaningful subject using letters or numbers.',
      }),
    level: levelEnum,
    goal: goalEnum,
    goalDetail: z.string().max(200).optional(),
    resourcePreference: preferenceEnum,
    budget: budgetEnum,
    language: languageEnum,
    otherLanguage: z.string().max(60).optional(),
    resourceCount: z.union([z.literal(1), z.literal(2), z.literal(3)], {
      error: 'Choose 1, 2 or 3 resources.',
    }),
    duration: durationEnum,
    additionalInfo: z.string().max(500).optional(),
    mode: z.enum(['initial', 'next-stage']).optional(),
    context: contextSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.goal === 'other' && !value.goalDetail?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['goalDetail'],
        message: 'Describe your goal in a few words.',
      })
    }
    if (value.language === 'other' && !value.otherLanguage?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['otherLanguage'],
        message: 'Type the language you would like to learn in.',
      })
    }
    if (value.mode === 'next-stage' && !value.context) {
      ctx.addIssue({
        code: 'custom',
        path: ['context'],
        message: 'Next-stage requests need context from the previous stage.',
      })
    }
  })

export type ValidatedResearchRequest = z.infer<typeof researchRequestSchema> & ResearchRequest

export interface ValidationFailure {
  message: string
  fields: Record<string, string>
}

export function collectFieldErrors(error: z.ZodError): ValidationFailure {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : 'request'
    if (!fields[key]) fields[key] = issue.message
  }

  const first = error.issues[0]
  return {
    message: first?.message ?? 'Some details of your request were not valid.',
    fields,
  }
}
