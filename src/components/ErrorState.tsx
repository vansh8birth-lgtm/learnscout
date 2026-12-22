import {
  ArrowLeft,
  CircleAlert,
  Clock,
  RefreshCw,
  SearchX,
  ServerCrash,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ApiErrorBody } from '@/types'

interface ErrorStateProps {
  error: ApiErrorBody
  onRetry: () => void
  variant?: 'full' | 'banner'
}

const SERVICE_NAMES: Record<string, string> = {
  gemini: 'the AI evaluation service (Google Gemini)',
  tavily: 'the web search service (Tavily)',
  youtube: 'the video search service (YouTube Data API)',
}

const TITLES: Record<string, string> = {
  config: 'Research is not fully configured',
  rate_limited: 'Please wait a moment',
  invalid_input: 'That request was not valid',
  timeout: 'The research timed out',
  search_unavailable: 'Web search could not respond',
  video_unavailable: 'YouTube search could not respond',
  ai_unavailable: 'AI evaluation could not respond',
  ai_invalid: 'The evaluation response was unusable',
  network: 'Could not reach the server',
}

const HINTS: Record<string, string> = {
  config:
    'A required API key or model setting is missing on the server. If you run this site, check the Cloudflare environment variables.',
  rate_limited: 'You have made several requests in a short time. Waiting a few minutes keeps the free API quotas available for everyone.',
  timeout: 'Narrowing the topic or choosing fewer resources often helps. You can also try again.',
  search_unavailable:
    'The search provider may be temporarily down or its key may be invalid. LearnScout will not invent results to fill the gap.',
  video_unavailable:
    'YouTube may be temporarily unavailable or the YouTube API key may be missing. Try another format or retry shortly.',
  ai_unavailable:
    'The evaluation model could not be reached. This is usually temporary. No recommendations were fabricated.',
  ai_invalid:
    'The AI returned a response that failed validation, so it was discarded. Please try again.',
  network: 'Check your internet connection, then retry.',
}

function ErrorIcon({ code }: { code: string }): React.JSX.Element {
  if (code === 'timeout' || code === 'rate_limited') {
    return <Clock className="h-5 w-5" aria-hidden="true" />
  }
  if (code === 'search_unavailable' || code === 'video_unavailable') {
    return <SearchX className="h-5 w-5" aria-hidden="true" />
  }
  if (code === 'config') {
    return <Wrench className="h-5 w-5" aria-hidden="true" />
  }
  if (code === 'ai_invalid') {
    return <TriangleAlert className="h-5 w-5" aria-hidden="true" />
  }
  if (code === 'internal' || code === 'server_error') {
    return <ServerCrash className="h-5 w-5" aria-hidden="true" />
  }
  return <CircleAlert className="h-5 w-5" aria-hidden="true" />
}

export function ErrorState({ error, onRetry, variant = 'full' }: ErrorStateProps): React.JSX.Element {
  const title = TITLES[error.code] ?? 'The research could not finish'
  const hint = HINTS[error.code]
  const service = error.service ? SERVICE_NAMES[error.service] : null

  if (variant === 'banner') {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 text-danger">
            <ErrorIcon code={error.code} />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-danger">{title}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-danger/85">{error.message}</p>
            {error.requestId ? (
              <p className="mt-1 text-[10px] text-danger/70">Reference: {error.requestId}</p>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="btn-secondary h-9 shrink-0 border-danger/20 bg-surface px-3 text-[11.5px] text-danger hover:border-danger/40 hover:bg-surface"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden py-14 sm:py-20">
      <div
        className="pointer-events-none absolute inset-0 bg-studio-mesh opacity-75"
        aria-hidden="true"
      />
      <div className="container-page relative">
        <div className="mx-auto max-w-lg">
          <div className="card overflow-hidden" role="alert">
            <div className="relative overflow-hidden border-b border-line bg-danger-soft/60 px-6 py-7 text-center">
              <div
                className="pointer-events-none absolute inset-0 bg-dotgrid opacity-25 mask-fade-b"
                aria-hidden="true"
              />
              <div className="relative">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-danger/20 bg-surface text-danger shadow-card">
                  <ErrorIcon code={error.code} />
                </span>
                <h1 className="mt-4 font-display text-[1.35rem] leading-tight font-extrabold tracking-[-0.025em] text-ink sm:text-[1.5rem]">
                  {title}
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-relaxed text-muted">
                  {error.message}
                </p>
              </div>
            </div>

            <div className="px-6 py-5">
              {service ? (
                <p className="rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-muted">
                  Service involved: <span className="font-semibold text-ink-soft">{service}</span>
                </p>
              ) : null}

              {hint ? (
                <p className={`text-[11.5px] leading-relaxed text-muted ${service ? 'mt-3' : ''}`}>
                  {hint}
                </p>
              ) : null}

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={onRetry} className="btn-primary h-10 flex-1 px-4 text-[12.5px]">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try again
                </button>
                <Link to="/#discover" className="btn-secondary h-10 flex-1 px-4 text-[12.5px]">
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Change preferences
                </Link>
              </div>

              <details className="accordion-card group mt-4 px-3.5 py-2.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] font-medium text-muted">
                  Technical details for troubleshooting
                  <span className="font-mono text-muted-2 transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <dl className="accordion-body mt-2.5 space-y-1.5 border-t border-line pt-2.5 text-[10.5px] text-muted-2">
                  <div className="flex justify-between gap-3">
                    <dt>Error code</dt>
                    <dd className="font-mono text-ink-soft">{error.code}</dd>
                  </div>
                  {error.requestId ? (
                    <div className="flex justify-between gap-3">
                      <dt>Request reference</dt>
                      <dd className="font-mono text-ink-soft">{error.requestId}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-3">
                    <dt>Safe to share?</dt>
                    <dd>Yes — no keys or personal data are included.</dd>
                  </div>
                </dl>
              </details>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
