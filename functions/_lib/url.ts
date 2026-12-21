const BLOCKED_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'buff.ly',
  'cutt.ly',
  'is.gd',
  'shorturl.at',
  'adf.ly',
  'linktr.ee',
  't.me',
  'telegram.me',
  'discord.gg',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'pinterest.com',
  'x.com',
  'twitter.com',
  'snapchat.com',
  'reddit.com',
  'quora.com',
  'answers.yahoo.com',
  'linkedin.com',
])

const BLOCKED_SUFFIXES = [
  '.onion',
  '.local',
  '.internal',
  '.localhost',
  '.home.arpa',
  '.exe',
  '.msi',
  '.apk',
  '.dmg',
  '.iso',
  '.zip',
  '.rar',
  '.7z',
  '.torrent',
]

const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|dclid$|mc_|ref$|ref_src$|source$|campaign$)/i

/**
 * Accepts only public http(s) URLs. Blocks credentials, IP literals, private
 * hostnames, shorteners and file downloads. This is used before any candidate
 * is shown and before any server-side link check is made (SSRF defence).
 */
export function parseSafeUrl(raw: string): URL | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 800) return null

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password) return null

  const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!hostname || hostname.length > 253) return null
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return null
  if (hostname.includes(':')) return null // IPv6 literal
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return null // any IPv4 literal
  if (hostname === '0.0.0.0' || hostname === 'metadata.google.internal') return null

  const bareHost = hostname.replace(/^www\./, '')
  if (BLOCKED_HOSTS.has(bareHost)) return null
  if (BLOCKED_HOSTS.has(hostname)) return null
  if (BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) return null
  if (url.pathname.toLowerCase().match(/\.(exe|msi|apk|dmg|iso|zip|rar|7z|torrent)$/)) return null

  return url
}

export function isSafePublicUrl(raw: string): boolean {
  return parseSafeUrl(raw) !== null
}

export function domainOf(raw: string): string {
  const url = parseSafeUrl(raw)
  return url ? url.hostname.replace(/^www\./, '') : ''
}

export function normalizeUrlForComparison(raw: string): string {
  const url = parseSafeUrl(raw)
  if (!url) return raw.trim().toLowerCase()

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const params: Array<[string, string]> = []

  url.searchParams.forEach((value, key) => {
    if (!TRACKING_PARAMS.test(key)) params.push([key, value])
  })
  params.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])))

  const query = params.length > 0 ? `?${new URLSearchParams(params).toString()}` : ''
  const port = url.port && url.port !== '80' && url.port !== '443' ? `:${url.port}` : ''
  return `${url.protocol}//${host}${port}${path}${query}`
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'best',
  'by',
  'course',
  'courses',
  'for',
  'free',
  'from',
  'guide',
  'how',
  'in',
  'is',
  'it',
  'learn',
  'learning',
  'of',
  'on',
  'online',
  'or',
  'the',
  'to',
  'tutorial',
  'tutorials',
  'with',
  'you',
  'your',
])

export function titleTokens(title: string): Set<string> {
  const normalized = title
    .toLowerCase()
    .replace(/&amp;/g, 'and')
    .replace(/[^a-z0-9\u0900-\u097F]+/g, ' ')

  return new Set(
    normalized
      .split(' ')
      .map((token) => token.trim())
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token)),
  )
}

export function titlesAreSimilar(a: string, b: string): boolean {
  const left = titleTokens(a)
  const right = titleTokens(b)
  if (left.size === 0 || right.size === 0) {
    return a.trim().toLowerCase() === b.trim().toLowerCase()
  }

  let intersection = 0
  for (const token of left) {
    if (right.has(token)) intersection += 1
  }
  const union = left.size + right.size - intersection
  const jaccard = intersection / union
  if (jaccard >= 0.82) return true

  const shorter = left.size <= right.size ? left : right
  if (shorter.size >= 4 && intersection / shorter.size >= 0.95) {
    return true
  }

  return false
}

const KNOWN_FREE_SUFFIXES = [
  'youtube.com',
  'youtu.be',
  'wikipedia.org',
  'github.com',
  'freecodecamp.org',
  'khanacademy.org',
  'openstax.org',
  'arxiv.org',
  'python.org',
  'developer.mozilla.org',
  'react.dev',
  'nodejs.org',
  'w3.org',
  'cppreference.com',
  'ocw.mit.edu',
  'docs.python.org',
  'docs.oracle.com',
  'learn.microsoft.com',
  'developer.apple.com',
  'cloud.google.com',
  // Reputable free academic references and course platforms. These are used only
  // to avoid rejecting genuine educational material for a free-only budget when
  // the page itself does not print a price.
  'libretexts.org',
  'physicsclassroom.com',
  'betterexplained.com',
  'mathsisfun.com',
  'mathigon.org',
  'ck12.org',
  'saylor.org',
  'open.edu',
  'nptel.ac.in',
  'swayam.gov.in',
]

/**
 * Evidence-based free-source heuristic. Used only when a "completely free"
 * budget is selected and the model could not confirm pricing.
 */
export function isKnownFreeHost(domain: string): boolean {
  const host = domain.toLowerCase()
  if (KNOWN_FREE_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) {
    return true
  }
  if (host.startsWith('docs.') || host.startsWith('developer.')) return true
  if (host.endsWith('.edu') || host.endsWith('.gov') || host.endsWith('.ac.uk')) return true
  return false
}
