import type { SessionKind } from '../../core/kinds'
import type { DraftLesson, DraftModule } from '../draft'
import { attributeNear, jsonLd } from '../html'
import { durationMinutes, isRecord, listOf, parseJson, pick, textOf } from '../json'
import { NONE, type FetchedPages, type ReadStep } from './step'

const KINDS: Readonly<Record<string, SessionKind>> = { video: 'study', document: 'study', quiz: 'quiz', lab: 'lab' }

const COURSE_TYPES = new Set(['Course', 'EducationalOccupationalProgram'])

function courseLd(page: string): Record<string, unknown> | undefined {
  return jsonLd(page)
    .flatMap((value) => (Array.isArray(value) ? listOf(value) : [value]))
    .filter(isRecord)
    .find((value) => typeof value['@type'] === 'string' && COURSE_TYPES.has(value['@type']))
}

const absolute = (origin: string, href: string | null) => (href?.startsWith('/') ? `${origin}${href}` : href)

/**
 * A Google Skills course from its page: the name and workload from JSON-LD, the modules and their activities (video,
 * document, quiz, lab; a credential is left out) from the contents menu. A path's page gives its courses as modules,
 * with the path's workload. The page states no lengths of its own below the course.
 */
export function readGoogleSkills(link: string, kind: 'course' | 'path', pages: FetchedPages): ReadStep {
  const page = pages.get(link)
  if (page === undefined) return { need: [link] }
  const ld = courseLd(page)
  const origin = new URL(link).origin
  const name = textOf(ld?.name)
  let modules: DraftModule[]
  if (kind === 'path') {
    modules = listOf(ld?.hasPart).flatMap((part) => {
      const title = textOf(pick(part, 'name'))
      return title ? [{ title, link: absolute(origin, textOf(pick(part, 'url'))), minutes: null, lessons: [] }] : []
    })
  } else {
    modules = listOf(parseJson(attributeNear(page, '<ql-contents-menu', 'modules') ?? '')).flatMap((module) => {
      const title = textOf(pick(module, 'title'))
      const lessons: DraftLesson[] = listOf(pick(module, 'steps'))
        .flatMap((step) => listOf(pick(step, 'activities')))
        .flatMap((activity) => {
          const type = textOf(pick(activity, 'type'))
          const lessonKind = type ? KINDS[type] : undefined
          const lessonTitle = textOf(pick(activity, 'title'))
          if (!lessonKind || !lessonTitle) return []
          const minutes = durationMinutes(pick(activity, 'duration'))
          return [
            { title: lessonTitle, link: absolute(origin, textOf(pick(activity, 'href'))), minutes, kind: lessonKind },
          ]
        })
      return title && lessons.length ? [{ title, link: null, minutes: null, lessons }] : []
    })
  }
  if (!modules.length) return NONE
  return {
    draft: {
      provider: 'google-skills',
      source: 'json-ld',
      link,
      name,
      modules,
      totalMinutes: durationMinutes(pick(ld, 'hasCourseInstance', 0, 'courseWorkload') ?? pick(ld, 'timeRequired')),
      shared: false,
      rate: null,
    },
  }
}
