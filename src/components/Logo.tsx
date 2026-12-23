import { Snowflake } from 'lucide-react'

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
      <span className="relative inline-flex shrink-0">
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <defs>
            <linearGradient id="ls-mark-gradient" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#2563EB" />
              <stop offset="0.58" stopColor="#1D4ED8" />
              <stop offset="1" stopColor="#1E1B4B" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" rx="12" fill="url(#ls-mark-gradient)" />
          <path
            d="M11 27.5C15.5 27.5 15.2 14 20.4 14C24.6 14 24.4 26 29.5 26"
            stroke="white"
            strokeOpacity="0.42"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="2.2 3.2"
          />
          <circle cx="11" cy="27.5" r="2.1" fill="#5EEAD4" />
          <circle cx="20.4" cy="14" r="2.4" fill="white" />
          <circle cx="29.5" cy="26" r="2.1" fill="#93C5FD" />
          <path
            d="M20.4 7.5L22.9 14.9L30.5 17.5L22.9 20.1L20.4 27.5L17.9 20.1L10.3 17.5L17.9 14.9L20.4 7.5Z"
            fill="white"
            fillOpacity="0.16"
          />
        </svg>
        <Snowflake
          aria-hidden="true"
          strokeWidth={2.6}
          className="christmas-logo-flake pointer-events-none absolute -top-1.5 -right-1.5 hidden h-4 w-4"
        />
      </span>
      {showWordmark ? (
        <span
          className={`font-display text-[19px] leading-none font-extrabold tracking-[-0.035em] ${
            tone === 'light' ? 'text-white' : 'text-ink'
          }`}
        >
          Learn
          <span className={tone === 'light' ? 'text-[#93C5FD]' : 'text-brand'}>Scout</span>
        </span>
      ) : null}
    </span>
  )
}
