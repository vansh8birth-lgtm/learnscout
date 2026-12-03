import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePageMeta } from '@/hooks/usePageMeta'

export default function NotFound(): React.JSX.Element {
  usePageMeta({
    title: 'Page not found — LearnScout',
    description: 'This page could not be found.',
    path: '/404',
    noindex: true,
  })

  return (
    <section className="container-page py-20 sm:py-28">
      <div className="mx-auto max-w-lg text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-brand shadow-card">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-5 text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">
          404 — Off the path
        </p>
        <h1 className="mt-2 text-[1.8rem] font-semibold tracking-[-0.03em] text-ink">
          This page does not exist
        </h1>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          The link may be outdated, or the page may have moved. Your research and saved results are
          still available.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link to="/" className="btn-primary h-11 px-5 text-[13px]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to LearnScout
          </Link>
          <Link to="/saved" className="btn-secondary h-11 px-5 text-[13px]">
            Saved results
          </Link>
        </div>
      </div>
    </section>
  )
}
