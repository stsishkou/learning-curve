import type { SessionKind } from '../core/kinds'
import { shareTotal, type CourseDraft, type DraftModule } from './draft'

export interface PasteOptions {
  /** Minutes an item with no length in the text takes; null leaves it without one */
  defaultMinutes: number | null
  /** The course's page, kept as the course's link; empty when the text came from no page */
  link?: string
  /** How a time of two parts reads: the reader's guess for the whole paste when absent */
  twoPart?: TwoPart
}

/** `3:20` as hours and minutes (`hm`) or as minutes and seconds (`ms`). */
export type TwoPart = 'hm' | 'ms'

const TWO_PART = /(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])/g
const THREE_PART = /(?<![\d:])\d{1,2}:\d{2}:\d{2}(?![\d:])/

/**
 * One reading for every two-part time of a paste. Minutes and seconds when any of them can only be that (a leading
 * zero, a first part of 10 or more) or the list has an `h:mm:ss` time; hours and minutes otherwise. The all-small
 * case (`3:20`, `4:15`) stays a guess, so the person can switch it.
 */
function guessTwoPart(text: string): { count: number; read: TwoPart } {
  const times = [...text.matchAll(TWO_PART)]
  const only = times.some(([, first = '']) => first.length === 2 || Number(first) >= 10) || THREE_PART.test(text)
  return { count: times.length, read: only ? 'ms' : 'hm' }
}

type Unit = 'h' | 'm' | 's'

const UNITS: Record<string, Unit> = {
  h: 'h',
  hr: 'h',
  hrs: 'h',
  hour: 'h',
  hours: 'h',
  ч: 'h',
  час: 'h',
  часа: 'h',
  часов: 'h',
  hora: 'h',
  horas: 'h',
  m: 'm',
  min: 'm',
  mins: 'm',
  minute: 'm',
  minutes: 'm',
  мин: 'm',
  минута: 'm',
  минуту: 'm',
  минуты: 'm',
  минут: 'm',
  minuto: 'm',
  minutos: 'm',
  s: 's',
  sec: 's',
  secs: 's',
  second: 's',
  seconds: 's',
  сек: 's',
  секунд: 's',
  секунды: 's',
  segundo: 's',
  segundos: 's',
  seg: 's',
}

const SPOKEN = String.raw`\d+(?:[.,]\d+)?\s*\p{L}+\.?`
const RUN = new RegExp(String.raw`^(?:(?:${SPOKEN})[\s,]*)+$`, 'u')
const CLOCK = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/
const START = /(?<![\p{L}\d.,:])\d/gu
const PIECE = /(\d+(?:[.,]\d+)?)\s*(\p{L}+)/gu
const closers = (text: string) => text.replace(/[\s)\]]+$/, '')
const number = (text: string) => Number(text.replace(',', '.'))

/** `1h 30m`, `90 min`, `2 ч`, `1,5 h`, `45 сек` as minutes, rounded up to the minute; null when it is not a length. */
function spoken(text: string): number | null {
  if (!RUN.test(text)) return null
  let seconds = 0
  for (const [, count = '', word = ''] of text.matchAll(PIECE)) {
    const unit = UNITS[word.toLowerCase()]
    if (!unit) return null
    seconds += number(count) * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1)
  }
  return Math.ceil(seconds / 60)
}

/**
 * `1:30` is an hour and a half as a lecture's length is written, or a minute and a half as a video player shows it,
 * which `read` decides for the whole paste; `1:02:10` is hours, minutes and seconds.
 */
function clock(text: string, read: TwoPart): number | null {
  const [, first = '', second = '', third] = CLOCK.exec(text) ?? []
  if (!first) return null
  if (third !== undefined) return Math.ceil((Number(first) * 3600 + Number(second) * 60 + Number(third)) / 60)
  return read === 'hm' ? Number(first) * 60 + Number(second) : Math.ceil((Number(first) * 60 + Number(second)) / 60)
}

/** The length a text ends in, and the text before it with the separator that led to it. */
function endingLength(text: string, read: TwoPart): { rest: string; minutes: number } | null {
  const whole = closers(text)
  for (const found of whole.matchAll(START)) {
    const tail = whole.slice(found.index)
    const minutes = clock(tail, read) ?? spoken(tail)
    if (minutes !== null) return { rest: whole.slice(0, found.index).replace(/[\s—–|:,·•([-]+$/, ''), minutes }
  }
  return null
}

/** A number alone after a tab, two spaces or a bar is a table's length column: whole minutes, or hours with a decimal. */
const COLUMN = /^(.*\S)(?:\t+|\s{2,}|\s*\|\s*)(\d+(?:[.,]\d+)?)$/
const MOST_MINUTES = 600

function columnLength(text: string): { rest: string; minutes: number } | null {
  const [, rest = '', count = ''] = COLUMN.exec(text) ?? []
  if (!rest) return null
  const decimal = /[.,]/.test(count)
  const minutes = decimal ? Math.round(number(count) * 60) : Number(count)
  return minutes > 0 && minutes <= MOST_MINUTES ? { rest, minutes } : null
}

const TYPE_WORDS = String.raw`(?:video|reading|lecture|practice|lab|quiz|exam|видео|чтение|лекция|практика|тест|vídeo|lectura|práctica|cuestionario)`
const ONLY_LENGTH = new RegExp(
  String.raw`^(?:(${TYPE_WORDS})\s*[•·|:-]\s*)?(.+?)(?:\s*[•·|-]\s*(${TYPE_WORDS}))?(?:\s+(?:to complete|total|всего|en total|на выполнение|para completar))?$`,
  'iu',
)
const TYPE_KIND: Record<string, SessionKind> = {
  quiz: 'quiz',
  тест: 'quiz',
  cuestionario: 'quiz',
  exam: 'exam',
  lab: 'lab',
}

interface LengthLine {
  minutes: number
  kind: SessionKind | null
}

/** A line made of a length alone, with the kind of item before it ("Video • 8 min", "4 hours to complete"). */
function lengthLine(text: string, read: TwoPart): LengthLine | null {
  const [, lead, body = '', trail] = ONLY_LENGTH.exec(text) ?? []
  const minutes = clock(body.trim(), read) ?? spoken(body.trim())
  if (minutes === null) return null
  return { minutes, kind: TYPE_KIND[(lead ?? trail ?? '').toLowerCase()] ?? null }
}

const BARE = /^(\d+(?:[.,]\d+)?)$/

const NOISE = [
  /^[^\p{L}\p{N}]+$/u,
  /^\d+\s*%$/,
  /^(?:page|стр\.?|страница|página|pág\.?)\s*\d+(?:\s*(?:of|из|de)\s*\d+)?$/iu,
  /^\d+\s*(?:videos?|readings?|quizzes|quiz|lectures?|assignments?|exercises?|видео|лекци\p{L}*|тест\p{L}*|vídeos?|lecturas?|lecciones|ejercicios?)(?:\s*[•·|,-]\s*\d+\s*\p{L}+)*$/iu,
  /^(?:show|see|view|expand|collapse|ver|mostrar|показать|свернуть|развернуть)\b.*(?:more|less|all|todo|más|menos|ещё|еще|меньше|все|всё)$/iu,
  /^(?:enroll(?: for free| now)?|start for free|preview|download|share|save|sign in|log in|join now|записаться|скачать|поделиться|войти|inscríbete|descargar|compartir)$/iu,
  /^(?:video|reading|lecture|видео|чтение|лекция|vídeo|lectura|completed|in progress|not started|free|beginner|intermediate|advanced|certificate)$/iu,
  /^(?:syllabus|table of contents|contents|course content|course syllabus|содержание|оглавление|программа курса|программа|contenido del curso|contenido|temario|índice)$/iu,
  /^(?:©|all rights reserved|cookie)/iu,
  /^https?:\/\/\S+$/i,
]

const HEADING_WORD =
  /^(?:week|module|unit|section|part|chapter|semester|term|unidad|semana|módulo|modulo|sección|seccion|parte|capítulo|capitulo|неделя|модуль|раздел|часть|глава|семестр|четверть)\s+(?:\d+|[IVX]+)\s*(?:[:.—–-]|$)/iu
const BULLET = /^(?:[-*•·▪◦–—]\s+|\(\d+\)\s+|\d+\s+[-–—]\s+)/u
const DOTTED = /^\d+(?:\.\d+)+\.?\s+(?=\S)/
const NUMBERED = /^\d+[.)]\s+(?=\S)/
const KIND_WORD =
  /^(?:(lab|лаба|laboratorio|skill badge)|(quiz|test|тест|квиз|cuestionario)|(exam|examen|экзамен))\s*[:—–-]\s*/iu
const LABELLED = /^(?:title|course|название|курс|curso|título|titulo)\s*:\s*(\S.*)$/iu
const LINK_AT_END = /^(.*\S)\s+(https?:\/\/\S+)$/

interface Entry {
  heading: boolean
  /** The line had a bullet or a number in front of it */
  marked: boolean
  /** 2 for an item numbered `1.2`, which belongs to the item before it */
  depth: number
  /** The count of `#` of a markdown heading */
  level: number
  title: string
  minutes: number | null
  kind: SessionKind
  link: string | null
}

const isCapitals = (text: string) => !/\p{Ll}/u.test(text) && (text.match(/\p{Lu}/gu) ?? []).length >= 4

function entryOf(text: string, level: number, read: TwoPart): Entry | null {
  const lead = BULLET.exec(text) ?? DOTTED.exec(text) ?? NUMBERED.exec(text)
  let rest = lead ? text.slice(lead[0].length) : text
  const link = LINK_AT_END.exec(rest)
  if (link) rest = link[1] ?? rest
  const found = endingLength(rest, read) ?? columnLength(rest)
  if (found) rest = found.rest
  const word = KIND_WORD.exec(rest)
  if (word) rest = rest.slice(word[0].length)
  const heading = level > 0 || (!word && HEADING_WORD.test(rest)) || (!lead && (rest.endsWith(':') || isCapitals(rest)))
  rest = rest.replace(/:$/, '').trim()
  if (!rest) return null
  return {
    heading,
    marked: lead !== null,
    depth: lead && DOTTED.test(text) ? 2 : 1,
    level,
    title: rest,
    minutes: found?.minutes ?? null,
    kind: word?.[1] ? 'lab' : word?.[2] ? 'quiz' : word?.[3] ? 'exam' : 'study',
    link: link?.[2] ?? null,
  }
}

function entriesOf(text: string, read: TwoPart): Entry[] {
  const entries: Entry[] = []
  for (const raw of text.split(/\r?\n/)) {
    const hashes = /^(#{1,6})\s+(.*)$/.exec(raw.trim())
    const line = (hashes?.[2] ?? raw)
      .replaceAll(/[*_`]+/g, '')
      .replaceAll(/[ \u00a0]{3,}/g, '  ')
      .trim()
    if (!line || NOISE.some((rule) => rule.test(line))) continue
    const last = entries.at(-1)
    const bare = BARE.exec(line)?.[1]
    const alone =
      lengthLine(line, read) ??
      (bare !== undefined && last?.minutes === null && Number(bare) <= MOST_MINUTES
        ? { minutes: /[.,]/.test(bare) ? Math.round(number(bare) * 60) : Number(bare), kind: null }
        : null)
    if (alone) {
      if (last) {
        last.minutes ??= alone.minutes
        if (alone.kind && last.kind === 'study') last.kind = alone.kind
      }
      continue
    }
    const entry = entryOf(line, hashes?.[1]?.length ?? 0, read)
    if (entry) entries.push(entry)
  }
  return entries
}

const moduleOf = (entry: Entry): DraftModule => ({
  title: entry.title,
  link: entry.link,
  minutes: entry.minutes,
  kind: entry.kind,
  lessons: [],
})

/** The default for each item with no length, counted; a module with lessons keeps its own length over theirs. */
function withDefault(modules: DraftModule[], minutes: number | null): { modules: DraftModule[]; guessed: number } {
  if (minutes === null) return { modules, guessed: 0 }
  let guessed = 0
  const fill = <T extends { minutes: number | null }>(item: T): T => {
    if (item.minutes !== null) return item
    guessed += 1
    return { ...item, minutes }
  }
  const filled = modules.map((module) => {
    if (!module.lessons.length) return fill(module)
    return module.minutes === null ? { ...module, lessons: module.lessons.map(fill) } : module
  })
  return { modules: filled, guessed }
}

/**
 * A draft from text a person pasted: a syllabus, a table of contents, a list of topics (IN-paste-reader). Pure, no
 * network and no model. Lines become items in order with bullets and numbers stripped and noise dropped; a heading
 * (`#`, `Week 2`, `Модуль 3`, `UNIT ONE`, a line ending in a colon) groups the items below it as its lessons,
 * otherwise each item is a module, and `1.2` numbering nests under `1`. A length at a line's end, or alone on the
 * line after it, is the item's; an item with none takes the default and is counted in `guessed`. A first plain line
 * above a list of marked items or headings is the name, and a length on it is the course's total. Null when the text
 * holds no item.
 */
export function readPasted(text: string, options: PasteOptions): CourseDraft | null {
  const times = guessTwoPart(text)
  const read = options.twoPart ?? times.read
  const all = entriesOf(text, read)
  const [first, ...rest] = all
  const headed = all.some((entry) => entry.heading)
  const labelled = LABELLED.exec(text.split(/\r?\n/).find((line) => line.trim()) ?? '')?.[1]?.trim()
  const named =
    first !== undefined &&
    !HEADING_WORD.test(first.title) &&
    (labelled !== undefined ||
      (first.heading && first.level === 1 && rest.some((entry) => entry.heading && entry.level > 1)) ||
      (!first.heading && !first.marked && rest.length >= 2 && (headed || rest.some((entry) => entry.marked))))
  const items = named ? rest : all
  const modules: DraftModule[] = []
  let open: DraftModule | null = null
  for (const entry of items) {
    const module = moduleOf(entry)
    if (entry.heading) {
      open = module
      modules.push(module)
    } else if (open && (headed || entry.depth === 2)) {
      open.lessons.push({ title: entry.title, link: entry.link, minutes: entry.minutes, kind: entry.kind })
    } else {
      modules.push(module)
      open = headed ? null : module
    }
  }
  if (!modules.length) return null
  const settled = modules.map((module) =>
    module.lessons.length && module.lessons.every((lesson) => lesson.minutes !== null)
      ? { ...module, minutes: null }
      : module,
  )
  const draft: CourseDraft = {
    provider: 'pasted',
    source: 'pasted',
    link: options.link ?? '',
    name: named ? (labelled ?? first.title) : null,
    modules: settled,
    totalMinutes: named ? first.minutes : null,
    shared: false,
    rate: null,
    guessed: 0,
    ...(times.count ? { twoPart: { count: times.count, read } } : {}),
  }
  const shared = shareTotal(draft)
  if (shared.shared) return shared
  const { modules: filled, guessed } = withDefault(settled, options.defaultMinutes)
  return { ...draft, modules: filled, guessed }
}
