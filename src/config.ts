export const SITE_NAME = 'LearnScout'
export const SITE_TAGLINE = 'Learn Anything. Find the Right Path.'

export const DEFAULT_DESCRIPTION =
  'LearnScout discovers real courses, videos, documentation and articles, evaluates them against your goals, and builds a practical learning roadmap you can follow.'

/** The public origin, configured after deployment or detected in the browser. */
export function getSiteUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_SITE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL?.trim() ?? ''
export const GITHUB_URL = import.meta.env.VITE_GITHUB_URL?.trim() ?? ''

export const REPO_OWNER = 'your GitHub account'
