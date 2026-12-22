import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  Copy,
  Gauge,
  Globe,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorState } from '@/components/ErrorState'
import { LoadingState } from '@/components/LoadingState'
import { ResourceCard } from '@/components/ResourceCard'
import { Roadmap } from '@/components/Roadmap'
import { useResearch } from '@/context/ResearchContext'
import { usePageMeta } from '@/hooks/usePageMeta'
import { clearDraft, saveDraft, saveResult, useSavedResults } from '@/services/storage'
import { BUDGET_LABELS, DURATION_LABELS, FORMAT_LABELS, GOAL_LABELS, LEVEL_LABELS, languageLabel } from '@/utils/labels'
import { formatDate, formatRelativeTime, pluralize } from '@/utils/format'
import { roadmapToText } from '@/utils/roadmap'
import { SCORING_CRITERIA, type ResearchResponse } from '@/types'

const MAX_STAGE = 8

function copyWithFallback(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text)
  }

  return new Promise((resolve, reject) => {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    try {
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      if (ok) resolve()
      else reject(new Error('Copy command was rejected'))
    } catch (error) {
      document.body.removeChild(textarea)
      reject(error)
    }
  })
}

function RequestSummary({ response }: { response: ResearchResponse }): React.JSX.Element {
  const { request, summary } = response
  const verified = response.resources.filter((resource) => resource.linkStatus === 'verified').length
  const relative = formatRelativeTime(summary.generatedAt)

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {[
        {
          icon: Search,
          label: 'Candidates reviewed',
          value: String(summary.candidateCount),
        },
        {
          icon: Layers,
          label: 'Search queries',
          value: String(summary.queriesUsed),
        },
        {
          icon: Target,
          label: 'Selected for you',
          value: `${response.resources.length} of ${request.resourceCount}`,
        },
        {
          icon: ShieldCheck,
          label: 'Links checked',
          value: `${verified}/${response.resources.length}`,
        },
      ].map((stat) => {
        const Icon = stat.icon
        return (
          <div
            key={stat.label}
            className="rounded-2xl border border-line bg-surface p-3.5 shadow-[0_10px_26px_-24px_rgba(30,27,75,0.4)] transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/25"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-linear-to-br from-brand-soft to-violet-soft text-brand-ink">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="mt-2.5 font-display text-[17px] leading-none font-extrabold text-ink tabular-nums">
              {stat.value}
            </p>
            <p className="mt-1 text-[10.5px] leading-snug text-muted">{stat.label}</p>
          </div>
        )
      })}
      <span className="sr-only">
        Researched {relative ?? 'recently'}
        {summary.servicesUsed.length > 0 ? ` using ${summary.servicesUsed.join(', ')}` : ''}.
      </span>
    </div>
  )
}

function NoResults({ response, onRetry }: { response: ResearchResponse; onRetry: () => void }): React.JSX.Element {
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line bg-warning-soft/70 p-6 text-center sm:p-7">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-warning/25 bg-surface text-warning shadow-card">
          <Search className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 font-display text-[1.25rem] font-extrabold tracking-[-0.02em] text-ink">
          No confident recommendation yet
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-[12.5px] leading-relaxed text-muted">
          {response.message ??
            'LearnScout did not find enough trustworthy candidates that matched your constraints. It will not fill the gap with invented or random resources.'}
        </p>
      </div>
      <div className="p-5 sm:p-6">
        <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-muted-2 uppercase">
          You could try
        </p>
        <ul className="mt-2 grid gap-2 text-[12px] text-muted sm:grid-cols-2">
          {[
            'Using a slightly broader topic or fewer constraints.',
            'Allowing another resource format, such as mixed.',
            'Adding specific context about what you already know.',
            'Retrying — search providers can be temporarily limited.',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 px-3 py-2">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={onRetry} className="btn-primary h-10 px-4 text-[12.5px]">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry this search
          </button>
          <Link to="/#discover" className="btn-secondary h-10 px-4 text-[12.5px]">
            Change preferences
          </Link>
        </div>
      </div>
    </section>
  )
}

export default function Results(): React.JSX.Element {
  usePageMeta({
    title: 'Your research results — LearnScout',
    description: 'Your researched learning resources and roadmap.',
    path: '/results',
    noindex: true,
  })

  const {
    request,
    result,
    status,
    error,
    stage,
    source,
    nextStage,
    retry,
    reset,
    resume,
  } = useResearch()
  const navigate = useNavigate()
  const savedResults = useSavedResults()
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const copyTimer = useRef<number | null>(null)
  const previousGeneratedAt = useRef<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    if (status === 'idle') resume()
  }, [resume, status])

  useEffect(() => {
    if (!result) return
    if (previousGeneratedAt.current === result.summary.generatedAt) return
    previousGeneratedAt.current = result.summary.generatedAt
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [result])

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
    }
  }, [])

  if (!request && !result) {
    return (
      <>
        <section className="relative overflow-hidden py-16 sm:py-24">
          <div className="pointer-events-none absolute inset-0 bg-studio-mesh opacity-80" aria-hidden="true" />
          <div className="container-page relative">
            <div className="mx-auto max-w-lg text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-brand/15 bg-surface text-brand shadow-card">
                <Search className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="mt-5 font-display text-[1.65rem] font-extrabold tracking-[-0.03em] text-ink">
                No research to show yet
              </h1>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                Tell LearnScout what you want to learn and it will search real sources, evaluate the
                candidates and build your roadmap.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <Link to="/#discover" className="btn-primary h-11 px-5 text-[13px]">
                  Start a research request
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/saved" className="btn-secondary h-11 px-5 text-[13px]">
                  View saved results
                </Link>
              </div>
            </div>
          </div>
        </section>
      </>
    )
  }

  if ((!result && status === 'loading') || (!result && status === 'idle')) {
    return <LoadingState request={request} />
  }

  if (!result && status === 'error' && error) {
    return <ErrorState error={error} onRetry={retry} />
  }

  if (!result) {
    return (
      <section className="container-page py-16">
        <div className="card mx-auto max-w-lg p-6 text-center">
          <h1 className="text-[1.3rem] font-semibold text-ink">Nothing to display</h1>
          <p className="mt-2 text-[13px] text-muted">Start a new research request to continue.</p>
          <Link to="/#discover" className="btn-primary mt-5 inline-flex">
            Start research
          </Link>
        </div>
      </section>
    )
  }

  const isSaved = savedResults.some(
    (item) =>
      item.response.summary.generatedAt === result.summary.generatedAt &&
      item.response.request.topic === result.request.topic,
  )
  const isLoadingNext = status === 'loading'
  const hasResources = result.resources.length > 0
  const allNotes = [...result.summary.notes, ...result.warnings]
  const topic = result.request.topic

  async function handleCopy(): Promise<void> {
    if (!result) return
    try {
      await copyWithFallback(roadmapToText(result))
      setCopyFailed(false)
      setCopied(true)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopyFailed(true)
      setCopied(false)
    }
  }

  function handleSave(): void {
    if (!result) return
    const saved = saveResult(result)
    setSaveFailed(saved === null)
  }

  function handleStartAgain(): void {
    const confirmed = window.confirm(
      'Start again? This clears the current research session from this tab. Saved results are not deleted.',
    )
    if (!confirmed) return
    reset()
    clearDraft()
    navigate('/')
  }

  function handleChangePreferences(): void {
    if (result) saveDraft(result.request)
    navigate('/#discover')
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            <ArrowRight className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
            Back to LearnScout
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleChangePreferences}
              className="btn-secondary btn-sm h-9"
            >
              Change preferences
            </button>
            <button type="button" onClick={handleStartAgain} className="btn-ghost btn-sm h-9">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Start again
            </button>
          </div>
        </div>

        {source === 'saved' ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-brand/20 bg-brand-soft/60 px-4 py-3 text-[11.5px] text-brand-ink">
            <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <p>
              You are viewing a result saved in this browser. Use <strong>Next Stage</strong> or{' '}
              <strong>Change preferences</strong> to run fresh research.
            </p>
          </div>
        ) : null}

        {status === 'error' && error ? (
          <div className="mt-4">
            <ErrorState error={error} onRetry={retry} variant="banner" />
          </div>
        ) : null}
        {isLoadingNext ? (
          <div className="mt-4">
            <LoadingState variant="next-stage" />
          </div>
        ) : null}

        <header className="relative mt-5 overflow-hidden rounded-card border border-line bg-surface p-5 shadow-card sm:p-7">
          <div
            className="pointer-events-none absolute inset-0 bg-studio-mesh opacity-80"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill border-brand/20 bg-brand-soft text-brand-ink">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Research result · Stage {stage}
              </span>
              {result.summary.servicesUsed.map((service) => (
                <span key={service} className="pill">
                  {service}
                </span>
              ))}
              <span className="pill">
                <Globe className="h-3 w-3" aria-hidden="true" />
                {result.summary.freshnessMode === 'fast-changing'
                  ? 'Fast-changing topic'
                  : 'Stable subject'}
              </span>
              {result.summary.fallback === 'heuristic' ? (
                <span className="pill border-warning/30 bg-warning-soft text-warning">
                  Heuristic fallback
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 font-display text-[clamp(1.65rem,6vw,2.55rem)] leading-[1.08] font-extrabold tracking-[-0.04em] break-words text-ink">
              Learning path for <span className="text-gradient">{topic}</span>
            </h1>
            <p className="mt-2 text-[12.5px] text-muted">
              {LEVEL_LABELS[result.request.level]} · {GOAL_LABELS[result.request.goal]}
              {result.request.goalDetail ? ` (${result.request.goalDetail})` : ''} · Researched{' '}
              {formatRelativeTime(result.summary.generatedAt) ?? 'recently'}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="pill">{FORMAT_LABELS[result.request.resourcePreference]}</span>
              <span className="pill">{BUDGET_LABELS[result.request.budget]}</span>
              <span className="pill">
                {languageLabel(result.request.language, result.request.otherLanguage)}
              </span>
              <span className="pill">{DURATION_LABELS[result.request.duration]}</span>
              <span className="pill">{pluralize(result.request.resourceCount, 'resource requested')}</span>
            </div>
          </div>
        </header>

        {result.summary.fallback === 'heuristic' ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-[11.5px] leading-relaxed text-warning">
            <Gauge className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <p>
              <strong>Heuristic fallback:</strong> every configured AI model was busy (503/429), so
              these real search results were ranked by topic relevance and source signals instead of
              full AI evaluation. Treat the ordering as a basic starting point.
            </p>
          </div>
        ) : null}

        <div className="mt-6">
          <RequestSummary response={result} />
        </div>

        {allNotes.length > 0 ? (
          <details className="accordion-card group mt-4" open>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[11.5px] font-semibold text-ink">
              <span className="flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Research notes and limitations
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="accordion-body space-y-1.5 border-t border-line px-4 py-3">
              {allNotes.map((note) => (
                <li key={note} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand/60" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {!hasResources ? (
          <div className="mt-6">
            <NoResults response={result} onRetry={retry} />
          </div>
        ) : (
          <>
            <section className="mt-9" aria-labelledby="recommendations-heading">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="eyebrow">
                    <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    Recommendations
                  </p>
                  <h2
                    id="recommendations-heading"
                    className="mt-2 font-display text-[1.45rem] leading-tight font-extrabold tracking-[-0.025em] text-ink"
                  >
                    {pluralize(result.resources.length, 'resource')} selected for you
                  </h2>
                  <p className="mt-1 text-[12px] text-muted">
                    Ranked by LearnScout Match Score, which is derived from the six criteria below.
                  </p>
                </div>

                <details className="accordion-card group w-full sm:w-auto sm:max-w-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[11px] font-semibold text-ink">
                    <span className="flex items-center gap-1.5">
                      <Gauge className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      How the score works
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="accordion-body border-t border-line px-3.5 py-3">
                    <ul className="space-y-1">
                      {SCORING_CRITERIA.map((criterion) => (
                        <li
                          key={criterion.key}
                          className="flex items-center justify-between gap-3 text-[10.5px] text-muted"
                        >
                          <span>{criterion.label}</span>
                          <span className="font-semibold tabular-nums text-ink-soft">
                            {criterion.max}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-t border-line pt-2 text-[10px] leading-snug text-muted-2">
                      Scores compare fit to your brief. They are not review ratings or guarantees.
                    </p>
                  </div>
                </details>
              </div>

              <div className="mt-4 space-y-5">
                {result.resources.map((resource, index) => (
                  <ResourceCard key={resource.id} resource={resource} index={index} />
                ))}
              </div>
            </section>

            {result.roadmap ? (
              <div className="mt-8">
                <Roadmap
                  response={result}
                  onNextStage={nextStage}
                  isNextLoading={isLoadingNext}
                  atMaxStage={stage >= MAX_STAGE}
                />
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-warning/25 bg-warning-soft/60 px-4 py-3 text-[11.5px] leading-relaxed text-warning">
                A roadmap could not be generated for this result. The resources above are still real
                and verified where indicated.
              </div>
            )}

            <section className="mt-6 card p-5" aria-labelledby="actions-heading">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 id="actions-heading" className="text-[13px] font-semibold text-ink">
                    Keep or continue this research
                  </h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    Saved results stay in this browser only and can be cleared at any time.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="btn-secondary btn-sm h-9"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy roadmap
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaved}
                    className="btn-secondary btn-sm h-9"
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                        Save results
                      </>
                    )}
                  </button>

                  <Link to="/saved" className="btn-ghost btn-sm h-9">
                    Saved library
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
              {copyFailed ? (
                <p className="mt-3 text-[11px] text-danger" role="alert">
                  Copying was blocked by your browser. Select the roadmap manually or use a different
                  browser.
                </p>
              ) : null}
              {saveFailed ? (
                <p className="mt-3 text-[11px] text-danger" role="alert">
                  Your browser could not save this result. Storage may be full or disabled in private
                  mode.
                </p>
              ) : null}
            </section>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[10.5px] leading-relaxed text-muted-2">
                Generated {formatDate(result.summary.generatedAt) ?? 'recently'} ·{' '}
                {pluralize(result.summary.queriesUsed, 'search query', 'search queries')} ·{' '}
                {pluralize(result.summary.candidateCount, 'candidate')} reviewed. Pricing and dates
                can change at the source.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleChangePreferences}
                  className="btn-secondary btn-sm h-9"
                >
                  Change preferences
                </button>
                <button type="button" onClick={handleStartAgain} className="btn-ghost btn-sm h-9">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Start again
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
