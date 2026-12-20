interface LogoProps {
  size?: number
  showWordmark?: boolean
  tone?: 'default' | 'light'
  className?: string
}

export function Logo({
  size = 38,
  showWordmark = true,
  tone = 'default',
  className = '',
}: LogoProps): React.JSX.Element {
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
        <rect width="40" height="40" rx="10" fill="#0070f3" />
        <circle cx="20" cy="20" r="11.25" stroke="white" strokeOpacity="0.3" strokeWidth="1.2" />
        <path
          d="M27.6 12.4L22.15 22.15L12.4 27.6L17.85 17.85L27.6 12.4Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="20" cy="20" r="1.9" fill="#0070f3" />
      </svg>
      {showWordmark ? (
        <span
          className={`font-display text-[19px] leading-none font-bold tracking-[-0.03em] ${
            tone === 'light' ? 'text-white' : 'text-ink'
          }`}
        >
          Learn
          <span className={tone === 'light' ? 'text-[#6fb6ff]' : 'text-brand'}>Scout</span>
        </span>
      ) : null}
    </span>
  )
}
