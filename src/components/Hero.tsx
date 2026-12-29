import { useState } from 'react'
import { Check, Gauge, Globe, Link2, RotateCcw, ShieldCheck, Sparkles, UserX } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FireworksOverlay } from '@/components/FireworksOverlay'
import { NewYearHeroEmblem } from '@/components/NewYearHeroEmblem'
import { NewYearQuoteStrip } from '@/components/NewYearQuoteStrip'
import { ResearchForm } from '@/components/ResearchForm'
import { TiltCard } from '@/components/TiltCard'
import { NEW_YEAR_THEME_ENABLED } from '@/services/theme'

const TRUST_POINTS: Array<{ icon: LucideIcon; label: string }> = [
  { icon: ShieldCheck, label: 'Real Links Only' },
  { icon: Gauge, label: 'AI-Scored Criteria' },
  { icon: UserX, label: 'No Account Needed' },
]

function RoadmapGraphic(): React.JSX.Element {
  return (
    <aside
      className="card relative overflow-hidden bg-surface/95 p-5 sm:p-6"
      aria-label="Roadmap preview and quality score"
    >
      <div
        className="bg-orb-brand pointer-events-none absolute -top-24 -right-20 h-56 w-56 rounded-full"
        aria-hidden="true"
      />
      <div
        className="bg-orb-violet pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full"
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Roadmap preview
          </p>
          <h2 className="mt-2 font-display text-[1.18rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.28rem]">
            A path, not a pile of links.
          </h2>
        </div>
        <div className="shrink-0 rounded-2xl border border-brand/20 bg-brand-soft/80 px-3.5 py-2.5 text-center shadow-[0_12px_26px_-20px_color-mix(in_oklab,var(--brand)_80%,transparent)]">
          <p className="font-display text-[1.45rem] leading-none font-extrabold tracking-[-0.04em] text-brand-ink tabular-nums">
            8.4
          </p>
          <p className="mt-1 font-mono text-[8px] tracking-[0.12em] text-muted uppercase">
            Quality / 10
          </p>
        </div>
      </div>

      <div className="relative mt-5">
        <svg
          viewBox="0 0 360 232"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="Three connected learning steps: foundations, guided practice, and a mini project, linked by an animated path."
        >
          <defs>
            <linearGradient id="hero-path-gradient" x1="36" y1="36" x2="214" y2="198" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--brand)" />
              <stop offset="0.55" stopColor="var(--brand-strong)" />
              <stop offset="1" stopColor="var(--violet)" />
            </linearGradient>
            <linearGradient id="hero-node-1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--brand)" />
              <stop offset="1" stopColor="var(--brand-strong)" />
            </linearGradient>
            <linearGradient id="hero-node-2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--brand-strong)" />
              <stop offset="1" stopColor="var(--violet)" />
            </linearGradient>
            <linearGradient id="hero-node-3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--violet)" />
              <stop offset="1" stopColor="#047857" />
            </linearGradient>
          </defs>

          <path
            d="M36 36 C36 84 80 120 120 120 C120 168 150 198 214 198"
            fill="none"
            stroke="var(--line)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M36 36 C36 84 80 120 120 120 C120 168 150 198 214 198"
            fill="none"
            stroke="url(#hero-path-gradient)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          <g
            className="roadmap-node"
            tabIndex={0}
            role="img"
            aria-label="Step 1, Foundations: real documentation, about 45 minutes."
          >
            <title>Step 1 — Foundations: real docs, about 45 minutes</title>
            <circle cx="36" cy="36" r="23" fill="var(--brand)" opacity="0.16" className="animate-node-pulse" />
            <circle cx="36" cy="36" r="17" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
            <circle cx="36" cy="36" r="13.5" fill="url(#hero-node-1)" className="roadmap-node-core" />
            <text
              x="36"
              y="40"
              textAnchor="middle"
              fill="white"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', fontWeight: 600 }}
            >
              01
            </text>
            <text
              x="66"
              y="31"
              fill="var(--ink)"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '13.5px', fontWeight: 700 }}
            >
              Foundations
            </text>
            <text
              x="66"
              y="48"
              fill="var(--muted-2)"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9px', letterSpacing: '0.04em' }}
            >
              REAL DOCS · 45 MIN
            </text>
          </g>

          <g
            className="roadmap-node"
            tabIndex={0}
            role="img"
            aria-label="Step 2, Guided practice: exercises, about 60 minutes."
          >
            <title>Step 2 — Guided practice: exercises, about 60 minutes</title>
            <circle cx="120" cy="120" r="23" fill="var(--violet)" opacity="0.16" className="animate-node-pulse" />
            <circle cx="120" cy="120" r="17" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
            <circle cx="120" cy="120" r="13.5" fill="url(#hero-node-2)" className="roadmap-node-core" />
            <text
              x="120"
              y="124"
              textAnchor="middle"
              fill="white"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', fontWeight: 600 }}
            >
              02
            </text>
            <text
              x="150"
              y="115"
              fill="var(--ink)"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '13.5px', fontWeight: 700 }}
            >
              Guided practice
            </text>
            <text
              x="150"
              y="132"
              fill="var(--muted-2)"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9px', letterSpacing: '0.04em' }}
            >
              EXERCISES · 60 MIN
            </text>
          </g>

          <g
            className="roadmap-node"
            tabIndex={0}
            role="img"
            aria-label="Step 3, Build a project: apply your skills, about 2 hours."
          >
            <title>Step 3 — Build a project: apply your skills, about 2 hours</title>
            <circle cx="214" cy="198" r="23" fill="var(--violet)" opacity="0.16" className="animate-node-pulse" />
            <circle cx="214" cy="198" r="17" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
            <circle cx="214" cy="198" r="13.5" fill="url(#hero-node-3)" className="roadmap-node-core" />
            <text
              x="214"
              y="202"
              textAnchor="middle"
              fill="white"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', fontWeight: 600 }}
            >
              03
            </text>
            <text
              x="244"
              y="193"
              fill="var(--ink)"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '13.5px', fontWeight: 700 }}
            >
              Build a project
            </text>
            <text
              x="244"
              y="210"
              fill="var(--muted-2)"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9px', letterSpacing: '0.04em' }}
            >
              APPLY · 2 HRS
            </text>
          </g>
        </svg>
      </div>

      <ul className="relative mt-2 space-y-2.5 border-t border-line/80 pt-4 text-[12px] text-muted">
        <li className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
          </span>
          <span>
            <span className="font-semibold text-ink-soft">Six visible criteria</span> — every score
            can be inspected and recomputed in your browser.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Link2 className="h-3 w-3" aria-hidden="true" />
          </span>
          <span>
            <span className="font-semibold text-ink-soft">Real web + YouTube sources</span> — links
            come from search APIs, never invented by a model.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-violet-soft text-violet">
            <Globe className="h-3 w-3" aria-hidden="true" />
          </span>
          <span>
            <span className="font-semibold text-ink-soft">Staged next steps</span> — move on when
            you can demonstrate each goal.
          </span>
        </li>
      </ul>
    </aside>
  )
}

export function Hero(): React.JSX.Element {
  const [fireworksRun, setFireworksRun] = useState(0)
  const seasonal = NEW_YEAR_THEME_ENABLED

  return (
    <section className="ny-hero relative overflow-hidden border-b border-line/80 bg-canvas">
      <div className="pointer-events-none absolute inset-0 bg-studio-mesh" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 bg-dotgrid opacity-40 mask-fade-radial"
        aria-hidden="true"
      />
      <div
        className="bg-orb-brand pointer-events-none absolute -top-24 left-1/2 h-72 w-[min(46rem,92vw)] -translate-x-1/2 rounded-full"
        aria-hidden="true"
      />
      {seasonal ? <FireworksOverlay run={fireworksRun} /> : null}

      <div className="container-page relative pt-4 pb-12 sm:pt-6 sm:pb-16 lg:pt-8 lg:pb-20">
        {seasonal ? (
          <NewYearHeroEmblem className="mx-auto mb-1 w-full max-w-[300px] px-2 sm:max-w-[340px] lg:max-w-[380px]" />
        ) : null}

        <div className="mx-auto max-w-3xl text-center">
          {seasonal ? (
            <>
              <div className="flex flex-col items-center gap-2">
                <p className="ny-edition-pill animate-fade-up inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-brand-ink uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  New Year Edition · 2027
                </p>
                <p
                  className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-line/90 bg-surface/90 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.13em] text-brand-ink uppercase shadow-[0_10px_26px_-22px_color-mix(in_oklab,var(--brand)_75%,transparent)]"
                  style={{ animationDelay: '60ms' }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified resources + structured learning roadmaps
                </p>
              </div>

              <h1
                className="animate-fade-up mt-5 font-display text-[clamp(2.2rem,6.2vw,4.35rem)] leading-[1.02] font-extrabold tracking-[-0.05em] text-ink"
                style={{ animationDelay: '90ms' }}
              >
                Happy New Year <span className="text-gradient">2027</span>
              </h1>

              <p
                className="ny-hero-tagline animate-fade-up mt-2 font-display text-[clamp(1.05rem,2.4vw,1.35rem)] leading-tight font-bold tracking-[-0.02em] text-ink-soft"
                style={{ animationDelay: '120ms' }}
              >
                Learn anything. Find the right path.
              </p>
            </>
          ) : (
            <>
              <p className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-brand/20 bg-surface/90 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.13em] text-brand-ink uppercase shadow-[0_10px_26px_-22px_color-mix(in_oklab,var(--brand)_75%,transparent)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Verified resources + structured learning roadmaps
              </p>
              <h1
                className="animate-fade-up mt-5 font-display text-[clamp(2.35rem,6.2vw,4.45rem)] leading-[1.02] font-extrabold tracking-[-0.05em] text-ink"
                style={{ animationDelay: '60ms' }}
              >
                Learn anything.
                <span className="mt-1 block text-gradient">Find the right path.</span>
              </h1>
            </>
          )}

          <p
            className="animate-fade-up mx-auto mt-3 max-w-2xl text-[14px] leading-relaxed text-muted sm:text-[15.5px]"
            style={{ animationDelay: '150ms' }}
          >
            Describe your goal and LearnScout finds real courses, docs and videos, scores them on six
            published criteria, and arranges the best matches into a staged learning roadmap.
          </p>

          {seasonal ? <NewYearQuoteStrip /> : null}

          <div
            className="animate-fade-up mt-5 flex flex-wrap justify-center gap-2"
            style={{ animationDelay: '210ms' }}
          >
            {TRUST_POINTS.map((point) => {
              const Icon = point.icon
              return (
                <span
                  key={point.label}
                  className="ny-trust-pill inline-flex items-center gap-1.5 rounded-full border border-line/90 bg-surface/90 px-3 py-1.5 text-[11.5px] font-semibold text-ink-soft shadow-[0_6px_16px_-14px_rgba(0,0,0,0.6)]"
                >
                  <Icon className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  {point.label}
                </span>
              )
            })}
          </div>

          {seasonal ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setFireworksRun((current) => current + 1)}
                className="ny-replay-btn inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-2/80 px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-brand-ink uppercase transition-[color,background-color,border-color,transform] duration-200 hover:border-brand/45 hover:bg-brand-soft active:scale-[0.97]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay 2027
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-9 grid min-w-0 grid-cols-1 items-start gap-5 sm:mt-11 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-6">
          <div
            className="animate-fade-up order-2 min-w-0 lg:sticky lg:top-24 lg:order-1"
            style={{ animationDelay: '300ms' }}
          >
            {seasonal ? (
              <TiltCard className="min-w-0">
                <RoadmapGraphic />
              </TiltCard>
            ) : (
              <RoadmapGraphic />
            )}
          </div>

          <div
            id="discover"
            className="animate-fade-up order-1 min-w-0 scroll-mt-28 lg:order-2"
            style={{ animationDelay: '220ms' }}
          >
            <div className="ny-hero-card relative rounded-[24px] border border-line/90 bg-surface/95 p-4 shadow-lift sm:p-5 lg:p-7">
              <div
                className="pointer-events-none absolute inset-x-8 -top-px h-px bg-linear-to-r from-transparent via-brand/70 to-transparent"
                aria-hidden="true"
              />
              <ResearchForm />
            </div>
            <p className="mt-3 text-center font-mono text-[9.5px] tracking-[0.08em] text-muted-2 uppercase">
              Real search results · 10–30s · No sign-up
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
