/**
 * Cloudflare Pages Functions environment.
 *
 * These values are supplied by Cloudflare at runtime (production) or by
 * .dev.vars (local). They are never bundled into the React app.
 */
export interface Env {
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
  TAVILY_API_KEY?: string
  YOUTUBE_API_KEY?: string
  RATE_LIMIT_PER_10_MIN?: string
  RATE_LIMIT_COOLDOWN_SECONDS?: string
  RATE_LIMIT_SALT?: string
  /** Canonical public origin, used by robots.txt and sitemap.xml. */
  PUBLIC_SITE_URL?: string
}

/**
 * Minimal structural types for a Pages Function. Keeping these local avoids
 * pulling Cloudflare's global types into the browser TypeScript project, where
 * they would conflict with the DOM types.
 */
export interface PagesContext<E = Env> {
  request: Request
  env: E
  params: Record<string, string | string[]>
  data: Record<string, unknown>
  next: () => Promise<Response>
  waitUntil: (promise: Promise<unknown>) => void
}

export type PagesFunction<E = Env> = (
  context: PagesContext<E>,
) => Response | Promise<Response>

/**
 * Reads a secret and treats obvious placeholder values as "not configured".
 * Never logs or returns the value.
 */
export function readSecret(value: string | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (trimmed.length < 8) return null
  if (/^your[-_]?/i.test(trimmed)) return null
  if (/^(changeme|placeholder|example|test)$/i.test(trimmed)) return null
  return trimmed
}

export function readPositiveInt(value: string | undefined, fallback: number, max: number): number {
  if (!value) return fallback
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.min(parsed, max)
}
