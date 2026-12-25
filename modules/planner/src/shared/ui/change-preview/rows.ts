import {
  changeWeeks,
  mondayOf,
  parseLocal,
  weekBudget,
  weeklyHours,
  ymd,
  type ChangeWeek,
  type Plan,
  type PlanDiff,
  type PlanEvent,
} from '@lc/plan-domain'
import { weekBindings, type WeekBinding } from '@lc/plan-domain/rebalance'

import type { ChangePrice } from './price'

/** One event of a change, as a row of the list */
export interface ChangeRow {
  uid: string
  kind: 'added' | 'removed' | 'moved' | 'changed'
  /** The event as it will be; for a removed one, as it was */
  event: PlanEvent
  /** The event as it is now, for a moved or changed one */
  was: PlanEvent | null
}

/** The rows of one week, by the Monday of their new slot (a removed event's old one) */
export interface ChangeGroup {
  week: string
  rows: ChangeRow[]
}

/** A week of the change as the preview lists it: its moves, hours, the room left and what binds it */
export interface WeekRow extends ChangeWeek {
  /** The hours it can still take after the change */
  room: number
  binding: WeekBinding | null
  /** A full week the change could put nothing in */
  skipped: boolean
}

const weekOf = (start: string) => ymd(mondayOf(parseLocal(start)))
const ORDER = { removed: 0, moved: 1, changed: 1, added: 2 } as const

/**
 * Every event the change adds, removes or changes, grouped by the week of its new slot (a removed one by its old),
 * the weeks in order and the rows by their new start. Nothing is left out.
 */
export function changeGroups(diff: PlanDiff): ChangeGroup[] {
  const rows: ChangeRow[] = [
    ...diff.removed.map((event) => ({ uid: event.uid, kind: 'removed' as const, event, was: null })),
    ...diff.added.map((event) => ({ uid: event.uid, kind: 'added' as const, event, was: null })),
    ...diff.changed.map(({ before, after }) => ({
      uid: after.uid,
      kind: before.start === after.start && before.end === after.end ? ('changed' as const) : ('moved' as const),
      event: after,
      was: before,
    })),
  ].toSorted(
    (a, b) => a.event.start.localeCompare(b.event.start) || ORDER[a.kind] - ORDER[b.kind] || a.uid.localeCompare(b.uid),
  )
  const groups = new Map<string, ChangeRow[]>()
  for (const row of rows) {
    const week = weekOf(row.event.start)
    groups.set(week, [...(groups.get(week) ?? []), row])
  }
  return [...groups].toSorted(([a], [b]) => a.localeCompare(b)).map(([week, list]) => ({ week, rows: list }))
}

/**
 * The first slot the change touches, old or new: where a pushed session leaves, or a pulled one lands. A change is
 * shown from there, so a push opens on the week it empties rather than the one it fills.
 */
export function changeStart(groups: readonly ChangeGroup[]): string | null {
  const slots = groups.flatMap((g) => g.rows.flatMap((row) => [row.event.start, ...(row.was ? [row.was.start] : [])]))
  return slots.toSorted().at(0) ?? null
}

/**
 * The weeks of the change, in order: each week it touches, and each full week between the first and the last of them
 * that the re-balance could put nothing in, with the room left and what binds it. The room is the solver's when the
 * price has it, else the budget left.
 */
export function weekRows(before: Plan, after: Plan, diff: PlanDiff, price: ChangePrice | null): WeekRow[] {
  const touched = changeWeeks(before, after, diff)
  const bindings = weekBindings(price?.reports ?? [])
  const solverRoom = new Map<string, number>()
  for (const { week, left, free, used } of (price?.reports ?? []).flatMap((r) => r.weeks ?? [])) {
    solverRoom.set(week, Math.max(0, Math.min(left - used, free - used)))
  }
  const first = touched.at(0)?.week
  const last = touched.at(-1)?.week
  const known = new Set(touched.map((w) => w.week))
  const hours = weeklyHours(after)
  const skipped: ChangeWeek[] = [...bindings.keys()]
    .filter((week) => first !== undefined && last !== undefined && week > first && week < last && !known.has(week))
    .map((week) => ({
      week,
      out: 0,
      in: 0,
      within: 0,
      before: Math.round((hours[week] ?? 0) * 100) / 100,
      after: Math.round((hours[week] ?? 0) * 100) / 100,
      budget: weekBudget(after, parseLocal(`${week}T00:00`)),
      budgetBefore: weekBudget(before, parseLocal(`${week}T00:00`)),
    }))
  return [...touched, ...skipped]
    .toSorted((a, b) => a.week.localeCompare(b.week))
    .map((w) => ({
      ...w,
      room: Math.round((solverRoom.get(w.week) ?? Math.max(0, w.budget - w.after)) * 100) / 100,
      binding: bindings.get(w.week) ?? null,
      skipped: !known.has(w.week),
    }))
}
