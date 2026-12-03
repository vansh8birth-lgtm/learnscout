import type { Env } from './_lib/env'

function resolveOrigin(request: Request, env: Env): string {
  const configured = env.PUBLIC_SITE_URL?.trim()
  if (configured) {
    try {
      const url = new URL(configured)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.origin
      }
    } catch {
      // Fall back to the request origin below.
    }
  }
  return new URL(request.url).origin
}

export async function onRequest(context: {
  request: Request
  env: Env
}): Promise<Response> {
  const origin = resolveOrigin(context.request, context.env)

  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /results',
    'Disallow: /saved',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
