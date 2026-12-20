import { ChevronDown, Gauge, Route, Sparkles } from 'lucide-react'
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
 * Illustrative preview shown below the research form. It is clearly labelled
 * as an example and is not fetched from any API.
 */
export function SampleResultPreview(): React.JSX.Element {
  return (
    <details className="group mt-3 rounded-card border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[12px] font-semibold text-ink">
        <span className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span className="truncate">See an example result — resource card, score breakdown &amp; 3-step roadmap</span>
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 text-muted transition group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="border-t border-line p-4">
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-[10.5px] font-medium text-muted">
          Illustrative example — not a live result
        </p>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-xl border border-line bg-surface-2/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <span className="pill border-brand/20 bg-brand-soft text-brand-ink">Documentation</span>
                  <span className="pill">Free</span>
                </div>
                <h3 className="mt-2 text-[13px] leading-snug font-semibold text-ink">
                  Python Tutorial — Official Documentation
                </h3>
                <p className="mt-1 text-[11px] text-muted">docs.python.org · Verified example</p>
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <span className="text-[17px] leading-none font-bold tabular-nums text-ink">
                  {EXAMPLE_SCORE.toFixed(1)}
                </span>
                <span className="mt-1 text-[9.5px] font-semibold text-muted">out of 10</span>
              </div>
            </div>

            <div className="mt-3.5 border-t border-line pt-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted uppercase">
                <Gauge className="h-3 w-3" aria-hidden="true" />
                Score breakdown
              </p>
              <ul className="mt-2 space-y-2">
                {SCORING_CRITERIA.map((criterion) => {
                  const value = EXAMPLE_BREAKDOWN[criterion.key]
                  const percent = Math.max(0, Math.min(100, (value / criterion.max) * 100))
                  return (
                    <li key={criterion.key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10.5px] text-muted">{criterion.label}</span>
                        <span className="text-[10px] font-semibold tabular-nums text-ink-soft">
                          {value.toFixed(1)}/{criterion.max}
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </article>

          <div className="rounded-xl border border-line bg-surface-2/60 p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted uppercase">
              <Route className="h-3 w-3" aria-hidden="true" />
              3-step mini roadmap
            </p>
            <ol className="mt-3 space-y-3">
              {EXAMPLE_STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[9.5px] font-bold text-white tabular-nums dark:bg-brand">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-ink">{step.title}</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{step.goal}</p>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-ink-soft">
                      <span className="font-semibold">Action: </span>
                      {step.action}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </details>
  )
}
