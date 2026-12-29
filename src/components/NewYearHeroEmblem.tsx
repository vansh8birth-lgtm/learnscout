interface NewYearHeroEmblemProps {
  className?: string
}

/**
 * Hanging 2027 numerals, stars and baubles on thin metallic threads.
 * Pure inline SVG: pointer-events are disabled in CSS and it scales inside
 * its own viewBox so it can never introduce horizontal overflow.
 */
export function NewYearHeroEmblem({
  className = '',
}: NewYearHeroEmblemProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 320 138"
      fill="none"
      role="presentation"
      aria-hidden="true"
      className={`ny-hero-emblem pointer-events-none h-auto w-full max-w-full overflow-hidden select-none ${className}`}
    >
      <defs>
        <linearGradient id="ny-emblem-gold" x1="60" y1="40" x2="260" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff0b3" />
          <stop offset="0.34" stopColor="#f5d061" />
          <stop offset="0.72" stopColor="#d4af37" />
          <stop offset="1" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="ny-emblem-thread" x1="0" y1="0" x2="0" y2="138" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f5d061" stopOpacity="0.08" />
          <stop offset="0.45" stopColor="#f5d061" stopOpacity="0.5" />
          <stop offset="1" stopColor="#d4af37" stopOpacity="0.85" />
        </linearGradient>
        <radialGradient id="ny-bauble-gold" cx="0.34" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#fff6d5" />
          <stop offset="0.42" stopColor="#f5d061" />
          <stop offset="0.8" stopColor="#b8860b" />
          <stop offset="1" stopColor="#92400e" />
        </radialGradient>
        <radialGradient id="ny-bauble-crimson" cx="0.34" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#fecaca" />
          <stop offset="0.42" stopColor="#dc2626" />
          <stop offset="0.82" stopColor="#92400e" />
          <stop offset="1" stopColor="#450a0a" />
        </radialGradient>
      </defs>

      {/* Thin metallic threads */}
      <g stroke="url(#ny-emblem-thread)" strokeWidth="1">
        <line x1="34" y1="0" x2="34" y2="53" />
        <line x1="68" y1="0" x2="68" y2="35" />
        <line x1="106" y1="0" x2="106" y2="42" />
        <line x1="142" y1="0" x2="142" y2="42" />
        <line x1="178" y1="0" x2="178" y2="42" />
        <line x1="214" y1="0" x2="214" y2="42" />
        <line x1="252" y1="0" x2="252" y2="33" />
        <line x1="286" y1="0" x2="286" y2="58" />
      </g>

      {/* Left gold bauble */}
      <g className="ny-hang ny-hang-1">
        <line x1="34" y1="0" x2="34" y2="53" stroke="url(#ny-emblem-thread)" strokeWidth="1" />
        <rect x="31.5" y="51" width="5" height="5" rx="1.2" fill="#d4af37" />
        <circle cx="34" cy="67" r="11" fill="url(#ny-bauble-gold)" />
        <ellipse cx="30" cy="62.5" rx="3.2" ry="2" fill="#fff8dc" opacity="0.72" transform="rotate(-28 30 62.5)" />
      </g>

      {/* Left star */}
      <g className="ny-hang ny-hang-2">
        <line x1="68" y1="0" x2="68" y2="35" stroke="url(#ny-emblem-thread)" strokeWidth="1" />
        <path
          d="M68 35L71.4 43.2L80 44.1L73.5 49.8L75.5 58.2L68 53.6L60.5 58.2L62.5 49.8L56 44.1L64.6 43.2L68 35Z"
          fill="url(#ny-emblem-gold)"
        />
      </g>

      {/* Hanging 2027 numerals, each digit on its own thread */}
      <g className="ny-hang ny-hang-3">
        <text
          x="92"
          y="86"
          fill="url(#ny-emblem-gold)"
          style={{
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            fontSize: '48px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
          }}
        >
          2
        </text>
        <text
          x="128"
          y="86"
          fill="url(#ny-emblem-gold)"
          style={{
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            fontSize: '48px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
          }}
        >
          0
        </text>
        <text
          x="164"
          y="86"
          fill="url(#ny-emblem-gold)"
          style={{
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            fontSize: '48px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
          }}
        >
          2
        </text>
        <text
          x="200"
          y="86"
          fill="url(#ny-emblem-gold)"
          style={{
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            fontSize: '48px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
          }}
        >
          7
        </text>
        <circle cx="106" cy="43" r="2.1" fill="#f5d061" />
        <circle cx="142" cy="43" r="2.1" fill="#d4af37" />
        <circle cx="178" cy="43" r="2.1" fill="#f5d061" />
        <circle cx="214" cy="43" r="2.1" fill="#d4af37" />
      </g>

      {/* Right star */}
      <g className="ny-hang ny-hang-4">
        <line x1="252" y1="0" x2="252" y2="33" stroke="url(#ny-emblem-thread)" strokeWidth="1" />
        <path
          d="M252 33L255.4 41.2L264 42.1L257.5 47.8L259.5 56.2L252 51.6L244.5 56.2L246.5 47.8L240 42.1L248.6 41.2L252 33Z"
          fill="url(#ny-emblem-gold)"
        />
      </g>

      {/* Right crimson bauble */}
      <g className="ny-hang ny-hang-5">
        <line x1="286" y1="0" x2="286" y2="58" stroke="url(#ny-emblem-thread)" strokeWidth="1" />
        <rect x="283.5" y="56" width="5" height="5" rx="1.2" fill="#d4af37" />
        <circle cx="286" cy="72" r="10" fill="url(#ny-bauble-crimson)" />
        <ellipse cx="282.5" cy="67.8" rx="2.8" ry="1.8" fill="#fff5f5" opacity="0.62" transform="rotate(-28 282.5 67.8)" />
      </g>

      {/* Fine gold sparks */}
      <g fill="#f5d061">
        <path d="M106 30L107.4 34.2L111.6 35.6L107.4 37L106 41.2L104.6 37L100.4 35.6L104.6 34.2L106 30Z" opacity="0.85" />
        <path d="M216 28L217.2 31.6L220.8 32.8L217.2 34L216 37.6L214.8 34L211.2 32.8L214.8 31.6L216 28Z" opacity="0.72" />
        <circle cx="188" cy="54" r="1.4" opacity="0.7" />
        <circle cx="20" cy="98" r="1.3" opacity="0.55" />
        <circle cx="304" cy="102" r="1.5" opacity="0.6" />
        <circle cx="196" cy="96" r="1.2" opacity="0.58" />
      </g>
    </svg>
  )
}
