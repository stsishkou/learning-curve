import { isRecord } from '../core/edits'
import pages from './intake-pages.json'

/** A recorded answer of a course site: its status, content type and body, and where a redirect points. */
export interface RecordedPage {
  status: number
  type: string
  body: string
  location?: string | undefined
}

function isRecordedPage(value: unknown): value is RecordedPage {
  return (
    isRecord(value) &&
    typeof value.status === 'number' &&
    typeof value.type === 'string' &&
    typeof value.body === 'string' &&
    (value.location === undefined || typeof value.location === 'string')
  )
}

function load(): Readonly<Record<string, RecordedPage>> {
  const entries = Object.entries(pages)
  const kept = entries.flatMap(([url, page]): [string, RecordedPage][] => (isRecordedPage(page) ? [[url, page]] : []))
  if (kept.length !== entries.length)
    throw new Error('packages/plan-domain/src/fixtures/intake-pages.json is not pages')
  return Object.fromEntries(kept)
}

/**
 * The four providers' course pages and robots files as they answered on 2026-12-15, trimmed to what the readers read,
 * by address: the readers', the service's and the adapter's tests read the same bytes, and none goes to the network.
 */
export const intakePages: Readonly<Record<string, RecordedPage>> = load()

/** The course addresses the recordings hold, one a provider and a path of Google Skills. */
export const intakeCourses = {
  deepLearningAi: 'https://learn.deeplearning.ai/courses/ai-agents-in-langgraph',
  huggingFace: 'https://huggingface.co/learn/llm-course/chapter1/1',
  microsoftLearn: 'https://learn.microsoft.com/en-us/training/paths/get-started-ai-apps-agents/',
  googleSkills: 'https://www.skills.google/course_templates/536',
  googleSkillsPath: 'https://www.skills.google/paths/2150',
} as const
