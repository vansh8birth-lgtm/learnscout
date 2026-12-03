import { useEffect } from 'react'
import { getSiteUrl } from '@/config'

interface PageMeta {
  title: string
  description: string
  /** Path used for the canonical URL, for example "/about". */
  path: string
  noindex?: boolean
  jsonLd?: Record<string, unknown> | null
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = content
}

function upsertLink(rel: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.rel = rel
    document.head.appendChild(element)
  }
  element.href = href
}

/**
 * Keeps titles, descriptions, canonical URLs, Open Graph tags and optional
 * JSON-LD structured data in sync with the current page.
 */
export function usePageMeta({ title, description, path, noindex = false, jsonLd = null }: PageMeta): void {
  const jsonLdContent = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    document.title = title
    upsertMeta('name', 'description', description)
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')

    const origin = getSiteUrl()
    const canonicalUrl = origin ? `${origin}${path.startsWith('/') ? path : `/${path}`}` : ''

    if (canonicalUrl) {
      upsertLink('canonical', canonicalUrl)
      upsertMeta('property', 'og:url', canonicalUrl)
      upsertMeta('property', 'og:image', `${origin}/og-image.png`)
      upsertMeta('name', 'twitter:image', `${origin}/og-image.png`)
    }

    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertMeta('property', 'og:type', 'website')

    const scriptId = 'learnscout-page-jsonld'
    document.getElementById(scriptId)?.remove()
    if (jsonLdContent) {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.id = scriptId
      script.textContent = jsonLdContent
      document.head.appendChild(script)
    }

    return () => {
      document.getElementById(scriptId)?.remove()
    }
  }, [title, description, path, noindex, jsonLdContent])
}
