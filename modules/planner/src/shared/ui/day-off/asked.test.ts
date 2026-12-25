import { addDays, isSession, PERSONAL_CALENDAR, slideMoves, planWithDay, type PlanChange } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { expect, test } from 'vitest'

import { askedChanges, askedCourses, withFollow } from './asked'

const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && !e.rrule && e.start >= '2026-11-24'))
const day = open.start.slice(0, 10)
const off: PlanChange = { type: 'day.save', entry: { kind: 'off', from: day } }
const label: PlanChange = { type: 'day.save', entry: { kind: 'note', from: addDays(day, 1), name: 'Payday' } }
const freeDay: PlanChange = {
  type: 'event.add',
  event: {
    calendar: PERSONAL_CALENDAR,
    title: 'Dacha',
    start: `${addDays(day, 2)}T00:00`,
    end: `${addDays(day, 3)}T00:00`,
    description: '',
    availability: 'free',
    allDay: true,
  },
}
const moves = slideMoves(planWithDay(fixturePlan, { kind: 'off', from: day }), { from: day })

test('changes that newly keep study off days with open sessions are asked about from the first of them', () => {
  const asked = askedChanges(fixturePlan, [label, off])
  expect(asked?.start).toBe(day)
  expect(asked?.changes).toEqual([label, off])
  expect(askedChanges(fixturePlan, [label])).toBeNull()
  expect(
    askedChanges(fixturePlan, [{ type: 'event.patch', uid: 'nobody@learning-curve', patch: { title: 'x' } }]),
  ).toBeNull()
})

test('what was chosen rides on one change: as it is alone, as moves on the last that can carry it among several', () => {
  expect(withFollow(fixturePlan, [off], { slide: true }, moves)).toEqual([{ ...off, slide: true }])
  expect(withFollow(fixturePlan, [off], {}, moves)).toEqual([off])
  expect(withFollow(fixturePlan, [off, label], { slide: true }, moves)).toEqual([off, { ...label, moves }])
  expect(withFollow(fixturePlan, [off, freeDay], { moves }, moves)).toEqual([{ ...off, moves }, freeDay])
})

test('the courses under the new days are re-balanced in the queue order, not the order of the list (SC-queue-reads)', () => {
  const under = fixturePlan.events.filter((e) => isSession(e) && ['certs', 'hfllm', 'pypy'].includes(e.calendar))
  expect(askedCourses(fixturePlan, under)).toEqual(['certs', 'hfllm', 'pypy'])
  const queued = { ...fixturePlan, meta: { ...fixturePlan.meta, queue: ['pypy', 'certs'] } }
  expect(askedCourses(queued, under)).toEqual(['pypy', 'certs', 'hfllm'])
})
