import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { ChristmasSnowfall } from '@/components/ChristmasDecor'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import About from '@/pages/About'
import FAQ from '@/pages/FAQ'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import Privacy from '@/pages/Privacy'
import Results from '@/pages/Results'
import Saved from '@/pages/Saved'

function ScrollManager(): null {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const id = hash.slice(1)
      const frame = window.requestAnimationFrame(() => {
        const target = document.getElementById(id)
        if (!target) return
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'start',
        })
      })
      return () => window.cancelAnimationFrame(frame)
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash])

  return null
}

function SkipLink(): React.JSX.Element {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
    >
      Skip to content
    </a>
  )
}

export default function App(): React.JSX.Element {
  return (
    <>
      <ChristmasSnowfall />
      <div className="flex min-h-screen w-full max-w-full min-w-0 flex-col overflow-x-clip">
        <SkipLink />
        <ScrollManager />
        <Header />
        <main id="main" className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/results" element={<Results />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/about" element={<About />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/404" element={<NotFound />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </>
  )
}
