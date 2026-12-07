import { DAY, HOUR, mondayOf, parseLocal, ymd } from '../core/dates'
import { studyDayOf, windowsByDay } from '../core/study-window'
import type { PlanEvent, SessionMove } from '../core/types'
import type { Room } from './room'
import type { RebalanceReason, RebalanceReport, RebalanceRequest } from './types'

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
}

const round = (hours: number) => Math.round(hours * 100) / 100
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
 * What the re-balance gives and why it cannot give more: the finish, the heaviest week and day, the weeks over the
 * budget, the binding facts in the room (full weeks, days off, days at the day limit, a deadline too close, a lab
 * without a two-hour block, the limit of the horizon, a search stopped by its time limit), and for each moved
 * session what was wrong with the slot it left.
 */
export function reportOf(input: ReportInput): RebalanceReport {
  const { request, room, sessions, slots, moves, provenBest, gap, budget } = input
  const placed = slots.filter((slot) => slot !== null)
  const byDay = windowsByDay(request.windows)
  // A session after midnight inside a window that opened the evening before is of that evening.
  const dayOf = (start: string) => ymd(studyDayOf(parseLocal(start), byDay))
  const days = placed.map((slot) => dayOf(slot.start))
  const finish = days.length ? days.reduce((a, b) => (b > a ? b : a)) : null
  const { deadline } = room
  const late = deadline === null ? 0 : days.filter((day) => day >= deadline).length
  const unplaced = slots.length - placed.length

  const weekOf = new Map(room.days.map((d) => [d.day, d.week]))
  const perWeek = new Map<string, number>()
  const perDay = new Map<string, number>()
  for (const slot of placed) {
    const day = dayOf(slot.start)
    const week = weekOf.get(day)
    if (week !== undefined) perWeek.set(week, (perWeek.get(week) ?? 0) + hoursOf(slot))
    perDay.set(day, (perDay.get(day) ?? 0) + hoursOf(slot))
  }
  const weeks = [...room.weeks].map(([week, { fixed }]) => ({ week, hours: fixed + (perWeek.get(week) ?? 0) }))
  const overWeeks = weeks
    .filter((w) => w.hours > budget(w.week) + 1e-6)
    .map((w) => ({ week: w.week, hours: round(w.hours - budget(w.week)) }))

  const weekBefore = new Map<string, number>()
  for (const e of sessions) {
    const week = ymd(mondayOf(parseLocal(`${dayOf(e.start)}T00:00`)))
    weekBefore.set(week, (weekBefore.get(week) ?? 0) + hoursOf(e))
  }
  const peakWeekBefore = [...new Set([...room.weeks.keys(), ...weekBefore.keys()])].reduce(
    (peak, week) => Math.max(peak, (room.weeks.get(week)?.fixed ?? 0) + (weekBefore.get(week) ?? 0)),
    0,
  )
  const lateBefore = deadline === null ? 0 : sessions.filter((e) => dayOf(e.start) >= deadline).length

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
    (d) => d.limited && d.day <= until && (perDay.get(d.day) ?? 0) >= d.cap - 1e-9 && d.cap > 0,
  )
  const full = room.days.filter((d) => d.limited && d.day <= until && d.cap === 0)
  if (input.dayLimit !== undefined && (limit.length || full.length)) {
    reasons.push({ kind: 'day-limit', hours: input.dayLimit, days: [...limit, ...full].map((d) => d.day).toSorted() })
  }
  if (late && deadline !== null) {
    reasons.push({ kind: 'late', placed: placed.length - late, total: sessions.length, deadline })
  }
  const left = sessions.filter((_, i) => slots[i] === null)
  const last = sessions.at(-1)
  const lab = room.days.some((d) => d.lab) ? undefined : left.find((e) => e.kind === 'lab')
  if (lab) reasons.push({ kind: 'no-lab-block', title: lab.title })
  if (left.some((e) => e !== lab)) reasons.push({ kind: 'limit' })
  if (!provenBest) reasons.push({ kind: 'not-proven', gap })

  return {
    finish,
    finishBefore: last ? dayOf(last.start) : null,
    deadline,
    peakWeek: round(weeks.reduce((peak, w) => Math.max(peak, w.hours), 0)),
    peakWeekBefore: round(peakWeekBefore),
    peakDay: round([...perDay.values()].reduce((peak, h) => Math.max(peak, h), 0)),
    overWeeks,
    moved: moves.length,
    late,
    lateBefore,
    unplaced,
    provenBest,
    reasons,
    causes: Object.fromEntries(moves.map((move) => [move.uid, room.causes.get(move.uid) ?? 'pace'])),
  }
}
