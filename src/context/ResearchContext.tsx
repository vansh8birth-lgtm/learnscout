import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { LearnScoutApiError, requestRecommendations } from '@/services/api'
import {
  clearSession,
  loadSession,
  saveSession,
  type SessionSnapshot,
} from '@/services/storage'
import { buildNextStageContext, historyFromResult } from '@/utils/nextStage'
import { normalizeRequest } from '@/utils/validation'
import type {
  ApiErrorBody,
  ResearchRequest,
  ResearchResponse,
  StageHistoryEntry,
} from '@/types'

export type ResearchStatus = 'idle' | 'loading' | 'success' | 'error'

interface ResearchState {
  request: ResearchRequest | null
  result: ResearchResponse | null
  status: ResearchStatus
  error: ApiErrorBody | null
  stage: number
  history: StageHistoryEntry[]
  source: 'live' | 'saved' | null
  lastPayload: ResearchRequest | null
}

interface ResearchContextValue extends ResearchState {
  start: (request: ResearchRequest) => void
  nextStage: () => void
  retry: () => void
  reset: () => void
  loadSaved: (response: ResearchResponse) => void
  clearError: () => void
  resume: () => void
}

const ResearchContext = createContext<ResearchContextValue | null>(null)

function initialState(): ResearchState {
  const snapshot = loadSession()
  if (!snapshot) {
    return {
      request: null,
      result: null,
      status: 'idle',
      error: null,
      stage: 1,
      history: [],
      source: null,
      lastPayload: null,
    }
  }

  return {
    request: snapshot.request,
    result: snapshot.result,
    status: snapshot.result ? 'success' : snapshot.error ? 'error' : 'idle',
    error: snapshot.error,
    stage: snapshot.stage,
    history: snapshot.history,
    source: snapshot.source,
    lastPayload: snapshot.lastPayload,
  }
}

function toErrorBody(error: unknown): ApiErrorBody {
  if (error instanceof LearnScoutApiError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.service ? { service: error.service } : {}),
      ...(error.requestId ? { requestId: error.requestId } : {}),
      ...(error.fields ? { fields: error.fields } : {}),
    }
  }
  return {
    code: 'unexpected',
    message: 'Something unexpected happened while researching. Please try again.',
  }
}

function baseRequest(payload: ResearchRequest): ResearchRequest {
  const { mode: _mode, context: _context, ...rest } = payload
  return normalizeRequest(rest)
}

export function ResearchProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [state, setState] = useState<ResearchState>(initialState)
  const inFlight = useRef(false)
  const resumeKey = useRef<string | null>(null)
  // A newer request (or a reset) invalidates the response of any older one.
  const requestSeq = useRef(0)
  const activeController = useRef<AbortController | null>(null)

  // Persist research state so a page refresh does not throw away results.
  useEffect(() => {
    const snapshot: SessionSnapshot = {
      request: state.request,
      result: state.result,
      stage: state.stage,
      history: state.history,
      source: state.source,
      error: state.error,
      lastPayload: state.lastPayload,
    }
    saveSession(snapshot)
  }, [state])

  const execute = useCallback(
    async (payload: ResearchRequest, nextHistory?: StageHistoryEntry[]) => {
      // Starting a new request supersedes any request still in flight instead of
      // silently dropping the user's action. The old response is ignored below.
      const seq = requestSeq.current + 1
      requestSeq.current = seq
      activeController.current?.abort()
      const controller = new AbortController()
      activeController.current = controller
      inFlight.current = true

      const isNextStage = payload.mode === 'next-stage'
      setState((previous) => ({
        ...previous,
        request: baseRequest(payload),
        status: 'loading',
        error: null,
        lastPayload: payload,
        ...(isNextStage
          ? { history: nextHistory ?? previous.history }
          : { result: null, stage: 1, history: [], source: 'live' }),
      }))

      try {
        const response = await requestRecommendations(payload, controller.signal)
        if (seq !== requestSeq.current) return
        setState((previous) => ({
          ...previous,
          request: baseRequest(response.request),
          result: response,
          status: 'success',
          error: null,
          stage: response.summary.stageNumber,
          history: nextHistory ?? previous.history,
          source: 'live',
        }))
      } catch (error) {
        if (seq !== requestSeq.current) return
        const body = toErrorBody(error)
        setState((previous) => ({
          ...previous,
          status: 'error',
          error: body,
        }))
      } finally {
        if (seq === requestSeq.current) {
          inFlight.current = false
          activeController.current = null
        }
      }
    },
    [],
  )

  const start = useCallback(
    (request: ResearchRequest) => {
      void execute({ ...normalizeRequest(request), mode: 'initial' })
    },
    [execute],
  )

  const nextStage = useCallback(() => {
    if (!state.request || !state.result) return
    const stageNumber = Math.min(8, state.stage + 1)
    const context = buildNextStageContext(state.result, state.history, stageNumber)
    const nextHistory = [...state.history, historyFromResult(state.result)]
    const payload: ResearchRequest = {
      ...state.request,
      mode: 'next-stage',
      context,
    }
    void execute(payload, nextHistory)
  }, [execute, state.history, state.request, state.result, state.stage])

  const retry = useCallback(() => {
    if (inFlight.current) return
    const payload = state.lastPayload ?? state.request
    if (!payload) return
    void execute(payload, payload.mode === 'next-stage' ? state.history : undefined)
  }, [execute, state.history, state.lastPayload, state.request])

  const resume = useCallback(() => {
    if (
      state.result ||
      !state.lastPayload ||
      state.status !== 'idle' ||
      inFlight.current
    ) {
      return
    }
    const key = JSON.stringify(state.lastPayload)
    if (resumeKey.current === key) return
    resumeKey.current = key
    void execute(
      state.lastPayload,
      state.lastPayload.mode === 'next-stage' ? state.history : undefined,
    )
  }, [execute, state.history, state.lastPayload, state.result, state.status])

  const reset = useCallback(() => {
    requestSeq.current += 1
    activeController.current?.abort()
    activeController.current = null
    inFlight.current = false
    clearSession()
    resumeKey.current = null
    setState({
      request: null,
      result: null,
      status: 'idle',
      error: null,
      stage: 1,
      history: [],
      source: null,
      lastPayload: null,
    })
  }, [])

  const loadSaved = useCallback((response: ResearchResponse) => {
    requestSeq.current += 1
    activeController.current?.abort()
    activeController.current = null
    inFlight.current = false
    clearSession()
    resumeKey.current = null
    setState({
      request: normalizeRequest(response.request),
      result: response,
      status: 'success',
      error: null,
      stage: response.summary.stageNumber,
      history: [],
      source: 'saved',
      lastPayload: null,
    })
  }, [])

  const clearError = useCallback(() => {
    setState((previous) => ({
      ...previous,
      status: previous.result ? 'success' : 'idle',
      error: null,
    }))
  }, [])

  const value = useMemo<ResearchContextValue>(
    () => ({
      ...state,
      start,
      nextStage,
      retry,
      reset,
      loadSaved,
      clearError,
      resume,
    }),
    [state, start, nextStage, retry, reset, loadSaved, clearError, resume],
  )

  return <ResearchContext.Provider value={value}>{children}</ResearchContext.Provider>
}

export function useResearch(): ResearchContextValue {
  const context = useContext(ResearchContext)
  if (!context) {
    throw new Error('useResearch must be used inside <ResearchProvider>.')
  }
  return context
}
