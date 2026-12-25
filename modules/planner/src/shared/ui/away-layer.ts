import { addDays, awayDays, isSystemCalendar, parseLocal, type AwayDay, type Plan } from '@lc/plan-domain'
import { useMemo, type CSSProperties } from 'react'

import { awayName } from './day-kind'

declare module 'react' {
  interface CSSProperties {
    '--away'?: string | undefined
  }
}

/**
 * A day away, tinted a little in the colour of «Личное» over whatever background it has. An image, not a colour, so a
 * weekend, a study shade or a sticky header keeps its own colour under it. Written out whole: Tailwind finds a class
 * only as it stands in the source.
 */
export const AWAY_TINT =
  'bg-[linear-gradient(color-mix(in_srgb,var(--away)_12%,transparent),color-mix(in_srgb,var(--away)_12%,transparent))]'
/** A day away that keeps study off: the tint under the hatch of a day off. */
export const AWAY_OFF =
  'bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--line-soft)_6px_8px),linear-gradient(color-mix(in_srgb,var(--away)_12%,transparent),color-mix(in_srgb,var(--away)_12%,transparent))]'

/** The colour of the layer of time away: «Личное»'s own, as the person set it. */
export const awayColor = (plan: Plan): string | undefined => plan.calendars.find((c) => isSystemCalendar(c.id))?.color

/** Sets the colour of the layer of time away for every day under it. */
export const awayStyle = (plan: Plan): CSSProperties => ({ '--away': awayColor(plan) })

/** The days away from `from` to `to` (`YYYY-MM-DD`), and whether one keeps study off. */
export function useAwayDays(plan: Plan, from: string, to: string) {
  return useMemo(() => {
    const days: ReadonlyMap<string, AwayDay[]> = awayDays(plan, from, to)
    return { days, blocks: (day: string) => days.get(day)?.some((item) => item.blocks) ?? false }
  }, [plan, from, to])
}

/** A run of days away that keep study off: day ms, `to` the day after the last; what the days are for. */
export interface AwayRun {
  from: number
  to: number
  names: string[]
}

/** The days away that keep study off, joined into runs of days in a row. */
export function awayRuns(days: ReadonlyMap<string, readonly AwayDay[]>): AwayRun[] {
  const runs: AwayRun[] = []
  let last: { run: AwayRun; day: string } | null = null
  for (const [day, items] of [...days].toSorted(([a], [b]) => a.localeCompare(b))) {
    const blocking = items.filter((item) => item.blocks)
    if (!blocking.length) continue
    const names = blocking.map(awayName)
    if (last && addDays(last.day, 1) === day) {
      last.run.to = parseLocal(`${addDays(day, 1)}T00:00`)
      last.run.names = [...new Set([...last.run.names, ...names])]
      last.day = day
    } else {
      const run = { from: parseLocal(`${day}T00:00`), to: parseLocal(`${addDays(day, 1)}T00:00`), names }
      runs.push(run)
      last = { run, day }
    }
  }
  return runs
}
