import { expect, test } from 'vitest'

import { DAY, parseLocal } from '../core/dates'
import { isSession } from '../core/progress'
import { studyHoursOn } from '../core/rules'
import { insideStudyTime } from '../core/study-window'
import type { StudyWindow } from '../core/types'
import { fixtureNow, fixturePlan } from '../fixtures'
import { intoHours, outsideHours } from './into-hours'
import { withMoves } from './replan'

const WEEKDAYS = [1, 2, 3, 4, 5]
const orderOf = (plan: typeof fixturePlan, calendar: string) =>
  plan.events
    .filter((e) => e.calendar === calendar && isSession(e) && !e.done)
    .toSorted((a, b) => a.start.localeCompare(b.start))
    .map((e) => e.uid)

test('the sessions outside new study hours move into them, on their own day where it has room, in their course’s order, clear of other calendars (PL-hours-who, PL-hours-into)', () => {
  const studyTime = WEEKDAYS.flatMap((day): StudyWindow[] => [
    { day, from: '09:00', to: '10:00' },
    { day, from: '22:00', to: '01:00' },
  ])
  const plan = { ...fixturePlan, meta: { ...fixturePlan.meta, studyTime, dayLimit: 4 } }
  const outside = outsideHours(plan, fixtureNow)
  expect(outside.length).toBeGreaterThan(20)
  // Saturday has no study hours: what stands there was put there on purpose.
  expect(outside.filter((e) => new Date(parseLocal(e.start)).getUTCDay() === 6)).toEqual([])

  const [first] = outside
  if (!first) throw new Error('nothing stands outside')
  const day = parseLocal(`${first.start.slice(0, 10)}T00:00`)
  const meeting = { title: 'Meeting', s: day + (9 / 24) * DAY, e: day + (10 / 24) * DAY, allDay: false }
  const { changes, left } = intoHours(plan, fixtureNow, [meeting])
  const [change] = changes
  if (change?.type !== 'events.move') throw new Error('no moves')
  expect(change.moves.length + left.length).toBe(outside.length)
  const after = withMoves(plan, change.moves)
  expect(outsideHours(after, fixtureNow).map((e) => e.uid)).toEqual(left.map((e) => e.uid))
  for (const move of change.moves) {
    const [s, e] = [parseLocal(move.start), parseLocal(move.end)]
    expect(insideStudyTime(studyTime, s, e)).toBe(true)
    expect(s < meeting.e && e > meeting.s).toBe(false)
    expect(studyHoursOn(after, move.start.slice(0, 10))).toBeLessThanOrEqual(4)
  }
  const days = new Map(outside.map((e) => [e.uid, e.start.slice(0, 10)]))
  expect(change.moves.filter((move) => days.get(move.uid) === move.start.slice(0, 10)).length).toBeGreaterThan(
    change.moves.length / 2,
  )
  for (const { id } of plan.calendars) expect(orderOf(after, id)).toEqual(orderOf(plan, id))
})
