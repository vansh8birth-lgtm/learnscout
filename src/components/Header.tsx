import { useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, Menu, Sparkles, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useSavedResults } from '@/services/storage'

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'How It Works', to: '/#how' },
  { label: 'Features', to: '/#features' },
  { label: 'About', to: '/about' },
  { label: 'FAQ', to: '/faq' },
] as const

export function Header(): React.JSX.Element {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { pathname, hash } = useLocation()
  const saved = useSavedResults()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, hash])

  useEffect(() => {
    // Coalesce scroll events into one read per animation frame so the sticky
    // header does not trigger extra renders during fast scrolling.
    let frame = 0
    const update = () => {
      frame = 0
      setScrolled(window.scrollY > 8)
    }
    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const isActive = (to: string): boolean => {
    if (to === '/') return pathname === '/'
    if (to.startsWith('/#')) return pathname === '/' && hash === to.slice(1)
    return pathname === to
  }

  const linkClass = (active: boolean): string =>
    `inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[12.5px] font-semibold whitespace-nowrap transition-colors duration-200 ${
      active
        ? 'bg-brand-soft text-brand-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--brand)_18%,transparent)]'
        : 'text-muted hover:bg-surface-2 hover:text-ink'
    }`

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <div
        className={`mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 rounded-full border border-line/80 bg-surface/95 px-2.5 transition-[background-color,border-color] duration-300 sm:h-[60px] sm:px-3 ${
          scrolled
            ? 'border-line bg-surface shadow-[0_20px_44px_-26px_rgba(30,27,75,0.42)]'
            : 'shadow-[0_12px_30px_-24px_rgba(30,27,75,0.35)]'
        }`}
      >
        <Link
          to="/"
          className="inline-flex min-h-11 min-w-0 shrink-0 items-center rounded-full pr-1 pl-1 focus-visible:outline-none"
          aria-label="LearnScout home"
          onClick={() => setMobileOpen(false)}
        >
          <Logo size={32} />
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 md:flex"
        >
          {NAV_ITEMS.map((item) => (
            <Link key={item.to} to={item.to} className={linkClass(isActive(item.to))}>
              {item.label}
            </Link>
          ))}
          <Link to="/saved" className={linkClass(pathname === '/saved')}>
            Saved
            {saved.length > 0 ? (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[9px] leading-none font-semibold text-white">
                {saved.length}
              </span>
            ) : null}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <Link
            to="/#discover"
            className="btn-primary hidden h-9 min-h-9 rounded-full px-4 text-[12px] tracking-[0.01em] lg:inline-flex"
            onClick={() => setMobileOpen(false)}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Start learning
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-2/80 text-ink transition-[transform,background-color,border-color] duration-200 hover:border-brand/30 hover:bg-brand-soft active:scale-[0.97] md:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div
          id="mobile-navigation"
          className="animate-fade-in mx-auto mt-2 max-h-[calc(100dvh-6rem)] w-full max-w-6xl overflow-y-auto rounded-2xl border border-line bg-surface p-3 shadow-lift md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 items-center rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors duration-200 ${
                  isActive(item.to)
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-1 flex items-center gap-2">
              <Link
                to="/saved"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 flex-1 items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-colors duration-200 ${
                  pathname === '/saved'
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  Saved
                </span>
                {saved.length > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 font-mono text-[10px] font-semibold text-white">
                    {saved.length}
                  </span>
                ) : null}
              </Link>
              <ThemeToggle />
            </div>
            <Link
              to="/#discover"
              onClick={() => setMobileOpen(false)}
              className="btn-primary mt-2 min-h-12 w-full rounded-xl px-5 text-[13px]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Start learning
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
