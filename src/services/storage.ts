import { useEffect, useState } from 'react'
import type {
  ApiErrorBody,
  ResearchRequest,
  ResearchResponse,
  SavedResult,
  StageHistoryEntry,
} from '@/types'
import {
  isApiErrorBody,
  isPlainObject,
  isResearchRequest,
  isResearchResponse,
  isSavedResult,
  isStageHistoryEntry,
} from '@/utils/researchValidation'
import { normalizeRequest } from '@/utils/validation'

const DRAFT_KEY = 'learnscout:draft:v1'
const SESSION_KEY = 'learnscout:session:v1'
const SAVED_KEY = 'learnscout:saved:v1'
const SAVED_EVENT = 'learnscout:saved-changed'
const SAVED_LIMIT = 20

export interface SessionSnapshot {
  request: ResearchRequest | null
  result: ResearchResponse | null
  stage: number
  history: StageHistoryEntry[]
  source: 'live' | 'saved' | null
  error: ApiErrorBody | null
  lastPayload: ResearchRequest | null
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function readSessionJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeSessionJson(key: string, value: unknown): boolean {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/* ---------------------------------- Draft --------------------------------- */

export function saveDraft(request: ResearchRequest): void {
  writeJson(DRAFT_KEY, normalizeRequest(request))
}

export function loadDraft(): ResearchRequest | null {
  const draft = readJson<unknown>(DRAFT_KEY)
  return isResearchRequest(draft) ? draft : null
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
}

/* --------------------------------- Session -------------------------------- */

export function saveSession(snapshot: SessionSnapshot): void {
  // Errors contain no personal data; keeping them lets a refresh show a useful retry screen.
  writeSessionJson(SESSION_KEY, snapshot)
}

export function loadSession(): SessionSnapshot | null {
  // Clean up a localStorage copy written by an early development build.
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }

  const snapshot = readSessionJson<unknown>(SESSION_KEY)
  if (!isPlainObject(snapshot)) return null

  const request = isResearchRequest(snapshot.request) ? snapshot.request : null
  const result = isResearchResponse(snapshot.result) ? snapshot.result : null
  // A snapshot that claims to hold data we cannot safely render is discarded.
  if (snapshot.request != null && !request) return null
  if (snapshot.result != null && !result) return null

  const rawStage = snapshot.stage
  const stage =
    typeof rawStage === 'number' && Number.isFinite(rawStage)
      ? Math.min(8, Math.max(1, Math.round(rawStage)))
      : 1

  return {
    request,
    result,
    stage,
    history: Array.isArray(snapshot.history)
      ? snapshot.history.filter(isStageHistoryEntry)
      : [],
    source: snapshot.source === 'saved' || snapshot.source === 'live' ? snapshot.source : null,
    error: isApiErrorBody(snapshot.error) ? snapshot.error : null,
    lastPayload: isResearchRequest(snapshot.lastPayload) ? snapshot.lastPayload : null,
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

/* --------------------------------- Saved --------------------------------- */

export function getSavedResults(): SavedResult[] {
  const saved = readJson<unknown>(SAVED_KEY)
  if (!Array.isArray(saved)) return []
  return saved.filter(isSavedResult)
}

export function saveResult(response: ResearchResponse): SavedResult | null {
  const existing = getSavedResults()
  const duplicate = existing.find(
    (item) =>
      item.response.summary.generatedAt === response.summary.generatedAt &&
      item.response.request.topic === response.request.topic,
  )
  if (duplicate) return duplicate

  const newItem: SavedResult = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `saved-${Date.now()}`,
    savedAt: new Date().toISOString(),
    response,
  }

  const next = [newItem, ...existing].slice(0, SAVED_LIMIT)
  if (!writeJson(SAVED_KEY, next)) return null
  dispatchSavedChanged()
  return newItem
}

export function deleteSavedResult(id: string): void {
  const next = getSavedResults().filter((item) => item.id !== id)
  writeJson(SAVED_KEY, next)
  dispatchSavedChanged()
}

export function clearSavedResults(): void {
  try {
    localStorage.removeItem(SAVED_KEY)
  } catch {
    /* ignore */
  }
  dispatchSavedChanged()
}

function dispatchSavedChanged(): void {
  window.dispatchEvent(new Event(SAVED_EVENT))
}

/* ------------------------------- React hooks ------------------------------- */

export function useSavedResults(): SavedResult[] {
  const [saved, setSaved] = useState<SavedResult[]>(() => getSavedResults())

  useEffect(() => {
    const refresh = () => setSaved(getSavedResults())
    window.addEventListener(SAVED_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(SAVED_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  return saved
}
