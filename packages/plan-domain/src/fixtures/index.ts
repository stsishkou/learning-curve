// Fixture data for stories and tests: a frozen copy of the real schedule with fixed dates.
// Nothing here reads the database on disk or the courses, so it stays the same whatever was edited.
import { applyChange, type PlanChange } from '../core/changes'
import { DAY, mondayOf, parseLocal } from '../core/dates'
import { applyEdits, emptyEdits, type PlanEdits } from '../core/edits'
import { isSession } from '../core/progress'
import { trashOf } from '../core/trash'
import { isPlan, type Plan, type PlanEvent } from '../core/types'
import basePlan from './base-plan.json'

/** The item a story or a test counts on. A list that is too short fails here, by name, not later as `undefined`. */
export function itemAt<T>(items: ArrayLike<T>, index = 0): T {
  const item = items[index]
  if (item === undefined) throw new Error(`No item ${index} in a list of ${items.length}`)
  return item
}

function load(): Plan {
  if (!isPlan(basePlan)) throw new Error('packages/plan-domain/src/fixtures/base-plan.json is not a plan')
  return basePlan
}

/** The plan the owner's courses generated on 2026-11-22, frozen as JSON: editing a course does not change a test. */
export const fixtureBase: Plan = load()

const generated = fixtureBase

/** A Wednesday inside the certificate block, 12:40: one session is running, the week has past and future ones. */
export const fixtureNow = parseLocal('2026-12-02T12:40')
export const fixtureWeek = mondayOf(fixtureNow)

const finished = generated.events.filter((e) => isSession(e) && parseLocal(e.end) <= fixtureNow)
const doneEdits: PlanEdits = {
  ...emptyEdits(),
  events: Object.fromEntries(finished.map((e) => [e.uid, { done: true }])),
}

/** The generated plan with every session before `fixtureNow` marked done. */
export const fixturePlan = applyEdits(generated, doneEdits).plan

/** uids that differ from the generated schedule */
export const fixtureEdited = finished.map((e) => e.uid)

const REMOVED_AT = Date.parse('2026-11-30T09:00:00Z')
const upcoming = generated.events.filter((e) => isSession(e) && parseLocal(e.start) > fixtureNow)
const trashChanges: PlanChange[] = [
  ...upcoming.slice(0, 2).map((e): PlanChange => ({ type: 'event.remove', uid: e.uid })),
  { type: 'calendar.remove', id: 'journey' },
]
const trashEdits = trashChanges.reduce((edits, change) => applyChange(generated, edits, change, REMOVED_AT), doneEdits)

/** Two removed events and one removed calendar, 27 days before they are gone for good. */
export const fixtureTrash = trashOf(generated, trashEdits, REMOVED_AT + 3 * DAY)
/** Monday 21 December 09:00: four full weeks of the certificates are behind it. */
export const fixtureWorkedNow = parseLocal('2026-12-21T09:00')

/**
 * The generated plan with the certificates' four weeks before `fixtureWorkedNow` worked: in each, the first sessions
 * up to `share` of the week's hours done at their planned length with the time logged, the rest skipped. From four
 * such weeks a forecast takes each week ahead to do `share` of its work (SC-forecast-worked-hours). A list gives each
 * week its own share, in order.
 */
export function fixtureWorked(share: number | readonly number[]): Plan {
  const shares = typeof share === 'number' ? [share] : share
  const first = mondayOf(fixtureWorkedNow) - 4 * 7 * DAY
  const weeks = new Map<number, number>()
  const events: PlanEdits['events'] = {}
  for (const e of generated.events) {
    if (e.calendar !== 'certs' || !isSession(e) || parseLocal(e.start) >= mondayOf(fixtureWorkedNow)) continue
    const monday = mondayOf(parseLocal(e.start))
    const minutes = (parseLocal(e.end) - parseLocal(e.start)) / 60_000
    const asked = generated.events
      .filter((o) => o.calendar === 'certs' && isSession(o) && mondayOf(parseLocal(o.start)) === monday)
      .reduce((sum, o) => sum + (parseLocal(o.end) - parseLocal(o.start)) / 60_000, 0)
    const done = weeks.get(monday) ?? 0
    const ofWeek = shares[Math.round((monday - first) / (7 * DAY)) % shares.length] ?? 1
    const kept = done + minutes <= asked * ofWeek + 1e-9
    weeks.set(monday, done + (kept ? minutes : 0))
    events[e.uid] = kept ? { done: true, actual: minutes } : { done: true, skipped: true }
  }
  return applyEdits(generated, { ...emptyEdits(), events }).plan
}

/** Monday 28 December 09:00: four full weeks after the last logged session of `fixtureIdle`. */
export const fixtureIdleNow = parseLocal('2026-12-28T09:00')

const logged = (e: PlanEvent) => e.start >= '2026-11-24' && e.start < '2026-11-30'
const idle = (e: PlanEvent) => e.start >= '2026-11-30' && parseLocal(e.start) < fixtureIdleNow

/**
 * The generated plan with its sessions from Tuesday 24 to Sunday 29 November done with their planned time logged,
 * and none done after them up to `fixtureIdleNow`: the four full weeks counted got none of their plan done, so a
 * forecast has no date (SC-forecast-no-date).
 */
export const fixtureIdle: Plan = applyEdits(generated, {
  ...emptyEdits(),
  events: Object.fromEntries(
    generated.events
      .filter((e) => isSession(e) && (logged(e) || idle(e)))
      .map((e) => [
        e.uid,
        logged(e) ? { done: true, actual: (parseLocal(e.end) - parseLocal(e.start)) / 60_000 } : { done: false },
      ]),
  ),
}).plan

export { intakeCourses, intakePages, recordedRead, type RecordedPage } from './intake'
export { pastedSyllabi } from './pasted-syllabi'
