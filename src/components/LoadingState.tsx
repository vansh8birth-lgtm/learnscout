import { useEffect, useState } from 'react'
import { Globe, Layers, LoaderCircle, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { BUDGET_LABELS, LEVEL_LABELS } from '@/utils/labels'
import type { ResearchRequest } from '@/types'

const RESEARCH_STEPS = [
  { icon: Search, label: 'Turning your brief into focused search queries' },
  { icon: Globe, label: 'Collecting real web and video candidates' },
  { icon: Layers, label: 'Removing duplicates and incompatible results' },
  { icon: Sparkles, label: 'Evaluating the remainder against six criteria' },
  { icon: ShieldCheck, label: 'Checking links and building your roadmap' },
]

export function LoadingState({
  request,
  variant = 'full',
}: {
  request?: ResearchRequest | null
  variant?: 'full' | 'next-stage'
}): React.JSX.Element {
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    // This only cycles a descriptive label. It does not claim precise server progress.
    const timer = window.setInterval(() => {
      setActiveStep((step) => (step + 1) % RESEARCH_STEPS.length)
    }, 3200)
    return () => window.clearInterval(timer)
  }, [])

  if (variant === 'next-stage') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-2 rounded-xl border border-brand/20 bg-brand-soft/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2.5">
          <LoaderCircle className="h-4 w-4 animate-spin-slow text-brand" aria-hidden="true" />
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Researching the next stage…</p>
            <p className="text-[11px] text-muted">
              Searching new material and excluding resources you have already seen.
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
    <div className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-2xl" role="status" aria-live="polite">
        <div className="card overflow-hidden">
          <div className="relative border-b border-line bg-gradient-to-br from-brand-soft/80 via-surface to-surface p-6 text-center sm:p-8">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-hero-glow opacity-70"
              aria-hidden="true"
            />
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-2xl bg-brand/10" aria-hidden="true" />
              <Logo size={52} showWordmark={false} className="relative animate-float" />
            </div>
            <h1 className="relative mt-4 text-[1.45rem] font-semibold tracking-[-0.02em] text-ink sm:text-[1.6rem]">
              Researching real resources
            </h1>
            <p className="relative mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
              {request
                ? `Building an evidence-based shortlist for “${request.topic}”.`
                : 'Building an evidence-based shortlist for your topic.'}
            </p>
            {request ? (
              <div className="relative mt-3 flex flex-wrap justify-center gap-1.5">
                <span className="pill border-brand/15 bg-brand-soft text-brand-ink">
                  {LEVEL_LABELS[request.level]}
                </span>
                <span className="pill">{BUDGET_LABELS[request.budget]}</span>
                <span className="pill">{request.resourceCount} recommendations</span>
              </div>
            ) : null}
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-[10.5px] font-semibold tracking-[0.14em] text-muted-2 uppercase">
              Working through
            </p>
            <ul className="mt-3 space-y-2.5">
              {RESEARCH_STEPS.map((step, index) => {
                const Icon = step.icon
                const active = index === activeStep
                return (
                  <li
                    key={step.label}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition ${
                      active
                        ? 'border-brand/25 bg-brand-soft/50'
                        : 'border-line bg-surface-2/50 opacity-70'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                        active ? 'bg-brand text-white' : 'bg-surface-3 text-muted'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span
                      className={`text-[12px] font-medium ${active ? 'text-ink' : 'text-muted'}`}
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
            </ul>

            <p className="mt-4 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
              This usually takes 10–30 seconds. Deep research and AI evaluation can take up to
              40–45 seconds during busy periods, so please keep this tab open. The status steps
              above describe the pipeline; they are not a precise progress measurement.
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
  )
}
