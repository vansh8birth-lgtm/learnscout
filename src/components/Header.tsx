import { useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, Menu, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useSavedResults } from '@/services/storage'

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'How it works', to: '/#how' },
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
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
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
    `inline-flex h-9 shrink-0 items-center rounded-full px-2.5 font-mono text-[10px] font-medium tracking-[0.1em] whitespace-nowrap uppercase transition duration-200 ${
      active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
    }`

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <div
        className={`mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 rounded-full border border-white/10 bg-[#16191f]/90 px-3 backdrop-blur-xl transition-shadow duration-200 sm:h-[60px] sm:px-4 ${
          scrolled
            ? 'shadow-[0_22px_48px_-26px_rgba(0,0,0,0.85)]'
            : 'shadow-[0_16px_36px_-28px_rgba(0,0,0,0.75)]'
        }`}
      >
        <Link
          to="/"
          className="inline-flex min-h-11 min-w-0 shrink-0 items-center rounded-full pr-1 pl-0.5 focus-visible:outline-none"
          aria-label="LearnScout home"
          onClick={() => setMobileOpen(false)}
        >
          <Logo size={30} tone="light" />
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
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0070f3] px-1 font-mono text-[9px] leading-none font-semibold text-white">
                {saved.length}
              </span>
            ) : null}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center justify-end">
          <Link
            to="/#discover"
            className="hidden h-9 items-center justify-center gap-1.5 rounded-full bg-white px-4 font-mono text-[10px] font-semibold tracking-[0.1em] text-[#111317] uppercase transition duration-200 hover:bg-neutral-200 active:scale-[0.98] md:inline-flex"
            onClick={() => setMobileOpen(false)}
          >
            Start
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition duration-200 hover:border-white/20 hover:bg-white/10 active:scale-[0.97] md:hidden"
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
          className="animate-fade-in mx-auto mt-2 max-h-[calc(100dvh-6rem)] w-full max-w-6xl overflow-y-auto rounded-2xl border border-white/10 bg-[#16191f]/95 p-3 shadow-2xl backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 items-center rounded-xl px-3 py-2.5 font-mono text-[11.5px] font-medium tracking-[0.08em] uppercase transition duration-200 ${
                  isActive(item.to)
                    ? 'bg-white/10 text-white'
                    : 'text-white/65 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-1 flex items-center gap-2">
              <Link
                to="/saved"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 flex-1 items-center justify-between rounded-xl px-3 py-2.5 font-mono text-[11.5px] font-medium tracking-[0.08em] uppercase transition duration-200 ${
                  pathname === '/saved'
                    ? 'bg-white/10 text-white'
                    : 'text-white/65 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  Saved results
                </span>
                {saved.length > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0070f3] px-1.5 text-[10px] font-semibold text-white">
                    {saved.length}
                  </span>
                ) : null}
              </Link>
              <ThemeToggle variant="dark" />
            </div>
            <Link
              to="/#discover"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 font-mono text-[11px] font-semibold tracking-[0.1em] text-[#111317] uppercase transition hover:bg-neutral-200"
            >
              Start
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
