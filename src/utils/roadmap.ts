import { BUDGET_LABELS, FORMAT_LABELS, GOAL_LABELS, LEVEL_LABELS, languageLabel } from '@/utils/labels'
import type { ResearchResponse } from '@/types'

/**
 * Creates a readable plain-text version of a research result, used by the
 * "Copy roadmap" button. It intentionally contains only data we actually have.
 */
export function roadmapToText(response: ResearchResponse): string {
  const { request, roadmap, resources, summary } = response
  const lines: string[] = []

  lines.push(`LearnScout — ${request.topic}`)
  lines.push(
    `${LEVEL_LABELS[request.level]} · ${GOAL_LABELS[request.goal]} · ${BUDGET_LABELS[request.budget]} · ${languageLabel(request.language, request.otherLanguage)}`,
  )
  lines.push(`Preferred format: ${FORMAT_LABELS[request.resourcePreference]}`)
  lines.push(`Stage ${summary.stageNumber} · generated ${new Date(summary.generatedAt).toLocaleString()}`)
  lines.push('')

  if (resources.length > 0) {
    lines.push('RECOMMENDED RESOURCES')
    for (const resource of resources) {
      lines.push(
        `${resource.rank}. ${resource.title} — ${resource.score}/10 (${resource.domain})`,
      )
      lines.push(`   ${resource.url}`)
      if (resource.whySelected) lines.push(`   Why: ${resource.whySelected}`)
    }
    lines.push('')
  }

  if (roadmap) {
    lines.push(`LEARNING ROADMAP — ${roadmap.title}`)
    if (roadmap.overview) lines.push(roadmap.overview)
    lines.push('')

    for (const stage of roadmap.stages) {
      lines.push(`Stage ${stage.order}: ${stage.name}`)
      if (stage.goal) lines.push(`Goal: ${stage.goal}`)
      if (stage.whyItMatters) lines.push(`Why it matters: ${stage.whyItMatters}`)
      if (stage.estimatedTime) lines.push(`Estimated time: ${stage.estimatedTime}`)
      if (stage.concepts.length > 0) lines.push(`Concepts: ${stage.concepts.join(', ')}`)

      const stageResources = stage.resourceIds
        .map((id) => resources.find((resource) => resource.id === id))
        .filter((resource) => resource !== undefined)
      if (stageResources.length > 0) {
        lines.push('Best link:')
        for (const resource of stageResources) {
          lines.push(`- ${resource.title} — ${resource.url}`)
        }
      }

      if (stage.practice) lines.push(`Action / Practice: ${stage.practice}`)
      if (stage.miniProject) lines.push(`Mini project: ${stage.miniProject}`)
      if (stage.progressCriteria.length > 0) {
        lines.push('Move on when you can:')
        for (const criterion of stage.progressCriteria) lines.push(`- ${criterion}`)
      }
      lines.push('')
    }
  }

  if (response.warnings.length > 0) {
    lines.push('NOTES')
    for (const warning of response.warnings) lines.push(`- ${warning}`)
    lines.push('')
  }

  lines.push('Scores are relative guides based on six published criteria, not guarantees.')
  lines.push('Resource links come from real search results at the time of research.')
  return lines.join('\n')
}
