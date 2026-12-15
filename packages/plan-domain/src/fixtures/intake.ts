import { isRecord } from '../core/edits'
import type { IntakeAnswer } from '../intake/answer'
import { intakeAddress } from '../intake/providers'
import { readCourse } from '../intake/readers'
import { robotsAllow } from '../intake/robots'
import recordings from './intake-pages.json'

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
  const entries = Object.entries(recordings)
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

/** The recorded text at an address, its redirects followed; undefined where nothing 2xx was recorded. */
function recordedText(url: string, hops = 5): string | undefined {
  const page = intakePages[url]
  if (page?.location !== undefined && hops > 0) return recordedText(new URL(page.location, url).href, hops - 1)
  return page && page.status >= 200 && page.status < 300 ? page.body : undefined
}

/**
 * What reading `url` answers over the recordings, as the server's read does over the network: refusals by the
 * provider list and robots, a draft, or a failure. For stories and docs, which have no server.
 */
export function recordedRead(url: string): IntakeAnswer {
  const address = intakeAddress(url)
  if (!address.ok) {
    const { reason, host, provider, takes } = address
    if (reason === 'invalid') return { kind: 'failed', reason: 'unreachable', host }
    return { kind: 'refused', reason, host, provider, ...(takes ? { takes } : {}) }
  }
  const pages = new Map<string, string>()
  for (;;) {
    const step = readCourse(address.address, pages)
    if ('draft' in step) return { kind: 'draft', draft: step.draft }
    const host = new URL(address.address.link).hostname
    if ('none' in step) return { kind: 'failed', reason: 'no-course', host }
    for (const need of step.need) {
      const own = new URL(need)
      const robots = recordedText(`${own.origin}/robots.txt`) ?? ''
      if (!robotsAllow(robots, need)) return { kind: 'refused', reason: 'robots', host: own.hostname, provider: null }
      const text = recordedText(need)
      if (text === undefined) return { kind: 'failed', reason: 'unreachable', host: own.hostname }
      pages.set(need, text)
    }
  }
}
