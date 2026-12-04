/**
 * Fast, dependency-free checks for the deterministic logic that does not need
 * live API keys: query building, URL safety, de-duplication, scoring, request
 * validation and next-stage context.
 *
 * Run with: npm test
 */
import assert from 'node:assert/strict'
import { buildQueryPlan, isFastChangingTopic, levelForStage } from '../functions/_lib/queries'
import {
  filterAndRankCandidates,
  webResultToCandidate,
  type Candidate,
} from '../functions/_lib/candidates'
import {
  domainOf,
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
  parseIsoDuration,
  passesRelaxedVideoGate,
  passesStrictVideoGate,
} from '../functions/_lib/youtube'
import { collectFieldErrors, researchRequestSchema } from '../functions/_lib/schema'
import { runResearch } from '../functions/_lib/research'
import { evaluateWithGemini } from '../functions/_lib/gemini'
import { cacheGetJson, cachePutJson } from '../functions/_lib/cache'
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
          objective: 'Learn basics',
          concepts: ['variables', 'loops'],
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
                              objective: 'Learn the core language.',
                              concepts: ['syntax', 'functions'],
                              resourceIds: ['c1', 'c2'],
                              practice: 'Write small scripts.',
                              miniProject: 'A command-line calculator.',
                              progressCriteria: ['Can write and run a script.'],
                              estimatedTime: '1 week',
                            },
                            {
                              name: 'Build something',
                              objective: 'Apply the basics in a project.',
                              concepts: ['files', 'errors'],
                              resourceIds: ['c3'],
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
        for (const id of stage.resourceIds) {
          assert.ok(validIds.has(id), 'roadmap must not reference an unselected resource')
        }
      }

      assert.ok(observed.geminiBody.length > 0)
      assert.ok(!observed.geminiBody.includes('https://example.com/python-fundamentals'))
      assert.ok(
        !observed.geminiBody.includes('https://www.youtube.com/watch?v=abcdefghijk'),
        'the AI prompt must not contain resource URLs',
      )
      assert.ok(observed.geminiBody.includes('c1'), 'candidate ids are sent instead of URLs')
      assert.ok(
        observed.geminiBody.includes('channelSubscribers') &&
          observed.geminiBody.includes('500000'),
        'real channel subscriber counts must reach Gemini',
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
        model: 'gemini-2.5-flash',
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
        model: 'gemini-2.5-flash',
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
        model: 'gemini-2.5-flash',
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
        model: 'gemini-2.5-flash',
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

  await test('Gemini never retries a credential error', async () => {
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
        return new Response('denied', { status: 401 })
      }) as typeof fetch

      await assert.rejects(
        () =>
          evaluateWithGemini({
            apiKey: 'wrong-key',
            model: 'gemini-2.5-flash',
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
        /key or model/i,
      )
      assert.equal(calls, 1, 'credential errors must not be retried')
    } finally {
      globalThis.fetch = originalFetch
    }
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
