# LearnScout

**Learn Anything. Find the Right Path.**

**Live Website:** [https://learnscout.pages.dev](https://learnscout.pages.dev)

LearnScout is a learning-resource discovery app. You describe what you want to learn, and it searches the live web and YouTube, asks Google Gemini to evaluate only the real candidates it was given, then ranks and explains a short list of resources and builds a staged learning roadmap.

The important promise is honesty: **LearnScout never invents a resource.** Titles, authors, URLs, dates and prices always come from a real search result. Gemini only chooses and explains among those candidates. If nothing good is found, the app says so instead of filling the page with made-up links.

This README covers everything needed on **Windows 10**: local setup, API keys, testing, deploying to Cloudflare Pages, connecting GitHub, submitting to Google Search Console, and fixing common errors.

---

## Contents

1. [What you need](#1-what-you-need)
2. [How the app works](#2-how-the-app-works)
3. [Install and run locally](#3-install-and-run-locally)
4. [Get the three API keys](#4-get-the-three-api-keys)
5. [Environment variables](#5-environment-variables)
6. [Test the app](#6-test-the-app)
7. [Project structure](#7-project-structure)
8. [Deploy to Cloudflare Pages](#8-deploy-to-cloudflare-pages)
9. [Connect GitHub](#9-connect-github)
10. [Custom domain and site URL](#10-custom-domain-and-site-url)
11. [Google Search Console](#11-google-search-console)
12. [Privacy and data](#12-privacy-and-data)
13. [Troubleshooting](#13-troubleshooting)
14. [Known limitations and honest status](#14-known-limitations-and-honest-status)
15. [Command reference](#15-command-reference)

---

## 1. What you need

| Requirement | Why |
| --- | --- |
| Windows 10 with PowerShell | All commands below run in PowerShell |
| [Node.js LTS](https://nodejs.org/) (20.19+ or 22.12+, Node 22 recommended) | Runs Vite, TypeScript and Wrangler |
| npm | Installed with Node.js |
| A free [Cloudflare](https://dash.cloudflare.com/sign-up) account | Hosting the site and the API |
| A free [Google AI Studio](https://aistudio.google.com/app/apikey) key | Gemini evaluates candidates |
| A free [Tavily](https://app.tavily.com) key | Live web search |
| A Google Cloud project with **YouTube Data API v3** enabled | Video search |
| Git (optional but recommended) | GitHub deployment and version history |

No database and no user accounts are required.

> **Cost warning:** all three services have free tiers, but they are limited. Gemini and Tavily have request/credit limits, and YouTube Data API gives 10,000 quota units per day — one YouTube search costs 100 units. LearnScout caches search results to reduce usage, but heavy traffic can exhaust free quotas. Check each provider's current pricing before sharing the site publicly.

Open PowerShell and check Node:

```powershell
node --version
npm --version
```

If `node` is not recognised, install Node.js LTS, then close and reopen PowerShell.

---

## 2. How the app works

### Request pipeline

1. **Validate the brief** — topic, level, goal, format, budget, language, resource count and duration are validated on the server with Zod.
2. **Plan searches** — the server builds several targeted queries (including level progression and language variants) and adjusts freshness for fast-changing subjects.
3. **Discover real candidates** — Tavily returns web pages; the YouTube Data API returns videos. Each result keeps its real title, URL, source, date and description.
4. **Clean the pool** — unsafe URLs, duplicates (tracking parameters ignored), language mismatches, format mismatches and previous-stage resources are removed.
5. **AI evaluation** — Gemini receives candidate **IDs plus metadata**, never URLs, and returns scores, explanations and a roadmap that reference those IDs.
6. **Map back to reality** — the server replaces IDs with the original search metadata. Gemini cannot add a URL, title, author or date.
7. **Score transparently** — six criteria add up to 10:

   | Criterion | Max | What it measures |
   | --- | --- | --- |
   | Goal and level match | 3 | Does it serve your goal at your level? |
   | Credibility | 2 | Is the source recognisable and accountable? |
   | Coverage and depth | 2 | Does it actually teach the topic? |
   | Freshness | 1 | Is it current enough for this subject? |
   | Preference match | 1 | Format, budget, language, length |
   | Evidence quality | 1 | How much real metadata supports the choice |

   If the automated link check cannot confirm a resource, the evidence criterion is capped at 0.5 and the UI shows a warning. The displayed score always equals the visible breakdown.

8. **Check links** — a server-side HEAD request, with a ranged GET fallback, marks each link `verified`, `unverified`, `unavailable` or `not-checked`. Sites that block bots are reported honestly rather than treated as dead.
9. **Select 1–3 resources** and build a staged roadmap with objective, concepts, practice, a mini project and progress criteria.

### Freshness policy

Older material is not automatically worse. For stable subjects (for example mathematics or Python fundamentals) a well-regarded older resource can beat a shallow new one. For fast-changing subjects (for example AI tooling or front-end frameworks) recent material is preferred. The date is one signal, never the deciding factor.

### Next Stage

"Next stage" is **new research**, not a filter of old results. It sends the completed stages, concepts and previous resource URLs as exclusions, raises the target level, and asks for genuinely different material. If none can be found, it says so.

### Caching

- Full research response: 15 minutes (5 minutes when no resources were found).
- Tavily results: 6 hours.
- YouTube results: 12 hours.
- Rate limit: 8 research requests per visitor IP per 10 minutes by default. The IP is stored only as a salted one-way hash, and the limit is per Cloudflare data centre — a speed bump, not a billing firewall.

---

## 3. Install and run locally

### 3.1 Install dependencies

From the project folder:

```powershell
cd D:\Website-1\LearnScout
npm install
```

If npm asks to approve install scripts (esbuild/workerd), approve them. The needed entries are already listed under `allowScripts` in `package.json`.

### 3.2 Create your local secret file

```powershell
Copy-Item .dev.vars.example .dev.vars
notepad .dev.vars
```

Fill in the real keys (see [section 4](#4-get-the-three-api-keys)). `.dev.vars` is already ignored by Git.

Optionally create a browser configuration file:

```powershell
Copy-Item .env.example .env
notepad .env
```

These `VITE_` values are public and optional. Leave them empty locally.

### 3.3 Start two terminals

LearnScout has a React frontend (Vite) and a separate Cloudflare Functions backend (Wrangler). Locally they run as two processes.

**Terminal 1 — API on port 8788**

```powershell
cd D:\Website-1\LearnScout
npm run dev:api
```

This builds the site, then starts `wrangler pages dev dist --port 8788`. Wait for:

```
Ready on http://127.0.0.1:8788
```

**Terminal 2 — frontend on port 5173**

```powershell
cd D:\Website-1\LearnScout
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` to port 8788, so the browser talks to the real backend.

To stop either process, press `Ctrl + C` in its terminal.

> If you run only `npm run dev`, the pages load but research fails with "Could not reach the server", because the API is not running.

### 3.4 Single-port preview (built app + API)

To test exactly what Cloudflare will serve:

```powershell
npm run build
npx wrangler pages dev dist --port 8788
```

Open **http://127.0.0.1:8788**. This serves the production build and the Functions API together, without hot reload.

### 3.5 Changing backend code

`wrangler pages dev` recompiles Functions when they change. If a change does not appear, stop and restart `npm run dev:api`. Changes to `.dev.vars` always require a restart.

---

## 4. Get the three API keys

You need three server-side keys. They are read only by Cloudflare Functions; none of them is shipped to the browser.

### 4.1 Gemini (Google AI Studio)

1. Open <https://aistudio.google.com/app/apikey>.
2. Sign in with a Google account.
3. Click **Create API key** and copy it.
4. Put it in `.dev.vars`:

   ```
   GEMINI_API_KEY=AIza...your-key...
   ```

5. Optionally choose a primary model your key can use:

   ```
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

The primary default is `gemini-3.5-flash-lite`. If `GEMINI_MODEL` is set, that trimmed value is tried first, then LearnScout falls back to `gemini-3.5-flash-lite` and `gemini-3.8-flash`.

Free-tier rate limits apply. Each Gemini request uses a 10-second timeout and walks the model fallback chain, switching immediately to the next model on `404` (model not found), `429`, `503`, other transient failures, network errors or timeouts. A configuration error is returned only when `GEMINI_API_KEY` is missing or explicitly rejected as invalid (`API_KEY_INVALID`). Only the top 10 ranked candidates are sent, with id, title, URL and a snippet of at most 200 characters, so the JSON response is less likely to be cut off. If every model fails, real candidates already fetched from Tavily and YouTube are returned in a clearly marked heuristic fallback instead of a blank error page.

### 4.2 Tavily (web search)

1. Open <https://app.tavily.com> and create a free account.
2. Copy the API key from the dashboard.
3. Add it:

   ```
   TAVILY_API_KEY=tvly-...your-key...
   ```

Tavily powers web results. The server requests a small number of results per query and caches them for 6 hours.

### 4.3 YouTube Data API v3

1. Open <https://console.cloud.google.com/> and create (or select) a project.
2. Go to **APIs & Services → Library**.
3. Search for **YouTube Data API v3**, open it, and click **Enable**.
4. Go to **APIs & Services → Credentials → Create credentials → API key**.
5. Copy the key. Recommended: click **Restrict key** and allow only **YouTube Data API v3**.
6. Add it:

   ```
   YOUTUBE_API_KEY=AIza...your-youtube-key...
   ```

Quota notes:

- Default quota: 10,000 units/day.
- `search.list` costs 100 units; `videos.list` costs 1 unit.
- That is roughly 100 searches/day before other usage. Results are cached for 12 hours to stretch the quota.
- Quota resets at midnight Pacific Time.
- A newly enabled API can take a few minutes to become active.

If only one provider is configured, requests for **Mixed** format still work with the other provider and show a warning. Requests for **Videos** need YouTube; documentation/articles/courses need Tavily.

### 4.4 Check that keys are not exposed

The browser bundle is built from `src/` and `VITE_` variables only. Server code lives in `functions/` and reads secrets from the environment. You can confirm after a build:

```powershell
Select-String -Path dist\assets\*.js -Pattern 'GEMINI_API_KEY|TAVILY_API_KEY|YOUTUBE_API_KEY'
```

No output means no secret names were bundled. Never put a real key in a `VITE_` variable.

---

## 5. Environment variables

### Server-side (Cloudflare Functions) — secret

Set locally in `.dev.vars`, and in Cloudflare for production.

| Name | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Gemini evaluation |
| `GEMINI_MODEL` | No | Optional primary model; defaults to `gemini-3.5-flash-lite` |
| `TAVILY_API_KEY` | Yes for web resources | Web search |
| `YOUTUBE_API_KEY` | Yes for video resources | YouTube search |
| `RATE_LIMIT_PER_10_MIN` | No | Requests per IP per 10 minutes (default 8) |
| `RATE_LIMIT_COOLDOWN_SECONDS` | No | Minimum seconds between requests per IP (default 2) |
| `RATE_LIMIT_SALT` | No | Salt for the IP hash; set a unique value in production |
| `PUBLIC_SITE_URL` | No | Canonical origin used by `/robots.txt` and `/sitemap.xml` |

### Browser-side (build-time) — public

Set locally in `.env`, and in the Cloudflare Pages **build** environment for production. These require a rebuild to change.

| Name | Purpose |
| --- | --- |
| `VITE_PUBLIC_SITE_URL` | Canonical origin for page metadata (for example `https://learnscout.pages.dev`) |
| `VITE_CONTACT_EMAIL` | Contact address on About/Privacy; shows an honest notice if empty |
| `VITE_GITHUB_URL` | Optional public repository link for feedback |

> `PUBLIC_SITE_URL` is read at request time by the Functions. `VITE_PUBLIC_SITE_URL` is compiled into the JavaScript. Set both to the same origin for consistent canonical URLs.

---

## 6. Test the app

### 6.1 Automated checks

```powershell
npm run typecheck   # TypeScript, no emit
npm test            # 28 deterministic smoke tests (no API keys needed)
npm run build       # type-check + production build to dist/
```

Or all three:

```powershell
npm run check
```

The smoke tests mock all external services and cover:

- query planning, levels, language and freshness;
- safe-URL rules and URL/title deduplication;
- candidate filtering (including mixed/video formats and previous stages);
- the 10-point scoring formula and browser/server agreement;
- request-schema validation;
- runtime validation of API responses, saved results and drafts;
- next-stage exclusion context;
- redirect-safe link checking (unsafe redirect hops are never requested);
- a full mocked pipeline proving Gemini IDs map back to real Tavily/YouTube URLs and that paid candidates are excluded from a free-only brief;
- empty-discovery responses that never claim an unused AI service was called;
- Gemini fallback behaviour: `429`/`503` switch models, credential errors stop immediately, malformed answers move to the next model, and all-model failures return a flagged heuristic fallback.

### 6.2 Manual checklist

With both dev servers running:

- [ ] Header navigation, mobile menu, theme toggle.
- [ ] Hero headline and subheadline match exactly.
- [ ] Submit an empty form → inline validation appears.
- [ ] Fill a valid brief → loading state → results.
- [ ] Start a new search or press Start again while one is loading → the newest action wins and no stale result appears.
- [ ] Result cards show score, score breakdown, format, language, cost, date, link status, what it teaches, why selected, who it is for, advantages and limitations.
- [ ] "Open Resource" opens the original URL in a new tab.
- [ ] Roadmap shows stages with objective, concepts, resources, practice, mini project and progress criteria.
- [ ] Save a result → Saved page shows it → open it → remove it.
- [ ] Copy roadmap puts readable text on the clipboard.
- [ ] "Next stage" performs new research and does not repeat previous URLs.
- [ ] Refresh `/results` → the research survives in the same tab (sessionStorage).
- [ ] Switch to dark mode and reload → theme persists.
- [ ] At 390 px width there is no horizontal scrollbar.
- [ ] `/robots.txt` and `/sitemap.xml` return the deployed origin.
- [ ] Results and Saved pages send `noindex`.

### 6.3 Check API error handling

With `npm run dev:api` running, these commands should show safe JSON errors. The backslashes before the quotes are required when PowerShell passes inline JSON to `curl.exe`; the form below was tested on Windows 10.

```powershell
# Wrong method → 405
curl.exe -s -i http://127.0.0.1:8788/api/recommend

# Invalid JSON → 400
curl.exe -s -i -X POST http://127.0.0.1:8788/api/recommend `
  -H "Content-Type: application/json" --data-binary "{bad json"

# Invalid fields → 400 with a field map
curl.exe -s -i -X POST http://127.0.0.1:8788/api/recommend `
  -H "Content-Type: application/json" `
  --data-binary '{\"topic\":\"x\",\"level\":\"expert\"}'

# Valid brief with no keys configured → 503 config
curl.exe -s -i -X POST http://127.0.0.1:8788/api/recommend `
  -H "Content-Type: application/json" `
  --data-binary '{\"topic\":\"Python\",\"level\":\"beginner\",\"goal\":\"learn-skill\",\"resourcePreference\":\"mixed\",\"budget\":\"free\",\"language\":\"english\",\"resourceCount\":2,\"duration\":\"any\"}'

# Request body over the 32 KB cap → 413 too_large
# Create the payload first, then post the file so Content-Length is set.
$big = '{"topic":"Python","level":"beginner","goal":"learn-skill","resourcePreference":"mixed","budget":"free","language":"english","resourceCount":2,"duration":"any","additionalInfo":"' + ('x' * 40000) + '"}'
Set-Content -NoNewline -Path "$env:TEMP\ls-big.json" -Value $big
curl.exe -s -i -X POST http://127.0.0.1:8788/api/recommend `
  -H "Content-Type: application/json" --data-binary "@$env:TEMP\ls-big.json"
```

Error responses use safe codes: `invalid_input`, `too_large`, `rate_limited`, `method_not_allowed`, `config`, `search_unavailable`, `video_unavailable`, `ai_unavailable`, `ai_invalid`, `timeout`, `internal`. They include a request ID for support and never include keys, raw provider bodies or stack traces. Server logs also never print API keys.

### 6.4 What has actually been verified

Recorded against this codebase:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test` | 28 passed, 0 failed |
| `npm run build` | Passed; production assets emitted to `dist/` |
| API method/JSON/schema/config error paths | Passed locally on port 8788 |
| Oversized body, declared and chunked | Both returned 413 `too_large` with safe JSON |
| Security headers and CSP | Returned by local Wrangler server |
| SPA fallback (`/results`, unknown paths) | Served `index.html` by local Wrangler |
| Responsive overflow at 390/768/1280 px | 0 px overflow on all public pages |
| Secret scan of browser bundle | No secret names or provider endpoints found |
| Live brief (Tavily + YouTube + Gemini) | `200` in ~25 s: 10 real candidates, 2 selected, 4-stage roadmap, links verified; two transient Gemini `503`s were retried successfully |

**Not verified here:** only one live Python brief has been exercised with the locally configured key and model. Other topics, quota exhaustion, every provider failure mode, deployment, custom domains and search indexing still need to be tested before announcing the site.

---

## 7. Project structure

```
LearnScout/
├─ functions/                 Cloudflare Pages Functions (server)
│  ├─ api/recommend.ts        POST /api/recommend
│  ├─ robots.txt.ts           Dynamic robots.txt
│  ├─ sitemap.xml.ts          Dynamic sitemap.xml
│  └─ _lib/                   env, validation, search, Gemini, scoring,
│                             link checks, cache, rate limit, pipeline
├─ public/                    Static assets copied to dist/
│  ├─ favicon.svg
│  ├─ site.webmanifest
│  ├─ og-image.png            Social preview image
│  ├─ apple-touch-icon.png
│  └─ _headers                CSP and security headers
├─ scripts/
│  ├─ smoke-test.ts           Deterministic test suite
│  └─ generate-assets.ps1     Regenerates the PNG icons (Windows)
├─ src/
│  ├─ components/             Header, Hero, form, cards, roadmap, states
│  ├─ context/                Research lifecycle and next-stage logic
│  ├─ hooks/usePageMeta.ts    Title, canonical, OG, JSON-LD per page
│  ├─ pages/                  Home, Results, Saved, About, FAQ, Privacy, 404
│  ├─ services/               API client, storage, theme
│  ├─ styles/index.css        Tailwind v4 tokens and component classes
│  ├─ types/                  Shared TypeScript types
│  └─ utils/                  validation, labels, formatting, scoring
├─ .dev.vars.example          Local server secrets template
├─ .env.example               Public browser configuration template
├─ wrangler.toml              Pages project configuration
├─ index.html                 Entry HTML, favicon, base JSON-LD
└─ vite.config.ts             Vite, Tailwind, `@` alias, `/api` proxy
```

The app has no database. Research state lives in the browser; the server caches responses in Cloudflare's Cache API.

---

## 8. Deploy to Cloudflare Pages

Cloudflare Pages hosts the static build in `dist/` and automatically deploys the Functions in `functions/`.

### 8.1 Option A — deploy from this computer (fastest)

```powershell
npx wrangler login
npx wrangler pages project create learnscout --production-branch main
npm run build
npx wrangler pages deploy dist --project-name learnscout
```

Wrangler prints the deployment URL. If the project already exists, `pages project create` reports that and you can skip it. `npm run deploy` does the build and deploy steps together.

Now add the server secrets to the Pages project. Run each command and paste the value when prompted:

```powershell
npx wrangler pages secret put GEMINI_API_KEY --project-name learnscout
npx wrangler pages secret put GEMINI_MODEL --project-name learnscout
npx wrangler pages secret put TAVILY_API_KEY --project-name learnscout
npx wrangler pages secret put YOUTUBE_API_KEY --project-name learnscout

# Optional
npx wrangler pages secret put RATE_LIMIT_SALT --project-name learnscout
npx wrangler pages secret put PUBLIC_SITE_URL --project-name learnscout
```

`PUBLIC_SITE_URL` is not secret, but putting it here keeps configuration in one place. You can also set it under **Settings → Variables and secrets**.

Finally, redeploy so the Functions pick up the configuration:

```powershell
npx wrangler pages deploy dist --project-name learnscout
```

To update the live site later:

```powershell
npm run deploy
```

### 8.2 Option B — deploy from the Cloudflare dashboard with GitHub

1. Push the repository to GitHub (see [section 9](#9-connect-github)).
2. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Choose the repository and branch.
4. Build settings:
   - **Framework preset:** Vite (or None)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** leave empty (the repository root)
5. Under **Environment variables**, add the public build-time values (optional):

   ```
   VITE_PUBLIC_SITE_URL=https://your-project.pages.dev
   VITE_CONTACT_EMAIL=you@example.com
   VITE_GITHUB_URL=https://github.com/you/learnscout
   ```

6. Deploy once.
7. Under **Settings → Variables and secrets**, add the server secrets for **Production** (and Preview if desired):

   ```
   GEMINI_API_KEY
   GEMINI_MODEL
   TAVILY_API_KEY
   YOUTUBE_API_KEY
   RATE_LIMIT_SALT   (optional)
   PUBLIC_SITE_URL   (optional)
   RATE_LIMIT_PER_10_MIN (optional)
   RATE_LIMIT_COOLDOWN_SECONDS (optional)
   ```

8. Trigger a new deployment (for example, push a commit or use **Retry deployment**) so the secrets are available.

Never add secrets as `VITE_` variables. Those are compiled into public JavaScript.

### 8.3 Verify a deployment

- Open the site and run one real research request.
- Visit `/robots.txt` and `/sitemap.xml` and confirm they show the production origin.
- Watch **Functions logs** in the Cloudflare dashboard while testing; errors appear there with request IDs.
- Check response headers on `/` for Content-Security-Policy, X-Frame-Options, Referrer-Policy and Permissions-Policy.

If a Function is not deployed, `/api/recommend` returns the static `index.html` or a 404. Confirm `functions/api/recommend.ts` exists in the repository and that the build output directory is `dist`.

---

## 9. Connect GitHub

If the project is not a Git repository yet:

```powershell
cd D:\Website-1\LearnScout
git init
git add .
git commit -m "Initial LearnScout build"
git branch -M main
```

Create an empty repository on GitHub (no README), then:

```powershell
git remote add origin https://github.com/YOUR-NAME/learnscout.git
git push -u origin main
```

Before pushing, confirm no secrets are staged:

```powershell
git status
```

`.gitignore` excludes `node_modules/`, `dist/`, `.wrangler/`, `.env`, `.env.*` (except `.env.example`), `.dev.vars` and `.dev.vars.*` (except the example). If a key was ever committed, rotate it immediately — deleting the file is not enough, because Git history keeps it.

---

## 10. Custom domain and site URL

1. In the Pages project, open **Custom domains → Set up a domain**.
2. Add your domain and follow Cloudflare's DNS instructions.
3. Wait for the certificate to become active.
4. Set the canonical origin everywhere:
   - `PUBLIC_SITE_URL=https://yourdomain.com` (server, runtime)
   - `VITE_PUBLIC_SITE_URL=https://yourdomain.com` (build-time, then redeploy)
5. Re-check `/robots.txt`, `/sitemap.xml`, canonical tags and Open Graph URLs.

Without these values the app falls back to the request origin, which is correct for most `*.pages.dev` deployments but can produce the wrong canonical URL behind some proxies.

---

## 11. Google Search Console

Only do this after the site is deployed and you have confirmed it works.

1. Open <https://search.google.com/search-console>.
2. Add a **Domain** property (DNS verification) or a **URL prefix** property.
3. Verify ownership:
   - **Domain:** add the TXT record Cloudflare gives you.
   - **URL prefix:** use the HTML tag in `index.html`, or place the verification file in `public/` and redeploy.
4. Submit the sitemap: `https://yourdomain.com/sitemap.xml`.
5. Use **URL Inspection → Request indexing** for the home page and key pages.
6. Check **Pages** and **Core Web Vitals** after a few days.

Indexing is controlled by Google and is not guaranteed or immediate. Results and Saved pages intentionally send `noindex`. Creating a sitemap and submitting it does not mean the site is indexed.

---

## 12. Privacy and data

- **No accounts.** No name, email or password is required.
- **Research briefs** are sent to LearnScout's server. The server sends search queries to Tavily and YouTube, and candidate metadata to Google Gemini. These providers process data under their own terms.
- **No advertising trackers** and no third-party analytics by default.
- **Rate limiting** uses a salted one-way hash of the IP address; the raw IP is not stored by the app.
- **Research responses** are cached in Cloudflare's Cache API for up to 6 hours per normalized query to reduce provider usage. Degraded (heuristic/quota-fallback) responses use shorter cache lifetimes so recovery is detected sooner.
- **In your browser:**
  - draft form values → `localStorage` (`learnscout:draft:v1`)
  - current research → `sessionStorage` (`learnscout:session:v1`)
  - saved results (max 20) → `localStorage` (`learnscout:saved:v1`)
  - theme → `localStorage` (`learnscout:theme`)

  Clearing site data removes all of it. Nothing is synced to an account.
- **Contact:** set `VITE_CONTACT_EMAIL`; otherwise the About and Privacy pages show an honest "not configured" notice.

Update the Privacy page if you add analytics, ads, a database or any new provider.

---

## 13. Troubleshooting

### `npm` or `node` is not recognised

Install Node.js LTS from <https://nodejs.org/>, then close and reopen PowerShell. `npm` must be available in a fresh terminal.

### PowerShell blocks npm scripts

Use `npm.cmd` instead of `npm`, or run:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### The site loads but research says "Could not reach the server"

`npm run dev:api` is not running, crashed, or is on another port. Start it first and wait for `Ready on http://127.0.0.1:8788`.

### "Research is not fully configured" (503, code `config`)

A required key is missing or still a placeholder. Check `.dev.vars` locally, or the Pages secrets in production. Names must match exactly. Restart `npm run dev:api` after editing, and redeploy after adding production secrets.

### Gemini says the model is not found or unsupported

LearnScout automatically tries the next model in the fallback chain on `404`. If a configured `GEMINI_MODEL` retires, remove or update it; the default chain then starts at `gemini-3.5-flash-lite` and falls back to `gemini-3.8-flash`.

### "AI evaluation is temporarily rate-limited" (429)

You hit the Gemini free-tier limit. Wait and retry, reduce traffic, or enable billing on the Google project.

### "Web search could not respond"

Check the Tavily key and your monthly credit balance at <https://app.tavily.com>. An invalid key, an exhausted plan or a provider outage produces this error.

### "YouTube search could not respond"

- Confirm **YouTube Data API v3** is enabled in the correct Google Cloud project.
- Confirm the key is not restricted to a different API or referrer.
- Check the daily quota (10,000 units; a search costs 100).
- Newly enabled APIs can take a few minutes.

Mixed-format requests keep working with the remaining provider and show a warning; videos-only requests fail until YouTube works.

### Research succeeds but no free resources are found

This can be correct behaviour. A **Completely free** budget excludes resources whose price cannot be confirmed as free. Try **Free and paid mix**, broaden the topic, or remove restrictive filters. The app explains exclusions instead of guessing.

### A resource link shows "unverified" or "unavailable"

Many sites block automated checks with 403/429 or timeouts. `unverified` means "could not confirm", not "broken". The original URL is never changed. Open it in a browser to judge. Because of this, the evidence score is capped at 0.5 for unverified links.

### The score seems lower than the description suggests

The score is a strict sum of six criteria and is capped at 10. A strong resource can still lose points for uncertain pricing, blocked link checks or weak evidence. The breakdown under each card shows exactly where points were lost.

### Backend changes do not appear

Restart `npm run dev:api` and hard-refresh the browser (`Ctrl + F5`). In production, redeploy; editing a secret or environment variable in the dashboard requires a new deployment to take effect.

### Wrangler warns about an invalid `_redirects` rule

Do not add a catch-all like `/* /index.html 200`. Cloudflare Pages already serves the SPA entry for unmatched routes, and the catch-all triggers an infinite-redirect warning. This project intentionally has no `_redirects` file.

### Port 8788 or 5173 is already in use

```powershell
netstat -ano | findstr :8788
taskkill /PID <PID_FROM_OUTPUT> /F
```

### `npx wrangler login` does not open a browser

Run it again from a normal PowerShell window, or use an API token in CI:

```powershell
$env:CLOUDFLARE_API_TOKEN = "your-token"
npx wrangler pages deploy dist --project-name learnscout
```

### Production secrets are set but the API still says `config`

Secrets must belong to the same Pages project name and environment (Production vs Preview), and a deployment must run after they are added. Confirm with the dashboard and redeploy.

### Social preview or favicon did not update

Browsers and social platforms cache these aggressively. Test with the Facebook Sharing Debugger or X Card Validator, and hard-refresh. `scripts/generate-assets.ps1` regenerates `og-image.png` and `apple-touch-icon.png` on Windows if you change the branding.

### `sitemap.xml` shows `127.0.0.1` or the wrong domain

Set `PUBLIC_SITE_URL` to the public origin (and `VITE_PUBLIC_SITE_URL` for page metadata), then restart or redeploy.

---

## 14. Known limitations and honest status

- **No live end-to-end verification is included in this repository.** Real recommendations, live link checks and provider quotas must be tested with your own keys. The automated suite mocks providers and proves the pipeline logic, not provider availability.
- **No database, accounts or sync.** Results are per browser. Clearing site data deletes them.
- **Rate limiting is best-effort.** It uses Cloudflare's per-data-centre Cache API. It is not a billing-grade firewall.
- **Provider quotas are small on free plans.** A popular launch can exhaust Tavily credits, Gemini limits or YouTube quota.
- **AI can still misjudge relevance.** It cannot invent resources, but its explanations and roadmap quality depend on the metadata available. Treat scores as guidance, not truth.
- **Link checks are deliberately conservative.** Bot protection causes `unverified` results.
- **Pricing is often unconfirmed.** Free-only filtering excludes unknown pricing by design.
- **Deployment and indexing are manual steps.** Nothing in this README proves the site is deployed or indexed.
- **Images:** result cards intentionally avoid remote thumbnails; the few allowed image hosts are listed in the Content-Security-Policy.
- **Model names change.** `GEMINI_MODEL` exists so you can fix a retired model without code changes.

---

## 15. Command reference

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Vite frontend on <http://localhost:5173> |
| `npm run dev:api` | Build + Wrangler Pages dev on <http://127.0.0.1:8788> |
| `npm run typecheck` | TypeScript check only |
| `npm test` | 28 deterministic smoke tests |
| `npm run build` | Type-check and build to `dist/` |
| `npm run check` | Typecheck + tests + build |
| `npm run preview` | Preview the Vite build (no Functions API) |
| `npm run deploy` | Build and deploy `dist/` to Cloudflare Pages |
| `npx wrangler pages dev dist --port 8788` | Serve the production build + API locally |
| `npx wrangler pages secret put NAME --project-name learnscout` | Add a production secret |
| `powershell -File scripts/generate-assets.ps1` | Regenerate PNG icons |

---

Built with React, TypeScript, Vite, Tailwind CSS, Cloudflare Pages Functions, Tavily, the YouTube Data API v3 and Google Gemini.
