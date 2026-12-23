import type { CSSProperties } from 'react'

interface Snowflake {
  left: number
  size: number
  delay: number
  duration: number
  drift: number
  opacity: number
}

// 22 lightweight CSS-only flakes: deterministic positions, varied sizes/drift.
const SNOWFLAKES: Snowflake[] = [
  { left: 4, size: 4, delay: -2, duration: 18, drift: 18, opacity: 0.6 },
  { left: 9, size: 6, delay: -11, duration: 24, drift: -22, opacity: 0.45 },
  { left: 14, size: 3, delay: -6, duration: 16, drift: 12, opacity: 0.75 },
  { left: 19, size: 5, delay: -17, duration: 26, drift: -16, opacity: 0.5 },
  { left: 24, size: 7, delay: -4, duration: 21, drift: 24, opacity: 0.4 },
  { left: 29, size: 3, delay: -13, duration: 15, drift: -10, opacity: 0.8 },
  { left: 34, size: 5, delay: -20, duration: 25, drift: 20, opacity: 0.55 },
  { left: 39, size: 4, delay: -8, duration: 19, drift: -26, opacity: 0.65 },
  { left: 44, size: 6, delay: -15, duration: 23, drift: 14, opacity: 0.45 },
  { left: 49, size: 3, delay: -1, duration: 17, drift: -12, opacity: 0.7 },
  { left: 54, size: 5, delay: -9, duration: 20, drift: 28, opacity: 0.5 },
  { left: 59, size: 4, delay: -19, duration: 24, drift: -20, opacity: 0.6 },
  { left: 64, size: 7, delay: -5, duration: 22, drift: 16, opacity: 0.4 },
  { left: 69, size: 3, delay: -12, duration: 16, drift: -14, opacity: 0.8 },
  { left: 74, size: 5, delay: -22, duration: 26, drift: 22, opacity: 0.5 },
  { left: 79, size: 4, delay: -7, duration: 18, drift: -18, opacity: 0.65 },
  { left: 84, size: 6, delay: -14, duration: 23, drift: 26, opacity: 0.45 },
  { left: 89, size: 3, delay: -3, duration: 15, drift: -24, opacity: 0.75 },
  { left: 93, size: 5, delay: -16, duration: 21, drift: 12, opacity: 0.55 },
  { left: 96, size: 4, delay: -10, duration: 19, drift: -16, opacity: 0.6 },
  { left: 67, size: 4, delay: -21, duration: 25, drift: 10, opacity: 0.5 },
  { left: 17, size: 4, delay: -24, duration: 27, drift: 20, opacity: 0.5 },
]

export function ChristmasSnowfall(): React.JSX.Element {
  return (
    <div className="christmas-snowfall" aria-hidden="true">
      {SNOWFLAKES.map((flake, index) => (
        <span
          key={index}
          className="christmas-snowflake"
          style={
            {
              '--snow-left': `${flake.left}%`,
              '--snow-size': `${flake.size}px`,
              '--snow-delay': `${flake.delay}s`,
              '--snow-duration': `${flake.duration}s`,
              '--snow-drift': `${flake.drift}px`,
              '--snow-drift-alt': `${-flake.drift}px`,
              '--snow-opacity': `${flake.opacity}`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

interface ChristmasTreeProps {
  className?: string
}

export function ChristmasTree({ className = '' }: ChristmasTreeProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 160 190"
      fill="none"
      role="presentation"
      aria-hidden="true"
      className={`christmas-tree ${className}`}
    >
      <defs>
        <linearGradient id="xmas-tree-bottom" x1="80" y1="92" x2="80" y2="166" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#15803d" />
          <stop offset="1" stopColor="#14532d" />
        </linearGradient>
        <linearGradient id="xmas-tree-middle" x1="80" y1="58" x2="80" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22c55e" />
          <stop offset="1" stopColor="#166534" />
        </linearGradient>
        <linearGradient id="xmas-tree-top" x1="80" y1="30" x2="80" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
      </defs>

      {/* Soft snow mound */}
      <ellipse cx="80" cy="181" rx="40" ry="6" fill="#e2e8f0" opacity="0.7" />

      {/* Trunk */}
      <rect x="73" y="158" width="14" height="23" rx="4" fill="#92400e" />

      {/* Layered evergreen triangles */}
      <path d="M80 90L143 163H17L80 90Z" fill="url(#xmas-tree-bottom)" />
      <path d="M80 58L130 130H30L80 58Z" fill="url(#xmas-tree-middle)" />
      <path d="M80 30L117 99H43L80 30Z" fill="url(#xmas-tree-top)" />

      {/* Frosted edge highlights */}
      <path d="M80 30L117 99" stroke="#bbf7d0" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M80 58L130 130" stroke="#86efac" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M80 90L143 163" stroke="#86efac" strokeOpacity="0.28" strokeWidth="1.5" strokeLinecap="round" />

      {/* Tiny red / gold ornaments */}
      <circle cx="62" cy="140" r="4.2" fill="#dc2626" />
      <circle cx="98" cy="143" r="3.8" fill="#f59e0b" />
      <circle cx="80" cy="124" r="3.4" fill="#fde047" />
      <circle cx="51" cy="122" r="3" fill="#f59e0b" />
      <circle cx="108" cy="121" r="3.2" fill="#ef4444" />
      <circle cx="68" cy="96" r="3" fill="#fde047" />
      <circle cx="93" cy="94" r="3.1" fill="#dc2626" />
      <circle cx="80" cy="76" r="2.6" fill="#f59e0b" />
      <circle cx="71" cy="70" r="2.2" fill="#fff7ed" />
      <circle cx="88" cy="112" r="2.2" fill="#fff7ed" />
      <circle cx="44" cy="148" r="2.4" fill="#ef4444" />
      <circle cx="117" cy="151" r="2.4" fill="#facc15" />

      {/* Gold star with subtle opacity twinkle */}
      <g className="christmas-tree-star">
        <path
          d="M80 6L86.8 22.5L104.5 24L91 35.5L95.2 53L80 43.4L64.8 53L69 35.5L55.5 24L73.2 22.5L80 6Z"
          fill="#facc15"
        />
        <path
          d="M80 14L83.4 22.8L92.6 23.7L85.6 29.7L87.8 39L80 33.9L72.2 39L74.4 29.7L67.4 23.7L76.6 22.8L80 14Z"
          fill="#fef08a"
          opacity="0.85"
        />
      </g>
    </svg>
  )
}
