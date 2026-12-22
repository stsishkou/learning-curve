import { DAY, HOUR, mondayOf, parseLocal, ymd } from '../core/dates'
import { groupKey } from '../core/sitting-state'
import { studyDayOf, windowsByDay } from '../core/study-window'
import { topicKey } from '../core/topics'
import type { PlanEvent, SessionMove } from '../core/types'
import type { Room } from './room'
import type { RebalanceReason, RebalanceReport, RebalanceRequest } from './types'
import { whyMoved } from './why'

export interface ReportInput {
  request: RebalanceRequest
  room: Room
  sessions: PlanEvent[]
  /** The slot of each session after the re-balance, in the order of `sessions`; null when it found none */
  slots: (SessionMove | null)[]
  moves: SessionMove[]
  provenBest: boolean
  gap: number
  /** The hours the week of a Monday (`YYYY-MM-DD`) may hold */
  budget: (week: string) => number
  dayLimit?: number | undefined
  /** Sessions of the course the request's `freeze` kept where they are */
  kept?: number | undefined
  /** Sessions in the frozen part that move all the same: one before them in the course has to */
  loose?: number | undefined
  /**
   * Every course's sessions and slots when the re-balance has several: the weeks and the day limit count them all,
   * the rest of the report this course alone
   */
  shared?: { sessions: PlanEvent[]; slots: (SessionMove | null)[] } | undefined
  /** Sittings after the first of a split session: they count with it, not as sessions of their own */
  joined?: ReadonlySet<string> | undefined
  /** The sessions split into sittings, with the longest free run that made it and how many sittings */
  split?: { session: PlanEvent; longest: number; parts: number }[] | undefined
}

const round = (hours: number) => Math.round(hours * 100) / 100
const weekOf = (day: string) => ymd(mondayOf(parseLocal(`${day}T00:00`)))
const latest = (days: (string | null)[]) =>
  days.reduce<string | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null)
const hoursOf = (slot: { start: string; end: string }) => (parseLocal(slot.end) - parseLocal(slot.start)) / HOUR

/** Runs of weeks next to each other, as first Monday and last Sunday. */
function runs(mondays: string[]): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = []
  for (const monday of mondays) {
    const last = out.at(-1)
    const t = parseLocal(`${monday}T00:00`)
    if (last && parseLocal(`${last.to}T00:00`) + DAY === t) last.to = ymd(t + 6 * DAY)
    else out.push({ from: monday, to: ymd(t + 6 * DAY) })
  }
  return out
}

/**
 * What the re-balance gives and why it cannot give more: the finish, the heaviest week and day, each week's room up to
 * the finish, the weeks over the budget, the binding facts in the room (full weeks, days off, days at the day limit, a deadline too close, a lab
 * without a two-hour block, the limit of the horizon, a search stopped by its time limit), and for each moved
 * session what was wrong with the slot it left.
 */
/** A hole inside a topic: this many calendar days between two of its parts. A weekend alone is three. */
const TORN_DAYS = 4

/** How many topics of several parts there are, and how many have a hole between two parts, given each part's day. */
function tornTopics(sessions: PlanEvent[], dayOf: (e: PlanEvent, i: number) => string | null) {
  const topics = new Map<string, { parts: Set<string>; days: string[] }>()
  for (const [i, e] of sessions.entries()) {
    const key = topicKey(e)
    const day = dayOf(e, i)
    if (key === null || day === null) continue
    const topic = topics.get(key) ?? { parts: new Set<string>(), days: [] }
    topic.parts.add(groupKey(e))
    topic.days.push(day)
    topics.set(key, topic)
  }
  const several = [...topics.values()].filter((t) => t.parts.size > 1)
  const torn = several.filter((t) => {
    const days = t.days.toSorted()
    return days.some(
      (day, i) => i > 0 && parseLocal(`${day}T00:00`) - parseLocal(`${days[i - 1]}T00:00`) >= TORN_DAYS * DAY,
    )
  })
  return { of: several.length, count: torn.length }
}

export function reportOf(input: ReportInput): RebalanceReport {
  const { request, room, sessions, slots, moves, provenBest, gap, budget } = input
  const placed = slots.filter((slot) => slot !== null)
  const byDay = windowsByDay(request.windows)
  // A session after midnight inside a window that opened the evening before is of that evening.
  const dayOf = (start: string) => ymd(studyDayOf(parseLocal(start), byDay))
  const days = placed.map((slot) => dayOf(slot.start))
  const finish = days.length ? days.reduce((a, b) => (b > a ? b : a)) : null
  const { deadline } = room
  // Each sitting counts with the session it is part of: the index of that session's first sitting.
  const heads: number[] = []
  for (const [i, e] of sessions.entries()) heads.push(input.joined?.has(e.uid) ? (heads.at(-1) ?? i) : i)
  const count = (counted: (i: number) => boolean) =>
    new Set(sessions.flatMap((_, i) => (counted(i) ? [heads[i]] : []))).size
  const total = new Set(heads).size
  const isLate = (start: string | undefined) => deadline !== null && start !== undefined && dayOf(start) >= deadline
  const late = count((i) => isLate(slots[i]?.start))
  const unplaced = count((i) => slots[i] === null)

  const all = input.shared ?? { sessions, slots }
  const perWeek = new Map<string, number>()
  const perDay = new Map<string, number>()
  const studiedOn = new Map<string, number>()
  for (const slot of placed) {
    const day = dayOf(slot.start)
    perDay.set(day, (perDay.get(day) ?? 0) + hoursOf(slot))
  }
  for (const slot of all.slots) {
    if (slot === null) continue
    const day = dayOf(slot.start)
    perWeek.set(weekOf(day), (perWeek.get(weekOf(day)) ?? 0) + hoursOf(slot))
    studiedOn.set(day, (studiedOn.get(day) ?? 0) + hoursOf(slot))
  }
  const weeks = [...room.weeks].map(([week, { fixed }]) => ({ week, hours: fixed + (perWeek.get(week) ?? 0) }))
  const overWeeks = weeks
    .filter((w) => w.hours > budget(w.week) + 1e-6)
    .map((w) => ({ week: w.week, hours: round(w.hours - budget(w.week)) }))

  const weekBefore = new Map<string, number>()
  for (const e of all.sessions) {
    const week = weekOf(dayOf(e.start))
    weekBefore.set(week, (weekBefore.get(week) ?? 0) + hoursOf(e))
  }
  const peakWeekBefore = [...new Set([...room.weeks.keys(), ...weekBefore.keys()])].reduce(
    (peak, week) => Math.max(peak, (room.weeks.get(week)?.fixed ?? 0) + (weekBefore.get(week) ?? 0)),
    0,
  )
  const lateBefore = count((i) => isLate(sessions[i]?.start))

  const reasons: RebalanceReason[] = []
  if (!sessions.length) reasons.push({ kind: 'nothing-to-move' })
  const until = finish ?? room.days.at(-1)?.day ?? request.from
  if (!request.overBudget) {
    const full = [...room.weeks]
      .filter(([week, { left }]) => left <= 1e-9 && week <= until)
      .map(([week]) => week)
      .toSorted()
    for (const run of runs(full)) reasons.push({ kind: 'full-weeks', ...run })
  }
  const away = room.daysOff.filter((day) => day <= until)
  if (away.length) reasons.push({ kind: 'days-off', days: away })
  const limit = room.days.filter(
    (d) => d.limited && d.day <= until && (studiedOn.get(d.day) ?? 0) >= d.cap - 1e-9 && d.cap > 0,
  )
  const full = room.days.filter((d) => d.limited && d.day <= until && d.cap === 0)
  if (input.dayLimit !== undefined && (limit.length || full.length)) {
    reasons.push({ kind: 'day-limit', hours: input.dayLimit, days: [...limit, ...full].map((d) => d.day).toSorted() })
  }
  for (const { session, longest, parts } of input.split ?? []) {
    const hours = (parseLocal(session.end) - parseLocal(session.start)) / HOUR
    reasons.push({ kind: 'split', title: session.title, hours, longest, parts, deadline })
  }
  if (late && deadline !== null) {
    reasons.push({ kind: 'late', placed: total - unplaced - late, total, deadline })
  }
  const left = sessions.filter((_, i) => slots[i] === null)
  const last = sessions[heads.at(-1) ?? -1]
  const lab = room.days.some((d) => d.lab) ? undefined : left.find((e) => e.kind === 'lab')
  if (lab) reasons.push({ kind: 'no-lab-block', title: lab.title })
  if (left.some((e) => e !== lab)) reasons.push({ kind: 'limit' })
  if (!provenBest) reasons.push({ kind: 'not-proven', gap })
  const torn = tornTopics(sessions, (_, i) => {
    const slot = slots[i]
    return slot ? dayOf(slot.start) : null
  })
  const tornBefore = tornTopics(sessions, (e) => dayOf(e.start))
  if (moves.length && (torn.count || tornBefore.count)) {
    reasons.push({ kind: 'torn-topics', count: torn.count, before: tornBefore.count, of: torn.of })
  }

  const free = new Map<string, number>()
  for (const d of room.days) free.set(d.week, (free.get(d.week) ?? 0) + d.cap)
  const lastWeek = weekOf(until)
  const roomWeeks = [...room.weeks]
    .filter(([week]) => week <= lastWeek)
    .map(([week, budgetRoom]) => ({
      week,
      left: round(budgetRoom.left),
      free: round(free.get(week) ?? 0),
      used: round(perWeek.get(week) ?? 0),
    }))

  const peakWeek = weeks.reduce((peak, w) => Math.max(peak, w.hours), 0)
  const peakDay = [...perDay.values()].reduce((peak, h) => Math.max(peak, h), 0)
  const whys = whyMoved({
    room,
    sessions,
    slots,
    all,
    dayOf,
    overBudget: request.overBudget,
    peakWeek,
    peakDay,
    behind: late > 0,
  })

  return {
    finish,
    finishBefore: last ? dayOf(last.start) : null,
    deadline,
    peakWeek: round(peakWeek),
    peakWeekBefore: round(peakWeekBefore),
    peakDay: round(peakDay),
    overWeeks,
    moved: moves.length + (input.split?.length ?? 0),
    late,
    lateBefore,
    unplaced,
    provenBest,
    reasons,
    ...(input.kept ? { kept: input.kept } : {}),
    ...(input.loose ? { loose: input.loose } : {}),
    causes: Object.fromEntries(
      [...moves, ...(input.split ?? []).map((s) => s.session)].map(({ uid }) => [
        uid,
        room.causes.get(uid) ?? whys.get(uid) ?? 'pace',
      ]),
    ),
    weeks: roomWeeks,
  }
}

/**
 * The report of a re-balance of several courses as a whole, from each course's: the moves, late and left-out
 * sessions added up, the latest finish before and after, the shared weeks, the heaviest day of all of them, and
 * every reason once. A whole has no one deadline.
 */
export function wholeOf(
  reports: RebalanceReport[],
  sessions: PlanEvent[],
  slots: (SessionMove | null)[],
  request: RebalanceRequest,
): RebalanceReport {
  const byDay = windowsByDay(request.windows)
  const perDay = new Map<string, number>()
  for (const slot of slots) {
    if (slot === null) continue
    const day = ymd(studyDayOf(parseLocal(slot.start), byDay))
    perDay.set(day, (perDay.get(day) ?? 0) + hoursOf(slot))
  }
  const sum = (count: (r: RebalanceReport) => number) => reports.reduce((total, r) => total + count(r), 0)
  const [first] = reports
  const reasons = new Map(reports.flatMap((r) => r.reasons).map((reason) => [JSON.stringify(reason), reason]))
  return {
    finish: latest(reports.map((r) => r.finish)),
    finishBefore: latest(reports.map((r) => r.finishBefore)),
    deadline: null,
    peakWeek: first?.peakWeek ?? 0,
    peakWeekBefore: first?.peakWeekBefore ?? 0,
    peakDay: round([...perDay.values()].reduce((peak, h) => Math.max(peak, h), 0)),
    overWeeks: first?.overWeeks ?? [],
    moved: sum((r) => r.moved),
    late: sum((r) => r.late),
    lateBefore: sum((r) => r.lateBefore),
    unplaced: sum((r) => r.unplaced),
    provenBest: reports.every((r) => r.provenBest),
    reasons: sessions.length ? [...reasons.values()] : [{ kind: 'nothing-to-move' }],
    ...(sum((r) => r.kept ?? 0) ? { kept: sum((r) => r.kept ?? 0) } : {}),
    ...(sum((r) => r.loose ?? 0) ? { loose: sum((r) => r.loose ?? 0) } : {}),
    causes: Object.fromEntries(reports.flatMap((r) => Object.entries(r.causes))),
    // One shared room: the weeks of the course whose finish is latest reach the furthest.
    weeks: reports.reduce<RebalanceReport['weeks']>(
      (longest, r) => ((r.weeks?.length ?? 0) > (longest?.length ?? 0) ? r.weeks : longest),
      undefined,
    ),
  }
}
