import { hm, toMinsk } from '../core'

/** The parts of a note, each a `##` heading, in the order a note lays them out */
export const NOTE_SECTIONS = ['done', 'key', 'questions', 'next', 'resources'] as const
export type NoteSection = (typeof NOTE_SECTIONS)[number]

/** The languages a note's headings are written in */
export const NOTE_LOCALES = ['ru', 'en', 'es'] as const
export type NoteLocale = (typeof NOTE_LOCALES)[number]

const HEADINGS: Readonly<Record<NoteLocale, Readonly<Record<NoteSection, string>>>> = {
  ru: { done: 'Сделано', key: 'Главное', questions: 'Вопросы', next: 'Дальше', resources: 'Ресурсы' },
  en: { done: 'Done', key: 'Key notes', questions: 'Questions', next: 'Next', resources: 'Resources' },
  es: { done: 'Hecho', key: 'Ideas clave', questions: 'Preguntas', next: 'Siguiente', resources: 'Recursos' },
}

export const isNoteSection = (value: unknown): value is NoteSection => NOTE_SECTIONS.some((s) => s === value)
export const isNoteLocale = (value: unknown): value is NoteLocale => NOTE_LOCALES.some((l) => l === value)

/** A section's heading in `locale`. */
export const noteHeading = (section: NoteSection, locale: NoteLocale): string => HEADINGS[locale][section]

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/

/** The section and language a `##` line names, whichever language or case it is written in. */
export function headingAt(line: string): { section: NoteSection; locale: NoteLocale } | null {
  const match = HEADING.exec(line)
  if (match?.[1] !== '##') return null
  const text = (match[2] ?? '').toLocaleLowerCase()
  for (const locale of NOTE_LOCALES) {
    for (const section of NOTE_SECTIONS) {
      if (HEADINGS[locale][section].toLocaleLowerCase() === text) return { section, locale }
    }
  }
  return null
}

/** A heading that ends a section: `#` or `##`; deeper ones belong to the section they are in. */
export const endsSection = (line: string) => /^#{1,2}(\s|$)/.test(line)

const linesOf = (markdown: string): string[] => {
  const text = markdown.replaceAll(/\r\n?/g, '\n').replace(/\n+$/, '')
  return text ? text.split('\n') : []
}

/** Where a section's heading and its body lie in `lines`, or null when the note has no such section. */
function bounds(lines: readonly string[], section: NoteSection): { heading: number; end: number } | null {
  const heading = lines.findIndex((line) => headingAt(line)?.section === section)
  if (heading < 0) return null
  const next = lines.findIndex((line, i) => i > heading && endsSection(line))
  return { heading, end: next < 0 ? lines.length : next }
}

/** A section's text without its heading, trimmed; empty when the note has no such section. */
export function sectionOf(markdown: string, section: NoteSection): string {
  const lines = linesOf(markdown)
  const found = bounds(lines, section)
  return found
    ? lines
        .slice(found.heading + 1, found.end)
        .join('\n')
        .trim()
    : ''
}

const blank = (line: string | undefined) => line === undefined || line.trim() === ''

/**
 * `markdown` with `line` added at the end of `section`. A missing section is made, in the language of the note's
 * first heading the app knows, else `locale`, before the next section of `NOTE_SECTIONS` the note has, else at the
 * end.
 */
export function appendTo(markdown: string, section: NoteSection, line: string, locale: NoteLocale): string {
  const lines = linesOf(markdown)
  const found = bounds(lines, section)
  if (found) {
    const { heading, end } = found
    let last = -1
    for (let i = heading + 1; i < end; i += 1) if (!blank(lines[i])) last = i
    if (last >= 0) lines.splice(last + 1, 0, line)
    else lines.splice(heading + 1, end - heading - 1, '', line, ...(end < lines.length ? [''] : []))
    return `${lines.join('\n')}\n`
  }
  const language = lines.map(headingAt).find((h) => h !== null)?.locale ?? locale
  const block = [`## ${noteHeading(section, language)}`, '', line]
  const later = new Set<NoteSection>(NOTE_SECTIONS.slice(NOTE_SECTIONS.indexOf(section) + 1))
  const before = lines.findIndex((l) => {
    const at = headingAt(l)
    return at !== null && later.has(at.section)
  })
  if (before >= 0) {
    lines.splice(before, 0, ...(blank(lines[before - 1]) || before === 0 ? [] : ['']), ...block, '')
  } else {
    if (lines.length && !blank(lines.at(-1))) lines.push('')
    lines.push(...block)
  }
  return `${lines.join('\n')}\n`
}

/**
 * `markdown` with a new, empty item at the end of `section`, made as `appendTo` makes it, and where in the text the
 * item's text starts: where an editor puts the cursor to write in that section.
 */
export function writeIn(markdown: string, section: NoteSection, locale: NoteLocale): { markdown: string; at: number } {
  const next = appendTo(markdown, section, '- ', locale)
  const lines = linesOf(next)
  const found = bounds(lines, section)
  let last = lines.length - 1
  if (found) for (let i = found.heading + 1; i < found.end; i += 1) if (!blank(lines[i])) last = i
  return { markdown: next, at: lines.slice(0, last + 1).join('\n').length }
}

const URL_ONLY = /^https?:\/\/\S+$/

/**
 * A line for `section` from what was typed: for Done the Minsk time of `at` leads it, and for Resources an address
 * becomes a link, titled when `title` is given. Further lines stay in the same item. Empty for blank text.
 */
export function noteLine(section: NoteSection, text: string, at: number, title?: string): string {
  const [first = '', ...rest] = text.trim().split(/\r?\n/)
  if (!first.trim()) return ''
  const tail = rest.map((l) => `\n  ${l}`).join('')
  if (section === 'done') return `- ${hm(toMinsk(at))} ${first}${tail}`
  if (section === 'resources' && !rest.length && URL_ONLY.test(first)) {
    const name = title?.trim()
    if (!name) return `- <${first}>`
    const label = name.replaceAll(/[[\]]/g, (c) => `\\${c}`)
    return /[()]/.test(first) ? `- [${label}](<${first}>)` : `- [${label}](${first})`
  }
  return `- ${first}${tail}`
}
