import { KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { usePageMeta } from '@/hooks/usePageMeta'
import { CONTACT_EMAIL, GITHUB_URL } from '@/config'

const LAST_UPDATED = '1 December 2026'

export default function Privacy(): React.JSX.Element {
  usePageMeta({
    title: 'Privacy policy — LearnScout',
    description:
      'What LearnScout processes, which third-party services are used, how long data is kept, and the choices you have. No account is required.',
    path: '/privacy',
  })

  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Your learning brief is not a profile."
        description="LearnScout is designed to work without accounts and without collecting sensitive personal information. This page explains exactly what is processed, where it goes and how long it is kept."
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="pill border-success/25 bg-success-soft text-success">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            No accounts
          </span>
          <span className="pill border-success/25 bg-success-soft text-success">
            <Lock className="h-3 w-3" aria-hidden="true" />
            No advertising trackers
          </span>
          <span className="pill border-success/25 bg-success-soft text-success">
            <KeyRound className="h-3 w-3" aria-hidden="true" />
            Server-side API keys
          </span>
          <span className="pill">Last updated: {LAST_UPDATED}</span>
        </div>
      </PageHeader>

      <div className="container-page py-12 sm:py-16">
        <div className="prose-page mx-auto max-w-3xl">
          <div className="rounded-2xl border border-brand/15 bg-linear-to-br from-brand-soft/70 via-surface to-violet-soft/50 p-4 shadow-[0_12px_30px_-26px_rgba(30,27,75,0.4)]">
            <p className="mb-0 text-[12.5px] leading-relaxed text-muted">
              <strong>In short:</strong> LearnScout does not create user profiles. It processes the
              learning preferences you submit, sends the necessary parts to Tavily, YouTube and Google
              Gemini to perform the research, keeps short-lived technical caches, and stores saved
              results only in your browser. There is no user database.
            </p>
          </div>

          <h2>Information you provide</h2>
          <p>
            The research form collects a topic, your current level, your goal, preferred resource
            format, budget, language, the number of resources you want, an optional duration
            preference and any optional additional information you choose to type. The additional
            information field is free text — please do not enter names, addresses, phone numbers,
            passwords or other sensitive details.
          </p>
          <p>
            This information is used solely to perform the research request you initiated. It is not
            used to build a profile, train a model, or target advertising. There is no registration and
            no login.
          </p>

          <h2>Technical information</h2>
          <p>
            Cloudflare, which hosts and protects the site, processes standard request metadata such
            as your IP address, browser user agent and requested URL as part of normal hosting and
            security. LearnScout itself does not store your raw IP address. For abuse protection, the
            server creates a short-lived, one-way hash derived from the connecting IP address and a
            server-side salt, and keeps a request counter for roughly ten minutes. This is used only to
            limit repeated expensive API calls.
          </p>
          <p>
            The application also caches search results and completed research responses for a limited
            time (approximately 15 minutes to 24 hours depending on the cache) so identical requests
            do not repeatedly consume third-party API quotas.
          </p>

          <h2>Third-party services</h2>
          <p>
            To deliver the service, limited parts of your request are sent to these processors. Their
            own privacy policies apply to their processing:
          </p>
          <ul>
            <li>
              <strong>Tavily</strong> receives your search queries to discover webpages, articles,
              documentation and courses.{' '}
              <a href="https://www.tavily.com/privacy" target="_blank" rel="noopener noreferrer">
                Tavily privacy policy
              </a>
              .
            </li>
            <li>
              <strong>YouTube Data API (Google)</strong> receives video search queries when you request
              videos or mixed formats.{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
                Google privacy policy
              </a>
              .
            </li>
            <li>
              <strong>Google Gemini</strong> receives your learning preferences, candidate metadata and
              short excerpts from search results in order to evaluate the candidates.{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
                Google privacy policy
              </a>
              .
            </li>
            <li>
              <strong>Cloudflare</strong> hosts the website and server functions.{' '}
              <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">
                Cloudflare privacy policy
              </a>
              .
            </li>
          </ul>
          <p>
            These services may process requests in countries outside your own. LearnScout does not
            control their retention practices, and their policies should be reviewed if this matters to
            you.
          </p>

          <h2>AI processing</h2>
          <p>
            Google Gemini is used to evaluate candidate resources and to draft the learning roadmap and
            explanatory text. It does not receive your name, email address or account details, because
            LearnScout does not collect them. AI-generated evaluations can be wrong or incomplete; they
            are shown as guidance, not as verified fact. AI output is validated before display, and
            links are always taken from search results rather than from the model.
          </p>

          <h2>Cookies and local storage</h2>
          <p>
            LearnScout does not set advertising or analytics cookies. It uses your browser&apos;s local
            storage for:
          </p>
          <ul>
            <li>
              <strong>Theme preference</strong> — remembers whether you chose light or dark mode.
            </li>
            <li>
              <strong>Form draft</strong> — remembers your last submitted preferences when you choose
              &quot;Change preferences&quot;.
            </li>
            <li>
              <strong>Current research session</strong> — stored in session storage so a refresh does
              not lose an in-progress result.
            </li>
            <li>
              <strong>Saved results</strong> — keeps only the results you explicitly save, in this
              browser.
            </li>
          </ul>
          <p>
            You can remove all of this at any time using <strong>Clear all saved results</strong> on the
            Saved page, or by clearing site data in your browser settings.
          </p>

          <h2>How long information is kept</h2>
          <ul>
            <li>Research requests are processed in memory and are not written to a user database.</li>
            <li>Server-side caches expire automatically within roughly 15 minutes to 24 hours.</li>
            <li>Rate-limit counters expire after about ten minutes.</li>
            <li>Saved results remain in your browser until you delete them or clear browser data.</li>
          </ul>

          <h2>Your choices</h2>
          <p>
            You can use LearnScout without saving anything. You can delete individual saved results or
            clear them all. You can avoid submitting optional free-text details. Because there is no
            account, LearnScout cannot look up or delete a request associated with you after it has
            been processed and its short-lived caches have expired.
          </p>

          <h2>Children</h2>
          <p>
            LearnScout is a general learning tool and is not directed at children under 13. Please do
            not submit personal information about a child. Resource suitability should be reviewed by a
            parent or guardian.
          </p>

          <h2>Security</h2>
          <p>
            API keys are stored as server-side environment variables in Cloudflare and are never sent
            to the browser. Requests are validated, length-limited and rate-limited. Resource URLs are
            restricted to public HTTP and HTTPS addresses. No system is perfectly secure, and
            third-party services can experience breaches or outages outside LearnScout&apos;s control.
          </p>

          <h2>Changes to this policy</h2>
          <p>
            If the data handling changes — for example, if accounts or analytics are added in a future
            version — this page will be updated and the date at the top will change.
          </p>

          <h2>Contact</h2>
          <p>
            For privacy questions or feedback, use the contact section on the About page.
            {CONTACT_EMAIL ? (
              <>
                {' '}
                You can email{' '}
                <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('LearnScout privacy question')}`}>
                  {CONTACT_EMAIL}
                </a>
                .
              </>
            ) : (
              ' A contact address has not been configured for this deployment yet.'
            )}
            {GITHUB_URL ? (
              <>
                {' '}
                You can also open an issue on the{' '}
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                  project repository
                </a>
                .
              </>
            ) : null}
          </p>

          <div className="mt-10 flex flex-wrap gap-2">
            <Link to="/about#contact" className="btn-primary h-10 px-4 text-[12.5px]">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Contact and feedback
            </Link>
            <Link to="/faq" className="btn-secondary h-10 px-4 text-[12.5px]">
              Read the FAQ
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
