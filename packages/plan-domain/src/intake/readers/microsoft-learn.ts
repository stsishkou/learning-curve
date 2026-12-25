import type { DraftLesson, DraftModule } from '../draft'
import { isRecord, listOf, numberOf, parseJson, pick, textOf } from '../json'
import { NONE, type FetchedPages, type ReadStep } from './step'

const API = 'https://learn.microsoft.com/api/catalog/'
// The catalog refuses a longer list of uids in one address.
const UNITS_PER_ASK = 20
const QUIZ = /^(?:knowledge check|module assessment)$/i

const catalog = (type: string, locale: string, uids?: readonly string[]) =>
  `${API}?type=${type}&locale=${locale}${uids ? `&uid=${uids.join(',')}` : ''}`

/** A catalog address without the tracking the catalog adds to it. */
const clean = (url: string | null) => url?.replace(/\?WT\.mc_id=[^#]*$/, '') ?? null

const entries = (pages: FetchedPages, url: string, key: string) =>
  listOf(pick(parseJson(pages.get(url) ?? ''), key)).filter(isRecord)

/** The unit uids of the modules, asked for in groups that keep a module's units together. */
function unitAsks(modules: readonly (readonly string[])[]): string[][] {
  const asks: string[][] = []
  let open: string[] = []
  for (const units of modules) {
    if (open.length && open.length + units.length > UNITS_PER_ASK) {
      asks.push(open)
      open = []
    }
    open = [...open, ...units]
  }
  if (open.length) asks.push(open)
  return asks
}

const strings = (value: unknown) => listOf(value).flatMap((item) => (typeof item === 'string' ? [item] : []))

/**
 * A Microsoft Learn learning path from the Catalog API: the path among the locale's paths, its modules in the path's
 * order, and their units in each module's order, with their minutes.
 */
export function readMicrosoftLearn(link: string, locale: string, slug: string, pages: FetchedPages): ReadStep {
  const pathsUrl = catalog('learningPaths', locale)
  if (!pages.has(pathsUrl)) return { need: [pathsUrl] }
  const path = entries(pages, pathsUrl, 'learningPaths').find((p) =>
    (textOf(p.url) ?? '').includes(`/training/paths/${slug}/`),
  )
  const moduleUids = strings(path?.modules)
  if (!path || !moduleUids.length) return NONE
  const modulesUrl = catalog('modules', locale, moduleUids)
  if (!pages.has(modulesUrl)) return { need: [modulesUrl] }
  const records = entries(pages, modulesUrl, 'modules')
  const ordered = moduleUids.flatMap((uid) => records.filter((m) => m.uid === uid))
  const asks = unitAsks(ordered.map((m) => strings(m.units))).map((uids) => catalog('units', locale, uids))
  const missing = asks.filter((url) => !pages.has(url))
  if (missing.length) return { need: missing }
  const units = new Map(
    asks.flatMap((url) => entries(pages, url, 'units')).flatMap((u) => (typeof u.uid === 'string' ? [[u.uid, u]] : [])),
  )
  const modules: DraftModule[] = ordered.flatMap((m) => {
    const title = textOf(m.title)
    if (!title) return []
    const lessons: DraftLesson[] = strings(m.units).flatMap((uid) => {
      const unit = units.get(uid)
      const name = textOf(unit?.title)
      if (!name) return []
      const minutes = numberOf(unit?.duration_in_minutes)
      return [
        {
          title: name,
          link: null,
          minutes: minutes && minutes > 0 ? minutes : null,
          kind: QUIZ.test(name) ? 'quiz' : 'study',
        },
      ]
    })
    const whole = lessons.length > 0 && lessons.every((lesson) => lesson.minutes !== null)
    const own = numberOf(m.duration_in_minutes)
    return [{ title, link: clean(textOf(m.url)), minutes: whole || !own ? null : own, lessons }]
  })
  if (!modules.length) return NONE
  return {
    draft: {
      provider: 'microsoft-learn',
      source: 'catalog',
      link,
      name: textOf(path.title),
      modules,
      totalMinutes: numberOf(path.duration_in_minutes),
      shared: false,
      rate: null,
    },
  }
}
