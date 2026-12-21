import { ArrowRight, Bookmark, FolderOpen, ShieldCheck, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { useResearch } from '@/context/ResearchContext'
import { usePageMeta } from '@/hooks/usePageMeta'
import { clearSavedResults, deleteSavedResult, useSavedResults } from '@/services/storage'
import { GOAL_LABELS, LEVEL_LABELS } from '@/utils/labels'
import { formatDate, pluralize } from '@/utils/format'

export default function Saved(): React.JSX.Element {
  usePageMeta({
    title: 'Saved results — LearnScout',
    description: 'Research results saved in your browser.',
    path: '/saved',
    noindex: true,
  })

  const saved = useSavedResults()
  const { loadSaved } = useResearch()
  const navigate = useNavigate()

  function openSaved(id: string): void {
    const item = saved.find((entry) => entry.id === id)
    if (!item) return
    loadSaved(item.response)
    navigate('/results')
  }

  function removeOne(id: string): void {
    if (!window.confirm('Delete this saved result from your browser?')) return
    deleteSavedResult(id)
  }

  function removeAll(): void {
    if (saved.length === 0) return
    if (!window.confirm('Delete every saved result from this browser? This cannot be undone.')) return
    clearSavedResults()
  }

  return (
    <>
      <PageHeader
        eyebrow="Your library"
        title="Saved results"
        description="Results you chose to keep. They are stored only in this browser using local storage — there is no account and no server-side copy."
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="pill border-brand/15 bg-brand-soft text-brand-ink">
            <Bookmark className="h-3 w-3" aria-hidden="true" />
            {pluralize(saved.length, 'saved result')}
          </span>
          <span className="pill">
            <ShieldCheck className="h-3 w-3 text-success" aria-hidden="true" />
            Device-only storage
          </span>
          {saved.length > 0 ? (
            <button type="button" onClick={removeAll} className="btn-ghost btn-sm h-9 text-danger hover:bg-danger-soft">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear all saved results
            </button>
          ) : null}
        </div>
      </PageHeader>

      <section className="container-page py-10 sm:py-14">
        {saved.length === 0 ? (
          <div className="relative mx-auto max-w-lg overflow-hidden rounded-card border border-line bg-surface p-8 text-center shadow-card">
            <div
              className="pointer-events-none absolute inset-0 bg-studio-mesh opacity-70"
              aria-hidden="true"
            />
            <div className="relative">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-brand-soft to-violet-soft text-brand-ink shadow-card">
                <FolderOpen className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-5 font-display text-[1.4rem] font-extrabold tracking-[-0.025em] text-ink">
                Nothing saved yet
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                After a research request, use <strong>Save results</strong> on the results page. The
                result will appear here — even after you close the tab.
              </p>
              <Link to="/#discover" className="btn-primary mt-6 h-11 px-5 text-[13px]">
                Start a research request
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="mt-4 text-[10.5px] leading-relaxed text-muted-2">
                Clearing your browser data, or using private browsing, will remove saved results.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {saved.map((item) => {
              const { response } = item
              const topResources = response.resources.slice(0, 3)
              return (
                <article key={item.id} className="card lift-card flex flex-col p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="pill border-brand/20 bg-brand-soft text-brand-ink">
                          Stage {response.summary.stageNumber}
                        </span>
                        <span className="pill">{LEVEL_LABELS[response.request.level]}</span>
                      </div>
                      <h2 className="mt-2.5 font-display text-[1.1rem] leading-snug font-bold tracking-[-0.015em] text-ink">
                        {response.request.topic}
                      </h2>
                      <p className="mt-1 text-[11px] text-muted">
                        {GOAL_LABELS[response.request.goal]} · saved{' '}
                        {formatDate(item.savedAt) ?? 'recently'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-line bg-surface-2 px-2 py-1 font-mono text-[9.5px] font-semibold text-muted">
                      {pluralize(response.resources.length, 'resource')}
                    </span>
                  </div>

                  {topResources.length > 0 ? (
                    <ul className="mt-3 space-y-2 border-t border-line pt-3">
                      {topResources.map((resource) => (
                        <li key={resource.id} className="flex items-center gap-2 text-[11.5px]">
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-brand-soft px-1 font-mono text-[9.5px] font-bold text-brand-ink tabular-nums">
                            {resource.score.toFixed(1)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-ink-soft">{resource.title}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 border-t border-line pt-3 text-[11.5px] text-muted">
                      No resources were recommended in this result.
                    </p>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                    <button
                      type="button"
                      onClick={() => openSaved(item.id)}
                      className="btn-primary btn-sm h-9"
                    >
                      Open result
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOne(item.id)}
                      className="btn-ghost btn-sm h-9 text-danger hover:bg-danger-soft"
                      aria-label={`Delete saved result for ${response.request.topic}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
