import type { DraftLesson, DraftModule } from '../draft'
import { scriptJson } from '../html'
import { isRecord, listOf, numberOf, pick, textOf } from '../json'
import { NONE, type FetchedPages, type ReadStep } from './step'

const QUERY = JSON.stringify(['course', 'getCourseBySlug'])

/**
 * A DeepLearning.AI course from its learning app's page: the `course.getCourseBySlug` query in `__NEXT_DATA__`, its
 * modules (`listing`) and lessons, each with its time in seconds. An optional lesson is left out.
 */
export function readDeepLearningAi(link: string, pages: FetchedPages): ReadStep {
  const page = pages.get(link)
  if (page === undefined) return { need: [link] }
  const data = listOf(pick(scriptJson(page, '__NEXT_DATA__'), 'props', 'pageProps', 'trpcState', 'json', 'queries'))
    .filter((query) => JSON.stringify(pick(query, 'queryKey', 0)) === QUERY)
    .map((query) => pick(query, 'state', 'data'))
    .find(isRecord)
  if (!data) return NONE
  const name = textOf(data.name)
  const records = isRecord(data.lessons) ? data.lessons : {}
  const lessonOf = (key: unknown): DraftLesson[] => {
    const record = typeof key === 'string' ? records[key] : undefined
    const title = textOf(pick(record, 'name'))
    if (!title || pick(record, 'optional') === true) return []
    const seconds = numberOf(pick(record, 'time'))
    return [
      {
        title,
        link: null,
        minutes: seconds && seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : null,
        kind: pick(record, 'type') === 'quiz' ? 'quiz' : 'study',
      },
    ]
  }
  const listing = listOf(data.listing)
  const modules: DraftModule[] = listing.map((entry, i) => ({
    title:
      textOf(pick(entry, 'name')) ??
      (listing.length === 1 ? name : textOf(pick(entry, 'moduleLabel'))) ??
      `Модуль ${i + 1}`,
    link: null,
    minutes: null,
    lessons: listOf(pick(entry, 'content')).flatMap((item) => lessonOf(pick(item, 'key'))),
  }))
  if (!listing.length) {
    const keys = Object.keys(records).toSorted(
      (a, b) => (numberOf(pick(records[a], 'index')) ?? 0) - (numberOf(pick(records[b], 'index')) ?? 0),
    )
    modules.push({ title: name ?? 'Модуль 1', link: null, minutes: null, lessons: keys.flatMap(lessonOf) })
  }
  const kept = modules.filter((m) => m.lessons.length)
  if (!kept.length) return NONE
  const seconds = numberOf(data.totalDurationSeconds)
  return {
    draft: {
      provider: 'deeplearning-ai',
      source: 'page-data',
      link,
      name,
      modules: kept,
      totalMinutes: seconds ? Math.round(seconds / 60) : null,
      shared: false,
      rate: null,
    },
  }
}
