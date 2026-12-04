import type { Level, ResearchRequest } from '../../src/types'
import { compactText } from './utils'

export interface QueryPlan {
  tavily: string[]
  youtube: string[]
  languageName: string
  relevanceLanguage: string | null
  fastChanging: boolean
  nextLevel: Level
}

const LEVEL_ORDER: Level[] = ['complete-beginner', 'beginner', 'intermediate', 'advanced']

const LEVEL_PHRASES: Record<Level, string> = {
  'complete-beginner': 'for absolute beginners',
  beginner: 'for beginners',
  intermediate: 'for intermediate learners',
  advanced: 'for advanced learners',
}

const GOAL_PHRASES: Record<ResearchRequest['goal'], string> = {
  'understand-fundamentals': 'fundamentals explained',
  'learn-skill': 'practical skills tutorial',
  'build-project': 'project-based tutorial',
  'exam-prep': 'exam preparation',
  career: 'career-focused training',
  other: 'learning guide',
}

const FORMAT_WORDS: Record<ResearchRequest['resourcePreference'], string> = {
  videos: 'video course',
  documentation: 'official documentation',
  articles: 'articles and guides',
  courses: 'online course',
  mixed: 'courses tutorials and documentation',
}

const LEVEL_SEARCH_FOCUS: Record<Level, string> = {
  'complete-beginner': 'absolute beginner',
  beginner: 'beginner',
  intermediate: 'intermediate',
  advanced: 'advanced',
}

const FAST_CHANGING_KEYWORDS = [
  'ai',
  'a.i.',
  'artificial intelligence',
  'machine learning',
  'deep learning',
  'neural',
  'llm',
  'large language model',
  'gpt',
  'chatgpt',
  'gemini',
  'claude',
  'prompt engineering',
  'ai agent',
  'agentic',
  'langchain',
  'llamaindex',
  'rag',
  'transformer',
  'diffusion',
  'pytorch',
  'tensorflow',
  'hugging face',
  'react',
  'next.js',
  'nextjs',
  'vue',
  'angular',
  'svelte',
  'typescript',
  'javascript',
  'node.js',
  'nodejs',
  'tailwind',
  'django',
  'flask',
  'fastapi',
  'rust',
  'golang',
  'kubernetes',
  'docker',
  'cloudflare',
  'aws',
  'azure',
  'google cloud',
  'devops',
  'ci/cd',
  'api design',
  'web development',
  'app development',
  'cybersecurity',
]

const STABLE_KEYWORDS = [
  'mathematics',
  'maths',
  'math',
  'calculus',
  'algebra',
  'geometry',
  'trigonometry',
  'statistics',
  'probability',
  'physics',
  'chemistry',
  'biology',
  'accounting',
  'economics',
  'history',
  'philosophy',
  'english grammar',
]

/**
 * Decides whether to favour up-to-date material. This is a transparent heuristic:
 * a keyword match makes a topic "fast-changing", but Gemini is still instructed
 * not to treat a publication date as a quality score on its own.
 */
export function isFastChangingTopic(topic: string): boolean {
  const normalized = topic.toLowerCase().trim()
  if (!normalized) return false

  if (
    normalized.includes('python') &&
    !/django|flask|fastapi|pandas|numpy|pytorch/.test(normalized)
  ) {
    return false
  }

  if (STABLE_KEYWORDS.some((keyword) => normalized.includes(keyword))) {
    return false
  }

  return FAST_CHANGING_KEYWORDS.some((keyword) => {
    if (keyword.length <= 2) {
      return new RegExp(`(^|[^a-z])${keyword.replace('.', '\\.')}([^a-z]|$)`, 'i').test(normalized)
    }
    return normalized.includes(keyword)
  })
}

export function levelForStage(baseLevel: Level, stageNumber: number): Level {
  const startIndex = Math.max(0, LEVEL_ORDER.indexOf(baseLevel))
  const steps = Math.max(0, stageNumber - 1)
  const index = Math.min(LEVEL_ORDER.length - 1, startIndex + steps)
  return LEVEL_ORDER[index] ?? baseLevel
}

export function levelPhrase(level: Level, isLaterStage = false): string {
  if (isLaterStage && level === 'advanced') {
    return 'for advanced learners seeking deeper specialisation'
  }
  return LEVEL_PHRASES[level]
}

export function requestedLanguage(input: ResearchRequest): {
  name: string
  suffix: string
  relevance: string | null
} {
  if (input.language === 'hindi') {
    return { name: 'Hindi', suffix: ' in Hindi', relevance: 'hi' }
  }
  if (input.language === 'other') {
    const name = compactText(input.otherLanguage, 60) || 'the requested language'
    return { name, suffix: ` in ${name}`, relevance: null }
  }
  return { name: 'English', suffix: '', relevance: 'en' }
}

function goalPhrase(input: ResearchRequest): string {
  if (input.goal === 'other') {
    return compactText(input.goalDetail, 80) || GOAL_PHRASES.other
  }
  return GOAL_PHRASES[input.goal]
}

function add(list: string[], query: string): void {
  const cleaned = query.replace(/\s+/g, ' ').trim().slice(0, 120)
  if (cleaned.length > 8 && !list.includes(cleaned) && list.length < 8) {
    list.push(cleaned)
  }
}

/**
 * Builds focused, format-aware queries. Search engines receive only the topic
 * and preferences — never the user's additional free text verbatim.
 *
 * Tavily gets three intent-driven web queries (official docs, courses/articles,
 * or a balanced mix). YouTube gets three level-specific video queries; the last
 * one is fetched in viewCount order to surface proven popular material rather
 * than only very recent uploads.
 */
export function buildQueryPlan(input: ResearchRequest): QueryPlan {
  const topic = compactText(input.topic, 120)
  const stageNumber = input.mode === 'next-stage' ? input.context?.stageNumber ?? 2 : 1
  const isNextStage = input.mode === 'next-stage' && stageNumber > 1
  const nextLevel = levelForStage(input.level, stageNumber)
  const level = levelPhrase(nextLevel, isNextStage)
  const levelFocus = LEVEL_SEARCH_FOCUS[nextLevel]
  const language = requestedLanguage(input)
  const fastChanging = isFastChangingTopic(topic)
  const year = new Date().getUTCFullYear()
  const formatWord = FORMAT_WORDS[input.resourcePreference]
  const goal = goalPhrase(input)
  const budgetWord = input.budget === 'free' ? 'free ' : ''
  const yearSuffix = fastChanging ? ` ${year}` : ''
  const completedStage = compactText(input.context?.completedStages?.[0], 50)
  const completedConcept = compactText(input.context?.completedConcepts?.[0], 40)
  const topicPart = budgetWord ? `${budgetWord}${topic}` : topic

  const tavily: string[] = []
  const youtube: string[] = []

  if (input.resourcePreference !== 'videos') {
    if (isNextStage) {
      add(tavily, `${topic} ${level} next steps continuation${language.suffix}`)
      add(
        tavily,
        `${topic} ${completedConcept || completedStage || 'fundamentals'} advanced continuation${language.suffix}`,
      )
      add(tavily, `${topic} advanced project-based ${formatWord}${language.suffix}${yearSuffix}`)
    } else if (input.resourcePreference === 'documentation') {
      add(tavily, `${topic} official documentation reference guide ${level}${language.suffix}`)
      add(tavily, `${budgetWord}${topic} handbook complete tutorial ${level}${language.suffix}`)
      add(tavily, `${topic} documentation examples ${goal} ${level}${language.suffix}${yearSuffix}`)
    } else if (input.resourcePreference === 'courses') {
      add(tavily, `${topicPart} best online course ${level}${language.suffix}`)
      add(tavily, `${topic} university open course ${level}${language.suffix}`)
      add(tavily, `${topic} structured curriculum learning path ${level}${language.suffix}${yearSuffix}`)
    } else if (input.resourcePreference === 'articles') {
      add(tavily, `${topicPart} best guides and articles ${level}${language.suffix}`)
      add(tavily, `${topic} ${goal} tutorial ${level}${language.suffix}`)
      add(tavily, `${topic} reputable engineering blog ${level}${language.suffix}${yearSuffix}`)
    } else {
      add(tavily, `${topicPart} best courses tutorials and documentation ${level}${language.suffix}`)
      add(tavily, `${topic} official documentation ${level}${language.suffix}`)
      add(tavily, `${topic} ${goal} ${level}${yearSuffix}${language.suffix}`)
    }

    if (!isNextStage) {
      if (input.duration === 'short') {
        add(tavily, `${topic} short crash course ${level}${language.suffix}`)
      } else if (input.duration === 'in-depth') {
        add(tavily, `${topic} complete in-depth guide ${level}${language.suffix}`)
      }
    }
  }

  if (input.resourcePreference === 'videos' || input.resourcePreference === 'mixed') {
    const videoKind =
      input.duration === 'short'
        ? 'crash course'
        : input.duration === 'in-depth'
          ? 'complete course'
          : 'full course'
    add(
      youtube,
      `${topic} ${level} ${isNextStage ? `advanced ${videoKind}` : videoKind}${language.suffix}`,
    )
    add(youtube, `${topic} ${goal} video tutorial ${level}${language.suffix}`)
    add(
      youtube,
      `${topic} ${nextLevel === 'advanced' ? 'advanced deep dive' : `${levelFocus} project`} tutorial ${level}${language.suffix}`,
    )
  }

  return {
    tavily: tavily.slice(0, 3),
    youtube: youtube.slice(0, 3),
    languageName: language.name,
    relevanceLanguage: language.relevance,
    fastChanging,
    nextLevel,
  }
}

/** Removes next-stage bookkeeping before echoing the request back to the browser. */
export function publicRequest(input: ResearchRequest): ResearchRequest {
  return {
    topic: input.topic,
    level: input.level,
    goal: input.goal,
    ...(input.goalDetail ? { goalDetail: input.goalDetail } : {}),
    resourcePreference: input.resourcePreference,
    budget: input.budget,
    language: input.language,
    ...(input.otherLanguage ? { otherLanguage: input.otherLanguage } : {}),
    resourceCount: input.resourceCount,
    duration: input.duration,
    ...(input.additionalInfo ? { additionalInfo: input.additionalInfo } : {}),
  }
}
