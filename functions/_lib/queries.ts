import type { Level, ResearchRequest } from '../../src/types'
import { compactText } from './utils'

export interface QueryPlan {
  tavily: string[]
  youtube: string[]
  languageName: string
  relevanceLanguage: string | null
  fastChanging: boolean
  /** True for academic/theory subjects, which use educational rather than software queries. */
  academic: boolean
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
 * Academic/theory subjects need different search language from software topics.
 * These terms are deliberately limited to school and university disciplines:
 * applied technology keywords stay on the existing software query path.
 */
const ACADEMIC_KEYWORDS = [
  ...STABLE_KEYWORDS,
  'kinematics',
  'mechanics',
  'dynamics',
  'statics',
  'thermodynamics',
  'electromagnetism',
  'optics',
  'waves',
  'quantum',
  'relativity',
  'astronomy',
  'astrophysics',
  'geology',
  'earth science',
  'anatomy',
  'physiology',
  'genetics',
  'microbiology',
  'biochemistry',
  'organic chemistry',
  'inorganic chemistry',
  'physical chemistry',
  'analytical chemistry',
  'linear algebra',
  'discrete mathematics',
  'number theory',
  'topology',
  'real analysis',
  'complex analysis',
  'differential equations',
  'multivariable calculus',
  'precalculus',
  'pre-calculus',
  'literature',
  'linguistics',
  'grammar',
  'psychology',
  'sociology',
  'anthropology',
  'political science',
  'law',
  'medicine',
  'nursing',
  'pharmacology',
  'microeconomics',
  'macroeconomics',
]

const ACADEMIC_GOAL_PHRASES: Record<ResearchRequest['goal'], string> = {
  'understand-fundamentals': 'fundamentals explained with worked examples',
  'learn-skill': 'practice problems and worked examples',
  'build-project': 'problem sets and applied exercises',
  'exam-prep': 'exam preparation and practice problems',
  career: 'university-level lectures and notes',
  other: 'study guide with worked examples',
}

const ACADEMIC_FORMAT_WORDS: Record<ResearchRequest['resourcePreference'], string> = {
  videos: 'video lectures',
  documentation: 'reference notes and textbook chapters',
  articles: 'study guides and explained articles',
  courses: 'lecture courses',
  mixed: 'lectures notes and problem sets',
}

/** Word-boundary match so "math" does not match "aftermath" and "law" not "flaw". */
function mentionsKeyword(text: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text)
}

/**
 * Academic/theory subjects are detected only when no fast-changing technology
 * keyword is present. That keeps AI, ML and software requests on their existing
 * query path while giving physics, maths, chemistry, biology and humanities
 * topics natural educational queries.
 */
export function isAcademicTopic(topic: string): boolean {
  const normalized = topic.toLowerCase().trim()
  if (!normalized) return false

  if (FAST_CHANGING_KEYWORDS.some((keyword) => mentionsKeyword(normalized, keyword))) {
    return false
  }

  return ACADEMIC_KEYWORDS.some((keyword) => mentionsKeyword(normalized, keyword))
}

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

function academicGoalPhrase(input: ResearchRequest): string {
  if (input.goal === 'other') {
    return compactText(input.goalDetail, 80) || ACADEMIC_GOAL_PHRASES.other
  }
  return ACADEMIC_GOAL_PHRASES[input.goal]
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
  const academic = isAcademicTopic(topic)
  const year = new Date().getUTCFullYear()
  const formatWord = FORMAT_WORDS[input.resourcePreference]
  const academicFormatWord = ACADEMIC_FORMAT_WORDS[input.resourcePreference]
  const goal = goalPhrase(input)
  const academicGoal = academicGoalPhrase(input)
  const budgetWord = input.budget === 'free' ? 'free ' : ''
  const yearSuffix = fastChanging ? ` ${year}` : ''
  const completedStage = compactText(input.context?.completedStages?.[0], 50)
  const completedConcept = compactText(input.context?.completedConcepts?.[0], 40)
  const topicPart = budgetWord ? `${budgetWord}${topic}` : topic

  const tavily: string[] = []
  const youtube: string[] = []

  if (input.resourcePreference !== 'videos') {
    if (academic) {
      if (isNextStage) {
        add(tavily, `${topic} ${level} next steps advanced lectures${language.suffix}`)
        add(
          tavily,
          `${topic} ${completedConcept || completedStage || 'fundamentals'} advanced problem sets${language.suffix}`,
        )
        add(tavily, `${topic} advanced ${academicFormatWord}${language.suffix}${yearSuffix}`)
      } else if (input.resourcePreference === 'documentation') {
        add(tavily, `${topic} reference notes textbook chapter ${level}${language.suffix}`)
        add(tavily, `${budgetWord}${topic} lecture notes and worked examples ${level}${language.suffix}`)
        add(tavily, `${topic} textbook explanation and practice problems ${level}${language.suffix}${yearSuffix}`)
      } else if (input.resourcePreference === 'courses') {
        add(tavily, `${topicPart} full lecture course ${level}${language.suffix}`)
        add(tavily, `${topic} university open course syllabus ${level}${language.suffix}`)
        add(tavily, `${topic} structured curriculum learning path ${level}${language.suffix}${yearSuffix}`)
      } else if (input.resourcePreference === 'articles') {
        add(tavily, `${topicPart} explained study guide with worked examples ${level}${language.suffix}`)
        add(tavily, `${topic} ${academicGoal} ${level}${language.suffix}`)
        add(tavily, `${topic} reputable educational reference ${level}${language.suffix}${yearSuffix}`)
      } else {
        add(tavily, `${topicPart} lectures full course and lecture notes ${level}${language.suffix}`)
        add(tavily, `${topic} university lecture notes textbook reference ${level}${language.suffix}`)
        add(tavily, `${topic} ${academicGoal} ${level}${yearSuffix}${language.suffix}`)
      }
    } else if (isNextStage) {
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
        add(
          tavily,
          academic
            ? `${topic} complete in-depth lecture series ${level}${language.suffix}`
            : `${topic} complete in-depth guide ${level}${language.suffix}`,
        )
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
    if (academic) {
      const academicVideoKind =
        input.duration === 'short'
          ? 'crash course'
          : input.duration === 'in-depth'
            ? 'complete lecture series'
            : 'full course'
      const academicLevelWord = nextLevel === 'advanced' ? 'advanced ' : ''
      if (isNextStage) {
        add(youtube, `${topic} advanced ${academicVideoKind}${language.suffix}`)
        add(youtube, `${topic} advanced lecture explained${language.suffix}`)
        add(youtube, `${topic} advanced problems worked examples${language.suffix}`)
      } else {
        add(youtube, `${topic} ${level} ${academicVideoKind}${language.suffix}`)
        add(youtube, `${topic} ${academicLevelWord}lecture explained${language.suffix}`)
        add(youtube, `${topic} ${academicLevelWord}practice problems worked examples${language.suffix}`)
      }
    } else {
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
  }

  return {
    tavily: tavily.slice(0, 3),
    youtube: youtube.slice(0, 3),
    languageName: language.name,
    relevanceLanguage: language.relevance,
    fastChanging,
    academic,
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
