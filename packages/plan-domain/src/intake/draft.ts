import type { SessionKind } from '../core/kinds'
import type { IntakeProviderId } from './providers'

/** Where a draft's list came from, as the person is told: a page's own data, an API's catalog, or schema.org data. */
export type DraftSource = 'page-data' | 'catalog' | 'json-ld' | 'pasted'

export interface DraftLesson {
  title: string
  link: string | null
  /** As the page gives it, whole minutes; null when it gives none */
  minutes: number | null
  kind: SessionKind
}

export interface DraftModule {
  title: string
  /** A checkpoint the person's text marks; study when absent */
  kind?: SessionKind | undefined
  link: string | null
  /** Its own length, when the page gives one and its lessons do not all have theirs */
  minutes: number | null
  lessons: DraftLesson[]
}

/** A rate of work the page states in prose, such as "6-8 hours of work per week": offered, never applied. */
export interface StatedRate {
  /** The page's words */
  quote: string
  /** The hours a module it suggests: the middle of a range */
  hours: number
}

/** What a course page says about itself, before the person edits it. It is never stored. */
export interface CourseDraft {
  /** `pasted` for text the person pasted, which no provider read */
  provider: IntakeProviderId | 'pasted'
  source: DraftSource
  /** The course's page, as the sessions' `Course:` line */
  link: string
  name: string | null
  modules: DraftModule[]
  /** The course's own total, when the page states one */
  totalMinutes: number | null
  /** The modules' lengths are the course's total shared by their lessons, not the page's own */
  shared: boolean
  rate: StatedRate | null
  /** For a pasted list: how many items had no length in the text and took the default */
  guessed?: number | undefined
  /** For a pasted list: how many times of two parts (`3:20`) it held and how they were read */
  twoPart?: { count: number; read: 'hm' | 'ms' } | undefined
}

const FIVE = 5

/**
 * A draft whose modules and lessons give no length, with the course's total shared among the modules by their
 * lessons, labs aside, each rounded to 5 minutes and marked `shared` (IN-shared-total); any other draft as it is.
 */
export function shareTotal(draft: CourseDraft): CourseDraft {
  const { totalMinutes, modules } = draft
  const silent = modules.every((m) => m.minutes === null && m.lessons.every((lesson) => lesson.minutes === null))
  if (totalMinutes === null || !modules.length || !silent) return draft
  const weights = modules.map((m) => Math.max(1, m.lessons.filter((lesson) => lesson.kind !== 'lab').length))
  const all = weights.reduce((sum, weight) => sum + weight, 0)
  return {
    ...draft,
    shared: true,
    modules: modules.map((m, i) => ({
      ...m,
      minutes: Math.max(FIVE, Math.round((totalMinutes * (weights[i] ?? 1)) / all / FIVE) * FIVE),
    })),
  }
}

/** The word in front of a line that marks its kind; the form passes its own, the plan's are Russian. */
export interface KindWords {
  lab: string
  quiz: string
  exam: string
}

export const PLAN_WORDS: KindWords = { lab: 'Лаба', quiz: 'Тест', exam: 'Экзамен' }

const oneLine = (text: string) => text.replaceAll(/\s+/g, ' ').trim()

/** `1 ч 42 мин`, as the module list writes a length. */
export function lengthWords(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return [hours ? `${hours} ч` : '', rest ? `${rest} мин` : ''].filter(Boolean).join(' ') || '0 мин'
}

function line(title: string, minutes: number | null, kind: SessionKind, link: string | null, words: KindWords) {
  const word = kind === 'study' ? '' : `${words[kind]}: `
  const length = minutes === null ? '' : ` — ${lengthWords(minutes)}`
  return `${word}${oneLine(title)}${length}${link ? ` ${link}` : ''}`
}

/**
 * The draft as the module list New course reads (`parseModules`): a line a module, its lessons indented under it,
 * each with its length and its link at the end. A module's link goes to its **Ссылка** field instead
 * (`draftLinks`).
 */
export function draftText(draft: CourseDraft, words: KindWords = PLAN_WORDS): string {
  return draft.modules
    .flatMap((module) => [
      line(module.title, module.minutes, module.kind ?? 'study', null, words),
      ...module.lessons.map((lesson) => `  ${line(lesson.title, lesson.minutes, lesson.kind, lesson.link, words)}`),
    ])
    .join('\n')
}

/** Each module's link by its title, for the **Ссылка** fields of New course's goals. */
export function draftLinks(draft: CourseDraft): Record<string, string> {
  return Object.fromEntries(draft.modules.flatMap((m) => (m.link ? [[oneLine(m.title), m.link]] : [])))
}

/** What a draft holds, for the line that says where it came from. */
export interface DraftCounts {
  modules: number
  lessons: number
  /** The list's own length when every module has one, else the course's total; null with neither */
  minutes: number | null
}

export function draftCounts(draft: CourseDraft): DraftCounts {
  const lengths = draft.modules.map(
    (m) =>
      m.minutes ??
      (m.lessons.length && m.lessons.every((lesson) => lesson.minutes !== null)
        ? m.lessons.reduce((sum, lesson) => sum + (lesson.minutes ?? 0), 0)
        : null),
  )
  const known = lengths.every((length) => length !== null)
  return {
    modules: draft.modules.length,
    lessons: draft.modules.reduce((sum, m) => sum + m.lessons.length, 0),
    minutes: known ? lengths.reduce((sum, length) => sum + length, 0) : draft.totalMinutes,
  }
}
