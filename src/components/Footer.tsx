import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/ThemeToggle'
import { CONTACT_EMAIL } from '@/config'

const PRODUCT_LINKS = [
  { label: 'Find resources', to: '/#discover' },
  { label: 'How it works', to: '/#how' },
  { label: 'Features', to: '/#features' },
  { label: 'Saved results', to: '/saved' },
]

const LEARN_LINKS = [
  { label: 'About LearnScout', to: '/about' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Contact', to: '/about#contact' },
]

const EXTERNAL_LINKS = [
  { label: 'Tavily Search', href: 'https://www.tavily.com' },
  { label: 'YouTube Data API', href: 'https://developers.google.com/youtube/v3' },
  { label: 'Google Gemini', href: 'https://ai.google.dev' },
]

export function Footer(): React.JSX.Element {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-24 border-t border-line/80 bg-surface/65">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.1fr]">
          <div>
            <Link to="/" aria-label="LearnScout home" className="inline-block rounded-xl">
              <Logo />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Real resources, evaluated against your goals, with a roadmap you can actually follow.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-medium text-muted shadow-[0_8px_20px_-20px_rgba(30,27,75,0.4)]">
              <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              No account or personal details required
            </p>
          </div>

          <div>
            <h2 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-2 uppercase">
              Product
            </h2>
            <ul className="mt-4 space-y-2.5">
              {PRODUCT_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13.5px] text-muted transition-colors duration-200 hover:text-brand-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-2 uppercase">
              Learn
            </h2>
            <ul className="mt-4 space-y-2.5">
              {LEARN_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13.5px] text-muted transition-colors duration-200 hover:text-brand-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-2 uppercase">
              Research sources
            </h2>
            <ul className="mt-4 space-y-2.5">
              {EXTERNAL_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[13.5px] text-muted transition-colors duration-200 hover:text-brand-ink"
                  >
                    {item.label}
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted-2">
              LearnScout uses these services to find and evaluate resources. It is not affiliated with
              them.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[11.5px] text-muted-2 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} LearnScout. Match scores are relative guides, not guarantees.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/privacy" className="transition-colors hover:text-ink">
              Privacy
            </Link>
            {CONTACT_EMAIL ? (
              <a href={`mailto:${CONTACT_EMAIL}`} className="transition-colors hover:text-ink">
                {CONTACT_EMAIL}
              </a>
            ) : (
              <Link to="/about#contact" className="transition-colors hover:text-ink">
                Contact &amp; feedback
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  )
}
