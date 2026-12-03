import { useId } from 'react'

interface LogoProps {
  size?: number
  showWordmark?: boolean
  className?: string
}

export function Logo({ size = 38, showWordmark = true, className = '' }: LogoProps): React.JSX.Element {
  const gradientId = useId()

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_6px_14px_rgba(79,70,229,0.28)]"
      >
        <defs>
          <linearGradient id={gradientId} x1="4" y1="2" x2="37" y2="39" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" />
            <stop offset="0.55" stopColor="#4F46E5" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill={`url(#${gradientId})`} />
        <circle cx="20" cy="20" r="11.25" stroke="white" strokeOpacity="0.28" strokeWidth="1.2" />
        <path
          d="M27.6 12.4L22.15 22.15L12.4 27.6L17.85 17.85L27.6 12.4Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="20" cy="20" r="1.9" fill="#4F46E5" />
      </svg>
      {showWordmark ? (
        <span className="text-[19px] leading-none font-semibold tracking-[-0.02em] text-ink">
          Learn<span className="text-brand">Scout</span>
        </span>
      ) : null}
    </span>
  )
}
