import { scoreBand } from '@/utils/scoring'

interface ScoreRingProps {
  score: number
  size?: number
  stroke?: number
  className?: string
}

export function ScoreRing({ score, size = 64, stroke = 5, className = '' }: ScoreRingProps): React.JSX.Element {
  const band = scoreBand(score)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const progress = Math.min(1, Math.max(0, score / 10))

  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`LearnScout Match Score: ${score} out of 10. ${band.label}.`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={band.color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[17px] leading-none font-bold tabular-nums text-ink">
          {score.toFixed(1)}
        </span>
        <span className="mt-0.5 text-[8.5px] leading-none font-medium text-muted-2">/ 10</span>
      </div>
    </div>
  )
}
