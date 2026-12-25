import { mondayOf, parseLocal, toMinsk, ymd } from './dates'
import { applyEdits, type PlanEdits } from './edits'
import { isSession, plannedHours } from './progress'
import type { Plan, WeekPlan } from './types'

/** The hours of sessions each week holds now, by Monday `YYYY-MM-DD` and calendar */
function weekHours(plan: Plan): Map<string, WeekPlan> {
  const weeks = new Map<string, WeekPlan>()
  for (const event of plan.events) {
    if (!isSession(event)) continue
    const monday = ymd(mondayOf(parseLocal(event.start)))
    const week = weeks.get(monday) ?? {}
    week[event.calendar] = (week[event.calendar] ?? 0) + plannedHours(event)
    weeks.set(monday, week)
  }
  return weeks
}

const sameWeek = (a: WeekPlan = {}, b: WeekPlan = {}) => {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...ids].every((id) => Math.abs((a[id] ?? 0) - (b[id] ?? 0)) < 1e-9)
}

const rounded = (week: WeekPlan): WeekPlan =>
  Object.fromEntries(Object.entries(week).map(([id, hours]) => [id, Math.round(hours * 100) / 100]))

/**
 * `after` with the plan of every begun week this change alters kept as it stood before it (REW-week-frozen). A week
 * not kept yet was altered by no change since its Monday 00:00, so the plan before this change is the plan it had then;
 * weeks begun before this was kept, or a plan whose content was rebuilt, count as their sessions stand now.
 */
export function keepWeekPlans(base: Plan, before: PlanEdits, after: PlanEdits, now: number): PlanEdits {
  const was = applyEdits(base, before).plan
  const kept = was.weekPlans ?? {}
  const thisMonday = ymd(mondayOf(toMinsk(now)))
  const old = weekHours(was)
  const next = weekHours(applyEdits(base, after).plan)
  const frozen = [...new Set([...old.keys(), ...next.keys()])].filter(
    (monday) => monday <= thisMonday && !(monday in kept) && !sameWeek(old.get(monday), next.get(monday)),
  )
  if (!frozen.length) return after
  const weeks = Object.fromEntries(frozen.map((monday) => [monday, rounded(old.get(monday) ?? {})]))
  return { ...after, weekPlans: { ...after.weekPlans, ...weeks } }
}
