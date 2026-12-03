import type { NextStageContext, ResearchResponse, StageHistoryEntry } from '@/types'

export function historyFromResult(response: ResearchResponse): StageHistoryEntry {
  const stageNames = response.roadmap?.stages.map((stage) => stage.name) ?? []
  const concepts = response.roadmap?.stages.flatMap((stage) => stage.concepts) ?? []

  return {
    stageNumber: response.summary.stageNumber,
    stageNames,
    resourceUrls: response.resources.map((resource) => resource.url),
    resourceTitles: response.resources.map((resource) => resource.title),
    concepts,
  }
}

/**
 * Builds the exclusion context sent with a Next Stage request. Only short,
 * user-visible strings and URLs are sent back — never page contents.
 */
export function buildNextStageContext(
  current: ResearchResponse,
  previousHistory: StageHistoryEntry[],
  stageNumber: number,
): NextStageContext {
  const history = [...previousHistory, historyFromResult(current)]

  const urls = new Set<string>()
  const titles = new Set<string>()
  const stageNames = new Set<string>()
  const concepts = new Set<string>()

  for (const entry of history) {
    entry.resourceUrls.forEach((url) => urls.add(url))
    entry.resourceTitles.forEach((title) => titles.add(title))
    entry.stageNames.forEach((name) => stageNames.add(name))
    entry.concepts.forEach((concept) => concepts.add(concept))
  }

  return {
    completedStages: Array.from(stageNames).slice(0, 12),
    completedConcepts: Array.from(concepts).slice(0, 50),
    previousResourceUrls: Array.from(urls).slice(0, 40),
    previousResourceTitles: Array.from(titles).slice(0, 40),
    stageNumber: Math.min(8, Math.max(1, stageNumber)),
  }
}
