import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

const QUOTES = [
  'Make 2027 the year you actually finish what you start.',
  'Less doomscrolling. More shipping.',
  'One hard concept a week compounds louder than hype.',
  'New year, sharper fundamentals, real proof of work.',
] as const

const ROTATE_MS = 6000

export function NewYearQuoteStrip(): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [cycle, setCycle] = useState(0)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (paused || reducedMotion) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % QUOTES.length)
    }, ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [paused, reducedMotion, cycle])

  const go = (delta: number): void => {
    setIndex((current) => (current + delta + QUOTES.length) % QUOTES.length)
    setCycle((current) => current + 1)
  }

  const buttonClass =
    'ny-quote-btn inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-2 text-muted transition-[color,background-color,border-color] duration-200 hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink'

  return (
    <div
      className="ny-quote-strip mx-auto mt-5 flex w-full max-w-2xl min-w-0 items-center gap-1.5 rounded-2xl border border-line bg-surface/85 px-2.5 py-2 sm:gap-2.5 sm:px-3.5"
      role="group"
      aria-label="New Year 2027 reminder"
    >
      <button
        type="button"
        onClick={() => go(-1)}
        className={buttonClass}
        aria-label="Previous quote"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1 overflow-hidden">
        <p
          key={index}
          className={`ny-quote-text font-display text-[12.5px] leading-snug font-semibold text-ink-soft text-balance sm:text-[14.5px] ${
            reducedMotion ? '' : 'ny-quote-animate'
          }`}
          aria-live="polite"
          aria-atomic="true"
        >
          “{QUOTES[index]}”
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setPaused((current) => !current)}
          className={buttonClass}
          aria-label={paused ? 'Play quote rotation' : 'Pause quote rotation'}
          aria-pressed={paused}
        >
          {paused ? (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          className={buttonClass}
          aria-label="Next quote"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
