import { useEffect, useState } from 'react'
import { Check, Globe, Layers, LoaderCircle, Search, Sparkles } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { BUDGET_LABELS, LEVEL_LABELS } from '@/utils/labels'
import type { ResearchRequest } from '@/types'

const RESEARCH_STEPS = [
  { icon: Search, label: 'Searching sources...' },
  { icon: Globe, label: 'Filtering dead links...' },
  { icon: Layers, label: 'Scoring top matches...' },
  { icon: Sparkles, label: 'Building your roadmap...' },
] as const

const STEP_INTERVAL_MS = 2600

export function LoadingState({
  request,
  variant = 'full',
}: {
  request?: ResearchRequest | null
  variant?: 'full' | 'next-stage'
}): React.JSX.Element {
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    // Advance through the pipeline descriptions while the request is in flight.
    // The final step stays active until the response arrives; this is a status
    // guide, not a precise progress measurement.
    const timer = window.setInterval(() => {
      setActiveStep((step) => Math.min(step + 1, RESEARCH_STEPS.length - 1))
    }, STEP_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [])

  if (variant === 'next-stage') {
    const current = RESEARCH_STEPS[activeStep] ?? RESEARCH_STEPS[0]
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-2 rounded-xl border border-brand/25 bg-brand-soft/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2.5">
          <LoaderCircle className="h-4 w-4 animate-spin-slow text-brand" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">
              Researching the next stage… {current.label}
            </p>
            <p className="text-[11px] text-muted">
              Excluding resources you have already seen and looking for the next level.
            </p>
          </div>
        </div>
        <span className="text-[10.5px] font-medium text-muted-2">
          Usually 10–30 seconds; up to 40–45 seconds when busy
        </span>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden py-10 sm:py-14">
      <div className="pointer-events-none absolute inset-0 bg-studio-mesh opacity-75" aria-hidden="true" />
      <div className="container-page relative">
        <div className="mx-auto max-w-2xl" role="status" aria-live="polite">
          <div className="card overflow-hidden">
            <div className="relative overflow-hidden border-b border-line bg-surface-2 p-6 text-center sm:p-8">
              <div
                className="pointer-events-none absolute inset-0 bg-dotgrid opacity-25 mask-fade-b"
                aria-hidden="true"
              />
              <div className="relative">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-brand/15 bg-surface shadow-card">
                  <Logo size={44} showWordmark={false} className="animate-float" />
                </div>
                <h1 className="mt-4 font-display text-[1.5rem] font-extrabold tracking-[-0.025em] text-ink sm:text-[1.65rem]">
                  Researching real resources
                </h1>
                <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
                  {request
                    ? `Building an evidence-based shortlist for “${request.topic}”.`
                    : 'Building an evidence-based shortlist for your topic.'}
                </p>
                {request ? (
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    <span className="pill border-brand/20 bg-brand-soft text-brand-ink">
                      {LEVEL_LABELS[request.level]}
                    </span>
                    <span className="pill bg-surface">{BUDGET_LABELS[request.budget]}</span>
                    <span className="pill bg-surface">{request.resourceCount} recommendations</span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-2 uppercase">
                Progress
              </p>
            <ol className="mt-3 space-y-2.5">
              {RESEARCH_STEPS.map((step, index) => {
                const Icon = step.icon
                const active = index === activeStep
                const done = index < activeStep
                return (
                  <li
                    key={step.label}
                    aria-current={active ? 'step' : undefined}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-[background-color,border-color,color,opacity] ${
                      active
                        ? 'border-brand/40 bg-brand-soft/50'
                        : done
                          ? 'border-line bg-surface'
                          : 'border-line bg-surface-2/50 opacity-70'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                        active
                          ? 'bg-brand text-white'
                          : done
                            ? 'bg-success-soft text-success'
                            : 'bg-surface-3 text-muted'
                      }`}
                    >
                      {done ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span
                      className={`text-[12.5px] ${
                        active
                          ? 'font-semibold text-ink'
                          : done
                            ? 'font-medium text-ink-soft'
                            : 'font-medium text-muted'
                      }`}
                    >
                      {step.label}
                    </span>
                    {active ? (
                      <LoaderCircle
                        className="ml-auto h-3.5 w-3.5 animate-spin-slow text-brand"
                        aria-hidden="true"
                      />
                    ) : null}
                  </li>
                )
              })}
            </ol>

            <p className="mt-4 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
              This usually takes 10–30 seconds. Deep research and AI evaluation can take up to
              40–45 seconds during busy periods, so please keep this tab open. The status steps
              describe the pipeline; they are not a precise progress measurement.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="card-flat space-y-3 p-4">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 animate-pulse rounded-lg bg-surface-3" />
                <div className="h-2.5 w-20 animate-pulse rounded bg-surface-3" />
              </div>
              <div className="h-2 w-full animate-pulse rounded bg-surface-3" />
              <div className="h-2 w-4/5 animate-pulse rounded bg-surface-3" />
              <div className="h-2 w-2/3 animate-pulse rounded bg-surface-3" />
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  )
}
