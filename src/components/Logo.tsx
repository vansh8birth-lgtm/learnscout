interface LogoProps {
  size?: number
  showWordmark?: boolean
  className?: string
}

export function Logo({ size = 38, showWordmark = true, className = '' }: LogoProps): React.JSX.Element {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="11" fill="var(--brand)" />
        <circle cx="20" cy="20" r="11.25" stroke="white" strokeOpacity="0.3" strokeWidth="1.2" />
        <path
          d="M27.6 12.4L22.15 22.15L12.4 27.6L17.85 17.85L27.6 12.4Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="20" cy="20" r="1.9" fill="var(--brand)" />
      </svg>
      {showWordmark ? (
        <span className="text-[19px] leading-none font-semibold tracking-[-0.02em] text-ink">
          Learn<span className="text-brand">Scout</span>
        </span>
      ) : null}
    </span>
  )
}
