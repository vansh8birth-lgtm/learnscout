import { useEffect, useState } from 'react'
import { Bookmark, Menu, Sparkles, X } from 'lucide-react'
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

  return (
    <header
      className={`sticky top-0 z-50 border-b border-line/80 bg-canvas/90 backdrop-blur-xl transition-shadow duration-200 ${
        scrolled ? 'shadow-[0_10px_30px_-24px_rgba(15,23,42,0.45)]' : ''
      }`}
    >
      <div className="container-page flex h-16 items-center justify-between gap-2 sm:h-[68px] sm:gap-4">
        <Link
          to="/"
          className="inline-flex min-h-11 min-w-0 shrink-0 items-center rounded-xl focus-visible:outline-none"
          aria-label="LearnScout home"
          onClick={() => setMobileOpen(false)}
        >
          <Logo />
        </Link>

        <nav aria-label="Main navigation" className="hidden min-w-0 items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-[13.5px] font-medium whitespace-nowrap transition duration-200 ${
                isActive(item.to)
                  ? 'bg-surface-3 text-ink'
                  : 'text-muted hover:bg-surface-3/70 hover:text-ink'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/saved"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-muted transition duration-200 hover:border-line-strong hover:text-ink active:scale-[0.97]"
            aria-label={saved.length > 0 ? `Saved results (${saved.length})` : 'Saved results'}
            title="Saved results"
          >
            <Bookmark className="h-[18px] w-[18px]" aria-hidden="true" />
            {saved.length > 0 ? (
              <span className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                {saved.length}
              </span>
            ) : null}
          </Link>

          <ThemeToggle />

          <Link
            to="/#discover"
            className="btn-primary hidden h-11 px-4 text-[13px] md:inline-flex lg:px-4 xl:px-5"
            onClick={() => setMobileOpen(false)}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Find resources
          </Link>

          <button
            type="button"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-muted transition duration-200 hover:border-line-strong hover:text-ink active:scale-[0.97] lg:hidden"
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
          className="animate-fade-in max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-canvas/98 px-4 pt-3 pb-5 lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="mx-auto flex max-w-6xl flex-col gap-1.5">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 items-center rounded-xl px-3 py-2.5 text-[14px] font-medium transition duration-200 ${
                  isActive(item.to) ? 'bg-surface-3 text-ink' : 'text-muted hover:bg-surface-3'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/saved"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-11 items-center justify-between rounded-xl px-3 py-2.5 text-[14px] font-medium text-muted transition duration-200 hover:bg-surface-3"
            >
              <span className="flex items-center gap-2">
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                Saved results
              </span>
              {saved.length > 0 ? <span className="pill">{saved.length}</span> : null}
            </Link>
            <Link
              to="/#discover"
              onClick={() => setMobileOpen(false)}
              className="btn-primary mt-2 min-h-12 w-full"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Find my resources
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
