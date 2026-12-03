import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}

export function PageHeader({ eyebrow, title, description, children }: PageHeaderProps): React.JSX.Element {
  return (
    <section className="relative overflow-hidden border-b border-line/70">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow opacity-60" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-dotgrid opacity-25 mask-fade-b" aria-hidden="true" />
      <div className="container-page relative py-12 sm:py-16">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-[clamp(2rem,4.4vw,3rem)] leading-[1.08] font-semibold tracking-[-0.035em] text-ink">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-[14.5px] leading-relaxed text-muted">{description}</p>
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </section>
  )
}
