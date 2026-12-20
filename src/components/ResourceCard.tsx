import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  ExternalLink,
  Gauge,
  Info,
  Languages,
  Link2,
  MessageSquare,
  Minus,
  Sparkles,
  ThumbsUp,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { ScoreRing } from '@/components/ScoreRing'
import {
  COST_LABELS,
  DIFFICULTY_LABELS,
  FORMAT_DISPLAY,
  LEVEL_FIT_LABELS,
  LINK_STATUS_LABELS,
} from '@/utils/labels'
import { formatCount, formatDate, formatDuration } from '@/utils/format'
import { SCORING_CRITERIA, type Cost, type LinkStatus, type Resource } from '@/types'
import { isScoreConsistent, scoreBand, scoreFromBreakdown } from '@/utils/scoring'

interface ResourceCardProps {
  resource: Resource
  index?: number
}

const COST_STYLES: Record<Cost, string> = {
  free: 'border-success/25 bg-success-soft text-success',
  paid: 'border-violet/25 bg-violet-soft text-violet',
  freemium: 'border-brand/20 bg-brand-soft text-brand-ink',
  unknown: 'border-line bg-surface-3 text-muted',
}

const LINK_STYLES: Record<LinkStatus, { className: string; icon: typeof CircleCheck }> = {
  verified: { className: 'border-success/25 bg-success-soft text-success', icon: CircleCheck },
  unverified: { className: 'border-warning/25 bg-warning-soft text-warning', icon: CircleHelp },
  unavailable: { className: 'border-danger/25 bg-danger-soft text-danger', icon: CircleX },
  'not-checked': { className: 'border-line bg-surface-3 text-muted', icon: Minus },
}

export function ResourceCard({ resource, index = 0 }: ResourceCardProps): React.JSX.Element {
  const band = scoreBand(resource.score)
  const consistent = isScoreConsistent(resource.score, resource.breakdown)
  const recomputed = scoreFromBreakdown(resource.breakdown)
  const linkStyle = LINK_STYLES[resource.linkStatus]
  const LinkIcon = linkStyle.icon
  const published = formatDate(resource.publishedDate)
  const duration = formatDuration(resource.durationMinutes)
  const views = formatCount(resource.viewCount)
  const likes = formatCount(resource.likeCount)
  const comments = formatCount(resource.commentCount)
  const subscribers = formatCount(resource.channelSubscribers)
  const engagement =
    resource.engagementRate !== null && resource.engagementRate !== undefined
      ? `${(resource.engagementRate * 100).toFixed(1)}%`
      : null
  const publishedYear = (() => {
    if (!resource.publishedDate) return null
    const date = new Date(resource.publishedDate)
    return Number.isNaN(date.getTime()) ? null : date.getFullYear()
  })()
  const difficulty =
    resource.difficulty && resource.difficulty !== 'unknown'
      ? DIFFICULTY_LABELS[resource.difficulty]
      : null
  const levelFit =
    resource.levelFit && resource.levelFit !== 'unknown'
      ? LEVEL_FIT_LABELS[resource.levelFit]
      : null
  const showsThumbnail = resource.format === 'video' && Boolean(resource.thumbnailUrl)

  return (
    <article
      id={`resource-${resource.id}`}
      className="card resource-card animate-fade-up scroll-mt-24 overflow-hidden transition duration-200 hover:border-brand/35 hover:shadow-lift"
      style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}
    >
      <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-2">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
          <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
          <span className="h-2 w-2 rounded-full bg-[#28c840]" />
        </span>
        <span className="ml-1.5 min-w-0 flex-1 truncate rounded border border-line bg-surface px-2 py-0.5 font-mono text-[9.5px] tracking-[0.02em] text-muted">
          {resource.domain}
        </span>
        <span className="shrink-0 font-mono text-[9px] font-medium tracking-[0.08em] text-muted-2 uppercase">
          {resource.source === 'youtube' ? 'YouTube' : 'Tavily'}
        </span>
      </div>

      {showsThumbnail ? (
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="relative block h-40 overflow-hidden border-b border-line bg-surface-3 sm:h-44"
          aria-label={`Open ${resource.title} on YouTube`}
        >
          <img
            src={resource.thumbnailUrl ?? ''}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition duration-500 hover:scale-[1.02]"
          />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {duration ?? 'Video'}
          </span>
        </a>
      ) : null}

      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-ink px-1.5 font-mono text-[10px] font-semibold text-canvas tabular-nums">
                #{resource.rank}
              </span>
              <span className="pill border-brand/15 bg-brand-soft/60 text-brand-ink">
                {FORMAT_DISPLAY[resource.format]}
              </span>
              <span className={`pill ${COST_STYLES[resource.cost]}`}>
                <Wallet className="h-3 w-3" aria-hidden="true" />
                {COST_LABELS[resource.cost]}
              </span>
            </div>

            <h3 className="mt-3 text-[1.05rem] leading-snug font-semibold tracking-[-0.015em] break-words text-ink sm:text-[1.12rem]">
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="decoration-brand/30 underline-offset-4 hover:text-brand-ink hover:underline"
              >
                {resource.title}
              </a>
            </h3>

            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
              <span className="font-medium text-muted">
                {resource.authorLabel}: <span className="text-ink-soft">{resource.author}</span>
              </span>
              <span className="text-line-strong" aria-hidden="true">
                ·
              </span>
              <span>{resource.domain}</span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-center">
            <ScoreRing score={resource.score} size={68} />
            <span className="mt-1 text-[10px] font-semibold" style={{ color: band.color }}>
              {band.label}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="pill">
            <Languages className="h-3 w-3" aria-hidden="true" />
            {resource.language}
          </span>
          <span className="pill" title="Date reported by the source; not every source provides one">
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            {published
              ? resource.format === 'video' && publishedYear
                ? `Published ${publishedYear}`
                : `Published ${published}`
              : 'Date not stated'}
          </span>
          {duration ? (
            <span className="pill">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {duration}
            </span>
          ) : null}
          {views ? (
            <span className="pill">
              <Users className="h-3 w-3" aria-hidden="true" />
              {views} views
            </span>
          ) : null}
          {likes ? (
            <span className="pill" title="Real like count reported by YouTube">
              <ThumbsUp className="h-3 w-3" aria-hidden="true" />
              {likes} likes
            </span>
          ) : null}
          {comments ? (
            <span className="pill" title="Real comment count reported by YouTube">
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              {comments} comments
            </span>
          ) : null}
          {subscribers ? (
            <span className="pill" title="Real subscriber count reported by YouTube">
              <Users className="h-3 w-3" aria-hidden="true" />
              {subscribers} subscribers
            </span>
          ) : null}
          {engagement ? (
            <span className="pill" title="Likes as a share of views">
              <Gauge className="h-3 w-3" aria-hidden="true" />
              {engagement} engagement
            </span>
          ) : null}
          {difficulty ? (
            <span className="pill" title="Difficulty assessed from the resource itself">
              <Gauge className="h-3 w-3" aria-hidden="true" />
              {difficulty}
            </span>
          ) : null}
          {levelFit ? (
            <span className="pill" title="Server-side level gate result">
              <CircleCheck className="h-3 w-3" aria-hidden="true" />
              {levelFit}
            </span>
          ) : null}
          <span className="pill" title="The API that returned this candidate">
            <Link2 className="h-3 w-3" aria-hidden="true" />
            Found via {resource.source === 'youtube' ? 'YouTube' : 'Tavily'}
          </span>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <h4 className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-muted uppercase">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              What it teaches
            </h4>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{resource.teaches}</p>
          </div>

          <div className="rounded-lg border border-brand/15 bg-brand-soft/50 p-4">
            <h4 className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-brand-ink uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Why it was selected
            </h4>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{resource.whySelected}</p>
          </div>

          <div>
            <h4 className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-muted uppercase">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Who should use it
            </h4>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{resource.bestFor}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h4 className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-success uppercase">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Advantages
              </h4>
              <ul className="mt-2 space-y-1.5">
                {resource.advantages.length > 0 ? (
                  resource.advantages.map((item) => (
                    <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted">
                      <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-[12px] text-muted-2">No specific advantages were evidenced.</li>
                )}
              </ul>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.12em] text-warning uppercase">
                <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Limitations &amp; prerequisites
              </h4>
              <ul className="mt-2 space-y-1.5">
                {[...resource.limitations, ...resource.prerequisites.map((item) => `Prerequisite: ${item}`)].length >
                0 ? (
                  [...resource.limitations, ...resource.prerequisites.map((item) => `Prerequisite: ${item}`)].map(
                    (item) => (
                      <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted">
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ),
                  )
                ) : (
                  <li className="text-[12px] text-muted-2">No specific limitations were identified.</li>
                )}
              </ul>
            </div>
          </div>

          {resource.costNote ? (
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-2">
              <Info className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              {resource.costNote}
            </p>
          ) : null}
        </div>

        <details className="group mt-5 rounded-lg border border-line bg-surface-2/70">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-mono text-[10px] font-medium text-ink">
            <span className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Score breakdown · {resource.score.toFixed(1)}/10
            </span>
            <ChevronDown
              className="h-3.5 w-3.5 text-muted transition group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="border-t border-line px-4 py-3">
            <ul className="space-y-2.5">
              {SCORING_CRITERIA.map((criterion) => {
                const value = resource.breakdown[criterion.key]
                const percent = (value / criterion.max) * 100
                return (
                  <li key={criterion.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[11px] text-muted">{criterion.label}</span>
                      <span className="text-[10.5px] font-semibold tabular-nums text-ink-soft">
                        {value.toFixed(1)}/{criterion.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
                      />
                    </div>
                    {resource.scoreNote?.[criterion.key] ? (
                      <p className="mt-1 text-[10.5px] leading-snug text-muted-2">
                        {resource.scoreNote[criterion.key]}
                      </p>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            <p
              className={`mt-3 flex items-start gap-1.5 border-t border-line pt-3 text-[10.5px] leading-relaxed ${
                consistent ? 'text-muted-2' : 'text-warning'
              }`}
            >
              {consistent ? (
                <CircleCheck className="mt-px h-3 w-3 shrink-0 text-success" aria-hidden="true" />
              ) : (
                <CircleAlert className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              {consistent
                ? `Recomputed in your browser: ${recomputed.toFixed(1)}/10. The six criteria match the displayed total.`
                : `The displayed score does not match the criteria (${recomputed.toFixed(1)}). Treat this result with caution.`}
            </p>
          </div>
        </details>
      </div>

      <div className="flex flex-col gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase ${linkStyle.className}`}
            title={resource.linkStatusDetail}
          >
            <LinkIcon className="h-3 w-3" aria-hidden="true" />
            {LINK_STATUS_LABELS[resource.linkStatus]}
          </span>
          <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-snug text-muted-2">
            {resource.linkStatusDetail}
          </p>
        </div>

        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary h-10 shrink-0 px-4 text-[12.5px]"
        >
          Open Resource
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  )
}
