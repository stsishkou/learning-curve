import { parseLocal } from '../core/dates'
import { isSession, plannedHours } from '../core/progress'
import type { Plan, PlanEvent } from '../core/types'

/** Where a session stands: finished, chosen not to be done, over and not done, or still ahead. */
export type SessionStatus = 'done' | 'skipped' | 'missed' | 'planned'

/** One session as the log lists it. */
export interface SessionLogRow {
  /** The session and its course by id, for a screen; the file names them instead */
  uid: string
  calendar: string
  day: string
  start: string
  course: string
  title: string
  kind: string
  plannedMinutes: number
  /** Minutes logged on the done session; null when none were */
  realMinutes: number | null
  /** The logged time was measured by the Focus stopwatch */
  measured: boolean
  status: SessionStatus
}

const statusOf = (e: PlanEvent, now: number): SessionStatus => {
  if (e.done) return e.skipped ? 'skipped' : 'done'
  return parseLocal(e.end) <= now ? 'missed' : 'planned'
}

/** Every session of the plan in time order, with its planned and logged minutes and where it stands at `now`. */
export function sessionLog(plan: Plan, now: number): SessionLogRow[] {
  const names = new Map(plan.calendars.map((c) => [c.id, c.name]))
  return plan.events
    .filter(isSession)
    .toSorted((a, b) => a.start.localeCompare(b.start))
    .map((e) => ({
      uid: e.uid,
      calendar: e.calendar,
      day: e.start.slice(0, 10),
      start: e.start.slice(11),
      course: names.get(e.calendar) ?? e.calendar,
      title: e.title,
      kind: e.kind,
      plannedMinutes: Math.round(plannedHours(e) * 60),
      realMinutes: e.done && !e.skipped && e.actual !== undefined ? e.actual : null,
      measured: e.measured === true,
      status: statusOf(e, now),
    }))
}

const COLUMNS = ['day', 'start', 'course', 'title', 'kind', 'planned_minutes', 'real_minutes', 'measured', 'status']

/**
 * A field as RFC 4180 writes it, quoted when it holds a comma, a quote or a line break. Text a spreadsheet would run
 * as a formula (leading `=`, `+`, `-`, `@`) is kept as text.
 */
function field(value: string | number | boolean | null): string {
  if (value === null) return ''
  const text = String(value)
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** The log as CSV, with a header line; a byte-order mark leads it, so a spreadsheet reads the Cyrillic as UTF-8. */
export function sessionLogCsv(rows: readonly SessionLogRow[]): string {
  const lines = rows.map((r) =>
    [r.day, r.start, r.course, r.title, r.kind, r.plannedMinutes, r.realMinutes, r.measured, r.status]
      .map(field)
      .join(','),
  )
  return `﻿${[COLUMNS.join(','), ...lines].join('\r\n')}\r\n`
}
