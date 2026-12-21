import { Check, Gauge, Route, Sparkles } from 'lucide-react'
import { SCORING_CRITERIA } from '@/types'

const EXAMPLE_BREAKDOWN = {
  goalAndLevel: 2.8,
  credibility: 2.0,
  coverage: 1.7,
  freshness: 1.0,
  preferenceMatch: 0.8,
  evidence: 0.4,
} as const

const EXAMPLE_SCORE = Object.values(EXAMPLE_BREAKDOWN).reduce((sum, value) => sum + value, 0)

const EXAMPLE_STEPS = [
  {
    title: 'Learn the basics',
    goal: 'Understand variables, loops and functions by reading one clear guide.',
    action: 'Write three tiny scripts that print, loop and reuse a function.',
  },
  {
    title: 'Practice deliberately',
    goal: 'Turn concepts into working code with a short project.',
    action: 'Build a command-line calculator and handle bad input.',
  },
  {
    title: 'Apply it in a project',
    goal: 'Combine the pieces into one small, complete tool.',
    action: 'Read a file, transform the data and save a clean summary.',
  },
]

/**
 * Illustrative preview shown in the "How it works" section. It is clearly
 * labelled as an example and is not fetched from any API.
 */
export function SampleResultPreview(): React.JSX.Element {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <p className="eyebrow">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Sample result preview
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[9px] tracking-[0.04em] text-muted-2 uppercase">
          <Sparkles className="h-3 w-3 text-violet" aria-hidden="true" />
          Illustrative example — not live
        </span>
      </div>

      <h3 className="mt-4 font-display text-[1.3rem] leading-tight font-extrabold tracking-[-0.025em] text-ink">
        Every recommendation shows its work.
      </h3>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        A real-source card, the full 10-point breakdown, and a staged roadmap.
      </p>

      <div className="mt-5 space-y-4">
        <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center gap-2 border-b border-line bg-surface-2/80 px-3.5 py-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[9.5px] tracking-[0.02em] text-muted">
              docs.python.org
            </span>
            <span className="shrink-0 rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[8.5px] font-medium tracking-[0.08em] text-muted-2 uppercase">
              Tavily
            </span>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-brand/20 bg-brand-soft px-2.5 py-1 font-mono text-[9px] font-medium tracking-[0.04em] text-brand-ink uppercase">
                    Documentation
                  </span>
                  <span className="inline-flex items-center rounded-full border border-success/25 bg-success-soft px-2.5 py-1 font-mono text-[9px] font-medium tracking-[0.04em] text-success uppercase">
                    Free
                  </span>
                </div>
                <h4 className="mt-2 font-display text-[14.5px] leading-snug font-bold text-ink">
                  Python Tutorial — Official Documentation
                </h4>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-success">
                  <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
                  Link checked · Verified example
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-2xl bg-linear-to-br from-brand to-brand-strong px-3 py-2.5 text-white shadow-[0_14px_28px_-16px_color-mix(in_oklab,var(--brand)_80%,transparent)]">
                <span className="font-display text-[1.3rem] leading-none font-extrabold tabular-nums">
                  {EXAMPLE_SCORE.toFixed(1)}
                </span>
                <span className="mt-1 font-mono text-[8px] tracking-[0.06em] text-white/75 uppercase">
                  out of 10
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-line pt-3.5">
              <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-muted-2 uppercase">
                <Gauge className="h-3 w-3 text-brand" aria-hidden="true" />
                Score breakdown
              </p>
              <ul className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2">
                {SCORING_CRITERIA.map((criterion) => {
                  const value = EXAMPLE_BREAKDOWN[criterion.key]
                  const percent = Math.max(0, Math.min(100, (value / criterion.max) * 100))
                  return (
                    <li key={criterion.key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10.5px] text-muted">{criterion.label}</span>
                        <span className="font-mono text-[9.5px] font-semibold tabular-nums text-ink-soft">
                          {value.toFixed(1)}/{criterion.max}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-brand to-violet"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </article>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/80 px-4 py-3">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-muted-2 uppercase">
              <Route className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
              3-step mini roadmap
            </p>
            <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[8.5px] tracking-[0.08em] text-muted-2 uppercase">
              Staged
            </span>
          </div>
          <ol>
            {EXAMPLE_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="relative flex gap-3 border-b border-line p-4 last:border-b-0 sm:px-5"
              >
                {index < EXAMPLE_STEPS.length - 1 ? (
                  <span
                    className="absolute top-[38px] bottom-[-16px] left-[29px] w-px bg-linear-to-b from-brand/45 to-violet/35 sm:left-[33px]"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-violet font-mono text-[10px] font-semibold text-white shadow-[0_8px_16px_-10px_color-mix(in_oklab,var(--brand)_80%,transparent)] tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-[13px] font-bold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{step.goal}</p>
                  <p className="mt-1.5 rounded-lg border border-brand/15 bg-brand-soft/60 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-soft">
                    <span className="font-mono text-[9px] tracking-[0.06em] text-brand-ink uppercase">
                      Action:{' '}
                    </span>
                    {step.action}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}
