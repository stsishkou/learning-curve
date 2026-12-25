import { expect, test } from 'vitest'

import { planCourse, type CourseInput } from '../core/course-plan'
import { parseLocal } from '../core/dates'
import type { Plan } from '../core/types'
import { weeklyHours } from '../core/weekly-hours'
import { fixtureNow, fixturePlan } from '../fixtures'
import { previewUpdate } from '../protocol'
import { courseRoom } from './course-room'
import { comingSessions } from './one-by-one'

const course = (deadline: string, hours = 10): CourseInput => ({
  name: 'LangGraph',
  short: '',
  color: '#123456',
  labels: [],
  link: '',
  modules: [{ title: 'Graphs', minutes: hours * 60, kind: 'study' }],
  firstDay: '2027-01-11',
  weekdays: [1, 2, 3, 4, 5],
  start: '12:00',
  perDay: 1,
  deadline,
})
const roomOf = (plan: Plan, input: CourseInput) =>
  courseRoom(plan, input, planCourse(plan, input, fixtureNow), fixtureNow)

test('a course that ends after its deadline says what holds it back, and put first it moves only courses due later (PL-course-late, PL-course-first)', () => {
  const input = course('2027-01-29')
  const room = roomOf(fixturePlan, input)
  const first = room?.first
  if (!room || !first) throw new Error('nothing to offer')
  expect(room.cause).toBe('courses')
  expect(room.courses.map((c) => c.calendar)).toEqual(expect.arrayContaining(['hfllm', 'hfagents']))
  expect(first).toMatchObject({ end: '2027-01-22', late: 0 })

  const { after, problem } = previewUpdate(
    fixturePlan,
    [first.course.change, { type: 'events.move', moves: first.moves }],
    fixtureNow,
  )
  expect(problem).toBeNull()
  // No week is asked for more than it was or than its budget, and a course that gave way keeps its order.
  const was = weeklyHours(fixturePlan)
  for (const [week, hours] of Object.entries(weeklyHours(after))) {
    expect(hours).toBeLessThanOrEqual(Math.max(was[week] ?? 0, fixturePlan.meta.weeklyBudgetHours))
  }
  const from = parseLocal(`${input.firstDay}T00:00`)
  const order = (plan: Plan, calendar: string) => comingSessions(plan, calendar, from).map((e) => e.uid)
  for (const { calendar } of room.courses) expect(order(after, calendar)).toEqual(order(fixturePlan, calendar))
  for (const { calendar, to } of first.ends) {
    expect(comingSessions(after, calendar, from).at(-1)?.start.slice(0, 10)).toBe(to)
  }

  // Days too few for its own hours are named as such, and a course that makes its deadline says nothing.
  expect(roomOf(fixturePlan, course('2027-01-13', 40))).toMatchObject({ cause: 'courses' })
  expect(roomOf({ ...fixturePlan, events: [] }, course('2027-01-13'))).toMatchObject({ cause: 'days', first: null })
  expect(roomOf(fixturePlan, course('2027-12-31'))).toBeNull()
})
