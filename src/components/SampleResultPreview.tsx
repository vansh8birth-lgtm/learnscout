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
 * Illustrative preview shown in the white "How it works" section. It is clearly
 * labelled as an example and is not fetched from any API.
 */
export function SampleResultPreview(): React.JSX.Element {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
        <p className="font-mono text-[10.5px] font-medium tracking-[0.16em] text-[#0070f3] uppercase">
          // sample result preview
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 font-mono text-[9px] tracking-[0.04em] text-neutral-500 uppercase">
          <Sparkles className="h-3 w-3 text-[#0070f3]" aria-hidden="true" />
          Illustrative example — not live
        </span>
      </div>

      <h3 className="mt-4 font-display text-[1.25rem] leading-tight font-bold tracking-[-0.02em] text-neutral-950">
        Every recommendation shows its work.
      </h3>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-neutral-500">
        A browser-frame resource card, the full 10-point breakdown, and a staged roadmap.
      </p>

      <div className="mt-5 space-y-4">
        <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(17,19,23,0.05)]">
          <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2">
            <span className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
              <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
              <span className="h-2 w-2 rounded-full bg-[#28c840]" />
            </span>
            <span className="ml-1 min-w-0 flex-1 truncate rounded border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[9.5px] tracking-[0.02em] text-neutral-500">
              docs.python.org
            </span>
            <span className="shrink-0 font-mono text-[9px] font-medium tracking-[0.08em] text-neutral-400 uppercase">
              Tavily
            </span>
          </div>

          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-[#0070f3]/20 bg-[#eef6ff] px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.04em] text-[#005bd1] uppercase">
                    Documentation
                  </span>
                  <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.04em] text-neutral-500 uppercase">
                    Free
                  </span>
                </div>
                <h4 className="mt-2 font-display text-[14px] leading-snug font-bold text-neutral-950">
                  Python Tutorial — Official Documentation
                </h4>
                <p className="mt-1 inline-flex items-center gap-1 font-mono text-[9.5px] text-neutral-400">
                  <Check className="h-3 w-3 text-[#0070f3]" strokeWidth={2.5} aria-hidden="true" />
                  Verified example
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-center rounded-lg border border-neutral-200 bg-neutral-950 px-2.5 py-2 text-white">
                <span className="font-mono text-[17px] leading-none font-semibold tabular-nums">
                  {EXAMPLE_SCORE.toFixed(1)}
                </span>
                <span className="mt-1 font-mono text-[8px] tracking-[0.06em] text-white/55 uppercase">
                  out of 10
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-neutral-200 pt-3">
              <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-neutral-400 uppercase">
                <Gauge className="h-3 w-3 text-[#0070f3]" aria-hidden="true" />
                Score breakdown
              </p>
              <ul className="mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
                {SCORING_CRITERIA.map((criterion) => {
                  const value = EXAMPLE_BREAKDOWN[criterion.key]
                  const percent = Math.max(0, Math.min(100, (value / criterion.max) * 100))
                  return (
                    <li key={criterion.key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10px] text-neutral-500">{criterion.label}</span>
                        <span className="font-mono text-[9.5px] font-medium tabular-nums text-neutral-700">
                          {value.toFixed(1)}/{criterion.max}
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className="h-full rounded-full bg-[#0070f3]"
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

        <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-2.5">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-neutral-500 uppercase">
              <Route className="h-3 w-3 text-[#0070f3]" aria-hidden="true" />
              3-step mini roadmap
            </p>
            <span className="font-mono text-[9px] tracking-[0.08em] text-neutral-400 uppercase">
              Staged
            </span>
          </div>
          <ol className="divide-y divide-neutral-200">
            {EXAMPLE_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3 p-3.5 sm:px-4">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-neutral-950 font-mono text-[9.5px] font-semibold text-white tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-[12.5px] font-bold text-neutral-950">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">{step.goal}</p>
                  <p className="mt-1.5 border-l-2 border-[#0070f3]/40 pl-2 text-[10.5px] leading-relaxed text-neutral-600">
                    <span className="font-mono text-[9px] tracking-[0.06em] text-[#0070f3] uppercase">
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
