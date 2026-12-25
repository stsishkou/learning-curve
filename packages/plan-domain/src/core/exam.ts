import { sessionBrief } from './brief'
import { DAY, HOUR, parseLocal, startOfDay, toLocalString, toMinsk, ymd } from './dates'
import { deadlineOf, examOf } from './deadlines'
import { applyEdits, type PlanEdits } from './edits'
import { freeSlots } from './free-slot'
import { isSession } from './progress'
import { topicOf } from './topics'
import type { Plan, PlanEvent } from './types'

/** The days before an exam that hold a recall session, furthest first (EXAM-recall). */
export const RECALL_GAPS = [7, 3, 1] as const
const RECALL_LENGTH = HOUR / 2
const MIN_MARGIN = 7

/** A recall session's uid starts with this: it is how the exam finds the sessions it placed. */
export const RECALL_UID = 'recall-'

export const isRecall = (e: Pick<PlanEvent, 'uid'>): boolean => e.uid.startsWith(RECALL_UID)

/**
 * The day new material must end before: an exam's material-by day, else the deadline; null without a deadline. Seen
 * `from` a day on or after the material-by day, the exam's own day: a margin that is gone cannot be aimed at, and the
 * report then says the sessions are late for it (EXAM-aim).
 */
export function aimOf(plan: Plan, calendar: string, from?: string): string | null {
  const exam = examOf(plan, calendar)
  if (!exam) return deadlineOf(plan, calendar)
  return from !== undefined && exam.materialBy <= from ? exam.day : exam.materialBy
}

/**
 * The day a re-balance aims at when the person's field says `typed`: for an exam, its own day typed or left as it
 * stood is the day its material must end before, any other day typed is taken as it is (EXAM-rebalance).
 */
export function aimDayOf(plan: Plan, calendar: string, typed: string, from: string): string {
  const exam = examOf(plan, calendar)
  return exam?.day === typed ? (aimOf(plan, calendar, from) ?? typed) : typed
}

const byStart = (a: PlanEvent, b: PlanEvent) => a.start.localeCompare(b.start)

const materialOf = (plan: Plan, calendar: string): PlanEvent[] =>
  plan.events.filter((e) => isSession(e) && e.kind !== 'review' && e.calendar === calendar).toSorted(byStart)

/** A tenth of the course's span, from its first session to the exam, and at least a week (EXAM-margin). */
export function defaultMargin(plan: Plan, calendar: string, examDay: string): number {
  const first = materialOf(plan, calendar).at(0)
  const span = first ? Math.round((parseLocal(`${examDay}T00:00`) - startOfDay(parseLocal(first.start))) / DAY) : 0
  return Math.max(MIN_MARGIN, Math.round(span / 10))
}

/**
 * The margin an exam can keep: what was asked, cut to the days left before the exam, so the material-by day is never
 * before today (EXAM-margin-left). `now` is an instant; an exam today or past keeps one day.
 */
export function marginLeft(asked: number, examDay: string, now: number): number {
  const left = Math.round((parseLocal(`${examDay}T00:00`) - startOfDay(toMinsk(now))) / DAY)
  return Math.max(1, Math.min(asked, left))
}

/** How many recall sessions a margin has room for, before the course's modules and the weeks' hours limit them (EXAM-recall). */
export const recallRoom = (margin: number): number => RECALL_GAPS.filter((gap) => gap <= margin).length

// A title that names its course first, as in a calendar of two courses, keeps it first.
export const reviewPrefix = (module: string): string => module.replace(/^([^—]+— )?/, '$1Повтор: ')

/**
 * The recall sessions an exam asks for: 30 minutes each, on the first, the middle and the last module of the course,
 * 7, 3 and 1 days before the exam (only the gaps that fit the margin, the nearest ones when the course has fewer
 * modules). Each looks for room on its day, then on the days before (never one that already has a recall session), never before the material-by day or tomorrow,
 * in a week with the hours to spare: one with no room is left out, not squeezed in (CAP rules hold).
 */
export function recallSessions(plan: Plan, calendar: string, now: number): PlanEvent[] {
  const exam = examOf(plan, calendar)
  if (!exam) return []
  const sessions = materialOf(plan, calendar)
  const modules = [...new Set(sessions.map(topicOf))]
  const gaps = RECALL_GAPS.filter((gap) => gap <= exam.margin)
  const count = Math.min(gaps.length, modules.length)
  const picks = [0, Math.floor((modules.length - 1) / 2), modules.length - 1].filter(
    (at, i, all) => all.indexOf(at) === i,
  )
  const chosen = picks.slice(0, count)
  const used = gaps.slice(gaps.length - count)
  const last = sessions.at(-1)
  const hour = last ? (parseLocal(last.start) - startOfDay(parseLocal(last.start))) / HOUR : undefined
  const lowest = Math.max(startOfDay(now) + DAY, parseLocal(`${exam.materialBy}T00:00`))
  const made: PlanEvent[] = []
  for (const [i, at] of chosen.entries()) {
    const module = modules[at]
    const gap = used[i]
    const source = sessions.findLast((e) => topicOf(e) === module)
    if (module === undefined || gap === undefined || !source) continue
    for (let day = parseLocal(`${exam.day}T00:00`) - gap * DAY; day >= lowest; day -= DAY) {
      // Two recall sessions on one day are no spacing: a day that has one is passed over.
      if (made.some((e) => e.start.startsWith(ymd(day)))) continue
      const shown: Plan = {
        ...plan,
        events: [...plan.events, ...made],
      }
      const slot = freeSlots(shown, {
        from: Math.max(day, now),
        length: RECALL_LENGTH,
        days: 1,
        calendar,
        ...(hour === undefined ? {} : { preferHour: hour }),
      }).inside
      if (!slot) continue
      const { courseUrl, moduleUrl } = sessionBrief(source)
      made.push({
        uid: `${RECALL_UID}${calendar}-${exam.day}-${made.length + 1}@learning-curve`,
        kind: 'review',
        calendar,
        title: `${reviewPrefix(module)} (${i + 1}/${count})`,
        description: [
          ...(courseUrl ? [`Course: ${courseUrl}`] : []),
          ...(moduleUrl ? [`Module: ${moduleUrl}`] : []),
          'Вспомнить ключевые идеи модуля по памяти, затем свериться с материалом.',
          'Done: пересказ модуля без подсказок.',
        ].join('\n'),
        start: toLocalString(slot.s),
        end: toLocalString(slot.e),
        availability: 'busy',
      })
      break
    }
  }
  return made
}

const open = (e: PlanEvent) => isRecall(e) && !e.done

/**
 * `after` with every exam's recall sessions as its date and margin ask (EXAM-follow): placed when the exam is new,
 * placed again, those not done, when its day or margin moved, and taken away when the deadline is gone or no longer an
 * exam. A change that touches neither leaves them, a session the person moved by hand included.
 */
export function keepRecall(base: Plan, after: PlanEdits, now: number): PlanEdits {
  if (!after.exams && !after.added.some(open)) return after
  let added = [...after.added]
  const exams: Record<string, { margin: number; placed?: string }> = {}
  const shownWith = (): Plan => applyEdits(base, { ...after, added, exams: { ...after.exams, ...exams } }).plan
  const clear = (calendar: string) => {
    added = added.filter((e) => !(open(e) && e.calendar === calendar))
  }
  for (const [id, entry] of Object.entries(after.exams ?? {})) {
    const exam = examOf(shownWith(), id)
    if (!exam) {
      clear(id)
      continue
    }
    const placed = `${exam.day}/${exam.margin}`
    exams[id] = { margin: exam.margin, placed }
    if (entry.placed === placed) continue
    clear(id)
    const fresh = recallSessions(shownWith(), id, now)
    added = [...added.filter((e) => !fresh.some((f) => f.uid === e.uid)), ...fresh]
  }
  for (const e of added.filter(open)) if (!(e.calendar in exams)) clear(e.calendar)
  const { exams: _was, ...rest } = after
  return { ...rest, added, ...(Object.keys(exams).length ? { exams } : {}) }
}
