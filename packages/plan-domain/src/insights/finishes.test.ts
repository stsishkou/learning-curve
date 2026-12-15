import { expect, test } from 'vitest'

import { DAY, HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { answeredBy, courseFinishes } from './finishes'

const MON = parseLocal('2026-11-30T00:00')

const session = (uid: string, day: number, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title: `Тема ${uid}`,
  start: toLocalString(MON + day * DAY + 12 * HOUR),
  end: toLocalString(MON + day * DAY + 13 * HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const planOf = (events: PlanEvent[], calendar: Partial<PlanCalendar> = {}): Plan => ({
  meta: { ...fixturePlan.meta, holidays: [] },
  calendars: [{ id: 'c', name: 'Курс', color: '#336699', isNew: false, ...calendar }],
  events,
})

test('a course is finished once each of its sessions is done or skipped, one done at least (REW-finish-card)', () => {
  const done = [session('a', 0, { done: true }), session('b', 2, { done: true, skipped: true })]
  expect(courseFinishes(planOf(done)).map((f) => f.calendar)).toEqual(['c'])
  expect(courseFinishes(planOf([...done, session('c', 4)]))).toEqual([])
  expect(courseFinishes(planOf([session('a', 0, { done: true, skipped: true })]))).toEqual([])
  expect(courseFinishes(planOf([]))).toEqual([])
})

test('a review still ahead does not keep its course open (REW-finish-card)', () => {
  const events = [session('a', 0, { done: true }), session('r', 9, { kind: 'review' })]
  expect(courseFinishes(planOf(events)).map((f) => f.key)).toEqual(['c:a'])
})

test('a finish says its days, its sessions, its hours, its logged time and its target (REW-finish-card)', () => {
  const events = [
    session('a', 0, { done: true, actual: 70 }),
    session('b', 2, { done: true, skipped: true }),
    session('c', 3, { done: true, actual: 50 }),
  ]
  const [finish] = courseFinishes(planOf(events, { finish: '2026-12-06' }))
  expect(finish).toEqual({
    calendar: 'c',
    key: 'c:c',
    first: MON,
    last: MON + 3 * DAY,
    sessions: 2,
    skipped: 1,
    hours: 2,
    logged: 2,
    target: { kind: 'planned', day: '2026-12-06' },
    toTarget: 3,
  })
})

/** The finish of a course whose last session is on Thursday 3 Dec and whose deadline is on `deadline` */
const finishOn = (deadline: string) => {
  const milestone = session('deadline', 0, {
    kind: 'milestone',
    availability: 'free',
    start: `${deadline}T00:00`,
    end: `${deadline}T00:00`,
    title: 'Дедлайн',
  })
  const [finish] = courseFinishes(planOf([session('a', 0, { done: true }), session('b', 3, { done: true }), milestone]))
  return finish
}

test('a finish counts the calendar days to the day of its deadline: the day before is one day before (REW-finish-target)', () => {
  expect(finishOn('2026-12-04')).toMatchObject({ target: { kind: 'deadline', day: '2026-12-04' }, toTarget: 1 })
  expect(finishOn('2026-12-03')?.toTarget).toBe(0)
  expect(finishOn('2026-12-08')?.toTarget).toBe(5)
  expect(finishOn('2026-12-01')?.toTarget).toBe(-2)
})

test('a finish has no logged time unless every done session has its own, and no days to a target without one', () => {
  const [finish] = courseFinishes(
    planOf([session('a', 0, { done: true, actual: 70 }), session('b', 1, { done: true })]),
  )
  expect(finish).toMatchObject({ logged: null, target: null, toTarget: null })
})

test('the sessions a change answers are those it marks done or skipped, never those it reopens (REW-finish-burst)', () => {
  expect(answeredBy({ type: 'event.patch', uid: 'a', patch: { done: true } })).toEqual(['a'])
  expect(answeredBy({ type: 'event.patch', uid: 'a', patch: { done: true, skipped: true } })).toEqual(['a'])
  expect(answeredBy({ type: 'event.patch', uid: 'a', patch: { done: false } })).toEqual([])
  expect(answeredBy({ type: 'event.patch', uid: 'a', patch: { start: '2026-12-01T12:00' } })).toEqual([])
  expect(answeredBy({ type: 'events.done', uids: ['a', 'b'], done: true })).toEqual(['a', 'b'])
  expect(answeredBy({ type: 'events.done', uids: ['a'], done: false })).toEqual([])
  expect(answeredBy({ type: 'session.finish', uid: 'a', actual: 50, began: '2026-12-01T12:00', paused: 0 })).toEqual([
    'a',
  ])
})
