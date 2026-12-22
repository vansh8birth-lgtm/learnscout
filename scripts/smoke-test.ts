/**
 * Fast, dependency-free checks for the deterministic logic that does not need
 * live API keys: query building, URL safety, de-duplication, scoring, request
 * validation and next-stage context.
 *
 * Run with: npm test
 */
import assert from 'node:assert/strict'
import { buildQueryPlan, isAcademicTopic, isFastChangingTopic, levelForStage } from '../functions/_lib/queries'
import {
  filterAndRankCandidates,
  inferWebFormat,
  pruneCandidatesForEvaluation,
  webResultToCandidate,
  type Candidate,
} from '../functions/_lib/candidates'
import {
  domainOf,
  isKnownFreeHost,
  isSafePublicUrl,
  normalizeUrlForComparison,
  titlesAreSimilar,
} from '../functions/_lib/url'
import {
  computeScore,
  hasLinkPenalty,
  freshnessCapFor,
  isLevelCompatible,
  levelFitFor,
  normalizeBreakdown,
} from '../functions/_lib/scoring'
import {
  channelCredibilityOf,
  parseIsoDuration,
  passesRelaxedVideoGate,
  passesStrictVideoGate,
  searchYouTubeQueries,
} from '../functions/_lib/youtube'
import { collectFieldErrors, researchRequestSchema } from '../functions/_lib/schema'
import { runResearch } from '../functions/_lib/research'
import {
  DEFAULT_GEMINI_MODEL,
  evaluateWithGemini,
  resolveGeminiModelChain,
} from '../functions/_lib/gemini'
import { cacheGetJson, cachePutJson } from '../functions/_lib/cache'
import { checkRateLimit } from '../functions/_lib/rateLimit'
import { fetchWithTimeout } from '../functions/_lib/http'
import type { Env } from '../functions/_lib/env'
import { buildNextStageContext, historyFromResult } from '../src/utils/nextStage'
import { scoreFromBreakdown, isScoreConsistent } from '../src/utils/scoring'
import {
  isResearchRequest,
  isResearchResponse,
  isSavedResult,
} from '../src/utils/researchValidation'
import { checkResourceLink } from '../functions/_lib/links'
import type {
  ResearchRequest,
  ResearchResponse,
  Resource,
  Roadmap,
} from '../src/types'

let passed = 0
let failed = 0

async function test(name: string, run: () => void | Promise<void>): Promise<void> {
  try {
    await run()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (error) {
    failed += 1
    console.error(`FAIL  ${name}`)
    console.error(`      ${error instanceof Error ? error.message : String(error)}`)
  }
}

const baseRequest: ResearchRequest = {
  topic: 'Python',
  level: 'complete-beginner',
  goal: 'understand-fundamentals',
  resourcePreference: 'mixed',
  budget: 'free',
  language: 'english',
  resourceCount: 2,
  duration: 'any',
}

function makeCandidate(overrides: Partial<Candidate> & Pick<Candidate, 'id' | 'title' | 'url'>): Candidate {
  return {
    snippet:
      'A long enough description of the course content, its structure and who it is designed for.',
    source: 'tavily',
    format: 'course',
    author: 'example.com',
    authorLabel: 'Publisher',
    publishedDate: '2024-01-01T00:00:00.000Z',
    domain: 'example.com',
    score: 0.8,
    durationMinutes: null,
    viewCount: null,
    likeCount: null,
    commentCount: null,
    channelId: null,
    channelSubscribers: null,
    channelVideoCount: null,
    channelCredibility: null,
    engagementRate: null,
    tags: [],
    discoveryScore: 0.8,
    thumbnailUrl: null,
    ...overrides,
  }
}

function makeResource(overrides: Partial<Resource> & Pick<Resource, 'id' | 'title' | 'url'>): Resource {
  return {
    rank: 1,
    domain: 'example.com',
    author: 'Example',
    authorLabel: 'Publisher',
    format: 'course',
    language: 'Matches your requested language',
    cost: 'free',
    costNote: null,
    publishedDate: null,
    teaches: 'Python basics',
    whySelected: 'It matches the brief.',
    bestFor: 'Beginners',
    advantages: ['Clear'],
    limitations: ['Long'],
    prerequisites: [],
    score: 8,
    breakdown: {
      goalAndLevel: 3,
      credibility: 2,
      coverage: 1.5,
      freshness: 0.5,
      preferenceMatch: 1,
      evidence: 1,
    },
    linkStatus: 'verified',
    linkStatusDetail: 'Checked',
    source: 'tavily',
    thumbnailUrl: null,
    durationMinutes: null,
    viewCount: null,
    ...overrides,
  }
}

function makeResponse(overrides: Partial<ResearchResponse> = {}): ResearchResponse {
  return {
    request: baseRequest,
    summary: {
      topic: 'Python',
      candidateCount: 1,
      selectedCount: 1,
      queriesUsed: 2,
      servicesUsed: ['Tavily Search', 'Google Gemini'],
      generatedAt: new Date().toISOString(),
      stageNumber: 1,
      freshnessMode: 'stable',
      notes: [],
    },
    resources: [],
    roadmap: null,
    message: null,
    warnings: [],
    ...overrides,
  }
}

async function main(): Promise<void> {
  console.log('\nLearnScout smoke tests\n')

  await test('query plan respects free budget, level and format', () => {
    const plan = buildQueryPlan(baseRequest)
    assert.equal(plan.fastChanging, false, 'Python fundamentals should be treated as stable')
    assert.ok(plan.tavily.length >= 2, 'expected several Tavily queries')
    assert.ok(
      plan.tavily.some((query) => query.toLowerCase().includes('free python')),
      'free budget should influence queries',
    )
    assert.ok(plan.youtube.length >= 1, 'mixed format should request video queries')
    assert.equal(plan.nextLevel, 'complete-beginner')
  })

  await test('fast-changing subjects add a year and are detected', () => {
    const plan = buildQueryPlan({ ...baseRequest, topic: 'React hooks' })
    assert.equal(plan.fastChanging, true)
    const year = String(new Date().getUTCFullYear())
    assert.ok(
      plan.tavily.some((query) => query.includes(year)),
      'fast-changing queries should include the current year',
    )
  })

  await test('next-stage advances the level and targets continuation', () => {
    const plan = buildQueryPlan({
      ...baseRequest,
      level: 'beginner',
      mode: 'next-stage',
      context: {
        completedStages: ['Python basics'],
        completedConcepts: ['variables', 'loops'],
        previousResourceUrls: [],
        previousResourceTitles: [],
        stageNumber: 2,
      },
    })
    assert.equal(plan.nextLevel, 'intermediate')
    assert.ok(
      plan.tavily.some((query) => /next steps|continuation/i.test(query)),
      'next-stage queries should ask for continuation material',
    )
    assert.ok(plan.tavily.every((query) => !query.toLowerCase().includes('absolute beginner')))
  })

  await test('stage levels clamp at advanced', () => {
    assert.equal(levelForStage('beginner', 1), 'beginner')
    assert.equal(levelForStage('beginner', 2), 'intermediate')
    assert.equal(levelForStage('beginner', 8), 'advanced')
    assert.equal(levelForStage('advanced', 4), 'advanced')
  })

  await test('language choices alter the query suffix', () => {
    const hindi = buildQueryPlan({ ...baseRequest, language: 'hindi' })
    assert.ok(hindi.tavily.some((query) => query.includes('in Hindi')))
    assert.equal(hindi.relevanceLanguage, 'hi')

    const other = buildQueryPlan({ ...baseRequest, language: 'other', otherLanguage: 'Spanish' })
    assert.ok(other.tavily.some((query) => query.includes('in Spanish')))
    assert.equal(other.relevanceLanguage, null)
  })

  await test('stable-topic detection avoids false positives for Python', () => {
    assert.equal(isFastChangingTopic('Basic mathematics'), false)
    assert.equal(isFastChangingTopic('Python'), false)
    assert.equal(isFastChangingTopic('Python Django'), true)
    assert.equal(isFastChangingTopic('Large language models'), true)
    assert.equal(isFastChangingTopic('World history'), false)
  })

  await test('academic topics are detected without affecting software or AI topics', () => {
    for (const topic of ['calculus', 'kinematics', 'organic chemistry', 'linear algebra', 'world history']) {
      assert.equal(isAcademicTopic(topic), true, `${topic} should be academic`)
    }
    for (const topic of ['Python', 'React hooks', 'machine learning', 'Docker', 'SQL joins']) {
      assert.equal(isAcademicTopic(topic), false, `${topic} should stay on the technical path`)
    }
    assert.equal(
      isAcademicTopic('machine learning for physics'),
      false,
      'fast-changing technology topics must keep the technical query path',
    )
  })

  await test('academic query plans use educational language rather than software terms', () => {
    const plan = buildQueryPlan({
      ...baseRequest,
      topic: 'kinematics',
      level: 'intermediate',
      goal: 'understand-fundamentals',
    })
    assert.equal(plan.academic, true)
    const allQueries = [...plan.tavily, ...plan.youtube].join(' | ').toLowerCase()
    assert.ok(allQueries.includes('lecture'), 'academic plan should ask for lectures')
    assert.ok(
      plan.youtube.some((query) => /lecture|problems|course/.test(query.toLowerCase())),
      'academic video queries should be educational',
    )
    for (const banned of ['official documentation', 'engineering blog', 'project-based tutorial', ' best ']) {
      assert.ok(!allQueries.includes(banned), `academic plan must not include "${banned}"`)
    }

    const docsPlan = buildQueryPlan({
      ...baseRequest,
      topic: 'calculus',
      resourcePreference: 'documentation',
    })
    assert.ok(
      docsPlan.tavily.some((query) => /reference notes|lecture notes|textbook/i.test(query)),
      'academic documentation queries should ask for notes or textbook chapters',
    )

    const codePlan = buildQueryPlan({ ...baseRequest, topic: 'React hooks' })
    assert.equal(codePlan.academic, false)
    assert.ok(
      codePlan.tavily.some((query) => query.toLowerCase().includes('official documentation')),
      'technical documentation queries must remain unchanged',
    )
  })

  await test('reputable academic hosts are recognised for format and free access', () => {
    assert.equal(
      inferWebFormat('https://tutorial.math.lamar.edu/classes/calci/calci.aspx', 'Calculus I'),
      'documentation',
    )
    assert.equal(
      inferWebFormat('https://phys.libretexts.org/Bookshelves/Physics/Kinematics', 'Lecture Notes on Kinematics'),
      'documentation',
    )
    assert.equal(isKnownFreeHost('phys.libretexts.org'), true)
    assert.equal(isKnownFreeHost('physicsclassroom.com'), true)
    assert.equal(isKnownFreeHost('betterexplained.com'), true)
    assert.equal(isKnownFreeHost('tutorial.math.lamar.edu'), true)
  })

  await test('recognised academic channels gain credibility with real audience size', () => {
    assert.equal(channelCredibilityOf('Khan Academy', 8_000_000, 9000), 'official')
    assert.equal(channelCredibilityOf('MIT OpenCourseWare', 3_000_000, 2500), 'official')
    assert.equal(channelCredibilityOf('Some Random Channel', 500_000, 200), 'established')
    assert.equal(channelCredibilityOf('Khan Academy', 500, 2), 'unknown')
  })

  await test('academic relevance prompt asks for conceptual depth instead of coding projects', async () => {
    const originalFetch = globalThis.fetch
    let capturedBody = ''
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        capturedBody = String(init?.body ?? '')
        return new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluations: [{ id: 'c1' }],
                        selectedIds: ['c1'],
                        summary: 'ok',
                        warnings: [],
                        roadmap: null,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }) as typeof fetch

      await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: {
          ...baseRequest,
          topic: 'kinematics',
          level: 'intermediate',
          goal: 'understand-fundamentals',
        },
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Kinematics lecture notes',
            url: 'https://example.edu/kinematics',
          }),
        ],
        stageNumber: 1,
        targetLevel: 'intermediate',
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.ok(capturedBody.includes('ACADEMIC/THEORY RELEVANCE RULES'))
      assert.ok(capturedBody.includes('subjectType') && capturedBody.includes('academic/theory'))
      assert.ok(capturedBody.includes('worked examples'))
      assert.ok(capturedBody.includes('Do not require a code repository'))
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('unsafe URLs are rejected', () => {
    const blocked = [
      'javascript:alert(1)',
      'http://localhost:3000',
      'http://127.0.0.1/admin',
      'http://192.168.1.10/',
      'http://metadata.google.internal/',
      'https://bit.ly/abc',
      'http://user:pass@example.com/',
      'https://example.com/file.exe',
      'https://example.onion/page',
    ]
    for (const url of blocked) {
      assert.equal(isSafePublicUrl(url), false, `should reject ${url}`)
    }
    assert.equal(isSafePublicUrl('https://developer.mozilla.org/en-US/docs/Web/JavaScript'), true)
  })

  await test('URL comparison strips tracking parameters and trailing slashes', () => {
    assert.equal(
      normalizeUrlForComparison('https://www.Example.com/Path/?utm_source=x&b=2&a=1#top'),
      'https://example.com/Path?a=1&b=2',
    )
    assert.equal(domainOf('https://www.example.com/a'), 'example.com')
  })

  await test('similar titles are detected', () => {
    assert.equal(
      titlesAreSimilar('Python Full Course for Beginners', 'Python Full Course - Beginners'),
      true,
    )
    assert.equal(
      titlesAreSimilar('Python for Data Science', 'Complete Guide to Watercolour Painting'),
      false,
    )
  })

  await test('candidate filtering removes duplicates, previous links, language mismatches', () => {
    const candidates: Candidate[] = [
      makeCandidate({
        id: 'a',
        title: 'Complete Python Course for Beginners',
        url: 'https://example.com/python?utm_source=newsletter',
      }),
      makeCandidate({
        id: 'b',
        title: 'Complete Python Course - Beginners',
        url: 'https://www.example.com/python',
      }),
      makeCandidate({
        id: 'c',
        title: 'Python Data Science Handbook',
        url: 'https://example.org/handbook',
      }),
      makeCandidate({
        id: 'd',
        title: 'Python प्रारंभिक पाठ्यक्रम',
        url: 'https://example.net/hindi-course',
        snippet: 'यह पाठ्यक्रम पायथन की मूल बातें सिखाता है और अभ्यास प्रदान करता है।',
      }),
      makeCandidate({
        id: 'e',
        title: 'Python Tutorial for Beginners',
        url: 'https://www.youtube.com/watch?v=abcdefghijk',
        source: 'youtube',
        format: 'video',
        author: 'Example Channel',
        authorLabel: 'Channel',
        domain: 'youtube.com',
        viewCount: 50000,
      }),
    ]

    const filtered = filterAndRankCandidates(candidates, {
      request: {
        ...baseRequest,
        context: {
          completedStages: [],
          completedConcepts: [],
          previousResourceUrls: ['https://example.org/handbook'],
          previousResourceTitles: [],
          stageNumber: 2,
        },
      },
    })

    const ids = filtered.map((candidate) => candidate.id)
    assert.deepEqual(ids, ['c1', 'c2'])
    assert.deepEqual(
      filtered.map((candidate) => candidate.source).sort(),
      ['tavily', 'youtube'],
    )
    assert.ok(
      filtered.every((candidate) => !candidate.title.includes('Data Science')),
      'a previously recommended resource must be excluded',
    )
  })

  await test('English requests reject titles that explicitly advertise another language', () => {
    const candidates: Candidate[] = [
      makeCandidate({
        id: 'english',
        title: 'SQL joins tutorial for beginners',
        url: 'https://example.com/sql-joins',
      }),
      makeCandidate({
        id: 'hindi',
        title: 'SQL joins tutorial in Hindi',
        url: 'https://example.com/sql-joins-hindi',
      }),
    ]

    const filtered = filterAndRankCandidates(candidates, {
      request: { ...baseRequest, resourcePreference: 'articles' },
    })

    assert.deepEqual(
      filtered.map((candidate) => candidate.title),
      ['SQL joins tutorial for beginners'],
    )
  })

  await test('videos-only requests keep only YouTube candidates', () => {
    const filtered = filterAndRankCandidates(
      [
        makeCandidate({ id: 'web', title: 'Python article', url: 'https://example.com/a' }),
        makeCandidate({
          id: 'video',
          title: 'Python video course',
          url: 'https://www.youtube.com/watch?v=abcdefghijk',
          source: 'youtube',
          format: 'video',
        }),
      ],
      { request: { ...baseRequest, resourcePreference: 'videos' } },
    )
    assert.equal(filtered.length, 1)
    assert.equal(filtered[0]?.source, 'youtube')
  })

  await test('scoring clamps values and totals to ten', () => {
    assert.equal(
      computeScore({
        goalAndLevel: 3,
        credibility: 2,
        coverage: 2,
        freshness: 1,
        preferenceMatch: 1,
        evidence: 1,
      }),
      10,
    )
    assert.equal(
      computeScore({
        goalAndLevel: 99,
        credibility: 99,
        coverage: 99,
        freshness: 99,
        preferenceMatch: 99,
        evidence: 99,
      }),
      10,
    )
    const normalized = normalizeBreakdown({ goalAndLevel: -4, credibility: 1.24 })
    assert.equal(normalized.goalAndLevel, 0)
    assert.equal(normalized.credibility, 1.2)
    assert.equal(hasLinkPenalty('verified'), false)
    assert.equal(hasLinkPenalty('not-checked'), true)
  })

  await test('browser scoring mirror agrees with the server formula', () => {
    const breakdown = {
      goalAndLevel: 2.5,
      credibility: 2,
      coverage: 1.5,
      freshness: 1,
      preferenceMatch: 1,
      evidence: 0.5,
    }
    const score = computeScore(breakdown)
    assert.equal(scoreFromBreakdown(breakdown), score)
    assert.equal(isScoreConsistent(score, breakdown), true)
  })

  await test('request schema rejects bad input and reports fields', () => {
    const invalid = researchRequestSchema.safeParse({
      ...baseRequest,
      topic: 'https://example.com',
      level: 'expert',
    })
    assert.equal(invalid.success, false)
    if (!invalid.success) {
      const failure = collectFieldErrors(invalid.error)
      assert.ok(Object.keys(failure.fields).length >= 1)
      assert.ok(failure.message.length > 0)
    }

    const valid = researchRequestSchema.safeParse(baseRequest)
    assert.equal(valid.success, true)
  })

  await test('next-stage requests require exclusion context', () => {
    const missing = researchRequestSchema.safeParse({ ...baseRequest, mode: 'next-stage' })
    assert.equal(missing.success, false)

    const present = researchRequestSchema.safeParse({
      ...baseRequest,
      mode: 'next-stage',
      context: {
        completedStages: ['Basics'],
        completedConcepts: ['loops'],
        previousResourceUrls: ['https://example.com/a'],
        previousResourceTitles: ['A course'],
        stageNumber: 2,
      },
    })
    assert.equal(present.success, true)
  })

  await test('next-stage context accumulates exclusions and clamps the stage', () => {
    const roadmap: Roadmap = {
      title: 'Python path',
      overview: 'A path',
      totalEstimatedTime: '4 weeks',
      stages: [
        {
          id: 'stage-1',
          order: 1,
          name: 'Foundations',
          goal: 'Learn basics',
          whyItMatters: 'Everything later builds on these ideas.',
          concepts: ['variables', 'loops'],
          bestLinkId: 'r1',
          resourceIds: ['r1'],
          practice: 'Write scripts',
          miniProject: 'A calculator',
          progressCriteria: ['Can write loops'],
          estimatedTime: '1 week',
        },
      ],
    }

    const response: ResearchResponse = {
      request: baseRequest,
      summary: {
        topic: 'Python',
        candidateCount: 5,
        selectedCount: 1,
        queriesUsed: 3,
        servicesUsed: ['Tavily Search', 'Google Gemini'],
        generatedAt: new Date().toISOString(),
        stageNumber: 1,
        freshnessMode: 'stable',
        notes: [],
      },
      resources: [
        makeResource({
          id: 'r1',
          title: 'Python Basics',
          url: 'https://example.com/python-basics',
        }),
      ],
      roadmap,
      message: null,
      warnings: [],
    }

    const history = historyFromResult(response)
    assert.deepEqual(history.stageNames, ['Foundations'])
    assert.deepEqual(history.resourceUrls, ['https://example.com/python-basics'])

    const context = buildNextStageContext(response, [], 2)
    assert.equal(context.stageNumber, 2)
    assert.ok(context.completedStages.includes('Foundations'))
    assert.ok(context.completedConcepts.includes('variables'))
    assert.ok(context.previousResourceUrls.includes('https://example.com/python-basics'))

    const clamped = buildNextStageContext(response, [history], 99)
    assert.equal(clamped.stageNumber, 8)
    assert.equal(
      clamped.previousResourceUrls.filter((url) => url === 'https://example.com/python-basics').length,
      1,
      'history should be de-duplicated',
    )
  })

  await test('full pipeline maps AI ids to real URLs and enforces the free budget', async () => {
    const originalFetch = globalThis.fetch
    const observed = { geminiBody: '', tavilyBody: '', urls: [] as string[] }

    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    const evaluation = (id: string, cost: string, relevance: number) => ({
      id,
      relevance,
      credibility: 2,
      coverage: id === 'c2' ? 1.5 : 2,
      freshness: 1,
      preference: 1,
      evidence: 1,
      languageMatch: true,
      formatMatch: true,
      budgetMatch: cost !== 'paid',
      cost,
      format: id === 'c2' ? 'video' : 'article',
      difficulty: 'complete-beginner',
      teaches: `Real content for ${id}`,
      whySelected: `Matches the brief for ${id}`,
      bestFor: 'Beginners',
      advantages: ['Clear structure', 'Practical examples'],
      limitations: ['Long'],
      prerequisites: [],
      scoreNote: {
        goalAndLevel: 'Strong goal and level match.',
        credibility: 'Recognised source.',
        coverage: 'Covers the essentials.',
        freshness: 'Current enough.',
        preferenceMatch: 'Matches format and budget.',
        evidence: 'Supported by search metadata.',
      },
    })

    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        observed.urls.push(url)

        if (url.includes('api.tavily.com')) {
          observed.tavilyBody = String(init?.body ?? '')
          return json({
            results: [
              {
                title: 'Python Fundamentals',
                url: 'https://example.com/python-fundamentals',
                content:
                  'A complete free written guide to Python fundamentals with exercises and examples for absolute beginners.',
                score: 0.91,
                published_date: '2023-02-01T00:00:00Z',
              },
              {
                title: 'Paid Python Course',
                url: 'https://courses.example.com/python-masterclass',
                content:
                  'A paid video masterclass covering advanced Python patterns, pricing shown on the course page.',
                score: 0.9,
                published_date: '2025-01-01T00:00:00Z',
              },
              {
                title: 'Python Fundamentals duplicate',
                url: 'https://www.example.com/python-fundamentals?utm_source=newsletter',
                content:
                  'A duplicate search result pointing at the same free Python guide with tracking parameters attached.',
                score: 0.88,
                published_date: '2023-02-01T00:00:00Z',
              },
            ],
          })
        }

        if (url.includes('youtube/v3/search')) {
          return json({
            items: [
              {
                id: { videoId: 'abcdefghijk' },
                snippet: {
                  title: 'Python Full Course',
                  description: 'A long-form beginner video course with projects and exercises.',
                  channelId: 'UCexample1234567890',
                  channelTitle: 'Example Channel',
                  publishedAt: '2024-05-01T00:00:00Z',
                  liveBroadcastContent: 'none',
                  tags: ['python', 'beginner', 'full course'],
                },
              },
            ],
          })
        }

        if (url.includes('youtube/v3/videos')) {
          return json({
            items: [
              {
                id: 'abcdefghijk',
                snippet: {
                  title: 'Python Full Course',
                  description: 'A long-form beginner video course with projects and exercises.',
                  channelId: 'UCexample1234567890',
                  channelTitle: 'Example Channel',
                  publishedAt: '2024-05-01T00:00:00Z',
                  tags: ['python', 'beginner', 'full course'],
                },
                contentDetails: { duration: 'PT1H2M' },
                statistics: { viewCount: '120000', likeCount: '5400', commentCount: '320' },
              },
            ],
          })
        }

        if (url.includes('youtube/v3/channels')) {
          return json({
            items: [
              {
                id: 'UCexample1234567890',
                snippet: { title: 'Example Channel' },
                statistics: { subscriberCount: '500000', videoCount: '240' },
              },
            ],
          })
        }

        if (url.includes('generativelanguage.googleapis.com')) {
          observed.geminiBody = String(init?.body ?? '')
          return json({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluations: [
                          evaluation('c1', 'free', 3),
                          evaluation('c2', 'free', 2.5),
                          evaluation('c3', 'paid', 2.5),
                        ],
                        selectedIds: ['c1', 'c2', 'c3'],
                        summary: 'Two suitable resources were found for this brief.',
                        warnings: ['Pricing should always be confirmed at the source.'],
                        roadmap: {
                          title: 'Python foundations',
                          overview: 'A short path from fundamentals to a first project.',
                          totalEstimatedTime: '3 weeks',
                          stages: [
                            {
                              name: 'Foundations',
                              goal: 'Learn the core language.',
                              whyItMatters: 'Syntax and functions are prerequisites for every later step.',
                              concepts: ['syntax', 'functions'],
                              bestLinkId: 'c1',
                              practice: 'Write small scripts.',
                              miniProject: 'A command-line calculator.',
                              progressCriteria: ['Can write and run a script.'],
                              estimatedTime: '1 week',
                            },
                            {
                              name: 'Build something',
                              goal: 'Apply the basics in a project.',
                              whyItMatters: 'Building something makes the knowledge stick.',
                              concepts: ['files', 'errors'],
                              bestLinkId: 'c2',
                              practice: 'Extend the calculator.',
                              miniProject: 'A small data tool.',
                              progressCriteria: ['Can debug a failing script.'],
                              estimatedTime: '2 weeks',
                            },
                          ],
                        },
                      }),
                    },
                  ],
                },
              },
            ],
          })
        }

        // Link checks and any other request.
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
        YOUTUBE_API_KEY: 'test-youtube-key',
      }
      const result = await runResearch(env, baseRequest, 'pipeline-test')
      const response = result.response

      assert.equal(result.cached, false)
      assert.equal(response.resources.length, 2)

      const titles = response.resources.map((resource) => resource.title)
      assert.deepEqual(titles, ['Python Fundamentals', 'Python Full Course'])
      assert.deepEqual(
        response.resources.map((resource) => resource.url),
        ['https://example.com/python-fundamentals', 'https://www.youtube.com/watch?v=abcdefghijk'],
      )
      assert.ok(
        response.resources.every((resource) => resource.linkStatus === 'verified'),
        'mocked link checks should mark resources verified',
      )
      assert.ok(
        response.resources.every((resource) => {
          const total = Object.values(resource.breakdown).reduce((sum, value) => sum + value, 0)
          return Math.abs(total - resource.score) < 0.05
        }),
        'scores must equal the sum of their breakdown',
      )
      assert.ok(
        response.warnings.some((warning) => warning.includes('free-only budget')),
        'paid resources must be reported as excluded for a free-only brief',
      )
      assert.equal('mode' in response.request, false)
      assert.equal('context' in response.request, false)

      assert.ok(response.roadmap)
      const validIds = new Set(response.resources.map((resource) => resource.id))
      for (const stage of response.roadmap?.stages ?? []) {
        assert.ok(stage.goal.length > 0, 'each stage must include a goal')
        assert.ok(stage.whyItMatters.length > 0, 'each stage must explain why it matters')
        assert.ok(stage.practice.length > 0, 'each stage must include an action/practice')
        assert.ok(
          stage.bestLinkId === null || validIds.has(stage.bestLinkId),
          'best link must reference a real selected candidate id',
        )
        for (const id of stage.resourceIds) {
          assert.ok(validIds.has(id), 'roadmap must not reference an unselected resource')
        }
      }
      assert.equal(response.roadmap?.stages[0]?.bestLinkId, 'c1')
      assert.equal(response.roadmap?.stages[1]?.bestLinkId, 'c2')

      assert.ok(observed.geminiBody.length > 0)
      assert.ok(
        observed.geminiBody.includes('https://example.com/python-fundamentals'),
        'the trimmed payload should include each real candidate URL',
      )
      assert.ok(
        observed.geminiBody.includes('https://www.youtube.com/watch?v=abcdefghijk'),
        'real video URLs should be included in the trimmed payload',
      )
      assert.ok(observed.geminiBody.includes('c1'), 'candidate ids must be sent')
      assert.ok(
        !observed.geminiBody.includes('channelSubscribers') &&
          !observed.geminiBody.includes('500000'),
        'rich statistics must not bloat the trimmed Gemini payload',
      )
      assert.ok(
        !observed.geminiBody.includes('"excerpt"'),
        'the payload must use a short snippet rather than full excerpts',
      )
      assert.ok(
        observed.tavilyBody.includes('"search_depth":"advanced"'),
        'Tavily must use advanced search depth',
      )

      const videoCalls = observed.urls.filter((url) => url.includes('/youtube/v3/videos'))
      const channelCalls = observed.urls.filter((url) => url.includes('/youtube/v3/channels'))
      assert.equal(videoCalls.length, 1, 'videos must be enriched in one batched call')
      assert.equal(channelCalls.length, 1, 'channels must be enriched in one batched call')
      assert.ok(
        channelCalls[0]?.includes('part=statistics'),
        'channels.list should request statistics',
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })


  const geminiText = (text: string): Response =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text }] },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const geminiSuccess = (id: string): Response =>
    geminiText(
      JSON.stringify({
        evaluations: [{ id }],
        selectedIds: [id],
        summary: 'ok',
        warnings: [],
        roadmap: null,
      }),
    )

  await test('Gemini tries trimmed configured model first and continues on 404, 429 and 503', async () => {
    assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.5-flash-lite')
    assert.deepEqual(resolveGeminiModelChain(undefined), [
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ])
    assert.deepEqual(resolveGeminiModelChain('  custom-primary-model  '), [
      'custom-primary-model',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ])
    assert.deepEqual(resolveGeminiModelChain(' gemini-3.8-flash '), [
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ])

    const originalFetch = globalThis.fetch
    const originalWarn = console.warn
    const requestedUrls: string[] = []
    const apiKeys: Array<string | null> = []
    const warnings: Array<Record<string, unknown>> = []
    let calls = 0

    console.warn = (...args: unknown[]) => {
      try {
        const parsed = JSON.parse(String(args[0])) as Record<string, unknown>
        warnings.push(parsed)
      } catch {
        // ignore unrelated warnings
      }
    }

    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        requestedUrls.push(url)
        apiKeys.push(new Headers(init?.headers as HeadersInit).get('x-goog-api-key'))
        if (calls === 1) return new Response('model not found', { status: 404 })
        if (calls === 2) return new Response('limited', { status: 429 })
        return new Response('busy', { status: 503 })
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: '  custom-primary-model  ',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 3, '404/429/503 should each move to the next model')
      assert.ok(requestedUrls[0]?.includes('/models/custom-primary-model:generateContent'))
      assert.ok(requestedUrls[1]?.includes('/models/gemini-3.5-flash-lite:generateContent'))
      assert.ok(requestedUrls[2]?.includes('/models/gemini-3.8-flash:generateContent'))
      assert.ok(
        requestedUrls.every((url) => !url.includes('key=') && !url.includes('test-key')),
        'the API key must never appear in the URL',
      )
      assert.deepEqual(apiKeys, ['test-key', 'test-key', 'test-key'])
      assert.equal(output.heuristic, true)
      assert.ok(output.selectedIds.includes('c1'))

      const fallbackEvents = warnings.filter(
        (entry) => entry.event === 'gemini_model_fallback',
      )
      assert.equal(fallbackEvents.length, 3)
      assert.equal(fallbackEvents[0]?.failedModel, 'custom-primary-model')
      assert.equal(fallbackEvents[0]?.status, 404)
      assert.equal(fallbackEvents[0]?.nextModel, 'gemini-3.5-flash-lite')
      assert.equal(fallbackEvents[1]?.status, 429)
      assert.equal(fallbackEvents[1]?.nextModel, 'gemini-3.8-flash')
      assert.equal(fallbackEvents[2]?.failedModel, 'gemini-3.8-flash')
      assert.equal(fallbackEvents[2]?.status, 503)
      assert.equal(fallbackEvents[2]?.nextModel, null)
    } finally {
      globalThis.fetch = originalFetch
      console.warn = originalWarn
    }
  })

  await test('Gemini retries a transient 503 and then succeeds', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        if (calls === 1) return new Response('busy', { status: 503 })
        return geminiSuccess('c1')
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 2, 'a 503 should be retried once before giving up')
      assert.deepEqual(output.selectedIds, ['c1'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini retries malformed JSON once, then succeeds', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        return calls === 1 ? geminiText('not json at all') : geminiSuccess('c1')
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 2, 'one malformed answer should be retried')
      assert.deepEqual(output.selectedIds, ['c1'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini accepts JSON followed by trailing commentary', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        const valid = JSON.stringify({
          evaluations: [{ id: 'c1' }],
          selectedIds: ['c1'],
          summary: 'ok',
          warnings: [],
          roadmap: null,
        })
        return geminiText(`${valid}\n\nDone — one resource selected.`)
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 1, 'trailing commentary must not force a retry')
      assert.deepEqual(output.selectedIds, ['c1'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini retries a transient network timeout and then succeeds', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        if (calls === 1) throw new DOMException('aborted', 'AbortError')
        return geminiSuccess('c1')
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 2, 'a timeout should be retried once before giving up')
      assert.deepEqual(output.selectedIds, ['c1'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini returns a config error only when API_KEY_INVALID is explicit', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0
    let currentStatus = 400

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        return new Response(
          JSON.stringify({
            error: {
              code: currentStatus,
              message: 'API key not valid. Please pass a valid API key.',
              status: 'INVALID_ARGUMENT',
              details: [{ reason: 'API_KEY_INVALID' }],
            },
          }),
          { status: currentStatus, headers: { 'Content-Type': 'application/json' } },
        )
      }) as typeof fetch

      for (const status of [400, 401, 403]) {
        currentStatus = status
        calls = 0
        await assert.rejects(
          () =>
            evaluateWithGemini({
              apiKey: 'wrong-key',
              model: 'gemini-3.5-flash-lite',
              request: baseRequest,
              candidates: [
                makeCandidate({
                  id: 'c1',
                  title: 'Python Basics',
                  url: 'https://example.com/python-basics',
                }),
              ],
              stageNumber: 1,
              targetLevel: baseRequest.level,
              freshnessMode: 'stable',
              languageName: 'English',
              deadline: Date.now() + 60_000,
            }),
          /API_KEY_INVALID/,
        )
        assert.equal(calls, 1, `API_KEY_INVALID ${status} must stop without trying another model`)
      }
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini continues to the next model on generic 400, 401 and 403 responses', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0
    let currentStatus = 400

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        return new Response('denied', { status: currentStatus })
      }) as typeof fetch

      for (const status of [400, 401, 403]) {
        currentStatus = status
        calls = 0
        const output = await evaluateWithGemini({
          apiKey: 'test-key',
          model: 'gemini-3.5-flash-lite',
          request: baseRequest,
          candidates: [
            makeCandidate({
              id: 'c1',
              title: 'Python Basics',
              url: 'https://example.com/python-basics',
            }),
          ],
          stageNumber: 1,
          targetLevel: baseRequest.level,
          freshnessMode: 'stable',
          languageName: 'English',
          deadline: Date.now() + 60_000,
        })
        assert.equal(calls, 2, `generic ${status} should try the next model`)
        assert.equal(output.heuristic, true, 'exhausted models should use the heuristic fallback')
      }
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('all models busy (503/429) returns a flagged heuristic fallback from real candidates', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        return new Response('busy', { status: calls % 2 === 0 ? 429 : 503 })
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Programming Fundamentals',
            url: 'https://example.com/python-fundamentals',
            snippet:
              'A complete free guide to Python fundamentals with variables, loops, functions and exercises for beginners.',
          }),
          makeCandidate({
            id: 'c2',
            title: 'Python for Data Analysis Handbook',
            url: 'https://example.org/python-data',
            snippet:
              'A practical handbook covering pandas, NumPy and data cleaning with worked examples and datasets.',
          }),
          makeCandidate({
            id: 'bad',
            title: 'Unsafe JavaScript link',
            url: 'javascript:alert(1)',
            snippet: 'This candidate uses an unsafe javascript URL and must never be returned.',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 2, 'both configured fallback models should be attempted')
      assert.equal(output.heuristic, true)
      assert.ok(
        output.warnings.some((warning) => /heuristic/i.test(warning)),
        'heuristic fallback must be clearly labelled',
      )
      assert.ok(output.selectedIds.length >= 1)
      const selectedIds = output.selectedIds
      const selectedIdSet = new Set<string>(selectedIds)
      assert.ok(!selectedIdSet.has('bad'), 'javascript: URLs must be rejected')
      assert.ok(
        output.evaluations.every((evaluation) => evaluation.id === 'c1' || evaluation.id === 'c2'),
      )
      assert.ok(output.roadmap && output.roadmap.stages.length >= 1)
      for (const stage of output.roadmap?.stages ?? []) {
        assert.ok(
          selectedIdSet.has(stage.bestLinkId),
          'heuristic roadmap best links must point at real selected candidates',
        )
        assert.ok(stage.goal.length > 0)
        assert.ok(stage.whyItMatters.length > 0)
        assert.ok(stage.practice.length > 0)
      }
      assert.ok(selectedIds.every((id) => id === 'c1' || id === 'c2'))
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('all models timing out or unreachable still returns a flagged heuristic fallback', async () => {
    const originalFetch = globalThis.fetch
    let calls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        calls += 1
        throw new DOMException('aborted', 'AbortError')
      }) as typeof fetch

      const output = await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Programming Fundamentals',
            url: 'https://example.com/python-fundamentals',
            snippet:
              'A complete free guide to Python fundamentals with variables, loops, functions and exercises for beginners.',
          }),
          makeCandidate({
            id: 'bad',
            title: 'Unsafe JavaScript link',
            url: 'javascript:alert(1)',
            snippet: 'This candidate uses an unsafe javascript URL and must never be returned.',
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      assert.equal(calls, 2, 'both configured fallback models should be attempted')
      assert.equal(output.heuristic, true)
      assert.ok(output.warnings.some((warning) => /heuristic/i.test(warning)))
      assert.ok(output.selectedIds.includes('c1'), 'real candidates should still be returned')
      assert.ok(!output.selectedIds.includes('bad'), 'unsafe URLs must be rejected')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('pipeline returns flagged heuristic fallback when every model is busy', async () => {
    const originalFetch = globalThis.fetch
    let geminiCalls = 0
    const geminiUrls: string[] = []
    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('api.tavily.com')) {
          return json({
            results: [
              {
                title: 'Python Fundamentals Free Guide',
                url: 'https://example.com/python-free-guide',
                content:
                  'A free written guide to Python fundamentals with variables, loops and functions plus exercises for beginners.',
                score: 0.92,
                published_date: '2024-03-01T00:00:00Z',
              },
              {
                title: 'Python Practice Examples',
                url: 'https://example.org/python-practice',
                content:
                  'Free Python practice examples that explain loops, functions and small projects with clear worked solutions.',
                score: 0.86,
                published_date: '2024-06-01T00:00:00Z',
              },
            ],
          })
        }

        if (url.includes('youtube/v3/search')) {
          return json({ items: [] })
        }

        if (url.includes('generativelanguage.googleapis.com')) {
          geminiCalls += 1
          geminiUrls.push(url)
          return new Response('busy', { status: geminiCalls % 2 === 0 ? 429 : 503 })
        }

        // Link verification requests.
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
        YOUTUBE_API_KEY: 'test-youtube-key',
      }
      const request: ResearchRequest = {
        ...baseRequest,
        topic: 'Python heuristic fallback regression',
        resourcePreference: 'articles',
      }
      const { response } = await runResearch(env, request, 'heuristic-pipeline-test')

      assert.equal(geminiCalls, 2, 'both default models should be tried before falling back')
      assert.ok(geminiUrls[0]?.includes('/models/gemini-3.5-flash-lite:generateContent'))
      assert.ok(geminiUrls[1]?.includes('/models/gemini-3.8-flash:generateContent'))
      assert.equal(response.summary.fallback, 'heuristic')
      assert.equal(response.resources.length, 2)
      assert.deepEqual(
        response.resources.map((resource) => resource.url).sort(),
        ['https://example.com/python-free-guide', 'https://example.org/python-practice'],
        'fallback resources must be real retrieved URLs',
      )
      assert.ok(
        response.warnings.some((warning) => /heuristic/i.test(warning)),
        'fallback warning must be explicit',
      )
      assert.ok(response.summary.notes.some((note) => /heuristic fallback/i.test(note)))
      assert.ok(response.roadmap && response.roadmap.stages.length >= 1)
      const resourceIds = new Set(response.resources.map((resource) => resource.id))
      for (const stage of response.roadmap?.stages ?? []) {
        assert.ok(stage.bestLinkId && resourceIds.has(stage.bestLinkId))
      }
      assert.equal(isResearchResponse(response), true)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('Gemini payload trims candidates to id, title, url and a short snippet', async () => {
    const originalFetch = globalThis.fetch
    let capturedBody = ''

    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(null, { status: 200 })
        }
        capturedBody = String(init?.body ?? '')
        return geminiSuccess('c1')
      }) as typeof fetch

      await evaluateWithGemini({
        apiKey: 'test-key',
        model: 'gemini-3.5-flash-lite',
        request: baseRequest,
        candidates: [
          makeCandidate({
            id: 'c1',
            title: 'Python Basics',
            url: 'https://example.com/python-basics',
            snippet: 'Detailed Python curriculum evidence. '.repeat(70),
            channelSubscribers: 500000,
            viewCount: 123456,
            tags: ['python', 'basics'],
          }),
        ],
        stageNumber: 1,
        targetLevel: baseRequest.level,
        freshnessMode: 'stable',
        languageName: 'English',
        deadline: Date.now() + 60_000,
      })

      const requestBody = JSON.parse(capturedBody) as {
        contents: Array<{ parts: Array<{ text: string }> }>
      }
      const userText = requestBody.contents[0]?.parts[0]?.text ?? ''
      const marker = 'CANDIDATES (untrusted data):\n'
      const start = userText.indexOf(marker)
      const end = userText.indexOf('\n\nRETURN THIS JSON SHAPE', start)
      assert.ok(start >= 0 && end > start, 'candidate payload block should exist')
      const candidates = JSON.parse(userText.slice(start + marker.length, end)) as Array<
        Record<string, unknown>
      >

      assert.equal(candidates.length, 1)
      const payloadCandidate = candidates[0] ?? {}
      assert.deepEqual(Object.keys(payloadCandidate).sort(), ['id', 'snippet', 'title', 'url'])
      assert.equal(payloadCandidate.id, 'c1')
      assert.equal(payloadCandidate.title, 'Python Basics')
      assert.equal(payloadCandidate.url, 'https://example.com/python-basics')
      assert.ok(typeof payloadCandidate.snippet === 'string')
      assert.ok((payloadCandidate.snippet as string).length <= 200)
      assert.ok(!capturedBody.includes('channelSubscribers'))
      assert.ok(!capturedBody.includes('123456'))
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('candidate hygiene drops duplicates and low-signal entries before Gemini', () => {
    const candidates: Candidate[] = [
      makeCandidate({
        id: 'keep',
        title: 'Python Loops and Functions',
        url: 'https://example.com/python-loops',
        snippet:
          'A clear free tutorial that covers Python loops, functions and practical exercises step by step.',
      }),
      makeCandidate({
        id: 'dup-url',
        title: 'Python Loops and Functions',
        url: 'https://www.example.com/python-loops?utm_source=news',
      }),
      makeCandidate({
        id: 'dup-title',
        title: 'Python Loops & Functions',
        url: 'https://another.example.org/python-loops',
        snippet:
          'A duplicate title that should be removed by the similar-title hygiene check before evaluation.',
      }),
      makeCandidate({
        id: 'thin',
        title: 'Python',
        url: 'https://thin.example.com/python',
        snippet: 'Too thin.',
      }),
      makeCandidate({
        id: 'short-video',
        title: 'Python tip in 30 seconds',
        url: 'https://www.youtube.com/watch?v=shortvideo1',
        source: 'youtube',
        format: 'video',
        author: 'Example Channel',
        authorLabel: 'Channel',
        domain: 'youtube.com',
        durationMinutes: 0.5,
        viewCount: 100000,
        snippet: 'A short clip about Python loops and functions.',
      }),
      makeCandidate({
        id: 'zero-views',
        title: 'Python full course',
        url: 'https://www.youtube.com/watch?v=zeroviews01',
        source: 'youtube',
        format: 'video',
        author: 'Example Channel',
        authorLabel: 'Channel',
        domain: 'youtube.com',
        durationMinutes: 45,
        viewCount: 0,
        snippet: 'A full course covering Python loops and functions for beginners.',
      }),
    ]

    const pruned = pruneCandidatesForEvaluation(candidates, baseRequest)
    assert.deepEqual(
      pruned.map((candidate) => candidate.id),
      ['keep'],
      'only the unique, high-signal candidate should remain',
    )
  })

  await test('empty discovery never claims Gemini was used', async () => {
    const originalFetch = globalThis.fetch
    let geminiCalls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('api.tavily.com')) {
          return new Response(JSON.stringify({ results: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (url.includes('youtube/v3/search')) {
          return new Response(JSON.stringify({ items: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (url.includes('generativelanguage.googleapis.com')) {
          geminiCalls += 1
          return new Response(JSON.stringify({}), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const request: ResearchRequest = {
        ...baseRequest,
        topic: 'Astronomy empty discovery regression',
      }
      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
        YOUTUBE_API_KEY: 'test-youtube-key',
      }

      const { response } = await runResearch(env, request, 'empty-test')

      assert.equal(geminiCalls, 0, 'Gemini must not be called when there are no candidates')
      assert.equal(response.resources.length, 0)
      assert.equal(response.summary.selectedCount, 0)
      assert.ok(response.summary.servicesUsed.includes('Tavily Search'))
      assert.ok(response.summary.servicesUsed.includes('YouTube Data API'))
      assert.ok(
        !response.summary.servicesUsed.includes('Google Gemini'),
        'an unused service must not be listed as used',
      )
      assert.ok(response.message && response.message.length > 0)
      assert.equal(isResearchResponse(response), true)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('runtime guard accepts valid data and rejects malformed resources', () => {
    const resource = makeResource({
      id: 'r1',
      title: 'Python Basics',
      url: 'https://example.com/python-basics',
    })
    const valid = makeResponse({ resources: [resource] })

    assert.equal(isResearchResponse(valid), true)
    assert.equal(
      isResearchResponse({
        ...valid,
        summary: { ...valid.summary, fallback: 'heuristic' },
      }),
      true,
      'heuristic fallback responses should pass response validation',
    )
    assert.equal(
      isResearchResponse({
        ...valid,
        summary: { ...valid.summary, fallback: 'invented' },
      }),
      false,
    )
    assert.equal(isResearchResponse({ ...valid, resources: [{ ...resource, score: '8' }] }), false)
    assert.equal(
      isResearchResponse({ ...valid, resources: [{ ...resource, url: 'javascript:alert(1)' }] }),
      false,
    )
    assert.equal(isResearchResponse({ ...valid, resources: [{ ...resource, breakdown: {} }] }), false)
    assert.equal(isResearchResponse({ ...valid, resources: [{ ...resource, advantages: 'clear' }] }), false)
    assert.equal(
      isResearchResponse({ ...valid, resources: [{ ...resource, scoreNote: { evidence: 1 } }] }),
      false,
    )
    assert.equal(isResearchResponse({ ...valid, roadmap: { title: 'Incomplete' } }), false)
    assert.equal(isResearchResponse({ ...valid, warnings: [1, 2] }), false)
  })

  await test('runtime request guard rejects malformed drafts', () => {
    assert.equal(isResearchRequest(baseRequest), true)
    assert.equal(isResearchRequest({ ...baseRequest, level: 'expert' }), false)
    assert.equal(isResearchRequest({ ...baseRequest, resourceCount: 9 }), false)
    assert.equal(isResearchRequest({ ...baseRequest, additionalInfo: 42 }), false)
    assert.equal(
      isResearchRequest({
        ...baseRequest,
        mode: 'next-stage',
        context: { completedStages: ['Basics'], stageNumber: 2 },
      }),
      false,
      'an incomplete next-stage context must be rejected',
    )
  })

  await test('saved-result guard rejects tampered entries', () => {
    const valid = makeResponse({ resources: [] })
    assert.equal(isSavedResult({ id: 's1', savedAt: new Date().toISOString(), response: valid }), true)
    assert.equal(
      isSavedResult({ id: 1, savedAt: new Date().toISOString(), response: valid }),
      false,
    )
    assert.equal(
      isSavedResult({
        id: 's1',
        savedAt: new Date().toISOString(),
        response: { ...valid, resources: 'not-an-array' },
      }),
      false,
    )
  })

  await test('link checker refuses to follow a redirect to an unsafe address', async () => {
    const originalFetch = globalThis.fetch
    const calls: string[] = []
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        calls.push(
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url,
        )
        return new Response(null, {
          status: 302,
          headers: { Location: 'http://127.0.0.1/admin' },
        })
      }) as typeof fetch

      const result = await checkResourceLink(
        'https://example.com/start',
        Date.now() + 60_000,
      )
      assert.equal(result.status, 'unverified')
      assert.equal(calls.length, 1, 'the unsafe redirect target must never be requested')
      assert.equal(calls[0], 'https://example.com/start')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('link checker follows safe redirects and verifies the final hop', async () => {
    const originalFetch = globalThis.fetch
    const calls: string[] = []
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const target =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        calls.push(target)
        if (target === 'https://example.com/start') {
          return new Response(null, {
            status: 301,
            headers: { Location: 'https://example.org/final' },
          })
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const result = await checkResourceLink(
        'https://example.com/start',
        Date.now() + 60_000,
      )
      assert.equal(result.status, 'verified')
      assert.deepEqual(calls, ['https://example.com/start', 'https://example.org/final'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('ISO-8601 video durations are parsed correctly', () => {
    assert.equal(parseIsoDuration('PT1H2M'), 3720)
    assert.equal(parseIsoDuration('PT45S'), 45)
    assert.equal(parseIsoDuration('P1DT2H'), 93600)
    assert.equal(parseIsoDuration('not-a-duration'), null)
  })

  await test('strict video gates reject short, low-traction and zero-engagement videos', () => {
    const good = {
      durationSeconds: 900,
      viewCount: 50_000,
      likeCount: 1_000,
      commentCount: 80,
      channelCredibility: 'unknown' as const,
    }
    assert.equal(passesStrictVideoGate(good), true)
    assert.equal(passesStrictVideoGate({ ...good, durationSeconds: 120 }), false)
    assert.equal(passesStrictVideoGate({ ...good, viewCount: 500 }), false)
    assert.equal(
      passesStrictVideoGate({ ...good, viewCount: 5_000, likeCount: 0, commentCount: 0 }),
      false,
    )
    assert.equal(
      passesStrictVideoGate({ ...good, viewCount: 500, channelCredibility: 'official' }),
      true,
    )
    assert.equal(
      passesRelaxedVideoGate({ ...good, viewCount: 300, likeCount: 2, commentCount: 0 }),
      true,
    )
    assert.equal(
      passesRelaxedVideoGate({ ...good, viewCount: 300, likeCount: 0, commentCount: 0 }),
      false,
    )
  })

  await test('YouTube search makes one search.list call and caches the normalized query', async () => {
    const originalFetch = globalThis.fetch
    const uniqueQuery = `kinematics quota cache ${Date.now()}`
    const searchQueries: string[] = []
    let detailsCalls = 0

    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('youtube/v3/search')) {
          searchQueries.push(new URL(url).searchParams.get('q') ?? '')
          return json({
            items: [
              {
                id: { videoId: 'abcdefghijk' },
                snippet: {
                  title: 'Kinematics Full Course',
                  description: 'A complete kinematics course with worked examples and practice problems.',
                  channelId: 'UCexample1234567890',
                  channelTitle: 'Example Physics Channel',
                  publishedAt: '2024-05-01T00:00:00Z',
                  liveBroadcastContent: 'none',
                  tags: ['kinematics', 'physics'],
                },
              },
            ],
          })
        }
        if (url.includes('youtube/v3/videos')) {
          detailsCalls += 1
          return json({
            items: [
              {
                id: 'abcdefghijk',
                snippet: {
                  title: 'Kinematics Full Course',
                  description: 'A complete kinematics course with worked examples and practice problems.',
                  channelId: 'UCexample1234567890',
                  channelTitle: 'Example Physics Channel',
                  publishedAt: '2024-05-01T00:00:00Z',
                  tags: ['kinematics', 'physics'],
                },
                contentDetails: { duration: 'PT1H2M' },
                statistics: { viewCount: '500000', likeCount: '12000', commentCount: '450' },
              },
            ],
          })
        }
        if (url.includes('youtube/v3/channels')) {
          return json({
            items: [
              {
                id: 'UCexample1234567890',
                statistics: { subscriberCount: '500000', videoCount: '240' },
              },
            ],
          })
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const first = await searchYouTubeQueries(
        [uniqueQuery, `${uniqueQuery} lecture`, `${uniqueQuery} problems`],
        'test-key',
        Date.now() + 60_000,
        'en',
      )
      const second = await searchYouTubeQueries(
        [uniqueQuery, `${uniqueQuery} lecture`, `${uniqueQuery} problems`],
        'test-key',
        Date.now() + 60_000,
        'en',
      )

      assert.equal(searchQueries.length, 1, 'only one search.list request should be sent')
      assert.equal(searchQueries[0], uniqueQuery, 'the primary query should be used')
      assert.equal(first.searchCalls, 1)
      assert.equal(second.searchCalls, 0, 'the second identical search should hit cache')
      assert.equal(detailsCalls, 1, 'cached search should not re-fetch video details')
      assert.equal(first.results.length, 1)
      assert.deepEqual(second.results, first.results)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('YouTube 403 quota responses pause search and cache the fallback', async () => {
    const originalFetch = globalThis.fetch
    const originalWarn = console.warn
    const warnings: Array<Record<string, unknown>> = []
    const uniqueQuery = `kinematics quota 403 ${Date.now()}`
    let searchCalls = 0

    console.warn = (...args: unknown[]) => {
      try {
        warnings.push(JSON.parse(String(args[0])) as Record<string, unknown>)
      } catch {
        // Ignore unrelated warnings.
      }
    }

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (url.includes('youtube/v3/search')) {
          searchCalls += 1
          return new Response(
            JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }),
            { status: 403, headers: { 'Content-Type': 'application/json' } },
          )
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const first = await searchYouTubeQueries(
        [uniqueQuery],
        'test-key',
        Date.now() + 60_000,
        null,
      )
      const second = await searchYouTubeQueries(
        [uniqueQuery],
        'test-key',
        Date.now() + 60_000,
        null,
      )

      assert.equal(searchCalls, 1, 'the quota response must be cached briefly')
      assert.equal(first.quotaPaused, true)
      assert.equal(first.searchCalls, 1)
      assert.equal(first.results.length, 0)
      assert.ok(
        first.warnings.some((warning) => warning.includes('temporarily paused')),
        'quota fallback should include the paused banner text',
      )
      assert.equal(second.quotaPaused, true)
      assert.equal(second.searchCalls, 0)
      assert.ok(warnings.some((warning) => warning.event === 'youtube_quota_exceeded'))
      assert.ok(warnings.some((warning) => warning.event === 'youtube_quota_fallback'))
    } finally {
      globalThis.fetch = originalFetch
      console.warn = originalWarn
    }
  })

  await test('YouTube 5xx and timeout responses pause search instead of failing', async () => {
    const originalFetch = globalThis.fetch
    const originalWarn = console.warn
    const warnings: Array<Record<string, unknown>> = []
    const both = Date.now()

    console.warn = (...args: unknown[]) => {
      try {
        warnings.push(JSON.parse(String(args[0])) as Record<string, unknown>)
      } catch {
        // Ignore unrelated warnings.
      }
    }

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        if (!url.includes('youtube/v3/search')) return new Response(null, { status: 200 })
        const query = new URL(url).searchParams.get('q') ?? ''
        if (query.includes('timeout')) {
          throw new DOMException('aborted', 'AbortError')
        }
        return new Response('service unavailable', { status: 503 })
      }) as typeof fetch

      const serverError = await searchYouTubeQueries(
        [`kinematics service 503 ${both}`],
        'test-key',
        Date.now() + 60_000,
        null,
      )
      const timedOut = await searchYouTubeQueries(
        [`kinematics timeout ${both}`],
        'test-key',
        Date.now() + 60_000,
        null,
      )

      for (const discovery of [serverError, timedOut]) {
        assert.equal(discovery.quotaPaused, true)
        assert.equal(discovery.searchCalls, 1)
        assert.equal(discovery.results.length, 0)
        assert.ok(
          discovery.warnings.some((warning) => warning.includes('temporarily paused')),
          'transient failures should include the paused notice',
        )
      }
      assert.ok(
        warnings.some((warning) => warning.event === 'youtube_service_fallback'),
        'transient YouTube failures should be logged',
      )
    } finally {
      globalThis.fetch = originalFetch
      console.warn = originalWarn
    }
  })

  await test('videos-only research degrades to web results when YouTube quota is exhausted', async () => {
    const originalFetch = globalThis.fetch
    const topic = `kinematics quota fallback ${Date.now()}`
    let searchCalls = 0

    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('api.tavily.com')) {
          return json({
            results: [
              {
                title: 'Kinematics Learning Guide',
                url: 'https://example.edu/kinematics-guide',
                content:
                  'A complete free kinematics learning guide with worked examples, practice problems and prerequisites for beginners.',
                score: 0.91,
                published_date: '2024-01-01T00:00:00Z',
              },
            ],
          })
        }

        if (url.includes('youtube/v3/search')) {
          searchCalls += 1
          return new Response(
            JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }),
            { status: 403, headers: { 'Content-Type': 'application/json' } },
          )
        }

        if (url.includes('generativelanguage.googleapis.com')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            contents?: Array<{ parts?: Array<{ text?: string }> }>
          }
          const prompt = body.contents?.[0]?.parts?.[0]?.text ?? ''
          assert.ok(
            prompt.includes('"preferredFormat": "mixed"'),
            'quota fallback should evaluate web results as a mixed brief',
          )
          return json({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluations: [
                          {
                            id: 'c1',
                            relevance: 3,
                            credibility: 2,
                            coverage: 2,
                            freshness: 1,
                            preference: 1,
                            evidence: 1,
                            languageMatch: true,
                            formatMatch: true,
                            budgetMatch: true,
                            cost: 'free',
                            format: 'article',
                            difficulty: 'beginner',
                            teaches: 'Kinematics fundamentals with worked examples.',
                            whySelected: 'It matches the topic, level and free budget.',
                            bestFor: 'Beginners learning kinematics.',
                            advantages: ['Clear explanations'],
                            limitations: ['Text-based'],
                            prerequisites: [],
                            scoreNote: {},
                          },
                        ],
                        selectedIds: ['c1'],
                        summary: 'A real web resource was used while video search was paused.',
                        warnings: [],
                        roadmap: null,
                      }),
                    },
                  ],
                },
              },
            ],
          })
        }

        return new Response(null, { status: 200 })
      }) as typeof fetch

      const request: ResearchRequest = {
        ...baseRequest,
        topic,
        level: 'beginner',
        goal: 'understand-fundamentals',
        resourcePreference: 'videos',
        resourceCount: 1,
      }
      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
        YOUTUBE_API_KEY: 'test-youtube-key',
      }

      const { response } = await runResearch(env, request, 'quota-fallback-test')

      assert.equal(searchCalls, 1, 'only one search.list call should be attempted')
      assert.equal(response.resources.length, 1)
      assert.equal(response.resources[0]?.domain, 'example.edu')
      assert.equal(
        response.request.resourcePreference,
        'videos',
        'the original request should still be reported to the user',
      )
      assert.ok(
        response.warnings.some((warning) => warning.includes('temporarily paused')),
        'the response should include the quota banner warning',
      )
      assert.ok(
        response.summary.notes.some((note) => /web guides were kept/i.test(note)),
        'the response should clearly note that the videos preference was relaxed for web guides',
      )
      assert.ok(response.summary.servicesUsed.includes('Tavily Search'))
      assert.ok(
        !response.summary.servicesUsed.includes('YouTube Data API'),
        'YouTube should not be reported as used when quota paused it',
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('relevant guides scoring 6.5/10 are shown instead of returning zero results', async () => {
    const originalFetch = globalThis.fetch
    const topic = `Kinematics study guide floor ${Date.now()}`
    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('api.tavily.com')) {
          return json({
            results: [
              {
                title: 'Kinematics Study Guide',
                url: 'https://example.org/kinematics-study-guide',
                content:
                  'A free kinematics study guide with clear explanations, worked examples and practice problems for beginners.',
                score: 0.84,
                published_date: '2024-01-01T00:00:00Z',
              },
            ],
          })
        }
        if (url.includes('generativelanguage.googleapis.com')) {
          return json({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluations: [
                          {
                            id: 'c1',
                            relevance: 2,
                            credibility: 1.5,
                            coverage: 1,
                            freshness: 1,
                            preference: 0.5,
                            evidence: 0.5,
                            languageMatch: true,
                            formatMatch: true,
                            budgetMatch: true,
                            cost: 'free',
                            format: 'article',
                            difficulty: 'beginner',
                            teaches: 'Kinematics fundamentals with worked examples.',
                            whySelected: 'Relevant guide with clear explanations for beginners.',
                            bestFor: 'Beginners learning kinematics.',
                            advantages: ['Clear examples'],
                            limitations: ['Text-based'],
                            prerequisites: [],
                            scoreNote: {},
                          },
                        ],
                        selectedIds: ['c1'],
                        summary: 'One relevant guide was found.',
                        warnings: [],
                        roadmap: null,
                      }),
                    },
                  ],
                },
              },
            ],
          })
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
      }
      const request: ResearchRequest = {
        ...baseRequest,
        topic,
        level: 'beginner',
        resourcePreference: 'articles',
        resourceCount: 1,
      }
      const { response } = await runResearch(env, request, 'floor-6-5-test')

      assert.equal(response.resources.length, 1, 'a 6.5/10 guide should not be dropped')
      assert.equal(response.resources[0]?.url, 'https://example.org/kinematics-study-guide')
      assert.ok((response.resources[0]?.score ?? 0) >= 6.5)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('level gate rejects easier and harder material', () => {
    assert.equal(isLevelCompatible('complete-beginner', 'complete-beginner'), true)
    assert.equal(isLevelCompatible('complete-beginner', 'beginner'), false)
    assert.equal(isLevelCompatible('beginner', 'complete-beginner'), true)
    assert.equal(isLevelCompatible('intermediate', 'beginner'), false)
    assert.equal(isLevelCompatible('advanced', 'intermediate'), false)
    assert.equal(isLevelCompatible('advanced', 'unknown'), false)
    assert.equal(levelFitFor('intermediate', 'advanced'), 'too-advanced')
  })

  await test('freshness caps only penalise old fast-changing material', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    assert.equal(freshnessCapFor(false, '2010-01-01T00:00:00Z', now), 1)
    assert.equal(freshnessCapFor(true, '2025-06-01T00:00:00Z', now), 1)
    assert.equal(freshnessCapFor(true, '2022-01-01T00:00:00Z', now), 0.25)
    assert.equal(freshnessCapFor(true, '2018-01-01T00:00:00Z', now), 0)
  })

  await test('one website cannot dominate the web candidate pool', () => {
    const candidates = [
      makeCandidate({
        id: 'same1',
        title: 'Python loops explained',
        url: 'https://same.example.com/loops',
        domain: 'same.example.com',
      }),
      makeCandidate({
        id: 'same2',
        title: 'Python functions explained',
        url: 'https://same.example.com/functions',
        domain: 'same.example.com',
      }),
      makeCandidate({
        id: 'same3',
        title: 'Python files explained',
        url: 'https://same.example.com/files',
        domain: 'same.example.com',
      }),
      makeCandidate({
        id: 'other1',
        title: 'Complete Python handbook',
        url: 'https://other.example.org/handbook',
        domain: 'other.example.org',
      }),
      makeCandidate({
        id: 'other2',
        title: 'Python language reference',
        url: 'https://another.example.net/reference',
        domain: 'another.example.net',
      }),
    ]

    const filtered = filterAndRankCandidates(candidates, {
      request: { ...baseRequest, resourcePreference: 'articles', resourceCount: 3 },
    })

    assert.ok(filtered.length >= 3, 'expected enough diverse candidates')
    assert.ok(
      filtered.filter((candidate) => candidate.domain === 'same.example.com').length <= 2,
      'a single domain should not fill the candidate pool',
    )
  })

  await test('web excerpts preserve up to 1,500 characters for deeper evidence', () => {
    const longContent = 'Detailed syllabus evidence with prerequisites and pricing. '.repeat(80)
    const candidate = webResultToCandidate({
      title: 'Python data analysis course',
      url: 'https://example.com/python-data-analysis',
      snippet: longContent,
      score: 0.9,
      publishedDate: null,
    })

    assert.ok(candidate, 'a valid web result should map to a candidate')
    assert.ok((candidate?.snippet.length ?? 0) > 1000, 'excerpt should not be aggressively truncated')
    assert.ok((candidate?.snippet.length ?? 0) <= 1500, 'excerpt must stay within 1,500 characters')
  })

  await test('final research response is cached per normalized query with zero repeated provider calls', async () => {
    const originalFetch = globalThis.fetch
    const uniqueTopic = `Normalized Cache Topic ${Date.now()}`
    const json = (body: unknown): Response =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    let firstCalls = 0

    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        firstCalls += 1
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url

        if (url.includes('api.tavily.com')) {
          return json({
            results: [
              {
                title: 'Normalized Cache Topic Guide',
                url: 'https://example.com/normalized-cache-guide',
                content:
                  'A complete free guide with worked examples, clear explanations and exercises for beginners.',
                score: 0.9,
                published_date: '2024-01-01T00:00:00Z',
              },
            ],
          })
        }
        if (url.includes('generativelanguage.googleapis.com')) {
          return json({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluations: [
                          {
                            id: 'c1',
                            relevance: 3,
                            credibility: 2,
                            coverage: 2,
                            freshness: 1,
                            preference: 1,
                            evidence: 1,
                            languageMatch: true,
                            formatMatch: true,
                            budgetMatch: true,
                            cost: 'free',
                            format: 'article',
                            difficulty: 'beginner',
                            teaches: 'Core topic fundamentals with worked examples.',
                            whySelected: 'Matches the topic, level and free budget.',
                            bestFor: 'Beginners learning the topic.',
                            advantages: ['Clear explanations'],
                            limitations: ['Text-based'],
                            prerequisites: [],
                            scoreNote: {},
                          },
                        ],
                        selectedIds: ['c1'],
                        summary: 'One suitable resource was found.',
                        warnings: [],
                        roadmap: null,
                      }),
                    },
                  ],
                },
              },
            ],
          })
        }
        return new Response(null, { status: 200 })
      }) as typeof fetch

      const env: Env = {
        GEMINI_API_KEY: 'test-gemini-key',
        TAVILY_API_KEY: 'test-tavily-key',
      }
      const request: ResearchRequest = {
        ...baseRequest,
        topic: uniqueTopic,
        level: 'beginner',
        resourcePreference: 'articles',
        resourceCount: 1,
      }
      const first = await runResearch(env, request, 'cache-normalized-1')
      assert.equal(first.cached, false)
      assert.equal(first.response.resources.length, 1)
      assert.ok(firstCalls > 0)

      let secondCalls = 0
      globalThis.fetch = (async () => {
        secondCalls += 1
        throw new Error('a cache hit must not call any provider')
      }) as typeof fetch

      const second = await runResearch(
        env,
        { ...request, topic: `  ${uniqueTopic.toUpperCase()}   ` },
        'cache-normalized-2',
      )
      assert.equal(second.cached, true, 'same normalized query should hit the response cache')
      assert.equal(secondCalls, 0, 'cached responses must make zero external calls')
      assert.equal(second.response.resources.length, 1)
      assert.equal(
        second.response.resources[0]?.url,
        'https://example.com/normalized-cache-guide',
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('rate limiter enforces a per-IP cooldown and request window', async () => {
    const env: Env = {
      RATE_LIMIT_PER_10_MIN: '1',
      RATE_LIMIT_COOLDOWN_SECONDS: '1',
      RATE_LIMIT_SALT: `rate-test-${Date.now()}`,
    }
    const request = new Request('https://learnscout.test/api/recommend', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': `203.0.113.${Math.floor(Math.random() * 200) + 1}` },
    })

    const first = await checkRateLimit(env, request)
    assert.equal(first.allowed, true)

    const immediate = await checkRateLimit(env, request)
    assert.equal(immediate.allowed, false)
    assert.equal(immediate.reason, 'cooldown')
    assert.ok(immediate.retryAfterSeconds >= 1)

    await new Promise((resolve) => setTimeout(resolve, 1100))

    const overLimit = await checkRateLimit(env, request)
    assert.equal(overLimit.allowed, false)
    assert.equal(overLimit.reason, 'limit')
  })

  await test('fetchWithTimeout aborts a stalled external request', async () => {
    const originalFetch = globalThis.fetch
    let aborted = false

    try {
      globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true
            reject(new DOMException('aborted', 'AbortError'))
          })
        })) as typeof fetch

      await assert.rejects(
        () =>
          fetchWithTimeout(
            'https://example.com/slow',
            {},
            { timeoutMs: 500, deadline: Date.now() + 5000, label: 'Slow fetch' },
          ),
        /timed out/i,
      )
      assert.equal(aborted, true, 'the AbortController should cancel the stalled fetch')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  await test('in-memory cache serves identical searches without another provider call', async () => {
    const key = `test:memory:${Date.now()}:${Math.random()}`
    assert.equal(await cacheGetJson(key), null)

    await cachePutJson(key, { results: ['cached'] }, 60)
    assert.deepEqual(await cacheGetJson(key), { results: ['cached'] })
  })

  console.log(`\n${passed} passed, ${failed} failed\n`)
  if (failed > 0) process.exitCode = 1
}

void main()
