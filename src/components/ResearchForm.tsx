import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  Clock,
  CreditCard,
  Ellipsis,
  FileCode2,
  GraduationCap,
  Hammer,
  Hourglass,
  Languages,
  Layers,
  LoaderCircle,
  MessageSquare,
  Minus,
  Newspaper,
  Rocket,
  Search,
  Sprout,
  Timer,
  TrendingUp,
  Video,
  Wallet,
  Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useResearch } from '@/context/ResearchContext'
import { loadDraft, saveDraft } from '@/services/storage'
import type {
  Budget,
  DurationPreference,
  Goal,
  LanguageChoice,
  Level,
  ResearchRequest,
  ResourcePreference,
} from '@/types'
import {
  ADDITIONAL_MAX,
  DETAIL_MAX,
  LANGUAGE_MAX,
  TOPIC_MAX,
  cleanText,
  validateResearchRequest,
  type FormErrors,
} from '@/utils/validation'

type IconType = LucideIcon

interface FormValues {
  topic: string
  level: Level | ''
  goal: Goal | ''
  goalDetail: string
  resourcePreference: ResourcePreference
  budget: Budget
  language: LanguageChoice
  otherLanguage: string
  resourceCount: 1 | 2 | 3
  duration: DurationPreference
  additionalInfo: string
}

const DEFAULT_VALUES: FormValues = {
  topic: '',
  level: '',
  goal: '',
  goalDetail: '',
  resourcePreference: 'mixed',
  budget: 'free',
  language: 'english',
  otherLanguage: '',
  resourceCount: 3,
  duration: 'any',
  additionalInfo: '',
}

const TOPIC_EXAMPLES = [
  'Python',
  'Artificial Intelligence',
  'Machine Learning',
  'Mathematics',
  'Web Development',
  'Robotics',
]

interface LevelOption {
  value: Level
  label: string
  description: string
  icon: IconType
}

const LEVEL_OPTIONS: LevelOption[] = [
  {
    value: 'complete-beginner',
    label: 'Complete beginner',
    description: 'Starting from zero with no prior knowledge.',
    icon: Sprout,
  },
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'You know a few basics and want structure.',
    icon: BookOpen,
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: 'Comfortable with basics, ready to go deeper.',
    icon: TrendingUp,
  },
  {
    value: 'advanced',
    label: 'Advanced',
    description: 'Looking for specialised, high-level material.',
    icon: Rocket,
  },
]

const GOAL_OPTIONS: Array<{ value: Goal; label: string; description: string; icon: IconType }> = [
  {
    value: 'understand-fundamentals',
    label: 'Understand fundamentals',
    description: 'Build a solid conceptual base.',
    icon: BookOpen,
  },
  {
    value: 'learn-skill',
    label: 'Learn a specific skill',
    description: 'Focus on a practical, usable skill.',
    icon: Wrench,
  },
  {
    value: 'build-project',
    label: 'Build a practical project',
    description: 'Learn by making something real.',
    icon: Hammer,
  },
  {
    value: 'exam-prep',
    label: 'Prepare for an examination',
    description: 'Follow an exam-focused sequence.',
    icon: GraduationCap,
  },
  {
    value: 'career',
    label: 'Career development',
    description: 'Move toward a role or promotion.',
    icon: Briefcase,
  },
  {
    value: 'other',
    label: 'Something else',
    description: 'Describe your goal below.',
    icon: Ellipsis,
  },
]

const FORMAT_OPTIONS: Array<{ value: ResourcePreference; label: string; icon: IconType }> = [
  { value: 'videos', label: 'Videos', icon: Video },
  { value: 'documentation', label: 'Documentation', icon: FileCode2 },
  { value: 'articles', label: 'Articles', icon: Newspaper },
  { value: 'courses', label: 'Courses', icon: GraduationCap },
  { value: 'mixed', label: 'Mixed', icon: Layers },
]

const BUDGET_OPTIONS: Array<{ value: Budget; label: string; description: string; icon: IconType }> = [
  {
    value: 'free',
    label: 'Completely free',
    description: 'Only zero-cost resources.',
    icon: Wallet,
  },
  {
    value: 'paid',
    label: 'Paid is okay',
    description: 'Paid courses are acceptable.',
    icon: CreditCard,
  },
  {
    value: 'mixed',
    label: 'Free and paid mix',
    description: 'Compare both, clearly labelled.',
    icon: CircleDollarSign,
  },
]

const DURATION_OPTIONS: Array<{ value: DurationPreference; label: string; icon: IconType }> = [
  { value: 'short', label: 'Short', icon: Clock },
  { value: 'medium', label: 'Medium', icon: Timer },
  { value: 'in-depth', label: 'In-depth', icon: Hourglass },
  { value: 'any', label: 'No preference', icon: Minus },
]

interface RadioCardsProps<T extends string> {
  name: string
  id: string
  legend: string
  help?: string
  value: T | ''
  options: Array<{ value: T; label: string; description: string; icon: IconType }>
  onChange: (value: T) => void
  error?: string
  columnsClass?: string
}

function RadioCards<T extends string>({
  name,
  id,
  legend,
  help,
  value,
  options,
  onChange,
  error,
  columnsClass = 'grid-cols-1 sm:grid-cols-2',
}: RadioCardsProps<T>): React.JSX.Element {
  return (
    <fieldset
      id={id}
      data-field={name}
      aria-invalid={Boolean(error)}
      aria-describedby={help ? `${id}-help` : undefined}
      tabIndex={error ? -1 : undefined}
      className="scroll-mt-28 focus:outline-none"
    >
      <legend className="field-label">{legend}</legend>
      {help ? (
        <p id={`${id}-help`} className="-mt-1 mb-3 text-[12.5px] text-muted">
          {help}
        </p>
      ) : null}
      <div className={`grid gap-2.5 ${columnsClass}`}>
        {options.map((option) => {
          const selected = value === option.value
          const Icon = option.icon
          return (
            <label key={option.value} className="choice">
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  selected
                    ? 'border-brand/25 bg-surface text-brand'
                    : 'border-line bg-surface-2 text-muted'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] leading-snug font-semibold text-ink">
                  {option.label}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
                  {option.description}
                </span>
              </span>
              <CircleCheck
                className={`mt-0.5 h-4 w-4 shrink-0 text-brand transition-opacity ${
                  selected ? 'opacity-100' : 'opacity-0'
                }`}
                aria-hidden="true"
              />
            </label>
          )
        })}
      </div>
      {error ? (
        <p className="field-error" role="alert">
          <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}

interface SegmentedProps<T extends string | number> {
  name: string
  id: string
  legend: string
  value: T
  options: Array<{ value: T; label: string; icon?: IconType }>
  onChange: (value: T) => void
  error?: string
  columnsClass?: string
}

function Segmented<T extends string | number>({
  name,
  id,
  legend,
  value,
  options,
  onChange,
  error,
  columnsClass = 'grid-cols-2 sm:grid-cols-4',
}: SegmentedProps<T>): React.JSX.Element {
  return (
    <fieldset
      id={id}
      data-field={name}
      aria-invalid={Boolean(error)}
      tabIndex={error ? -1 : undefined}
      className="scroll-mt-28 focus:outline-none"
    >
      <legend className="field-label">{legend}</legend>
      <div className={`grid gap-2 ${columnsClass}`}>
        {options.map((option) => {
          const Icon = option.icon
          const selected = value === option.value
          return (
            <label key={String(option.value)} className="seg">
              <input
                type="radio"
                name={name}
                value={String(option.value)}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
              <span>{option.label}</span>
            </label>
          )
        })}
      </div>
      {error ? (
        <p className="field-error" role="alert">
          <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}

function SectionHeading({
  id,
  step,
  title,
  description,
}: {
  id?: string
  step: string
  title: string
  description: string
}): React.JSX.Element {
  return (
    <div className="mb-3 flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand/20 bg-brand-soft font-mono text-[10px] font-semibold text-brand-ink shadow-[0_6px_14px_-10px_color-mix(in_oklab,var(--brand)_75%,transparent)]">
        {step}
      </span>
      <div>
        <h2 id={id} className="font-display text-[15px] font-bold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>
      </div>
    </div>
  )
}

export function ResearchForm(): React.JSX.Element {
  const [values, setValues] = useState<FormValues>(() => {
    const draft = loadDraft()
    if (!draft) return DEFAULT_VALUES
    return {
      ...DEFAULT_VALUES,
      ...draft,
      level: draft.level ?? '',
      goal: draft.goal ?? '',
      goalDetail: draft.goalDetail ?? '',
      otherLanguage: draft.otherLanguage ?? '',
      additionalInfo: draft.additionalInfo ?? '',
      resourceCount: draft.resourceCount ?? 3,
      duration: draft.duration ?? 'any',
      resourcePreference: draft.resourcePreference ?? 'mixed',
      budget: draft.budget ?? 'free',
      language: draft.language ?? 'english',
    }
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [attempted, setAttempted] = useState(false)
  const [searchParams] = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const topicRef = useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()
  const { start, status } = useResearch()

  const resizeTopic = useCallback((): void => {
    const element = topicRef.current
    if (!element) return
    const maxPx = window.matchMedia('(min-width: 640px)').matches ? 168 : 132
    element.style.height = 'auto'
    const nextHeight = Math.min(element.scrollHeight, maxPx)
    element.style.height = `${nextHeight}px`
    element.style.overflowY = element.scrollHeight > maxPx ? 'auto' : 'hidden'
  }, [])

  const topicParam = searchParams.get('topic')

  useEffect(() => {
    if (!topicParam) return
    setValues((previous) => ({ ...previous, topic: topicParam.slice(0, TOPIC_MAX) }))
    setErrors((previous) => {
      if (!previous.topic) return previous
      const next = { ...previous }
      delete next.topic
      return next
    })
  }, [topicParam])

  useEffect(() => {
    resizeTopic()
  }, [values.topic, resizeTopic])

  useEffect(() => {
    window.addEventListener('resize', resizeTopic)
    return () => window.removeEventListener('resize', resizeTopic)
  }, [resizeTopic])

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]): void {
    setValues((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => {
      if (!previous[key]) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  function handleTopicKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      if (event.nativeEvent.isComposing) return
      event.preventDefault()
      formRef.current?.requestSubmit()
      return
    }
    if (event.key === 'Escape' && values.topic.length > 0) {
      event.preventDefault()
      update('topic', '')
      window.requestAnimationFrame(resizeTopic)
    }
  }

  function handleTopicPaste(): void {
    window.requestAnimationFrame(resizeTopic)
  }

  function focusFirstError(): void {
    window.requestAnimationFrame(() => {
      const target = formRef.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"], .input-invalid',
      )
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      target?.focus({ preventScroll: true })
    })
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    setAttempted(true)

    const candidate = {
      ...values,
      level: values.level || undefined,
      goal: values.goal || undefined,
      topic: cleanText(values.topic),
    }
    const found = validateResearchRequest(candidate)

    if (Object.keys(found).length > 0) {
      setErrors(found)
      focusFirstError()
      return
    }

    const request: ResearchRequest = {
      topic: cleanText(values.topic),
      level: values.level as Level,
      goal: values.goal as Goal,
      ...(values.goal === 'other'
        ? { goalDetail: cleanText(values.goalDetail) }
        : {}),
      resourcePreference: values.resourcePreference,
      budget: values.budget,
      language: values.language,
      ...(values.language === 'other'
        ? { otherLanguage: cleanText(values.otherLanguage) }
        : {}),
      resourceCount: values.resourceCount,
      duration: values.duration,
      ...(cleanText(values.additionalInfo)
        ? { additionalInfo: cleanText(values.additionalInfo) }
        : {}),
    }

    setErrors({})
    saveDraft(request)
    start(request)
    navigate('/results')
  }

  const errorCount = Object.keys(errors).length
  const isLoading = status === 'loading'
  const selectedTopic = cleanText(values.topic)

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      aria-label="Find learning resources"
      className="w-full max-w-full min-w-0 text-left"
    >
      <div className="flex flex-col gap-4 border-b border-line/80 pb-5 md:flex-row md:items-start md:justify-between md:gap-6">
        <div className="min-w-0">
          <p className="eyebrow">
            <SparkleMark />
            Learning Path Builder
          </p>
          <h2 className="mt-2 font-display text-[1.3rem] leading-tight font-extrabold tracking-[-0.025em] text-ink sm:text-[1.5rem]">
            Tell us where you want to go
          </h2>
          <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-muted">
            A few choices help LearnScout find real resources that fit your goal. Takes under a
            minute.
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col items-stretch gap-1.5 md:w-auto md:items-end">
          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary h-11 w-full px-5 text-[13px] md:w-auto"
          >
            {isLoading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin-slow" aria-hidden="true" />
                Researching…
              </>
            ) : (
              <>
                Find My Best Resources
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted md:justify-end">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
            No account needed
          </span>
        </div>
      </div>

      {attempted && errorCount > 0 ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-[12.5px] text-danger"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Please fix {errorCount === 1 ? 'one detail' : `${errorCount} details`} below so
            LearnScout can search accurately.
          </span>
        </div>
      ) : null}

      <div className="min-w-0 space-y-6 pt-5">
        <section aria-labelledby="topic-heading">
          <SectionHeading
            id="topic-heading"
            step="01"
            title="What do you want to learn?"
            description="A subject, skill, tool or exam topic. Be as specific as you can."
          />
          <label htmlFor="topic" className="sr-only">
            Topic
          </label>
          <div className={`builder-search ${errors.topic ? 'builder-search-invalid' : ''}`}>
            <span
              className="pointer-events-none flex shrink-0 self-start pt-3.5 text-brand"
              aria-hidden="true"
            >
              <Search className="h-[19px] w-[19px]" />
            </span>
            <textarea
              ref={topicRef}
              id="topic"
              name="topic"
              rows={1}
              inputMode="text"
              autoComplete="off"
              maxLength={TOPIC_MAX}
              placeholder="e.g. Python for data analysis"
              value={values.topic}
              onChange={(event) => update('topic', event.target.value)}
              onInput={resizeTopic}
              onPaste={handleTopicPaste}
              onKeyDown={handleTopicKeyDown}
              aria-invalid={Boolean(errors.topic)}
              aria-describedby={errors.topic ? 'topic-error' : 'topic-help'}
              className={`builder-search-input ${errors.topic ? 'input-invalid' : ''}`}
            />
            <span
              className="pointer-events-none mb-3.5 inline-flex shrink-0 items-center gap-1 self-end rounded-lg border border-line bg-surface-2 px-2 py-1 font-mono text-[9px] tracking-[0.06em] text-muted-2 uppercase sm:mb-0 sm:self-center"
              aria-hidden="true"
            >
              Enter ↵
            </span>
          </div>
          {errors.topic ? (
            <p id="topic-error" className="field-error" role="alert">
              <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {errors.topic}
            </p>
          ) : (
            <p id="topic-help" className="field-help">
              Examples: Python, AI agents, calculus, website development.
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 font-mono text-[9.5px] font-medium tracking-[0.1em] text-muted-2 uppercase">
              Quick picks
            </span>
            {TOPIC_EXAMPLES.map((topic) => {
              const active = cleanText(values.topic).toLowerCase() === topic.toLowerCase()
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => update('topic', topic)}
                  aria-pressed={active}
                  className={`chip cursor-pointer ${active ? 'chip-active' : ''}`}
                >
                  {topic}
                </button>
              )
            })}
          </div>
        </section>

        <div className="divider" />

        <section aria-labelledby="level-heading" className="space-y-6">
          <div>
            <div id="level-heading" className="sr-only">
              Your starting point
            </div>
            <RadioCards
              name="level"
              id="field-level"
              legend="Where are you starting from?"
              value={values.level}
              options={LEVEL_OPTIONS}
              onChange={(value) => update('level', value)}
              error={errors.level}
              columnsClass="grid-cols-1 sm:grid-cols-2"
            />
          </div>

          <div>
            <RadioCards
              name="goal"
              id="field-goal"
              legend="What is your goal?"
              value={values.goal}
              options={GOAL_OPTIONS}
              onChange={(value) => update('goal', value)}
              error={errors.goal}
              columnsClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
            />

            {values.goal === 'other' ? (
              <div className="mt-3">
                <label htmlFor="goalDetail" className="field-label">
                  Describe your goal
                </label>
                <input
                  id="goalDetail"
                  type="text"
                  maxLength={DETAIL_MAX}
                  value={values.goalDetail}
                  onChange={(event) => update('goalDetail', event.target.value)}
                  placeholder="e.g. Prepare for a university entrance interview"
                  aria-invalid={Boolean(errors.goalDetail)}
                  className={`input ${errors.goalDetail ? 'input-invalid' : ''}`}
                />
                {errors.goalDetail ? (
                  <p className="field-error" role="alert">
                    <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {errors.goalDetail}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        <div className="divider" />

        <section aria-labelledby="preferences-heading">
          <SectionHeading
            id="preferences-heading"
            step="02"
            title="How should we shape the results?"
            description="These preferences filter and score real search results."
          />

          <div className="space-y-6">
            <fieldset
              id="field-resourcePreference"
              data-field="resourcePreference"
              className="scroll-mt-28"
            >
              <legend className="field-label">Preferred resource type</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FORMAT_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = values.resourcePreference === option.value
                  return (
                    <label key={option.value} className="seg">
                      <input
                        type="radio"
                        name="resourcePreference"
                        value={option.value}
                        checked={selected}
                        onChange={() => update('resourcePreference', option.value)}
                        className="peer sr-only"
                      />
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{option.label}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div>
              <div className="field-label">Budget</div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {BUDGET_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = values.budget === option.value
                  return (
                    <label key={option.value} className="choice items-center py-3">
                      <input
                        type="radio"
                        name="budget"
                        value={option.value}
                        checked={selected}
                        onChange={() => update('budget', option.value)}
                        className="peer sr-only"
                      />
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          selected
                            ? 'border-brand/25 bg-surface text-brand'
                            : 'border-line bg-surface-2 text-muted'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-ink">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted">
                          {option.description}
                        </span>
                      </span>
                      <CircleCheck
                        className={`h-4 w-4 shrink-0 text-brand transition-opacity ${
                          selected ? 'opacity-100' : 'opacity-0'
                        }`}
                        aria-hidden="true"
                      />
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="language" className="field-label">
                  <Languages className="h-4 w-4 text-muted" aria-hidden="true" />
                  Language
                </label>
                <select
                  id="language"
                  value={values.language}
                  onChange={(event) => update('language', event.target.value as LanguageChoice)}
                  className="input h-[46px] cursor-pointer py-2.5"
                >
                  <option value="english">English</option>
                  <option value="hindi">Hindi</option>
                  <option value="other">Other language…</option>
                </select>
                {values.language === 'other' ? (
                  <div className="mt-2">
                    <label htmlFor="otherLanguage" className="sr-only">
                      Type the language
                    </label>
                    <input
                      id="otherLanguage"
                      type="text"
                      maxLength={LANGUAGE_MAX}
                      value={values.otherLanguage}
                      onChange={(event) => update('otherLanguage', event.target.value)}
                      placeholder="e.g. Spanish, Marathi, French"
                      aria-invalid={Boolean(errors.otherLanguage)}
                      className={`input ${errors.otherLanguage ? 'input-invalid' : ''}`}
                    />
                    {errors.otherLanguage ? (
                      <p className="field-error" role="alert">
                        <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {errors.otherLanguage}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <Segmented
                name="resourceCount"
                id="field-resourceCount"
                legend="How many recommendations?"
                value={values.resourceCount}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(value) => update('resourceCount', value as 1 | 2 | 3)}
                error={errors.resourceCount}
                columnsClass="grid-cols-3"
              />
            </div>

            <Segmented
              name="duration"
              id="field-duration"
              legend="Preferred length"
              value={values.duration}
              options={DURATION_OPTIONS}
              onChange={(value) => update('duration', value)}
              error={errors.duration}
            />
          </div>
        </section>

        <div className="divider" />

        <section aria-labelledby="additional-heading">
          <SectionHeading
            id="additional-heading"
            step="03"
            title="Anything else we should know?"
            description="Optional, but specific context leads to better recommendations."
          />
          <label htmlFor="additionalInfo" className="sr-only">
            Additional information
          </label>
          <div className="relative">
            <MessageSquare
              className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-muted-2"
              aria-hidden="true"
            />
            <textarea
              id="additionalInfo"
              rows={4}
              maxLength={ADDITIONAL_MAX}
              value={values.additionalInfo}
              onChange={(event) => update('additionalInfo', event.target.value)}
              placeholder="Example: I already know basic HTML and CSS. I want to build a portfolio website, and I prefer reading over long videos."
              aria-invalid={Boolean(errors.additionalInfo)}
              className={`input min-h-[104px] resize-y pt-3 pl-10 leading-relaxed ${
                errors.additionalInfo ? 'input-invalid' : ''
              }`}
            />
          </div>
          <div className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <p className="field-help mt-0">
              Do not include passwords, phone numbers or other sensitive information.
            </p>
            <span className="shrink-0 text-[11.5px] tabular-nums text-muted-2">
              {values.additionalInfo.length}/{ADDITIONAL_MAX}
            </span>
          </div>
          {errors.additionalInfo ? (
            <p className="field-error" role="alert">
              <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {errors.additionalInfo}
            </p>
          ) : null}
        </section>
      </div>

      <div className="mt-8 rounded-2xl border border-brand/15 bg-linear-to-br from-brand-soft/80 via-surface-2 to-violet-soft/60 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-display text-[12.5px] font-bold text-ink">
              <SparkleMark />
              Your research brief
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedTopic ? (
                <span className="pill border-brand/20 bg-brand-soft text-brand-ink">
                  {selectedTopic.length > 32 ? `${selectedTopic.slice(0, 32)}…` : selectedTopic}
                </span>
              ) : (
                <span className="pill">Add a topic</span>
              )}
              <span className="pill">
                {values.level ? LEVEL_OPTIONS.find((option) => option.value === values.level)?.label : 'Choose level'}
              </span>
              <span className="pill">
                {values.goal ? GOAL_OPTIONS.find((option) => option.value === values.goal)?.label : 'Choose goal'}
              </span>
              <span className="pill">{values.resourceCount} resources</span>
              <span className="pill">
                {values.budget === 'free' ? 'Free only' : values.budget === 'paid' ? 'Paid okay' : 'Free + paid'}
              </span>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 lg:w-auto lg:items-end">
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary h-12 w-full px-6 text-[14.5px] lg:w-auto"
            >
              {isLoading ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin-slow" aria-hidden="true" />
                  Researching…
                </>
              ) : (
                <>
                  Find My Best Resources
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
            <p className="text-center text-[11px] leading-relaxed text-muted-2 lg:text-right">
              Real search results · Usually 10–30 seconds, up to 45 when busy · No sign-up
            </p>
          </div>
        </div>
      </div>
    </form>
  )
}

function SparkleMark(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
      <path
        d="M8 1.5L9.35 6.15L14 7.5L9.35 8.85L8 13.5L6.65 8.85L2 7.5L6.65 6.15L8 1.5Z"
        fill="currentColor"
      />
    </svg>
  )
}
