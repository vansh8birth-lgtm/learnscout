import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Clock,
  FlaskConical,
  Hammer,
  Layers,
  Sparkles,
  Target,
} from 'lucide-react'
import type { ResearchResponse } from '@/types'
import { formatDate } from '@/utils/format'

interface RoadmapProps {
  response: ResearchResponse
  onNextStage: () => void
  isNextLoading: boolean
  atMaxStage: boolean
}

export function Roadmap({
  response,
  onNextStage,
  isNextLoading,
  atMaxStage,
}: RoadmapProps): React.JSX.Element | null {
  const { roadmap, resources, summary } = response
  if (!roadmap || roadmap.stages.length === 0) return null

  const resourceById = new Map(resources.map((resource) => [resource.id, resource]))

  return (
    <section id="roadmap" className="scroll-mt-24">
      <div className="card overflow-hidden">
        <div className="relative overflow-hidden border-b border-line bg-linear-to-br from-brand-soft/65 via-canvas-2 to-violet-soft/55 p-5 sm:p-7">
          <div
            className="pointer-events-none absolute inset-0 bg-dotgrid opacity-25 mask-fade-b"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Learning roadmap · Stage {summary.stageNumber}
              </p>
              <h2 className="mt-2 font-display text-[1.45rem] leading-tight font-extrabold tracking-[-0.025em] text-ink sm:text-[1.6rem]">
                {roadmap.title}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{roadmap.overview}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <span className="pill border-brand/20 bg-surface text-brand-ink">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {roadmap.stages.length} stages
              </span>
              {roadmap.totalEstimatedTime ? (
                <span className="pill bg-surface">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {roadmap.totalEstimatedTime}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <ol className="space-y-5">
            {roadmap.stages.map((stage, stageIndex) => {
              const stageResources = stage.resourceIds
                .map((id) => resourceById.get(id))
                .filter((resource) => resource !== undefined)

              return (
                <li
                  key={stage.id}
                  className="animate-fade-up relative pl-10 sm:pl-12"
                  style={{ animationDelay: `${Math.min(stageIndex, 5) * 60}ms` }}
                >
                  {stageIndex < roadmap.stages.length - 1 ? (
                    <span
                      className="absolute top-11 bottom-[-22px] left-[17px] w-0.5 rounded-full bg-linear-to-b from-brand/55 via-violet/40 to-line sm:left-[21px]"
                      aria-hidden="true"
                    />
                  ) : null}

                  <span className="absolute top-0 left-0 flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-brand to-violet font-mono text-[11.5px] font-semibold text-white shadow-[0_10px_20px_-10px_color-mix(in_oklab,var(--brand)_80%,transparent)] ring-4 ring-surface tabular-nums sm:h-11 sm:w-11 sm:text-[13px]">
                    {stage.order}
                  </span>

                  <div className="rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_30px_-26px_rgba(30,27,75,0.4)] transition-colors duration-200 hover:border-brand/25 sm:p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <h3 className="font-display text-[14.5px] font-bold text-ink">{stage.name}</h3>
                      {stage.estimatedTime ? (
                        <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-muted">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {stage.estimatedTime}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 rounded-xl border border-brand/15 bg-brand-soft/55 p-3.5">
                      <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-[0.12em] text-brand-ink uppercase">
                        <Target className="h-3 w-3" aria-hidden="true" />
                        Goal
                      </p>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{stage.goal}</p>
                      {stage.whyItMatters ? (
                        <p className="mt-2 flex items-start gap-1.5 border-t border-brand/10 pt-2 text-[11.5px] leading-relaxed text-muted">
                          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-brand" aria-hidden="true" />
                          <span>
                            <span className="font-semibold text-ink-soft">Why it matters: </span>
                            {stage.whyItMatters}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {stage.concepts.length > 0 ? (
                      <div className="mt-3.5">
                        <p className="font-mono text-[9.5px] font-semibold tracking-[0.12em] text-muted-2 uppercase">
                          Concepts to cover
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {stage.concepts.map((concept) => (
                            <span
                              key={concept}
                              className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-[10.5px] font-medium text-ink-soft"
                            >
                              {concept}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {stageResources.length > 0 ? (
                      <div className="mt-3.5">
                        <p className="font-mono text-[9.5px] font-semibold tracking-[0.12em] text-muted-2 uppercase">
                          Best link for this step
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {stageResources.map((resource) => (
                            <li key={resource.id}>
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex items-center gap-2.5 rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-[11.5px] transition-colors duration-200 hover:border-brand/35 hover:bg-brand-soft/50"
                              >
                                <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-brand-soft px-1 font-mono text-[9.5px] font-bold text-brand-ink tabular-nums">
                                  {resource.score.toFixed(1)}
                                </span>
                                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                  {resource.title}
                                </span>
                                <span className="hidden shrink-0 text-[10px] text-muted-2 sm:block">
                                  {resource.domain}
                                </span>
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 shrink-0 text-muted-2 transition-colors group-hover:text-brand"
                                  aria-hidden="true"
                                />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-line bg-surface-2/75 p-3.5">
                        <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-[0.1em] text-brand-ink uppercase">
                          <FlaskConical className="h-3 w-3" aria-hidden="true" />
                          Action / Practice
                        </p>
                        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{stage.practice}</p>
                      </div>
                      <div className="rounded-xl border border-line bg-surface-2/75 p-3.5">
                        <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-[0.1em] text-ink-soft uppercase">
                          <Hammer className="h-3 w-3" aria-hidden="true" />
                          Mini project
                        </p>
                        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{stage.miniProject}</p>
                      </div>
                    </div>

                    {stage.progressCriteria.length > 0 ? (
                      <div className="mt-3.5 rounded-xl border border-success/20 bg-success-soft/60 p-3.5">
                        <p className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-[0.1em] text-success uppercase">
                          <Target className="h-3 w-3" aria-hidden="true" />
                          Move on when you can
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {stage.progressCriteria.map((criterion) => (
                            <li
                              key={criterion}
                              className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-ink-soft"
                            >
                              <CircleCheck
                                className="mt-0.5 h-3 w-3 shrink-0 text-success"
                                aria-hidden="true"
                              />
                              <span>{criterion}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ol>

          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-brand/20 bg-linear-to-r from-brand-soft/70 via-surface to-violet-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <p className="font-display text-[12.5px] font-bold text-ink">Ready for what comes next?</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                {atMaxStage
                  ? 'You have reached the deepest stage available in one session.'
                  : 'Next Stage runs fresh research, excludes every resource above, and targets the next level.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onNextStage}
              disabled={isNextLoading || atMaxStage}
              className="btn-primary h-10 shrink-0 px-4 text-[12.5px]"
            >
              {isNextLoading ? 'Researching next stage…' : 'Next Stage'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-3 text-[10.5px] text-muted-2">
            Generated {formatDate(summary.generatedAt) ?? 'recently'}. Scores are relative to your
            brief and are not guarantees.
          </p>
        </div>
      </div>
    </section>
  )
}
