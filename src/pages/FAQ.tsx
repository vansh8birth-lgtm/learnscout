import { ArrowRight, ChevronDown, CircleHelp, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { usePageMeta } from '@/hooks/usePageMeta'
import { SCORING_CRITERIA } from '@/types'

const FAQS = [
  {
    question: 'Is LearnScout free to use?',
    answer:
      'Yes. Using LearnScout does not require payment, an account or a subscription. It may recommend paid courses when your selected budget allows it, but every card is labelled free, paid, freemium or unconfirmed. LearnScout does not earn a commission from any recommendation.',
  },
  {
    question: 'Do I need to create an account?',
    answer:
      'No. The first version has no registration or login. Your preferences are used only to run the research request. Saved results are stored in your own browser using local storage, not on a LearnScout account.',
  },
  {
    question: 'Are the resources invented by AI?',
    answer:
      'No. LearnScout first discovers real pages and videos with Tavily Search and the YouTube Data API. Gemini receives candidate IDs together with the evidence that was found. It returns evaluations and IDs, never URLs. The server maps those IDs back to the original search result, so every link points to a real page or video returned by a search API.',
  },
  {
    question: 'How is the LearnScout Match Score calculated?',
    answer:
      'The score is the sum of six weighted criteria: goal and level relevance (3 points), source credibility (2), coverage and learning depth (2), freshness and maintenance (1), preference match (1), and link availability and supporting evidence (1). The server clamps each criterion to its maximum, adds them, and rounds to one decimal. Your browser independently recomputes the same formula and shows a warning if the totals disagree.',
  },
  {
    question: 'Why is a resource I like scored lower than I expected?',
    answer:
      'The score is relative to the brief you submitted, not a universal quality rating. A well-made advanced course can score poorly for a complete beginner because goal and level relevance carries the most weight. Missing evidence, an unconfirmed price, an incompatible language or a weak publication date can also reduce the score. The breakdown shows exactly which criteria lost points.',
  },
  {
    question: 'Does LearnScout always prefer the newest resource?',
    answer:
      'No. Publication date alone never determines quality. For fast-changing subjects such as AI models, frameworks, APIs and developer tools, recent official documentation is prioritised. For stable subjects such as basic mathematics, programming fundamentals and established science, an older, clearer and more complete resource can be the better recommendation.',
  },
  {
    question: 'What does the link verification label mean?',
    answer:
      'LearnScout makes a safe server-side request to the resource with a short timeout. It tries a HEAD request first and falls back to a limited GET request. A reachable page is marked checked. If a site blocks automated requests or times out, the label says it could not be automatically verified. A 404 or similar response is marked as possibly unavailable. These checks confirm reachability at that moment, not the quality or safety of the page content.',
  },
  {
    question: 'Why is a price sometimes labelled “cost not confirmed”?',
    answer:
      'Search results do not always state whether content is free. LearnScout never guesses. Known-free sources such as YouTube videos and official documentation are marked free; otherwise, if the evidence is unclear, the card says the cost is not confirmed. Always check the current price on the resource page before committing.',
  },
  {
    question: 'What happens when I click Next Stage?',
    answer:
      'LearnScout sends a new research request at the next logical level. It includes the topics and stage names you have already covered, excludes every URL and title you have already received, creates new search queries, and asks for a new roadmap. It is not a relabelled copy of the previous stage. If no suitable new material is found, it says so.',
  },
  {
    question: 'Does LearnScout store my searches or personal data?',
    answer:
      'There is no user database. Your topic and preferences are sent to the LearnScout server and then to Tavily, YouTube and Google Gemini as needed to fulfil the request. LearnScout caches search results for a limited time to reduce API usage, and keeps a short-lived one-way hash of your IP address for basic abuse protection. Saved results stay in your browser. See the Privacy page for specifics.',
  },
  {
    question: 'What if no good resource is found?',
    answer:
      'LearnScout explains that it could not find a confident match and suggests changing the constraints. It does not substitute random or fabricated recommendations to make the page look complete. This can happen with very narrow topics, uncommon languages, strict free-only budgets, or temporary search-provider limits.',
  },
  {
    question: 'Which languages are supported?',
    answer:
      'You can request English, Hindi or another language by name. The search queries and evaluation instructions are adapted to your choice, but availability and quality vary by subject and language. If the evidence does not support a language match, the candidate is filtered out rather than silently presented as suitable.',
  },
]

export default function FAQ(): React.JSX.Element {
  usePageMeta({
    title: 'Frequently asked questions — LearnScout',
    description:
      'How LearnScout finds resources, calculates match scores, verifies links, handles privacy, and generates next-stage learning roadmaps.',
    path: '/faq',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    },
  })

  return (
    <>
      <PageHeader
        eyebrow="Frequently asked questions"
        title="What LearnScout can — and cannot — promise."
        description="Clear answers about the research pipeline, the scoring system, link checks, privacy and the limits of automated evaluation."
      >
        <div className="flex flex-wrap gap-2">
          <Link to="/#discover" className="btn-primary h-10 px-4 text-[12.5px]">
            Find resources
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link to="/about#contact" className="btn-secondary h-10 px-4 text-[12.5px]">
            Contact and feedback
          </Link>
        </div>
      </PageHeader>

      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="card mb-8 overflow-hidden p-5 sm:p-6">
            <p className="eyebrow">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Score weights at a glance
            </p>
            <span className="brand-rule mt-3" aria-hidden="true" />
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {SCORING_CRITERIA.map((criterion) => (
                <li
                  key={criterion.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/70 px-3 py-2.5"
                >
                  <span className="text-[11.5px] text-muted">{criterion.label}</span>
                  <span className="shrink-0 rounded-lg border border-brand/15 bg-brand-soft px-2 py-0.5 font-mono text-[10.5px] font-semibold text-brand-ink tabular-nums">
                    {criterion.max} pt{criterion.max === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted-2">
              Total available: 10 points. Scores are rounded to one decimal place.
            </p>
          </div>

          <div className="space-y-2.5">
            {FAQS.map((item) => (
              <details key={item.question} className="accordion-card group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4">
                  <span className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                      <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-[13px] leading-snug font-semibold text-ink">
                      {item.question}
                    </span>
                  </span>
                  <ChevronDown
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-[transform,color] group-open:rotate-180 group-open:text-brand"
                    aria-hidden="true"
                  />
                </summary>
                <div className="accordion-body border-t border-line px-5 py-4 pl-[3.5rem]">
                  <p className="text-[12.5px] leading-relaxed text-muted">{item.answer}</p>
                </div>
              </details>
            ))}
          </div>

          <div className="mt-8 rounded-[22px] border border-line bg-linear-to-br from-brand-soft/55 via-surface to-violet-soft/50 p-5 text-center shadow-card sm:p-6">
            <h2 className="text-[1.15rem] font-semibold text-ink">Still have a question?</h2>
            <p className="mx-auto mt-1.5 max-w-md text-[12px] leading-relaxed text-muted">
              Feedback about accuracy, broken links or unclear behaviour helps improve the research
              pipeline.
            </p>
            <Link to="/about#contact" className="btn-secondary mt-4 h-10 px-4 text-[12.5px]">
              Contact LearnScout
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
