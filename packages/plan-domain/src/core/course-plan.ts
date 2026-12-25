import { blockedDays } from './blocked-days'
import type { BusyBlock } from './busy'
import type { NewSession, PlanChange } from './changes'
import { DAY, HOUR, mondayOf, parseLocal, toLocalString, weekday, ymd } from './dates'
import type { SessionKind } from './kinds'
import { occurrences } from './occurrences'
import { studyHoursOn } from './rules'
import { windowsByDay, type WindowSpan } from './study-window'
import type { Plan } from './types'
import { weekBudget, weeklyHours } from './weekly-hours'

/** One lesson of a module: a line indented under the module's line. */
export interface CourseLesson {
  title: string
  minutes: number | null
  kind: SessionKind
  /** The lesson's own page, when its line ends in an http(s) address */
  link?: string | undefined
}

/** One module of a pasted course: its title, its length when the list gave one, and what it is. */
export interface CourseModule {
  title: string
  minutes: number | null
  kind: SessionKind
  /** How to tell the module is finished: the `Done:` line of each of its sessions */
  goal?: string | undefined
  /** The module's own page: the `Module:` line of each of its sessions, when it is an http(s) address */
  link?: string | undefined
  /** The lessons listed under the module, in order; left out for a module given as one line */
  lessons?: CourseLesson[] | undefined
}

const WEB_ADDRESS = /^https?:\/\/\S+$/
// A line may end in the address of what it names.
const LINK_AT_END = /^(.*\S)\s+(https?:\/\/\S+)$/

const HOURS = String.raw`(\d+(?:[.,]\d+)?)\s*(?:h|hrs?|hours?|ч|час(?:а|ов)?)\.?`
const MINUTES = String.raw`(\d+)\s*(?:m|mins?|minutes?|мин(?:ут[аы]?)?)\.?`
const LENGTH = String.raw`(?:${HOURS})?\s*(?:${MINUTES})?`
const LENGTH_ONLY = new RegExp(`^${LENGTH}$`, 'i')
// "Title — 2h 30m", "Title: 90 min", "Title - 2 hours", "Title (1h)".
const TITLE_AND_LENGTH = new RegExp(String.raw`^(.*?\S)\s*(?:[—–|:\t]|\s-)\s*(${LENGTH})$`, 'i')
const TITLE_PAREN_LENGTH = new RegExp(String.raw`^(.*?\S)\s*\((${LENGTH})\)$`, 'i')
// The lines a Google Skills path puts around its titles: the type of an item, its icon's name, its progress.
const NOISE = /^(?:\d+\s*%|course|pace|award_star|completed|in progress|not started|\S+ icon\s*\S+)$/i
// A skill badge is the hands-on lab that ends a course.
const LAB_MARK = /^(?:skill badge|lab|lab icon\s*lab)$/i
// The word before a title that says what the module is: "Lab: …", "Тест — …", "Exam - …".
const KIND_PREFIXES: [Exclude<SessionKind, 'study'>, RegExp][] = [
  ['lab', /^(?:lab|лаба|laboratorio|skill badge)\s*[:—–-]\s*/i],
  ['quiz', /^(?:quiz|test|тест|квиз|cuestionario)\s*[:—–-]\s*/i],
  ['exam', /^(?:exam|экзамен|examen)\s*[:—–-]\s*/i],
]
const LEAD = /^(\s*(?:[-*•]\s+)?)(.*)$/

/** `line` with `word` in front, which marks its module as `kind`, in place of any word it had; none for a session. */
export function markModuleLine(line: string, kind: SessionKind, word: string): string {
  const [, lead = '', rest = ''] = LEAD.exec(line) ?? []
  if (!rest.trim()) return line
  const prefix = KIND_PREFIXES.find(([, known]) => known.test(rest))?.[1]
  const title = prefix ? rest.replace(prefix, '') : rest
  return kind === 'study' ? `${lead}${title}` : `${lead}${word}: ${title}`
}
const BULLET = /^[-*•]\s+/

function minutesOf(text: string): number | null {
  const match = LENGTH_ONLY.exec(text.trim())
  if (!match || (match[1] === undefined && match[2] === undefined)) return null
  return Math.round(Number((match[1] ?? '0').replace(',', '.')) * 60) + Number(match[2] ?? 0)
}

function titleAndLength(line: string): [string, number | null] {
  const match = TITLE_AND_LENGTH.exec(line) ?? TITLE_PAREN_LENGTH.exec(line)
  const minutes = match?.[2] === undefined ? null : minutesOf(match[2])
  return match?.[1] !== undefined && minutes !== null ? [match[1], minutes] : [line, null]
}

/** How deep a line is indented, a tab counting as four spaces. */
const indentOf = (line: string) => (/^[ \t]*/.exec(line)?.[0] ?? '').replaceAll('\t', '    ').length

/**
 * The modules of a course from pasted text: a Google Skills path copied from its page (a title line, then a length
 * line such as "2 hours 30 minutes"; "Skill badge" before a title makes it a lab), or one module per line
 * ("Title — 2h 30m", "Lab: Title — 2h", "Quiz: Title", "Exam: Title — 2h"). A line indented deeper than the first
 * one is a lesson of the module above it, in the same forms. A line may end in its link. A module or lesson whose
 * length is not given has none.
 */
export function parseModules(text: string): CourseModule[] {
  return scanModules(text).map(({ module }) => module)
}

/** Each module of `parseModules` with the index of the line it was written on. */
function scanModules(text: string): { module: CourseModule; line: number }[] {
  const modules: { module: CourseModule; line: number }[] = []
  let lab = false
  // A length on a line of its own belongs to the title above it.
  let waiting: { minutes: number | null } | null = null
  let base: number | null = null
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const trimmed = raw.trim().replace(BULLET, '')
    if (!trimmed) continue
    base ??= indentOf(raw)
    if (LAB_MARK.test(trimmed)) {
      lab = true
      continue
    }
    if (NOISE.test(trimmed)) continue
    const alone = minutesOf(trimmed)
    if (alone !== null) {
      if (waiting) waiting.minutes = alone
      waiting = null
      continue
    }
    const [, named = trimmed, link] = LINK_AT_END.exec(trimmed) ?? []
    const [title, minutes] = titleAndLength(named)
    const [marked, prefix] = KIND_PREFIXES.find(([, word]) => word.test(title)) ?? ['study', null]
    const item: CourseLesson = {
      title: (prefix ? title.replace(prefix, '') : title).trim(),
      minutes,
      kind: lab ? 'lab' : marked,
      ...(link ? { link } : {}),
    }
    lab = false
    const owner = modules.at(-1)?.module
    if (owner && indentOf(raw) > base) owner.lessons = [...(owner.lessons ?? []), item]
    else modules.push({ module: item, line: index })
    waiting = minutes === null ? item : null
  }
  return modules
}

/**
 * The module list with `— <hours> ч` written into every module line that states no length, labs aside, before its
 * link: what **Часов на модуль** does (IN-hours-fill). Lines with a length, lessons and everything else stay as they
 * are.
 */
export function fillModuleHours(text: string, hours: number): string {
  if (!(hours > 0)) return text
  const length = ` — ${spoken(hours * 60)}`
  const silent = new Set(
    scanModules(text)
      .filter(({ module }) => module.kind !== 'lab' && statedMinutes(module) === null)
      .map(({ line }) => line),
  )
  return text
    .split(/(?<=\n)/)
    .map((line, index) => {
      if (!silent.has(index)) return line
      const [, body = line, end = ''] = /^(.*?)(\r?\n)?$/s.exec(line) ?? []
      const linked = /^(.*\S)(\s+https?:\/\/\S+)\s*$/.exec(body)
      return linked ? `${linked[1]}${length}${linked[2]}${end}` : `${body.trimEnd()}${length}${end}`
    })
    .join('')
}

/** What the New course form asks for. */
export interface CourseInput {
  /** The calendar's name */
  name: string
  /** The course's name in the titles a feed or another calendar gets; the calendar's name when empty */
  short: string
  color: string
  labels: string[]
  /** The course's page, written into every session's description; may be empty */
  link: string
  modules: CourseModule[]
  /** The first day a session may take, `YYYY-MM-DD` */
  firstDay: string
  /** The days of the week sessions go on, 0 Sunday … 6 Saturday */
  weekdays: number[]
  /** When the first session of a day starts, `HH:MM`; the next ones follow it */
  start: string
  /** How many sessions a day holds at most; a lab counts as one */
  perDay: number
  /** The course's deadline, `YYYY-MM-DD`; null for none */
  deadline: string | null
  /**
   * Real hours per stated hour, from the logged sessions: every stated length is multiplied by it, and the sessions
   * those lengths make are `paced`. 1 when left out
   */
  pace?: number | undefined
}

/** A course turned into sessions, ready to add. */
export interface CoursePlan {
  change: Extract<PlanChange, { type: 'course.add' }>
  /** Sessions with no room in the year after the first day: they are left out */
  unplaced: number
}

/** A session never runs past this hour on a day without study windows. */
const DAY_END = 22
const STEP = HOUR / 2
const SEARCH_DAYS = 366
const LAB_HOURS = 2
const NO_CALENDARS: ReadonlySet<string> = new Set()

interface Block {
  title: string
  description: string
  hours: number
  kind: SessionKind
  /** Its length came from a stated length at a pace other than ×1 */
  paced: boolean
  /** The minutes of the stated length it covers, before the pace; null for a lab or a module with none */
  stated: number | null
}

/** A session's length in minutes: what one study session holds when lessons pack into it. */
const SESSION_MINUTES = 60
// Lengths times a pace are fractions of a minute: a remainder this small is the float, not work.
const EPS = 1e-6

/** The length of a module the list states: its own, else the sum of its lessons when every lesson gives one. */
export function statedMinutes({ minutes, lessons = [] }: CourseModule): number | null {
  if (minutes !== null) return minutes
  if (!lessons.length || lessons.some((lesson) => lesson.minutes === null)) return null
  return lessons.reduce((sum, lesson) => sum + (lesson.minutes ?? 0), 0)
}

/** Whole hours for `minutes` of work, at least one. */
const hoursFor = (minutes: number) => Math.max(1, Math.ceil(Math.round(minutes - EPS) / SESSION_MINUTES))

/** One session of a module before it is titled: the lessons it holds, or the part of one. */
interface Sitting {
  kind: SessionKind
  hours: number
  paced: boolean
  /** The minutes of the stated length it covers, before the pace and the rounding to hours */
  stated: number | null
  /** The lessons it holds, in order; none for a module given as one line */
  lessons: CourseLesson[]
  /** Which part of its one long lesson it is */
  part?: { index: number; count: number } | undefined
}

/** Consecutive lengths cut in order wherever the next one would take a group past `cap`. */
function cut(lengths: readonly number[], cap: number): number[][] {
  const groups: number[][] = []
  let sum = Infinity
  for (const [i, length] of lengths.entries()) {
    if (sum + length > cap + EPS) {
      groups.push([])
      sum = 0
    }
    groups.at(-1)?.push(i)
    sum += length
  }
  return groups
}

/**
 * Short lengths in order, packed into the fewest sessions of an hour that hold them, spread as evenly as they fit:
 * the smallest cap, from the longest one up to an hour, with which cutting in order needs no more sessions.
 */
function packed(lengths: readonly number[]): number[][] {
  const fewest = cut(lengths, SESSION_MINUTES).length
  let low = Math.max(...lengths)
  let high = SESSION_MINUTES
  for (let step = 0; step < 40 && high - low > EPS; step++) {
    const mid = (low + high) / 2
    if (cut(lengths, mid).length <= fewest) high = mid
    else low = mid
  }
  return cut(lengths, high)
}

/**
 * The sessions of a module at `pace`: a module without lessons is its length at the pace in one-hour
 * parts, a lab one two-hour block, a test one sitting; a module with lessons packs its short ones in order into
 * one-hour sessions, and a long lesson, a lab or an exam is a session of its own. A module without a stated length
 * is one hour, unpaced, with all its lessons in it.
 */
function sittingsOf(module: CourseModule, pace: number): Sitting[] {
  const stated = statedMinutes(module)
  const paced = stated !== null && Math.abs(pace - 1) > EPS
  const lessons = module.lessons ?? []
  if (!lessons.length) {
    if (module.kind === 'lab') return [{ kind: 'lab', hours: LAB_HOURS, paced: false, stated: null, lessons: [] }]
    const hours = stated === null ? 1 : hoursFor(stated * pace)
    if (module.kind !== 'study') return [{ kind: module.kind, hours, paced, stated, lessons: [] }]
    const each = stated === null ? null : stated / hours
    return Array.from({ length: hours }, () => ({ kind: 'study' as const, hours: 1, paced, stated: each, lessons: [] }))
  }
  const labs = lessons.filter((lesson) => lesson.kind === 'lab')
  const exams = lessons.filter((lesson) => lesson.kind === 'exam')
  if (stated === null) {
    const rest = lessons.filter((lesson) => lesson.kind !== 'lab' && lesson.kind !== 'exam')
    return [
      ...(rest.length ? [{ kind: 'study' as const, hours: 1, paced: false, stated: null, lessons: rest }] : []),
      ...labs.map((lesson) => ({
        kind: 'lab' as const,
        hours: LAB_HOURS,
        paced: false,
        stated: null,
        lessons: [lesson],
      })),
      ...exams.map((lesson) => ({ kind: 'exam' as const, hours: 1, paced: false, stated: null, lessons: [lesson] })),
    ]
  }
  // Lessons without a length share what the stated length leaves after the ones with a length.
  const unknown = lessons.filter((lesson) => lesson.minutes === null && lesson.kind !== 'lab')
  const known = lessons.reduce((sum, lesson) => sum + (lesson.minutes ?? 0), 0)
  const share = unknown.length ? Math.max(0, stated - known) / unknown.length : 0
  const statedOf = (lesson: CourseLesson) => lesson.minutes ?? share
  const lengthOf = (lesson: CourseLesson) => statedOf(lesson) * pace

  const sittings: Sitting[] = []
  let run: CourseLesson[] = []
  const flush = () => {
    if (run.length) {
      for (const group of packed(run.map(lengthOf))) {
        const held = group.flatMap((i) => run[i] ?? [])
        const minutes = held.reduce((sum, lesson) => sum + statedOf(lesson), 0)
        sittings.push({ kind: 'study', hours: 1, paced, stated: minutes, lessons: held })
      }
    }
    run = []
  }
  for (const lesson of lessons) {
    const length = lengthOf(lesson)
    if (lesson.kind === 'lab') {
      flush()
      sittings.push({ kind: 'lab', hours: LAB_HOURS, paced: false, stated: null, lessons: [lesson] })
    } else if (lesson.kind === 'exam' || (lesson.kind === 'quiz' && length > SESSION_MINUTES + EPS)) {
      flush()
      sittings.push({ kind: lesson.kind, hours: hoursFor(length), paced, stated: statedOf(lesson), lessons: [lesson] })
    } else if (length > SESSION_MINUTES + EPS) {
      flush()
      const count = hoursFor(length)
      for (let index = 1; index <= count; index++) {
        sittings.push({
          kind: 'study',
          hours: 1,
          paced,
          stated: statedOf(lesson) / count,
          lessons: [lesson],
          part: { index, count },
        })
      }
    } else run.push(lesson)
  }
  flush()
  return sittings
}

/** The hours a module takes in the plan at `pace`: the sum of its sessions (`sittingsOf`). */
export function moduleHours(module: CourseModule, pace = 1): number {
  return sittingsOf(module, pace).reduce((sum, sitting) => sum + sitting.hours, 0)
}

const TEST_WORDS = { quiz: 'Тест', exam: 'Экзамен' } as const

const spoken = (minutes: number) => {
  const whole = Math.round(minutes)
  const hours = Math.floor(whole / 60)
  const rest = whole % 60
  return [hours ? `${hours} ч` : '', rest ? `${rest} мин` : ''].filter(Boolean).join(' ')
}

/** ` (1 ч 30 мин)` for a length, nothing without one. */
const lengthText = (minutes: number | null) => (minutes === null ? '' : ` (${spoken(minutes)})`)

/** A lesson as a line of its session's description: the page's length and its link. */
function lessonLine(lesson: CourseLesson, part?: { index: number; count: number }): string {
  const word = lesson.kind === 'quiz' || lesson.kind === 'exam' ? `${TEST_WORDS[lesson.kind]}: ` : ''
  const own = lesson.link?.trim() ?? ''
  const of = part ? `, часть ${part.index} из ${part.count}` : ''
  return `${word}${lesson.title}${lengthText(lesson.minutes)}${of}${WEB_ADDRESS.test(own) ? ` ${own}` : ''}`
}

/** The sessions of a course in order, titled and described as the guide asks. Plan content is Russian. */
function courseBlocks(input: CourseInput): Block[] {
  const link = input.link.trim()
  const pace = input.pace ?? 1
  const blocks: Block[] = []
  let labs = 0
  for (const module of input.modules) {
    const { title } = module
    const own = module.link?.trim() ?? ''
    const goal = module.goal?.replaceAll(/\s+/g, ' ').trim() ?? ''
    const describe = (...lines: string[]) =>
      [
        link ? `Course: ${link}` : '',
        WEB_ADDRESS.test(own) ? `Module: ${own}` : '',
        ...lines,
        goal ? `Done: ${goal}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    const length = lengthText(statedMinutes(module))
    const sittings = sittingsOf(module, pace)
    const studies = sittings.filter((sitting) => sitting.kind === 'study').length
    let study = 0
    for (const sitting of sittings) {
      const { kind, hours, paced, stated, lessons, part } = sitting
      const [lesson] = lessons
      if (kind === 'lab') {
        labs += 1
        const name = lesson?.title ?? title
        const page = lesson?.link?.trim() ?? ''
        const minutes = lesson ? lesson.minutes : module.minutes
        const where = WEB_ADDRESS.test(page) ? ` ${page}` : ''
        blocks.push({
          title: `Лаба ${labs}: ${name}`,
          description: describe(`${name}${lengthText(minutes)}: один блок без перерыва.${where}`),
          hours,
          kind,
          paced,
          stated,
        })
        continue
      }
      // A test is taken in one sitting, however long.
      if (kind !== 'study') {
        const name = lesson?.title ?? title
        blocks.push({
          title: `${TEST_WORDS[kind]}: ${name}`,
          description: lesson
            ? describe(`${title}${length}.`, lessonLine(lesson))
            : describe(`${title}${lengthText(module.minutes)}.`),
          hours,
          kind,
          paced,
          stated,
        })
        continue
      }
      study += 1
      const counter = studies > 1 ? `, часть ${study} из ${studies}` : ''
      blocks.push({
        title: studies > 1 ? `${title} (${study}/${studies})` : title,
        description: describe(`${title}${length}${counter}.`, ...lessons.map((l) => lessonLine(l, part))),
        hours,
        kind,
        paced,
        stated,
      })
    }
  }
  return blocks
}

function clockOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * HOUR + minutes * 60_000
}

/**
 * Where a day's sessions may go, wall-clock ms: its study windows from the start time on. A day picked with no window,
 * or a start time after the last one closes, is the person's own word: the hours from the start time to `DAY_END`.
 */
function spansFrom(day: number, start: string, windows: readonly WindowSpan[] = []): { s: number; e: number }[] {
  const s = day + clockOf(start)
  const inside = windows
    .map((w) => ({ s: Math.max(s, day + w.open * 60_000), e: day + w.close * 60_000 }))
    .filter((span) => span.e - span.s >= STEP)
  return inside.length ? inside : [{ s, e: day + DAY_END * HOUR }]
}

/** The first start from `from` on, in half-hour steps, that leaves `length` clear of `taken` and ends by `end`. */
function firstFree(from: number, length: number, taken: { s: number; e: number }[], end: number): number | null {
  for (let s = Math.ceil(from / STEP) * STEP; s + length <= end; s += STEP) {
    if (!taken.some((t) => t.s < s + length && s < t.e)) return s
  }
  return null
}

/**
 * A new course as one `course.add`: a session an hour of every module, the length rounded up to whole hours and
 * the parts numbered, a lab one two-hour block. Sessions go in order on the chosen weekdays from the first day,
 * from the start time on and inside the day's study windows (`spansFrom`), only where the time is free (of the plan and of the `busy` time of the person's calendars),
 * never on a holiday, never past the weekly budget or the day limit, and never before `now`. The deadline, when given,
 * comes as the course's milestone.
 */
export function planCourse(plan: Plan, input: CourseInput, now: number, busy: readonly BusyBlock[] = []): CoursePlan {
  const blocks = courseBlocks(input)
  const { dayLimit } = plan.meta
  const planned = weeklyHours(plan)
  const added = new Map<string, number>()
  const off = blockedDays(plan)
  const first = parseLocal(`${input.firstDay}T00:00`)
  const windows = windowsByDay(plan.meta.studyTime ?? [])
  const sessions: NewSession[] = []
  const placed: { s: number; e: number }[] = []
  let next = 0

  for (let day = first; next < blocks.length && day < first + SEARCH_DAYS * DAY; day += DAY) {
    if (!input.weekdays.includes(weekday(day)) || off.has(ymd(day))) continue
    const week = ymd(mondayOf(day))
    const spans = spansFrom(day, input.start, windows.get(weekday(day)))
    // A window past midnight reaches into the next day: what is busy there takes its time too.
    const until = Math.max(day + DAY, ...spans.map((span) => span.e))
    const taken = [
      ...occurrences(plan, day, until, NO_CALENDARS).filter((o) => !o.allDay && o.availability !== 'free'),
      ...busy.filter((b) => !b.allDay && b.s < until && b.e > day),
      ...placed,
    ].map(({ s, e }) => ({ s, e }))
    let studied = dayLimit === undefined ? 0 : studyHoursOn(plan, ymd(day))
    let from = now
    for (let count = 0; count < input.perDay; count++) {
      const block = blocks[next]
      if (!block) break
      const inWeek = added.get(week) ?? 0
      if ((planned[week] ?? 0) + inWeek + block.hours > weekBudget(plan, parseLocal(`${week}T00:00`))) break
      if (dayLimit !== undefined && studied + block.hours > dayLimit) break
      const length = block.hours * HOUR
      const s = spans.map((span) => firstFree(Math.max(from, span.s), length, taken, span.e)).find((at) => at !== null)
      if (s === undefined) break
      const e = s + length
      const session: NewSession = {
        title: block.title,
        start: toLocalString(s),
        end: toLocalString(e),
        description: block.description,
        availability: 'busy',
      }
      if (block.kind !== 'study') session.kind = block.kind
      if (block.paced) session.paced = true
      if (block.stated !== null) session.stated = Math.max(1, Math.round(block.stated))
      sessions.push(session)
      taken.push({ s, e })
      placed.push({ s, e })
      added.set(week, inWeek + block.hours)
      studied += block.hours
      from = e
      next += 1
    }
  }

  if (input.deadline) {
    const midnight = `${input.deadline}T00:00`
    sessions.push({
      title: `Дедлайн: ${input.name.trim()}`,
      start: midnight,
      end: midnight,
      description: '',
      availability: 'free',
      kind: 'milestone',
    })
  }
  const labels = input.labels.filter((label) => label.trim())
  return {
    change: {
      type: 'course.add',
      name: input.name.trim(),
      color: input.color,
      sessions,
      ...(labels.length ? { labels } : {}),
      ...(input.short.trim() && input.short.trim() !== input.name.trim() ? { short: input.short.trim() } : {}),
    },
    unplaced: blocks.length - next,
  }
}
