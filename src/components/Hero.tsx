import { ArrowDown, BookMarked, Globe, Link2, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ResearchForm } from '@/components/ResearchForm'

const PIPELINE_STEPS = [
  {
    icon: Sparkles,
    title: 'Understand your brief',
    description: 'Topic, level, goal, budget, language and format.',
  },
  {
    icon: Search,
    title: 'Discover real candidates',
    description: 'Tavily and the YouTube Data API return live results.',
  },
  {
    icon: BookMarked,
    title: 'Evaluate the evidence',
    description: 'Gemini scores only the candidates it was given.',
  },
  {
    icon: ShieldCheck,
    title: 'Check what can be checked',
    description: 'Links are tested server-side where technically possible.',
  },
]

export function Hero(): React.JSX.Element {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-dotgrid opacity-[0.35] mask-fade-b"
        aria-hidden="true"
      />

      <div className="container-page relative pt-14 pb-8 sm:pt-20 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.12fr_0.88fr] lg:gap-16">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-brand-soft/80 px-3.5 py-1.5 text-[11.5px] font-semibold text-brand-ink">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
              </span>
              AI-assisted research · Real sources only
            </p>

            <h1 className="mt-5 text-[clamp(2.55rem,6.2vw,4.35rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-ink">
              Learn Anything.{' '}
              <br />
              <span className="text-gradient">Find the Right Path.</span>
            </h1>

            <p className="mt-5 max-w-[34rem] text-[16.5px] leading-relaxed text-muted sm:text-[17.5px]">
              Discover carefully selected resources, build your learning roadmap, and progress from
              beginner to advanced.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[12.5px] font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                No invented resources
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-brand" aria-hidden="true" />
                Live web + YouTube search
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Link2 className="h-4 w-4 text-violet" aria-hidden="true" />
                Link checks where possible
              </span>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href="#discover" className="btn-primary h-12 px-6 text-[14.5px]">
                Start researching
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link to="/#how" className="btn-secondary h-12 px-5 text-[14px]">
                See how it works
              </Link>
            </div>
          </div>

          <div className="animate-fade-up lg:justify-self-end" style={{ animationDelay: '120ms' }}>
            <PipelineCard />
          </div>
        </div>

        <div id="discover" className="mt-12 scroll-mt-24 sm:mt-16">
          <div className="card relative overflow-hidden p-5 sm:p-7 lg:p-9">
            <div
              className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-brand/8 blur-3xl"
              aria-hidden="true"
            />
            <ResearchForm />
          </div>
          <p className="mt-3 text-center text-[11.5px] text-muted-2">
            Preferences are sent only to LearnScout&apos;s server to run this research. Nothing is
            shared with advertisers.
          </p>
        </div>
      </div>
    </section>
  )
}

function PipelineCard(): React.JSX.Element {
  return (
    <div className="relative w-full max-w-[430px] lg:mx-auto">
      <div
        className="absolute -inset-5 rounded-[32px] bg-gradient-to-br from-brand/15 via-violet/10 to-transparent blur-2xl"
        aria-hidden="true"
      />
      <div className="card relative overflow-hidden p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[12.5px] leading-none font-semibold text-ink">Research pipeline</p>
              <p className="mt-1 text-[10.5px] text-muted-2">What happens after you submit</p>
            </div>
          </div>
          <span className="pill border-brand/15 bg-brand-soft/70 text-brand-ink">Live process</span>
        </div>

        <ol className="relative mt-5 space-y-4">
          {PIPELINE_STEPS.map((step, index) => {
            const Icon = step.icon
            return (
              <li key={step.title} className="relative flex gap-3">
                {index < PIPELINE_STEPS.length - 1 ? (
                  <span
                    className="absolute top-9 left-[15px] h-[calc(100%-4px)] w-px bg-gradient-to-b from-line-strong to-line"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-brand shadow-sm">
                  <Icon className="h-[15px] w-[15px]" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-[12px] font-semibold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{step.description}</p>
                </div>
                <span className="ml-auto shrink-0 pt-1 text-[10px] font-semibold tabular-nums text-muted-2">
                  0{index + 1}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="mt-5 rounded-xl border border-line bg-surface-2/80 px-3.5 py-3">
          <p className="flex items-start gap-2 text-[10.5px] leading-relaxed text-muted">
            <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            <span>
              Gemini never supplies a URL. Every recommendation is mapped back to a source returned
              by a real search.
            </span>
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium text-muted-2">Sources:</span>
          {['Tavily', 'YouTube', 'Gemini'].map((source) => (
            <span
              key={source}
              className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-muted"
            >
              {source}
            </span>
          ))}
        </div>
      </div>

      <div className="absolute -bottom-4 -left-3 hidden rotate-[-2deg] rounded-xl border border-line bg-surface px-3 py-2 shadow-lift sm:block">
        <p className="text-[10px] leading-none font-semibold text-ink">6 scoring criteria</p>
        <p className="mt-1 text-[9.5px] text-muted-2">Goal · credibility · depth · freshness</p>
      </div>
    </div>
  )
}
