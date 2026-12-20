import { ArrowRight, BookMarked, Globe, Link2, ShieldCheck } from 'lucide-react'
import { ResearchForm } from '@/components/ResearchForm'
import { SampleResultPreview } from '@/components/SampleResultPreview'

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    label: 'Real search results only — no invented links',
  },
  {
    icon: Globe,
    label: 'Live web + YouTube search',
  },
  {
    icon: Link2,
    label: 'Dead links filtered before scoring',
  },
]

const PIPELINE_STEPS = ['Describe your brief', 'Search real sources', 'Score against six criteria', 'Get a staged roadmap']

export function Hero(): React.JSX.Element {
  return (
    <section className="relative overflow-hidden border-b border-line/70">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-dotgrid opacity-30 mask-fade-b"
        aria-hidden="true"
      />

      <div className="container-page relative pt-6 pb-8 sm:pt-8 sm:pb-10">
        <div className="grid grid-cols-1 items-start gap-6 sm:gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
          <div className="min-w-0 animate-fade-up lg:sticky lg:top-24">
            <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-brand/20 bg-brand-soft/80 px-3 py-1 text-[11px] font-semibold text-brand-ink">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              AI-assisted research · Real sources only
            </p>

            <h1 className="mt-3.5 text-[clamp(1.95rem,10vw,3.35rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-ink sm:mt-4">
              Learn Anything.
              <br />
              <span className="text-gradient">Find the Right Path.</span>
            </h1>

            <p className="mt-3.5 max-w-full text-[14.5px] leading-relaxed text-muted sm:mt-4 sm:max-w-[31rem] sm:text-[15px]">
              Describe what you want to learn. LearnScout finds real courses, videos and
              documentation, scores them against your brief, and builds a practical roadmap.
            </p>

            <ul className="mt-4 space-y-2 sm:mt-5">
              {TRUST_POINTS.map((point) => {
                const Icon = point.icon
                return (
                  <li
                    key={point.label}
                    className="flex items-start gap-2 text-[12.5px] leading-snug font-medium text-muted"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    <span className="min-w-0">{point.label}</span>
                  </li>
                )
              })}
            </ul>

            <div className="mt-5 hidden rounded-xl border border-line bg-surface-2/70 p-3.5 lg:block">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-ink-soft uppercase">
                <BookMarked className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                How it runs
              </p>
              <ol className="mt-2 grid gap-1.5">
                {PIPELINE_STEPS.map((step, index) => (
                  <li key={step} className="flex items-center gap-2 text-[11.5px] text-muted">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-surface-3 text-[9px] font-bold text-ink-soft">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            <a
              href="#how"
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-[12.5px] font-semibold text-brand-ink transition hover:underline hover:underline-offset-4"
            >
              See how it works
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div
            id="discover"
            className="min-w-0 w-full animate-fade-up scroll-mt-24"
            style={{ animationDelay: '100ms' }}
          >
            <div className="card p-3.5 sm:p-5 lg:p-6">
              <ResearchForm />
            </div>
            <p className="mt-2.5 text-center text-[11px] text-muted-2">
              Preferences are sent only to LearnScout&apos;s server to run this research. Nothing is
              shared with advertisers.
            </p>
            <SampleResultPreview />
          </div>
        </div>
      </div>
    </section>
  )
}
