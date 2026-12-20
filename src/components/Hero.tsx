import { Globe, Link2, ShieldCheck } from 'lucide-react'
import { ResearchForm } from '@/components/ResearchForm'

const STATS = [
  { label: 'REAL LINKS', detail: 'Only found sources' },
  { label: 'AI SCORED', detail: 'Six visible criteria' },
  { label: 'FREE FOREVER', detail: 'No account needed' },
] as const

const TRUST_POINTS = [
  { icon: ShieldCheck, label: 'No invented links' },
  { icon: Globe, label: 'Live web + YouTube' },
  { icon: Link2, label: 'Dead links filtered' },
] as const

function StampBadge(): React.JSX.Element {
  return (
    <div className="inline-flex items-center gap-4" aria-hidden="true">
      <svg
        viewBox="0 0 128 128"
        className="animate-stamp-spin h-24 w-24 shrink-0 text-white/70"
      >
        <defs>
          <path
            id="stamp-ring"
            d="M 64,64 m -46,0 a 46,46 0 1,1 92,0 a 46,46 0 1,1 -92,0"
          />
        </defs>
        <circle cx="64" cy="64" r="60" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
        <circle
          cx="64"
          cy="64"
          r="34"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1"
          strokeDasharray="2 4"
        />
        <text
          fill="currentColor"
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '8px',
            letterSpacing: '0.1em',
          }}
        >
          <textPath href="#stamp-ring" startOffset="0%">
            REAL SOURCES • AI SCORED • NO INVENTED LINKS •
          </textPath>
        </text>
        <text
          x="64"
          y="61"
          textAnchor="middle"
          fill="white"
          style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '19px', fontWeight: 700 }}
        >
          10
        </text>
        <text
          x="64"
          y="73"
          textAnchor="middle"
          fill="currentColor"
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '6.5px',
            letterSpacing: '0.12em',
          }}
        >
          POINT SCORE
        </text>
      </svg>
      <div className="hidden xl:block">
        <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-white/80 uppercase">
          Six criteria
        </p>
        <p className="mt-1 max-w-[10.5rem] font-mono text-[9px] leading-relaxed tracking-[0.04em] text-white/40 uppercase">
          Recomputed in your browser on every result card.
        </p>
      </div>
    </div>
  )
}

export function Hero(): React.JSX.Element {
  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-[#111317] text-white">
      <div className="pointer-events-none absolute inset-0 bg-editorial-grid" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden="true" />

      <div className="container-page relative pt-4 pb-10 sm:pt-7 sm:pb-14 lg:pt-9 lg:pb-16">
        <div className="grid grid-cols-1 items-start gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-10 xl:gap-14">
          <div className="min-w-0 animate-fade-up">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2.5 sm:gap-x-8 sm:gap-y-3">
              {STATS.map((stat) => (
                <div key={stat.label} className="border-b-2 border-[#0070f3] pb-1.5">
                  <p className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-white uppercase sm:text-[11px]">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 hidden font-mono text-[9px] tracking-[0.06em] text-white/40 uppercase sm:block">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative mt-4 sm:mt-6">
              <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#6fb6ff] uppercase">
                // real sources only
              </p>
              <h1 className="mt-2 font-display text-[clamp(2.65rem,11vw,5.2rem)] leading-[0.88] font-bold tracking-[-0.055em] text-white uppercase">
                LearnScout
              </h1>
              <p className="mt-3 max-w-[31rem] text-[14px] leading-relaxed text-white/65 sm:mt-4 sm:text-[15.5px]">
                Learn anything. Find the right path.
              </p>
            </div>

            <div className="mt-5 hidden flex-wrap gap-x-4 gap-y-1.5 sm:flex">
              {TRUST_POINTS.map((point) => {
                const Icon = point.icon
                return (
                  <span
                    key={point.label}
                    className="inline-flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.06em] text-white/45 uppercase"
                  >
                    <Icon className="h-3 w-3 text-[#6fb6ff]" aria-hidden="true" />
                    {point.label}
                  </span>
                )
              })}
            </div>

            <div className="mt-7 hidden md:block">
              <StampBadge />
            </div>
          </div>

          <div
            id="discover"
            className="min-w-0 w-full animate-fade-up scroll-mt-28"
            style={{ animationDelay: '90ms' }}
          >
            <div className="rounded-2xl border border-white/10 bg-surface p-4 text-ink shadow-[0_34px_80px_-44px_rgba(0,0,0,0.9)] sm:p-5 lg:p-6">
              <ResearchForm />
            </div>
            <p className="mt-3 text-center font-mono text-[9.5px] tracking-[0.04em] text-white/35 uppercase">
              Real results · 10–30s · No sign-up
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
