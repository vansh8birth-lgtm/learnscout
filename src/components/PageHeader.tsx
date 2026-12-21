import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}

export function PageHeader({ eyebrow, title, description, children }: PageHeaderProps): React.JSX.Element {
  return (
    <section className="relative overflow-hidden border-b border-line/80">
      <div className="pointer-events-none absolute inset-0 bg-studio-mesh" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 bg-dotgrid opacity-35 mask-fade-b"
        aria-hidden="true"
      />
      <div className="container-page relative py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl">
          <p className="eyebrow inline-flex rounded-full border border-brand/20 bg-surface/75 px-3 py-1.5 shadow-[0_8px_22px_-20px_color-mix(in_oklab,var(--brand)_70%,transparent)] backdrop-blur">
            {eyebrow}
          </p>
          <h1 className="mt-4 font-display text-[clamp(2rem,4.8vw,3.2rem)] leading-[1.06] font-extrabold tracking-[-0.04em] text-ink">
            {title}
          </h1>
          <span className="brand-rule mt-5" aria-hidden="true" />
          <p className="mt-4 max-w-2xl text-[14.5px] leading-relaxed text-muted">{description}</p>
          {children ? <div className="mt-6">{children}</div> : null}
        </div>
      </div>
    </section>
  )
}
