import { deadlineEvent } from '@lc/plan-domain'
import { fixturePlan as plan } from '@lc/plan-domain/fixtures'
import { describe, expect, test } from 'vitest'

import { courseSteps, deadlineEdit, fixedDeadlines, mergeEdit } from './course-steps'

const milestone = deadlineEvent(plan, 'certs')?.uid ?? ''
const shift = { type: 'events.shift', calendars: ['certs'], from: '2026-12-02', days: 14 }

describe('courseSteps', () => {
  test('a move shifts the course from its resume day and takes the deadline along', () => {
    expect(courseSteps(plan, 'certs', { move: 14 }, '2026-12-10')).toEqual([{ ...shift, deadlines: true }])
  })

  test('from today when the course resumes later', () => {
    expect(courseSteps(plan, 'certs', { move: 14 }, '2026-11-25')).toEqual([
      { ...shift, from: '2026-11-25', deadlines: true },
    ])
  })

  test('a course without a deadline has none to take along', () => {
    const [step] = courseSteps(plan, 'pypy', { move: 7 }, '2026-12-10')
    expect(step).toMatchObject({ type: 'events.shift', calendars: ['pypy'], days: 7 })
    expect(step).not.toHaveProperty('deadlines')
  })

  test('a deadline that stays', () => {
    expect(courseSteps(plan, 'certs', { move: 14, deadlineStays: true }, '2026-12-10')).toEqual([shift])
  })

  test('a deadline picked in the draft wins over the move', () => {
    expect(courseSteps(plan, 'certs', { move: 14, deadline: '2027-02-01' }, '2026-12-10')).toEqual([
      { type: 'event.patch', uid: milestone, patch: { start: '2027-02-01T00:00', end: '2027-02-01T00:00' } },
      shift,
    ])
  })

  test('the day the deadline already has, with a move, keeps it there', () => {
    expect(courseSteps(plan, 'certs', { move: 14, deadline: '2026-12-30' }, '2026-12-10')).toEqual([shift])
  })

  test('null removes the deadline', () => {
    expect(milestone).not.toBe('')
    expect(courseSteps(plan, 'certs', { deadline: null }, '2026-12-10')).toEqual([
      { type: 'event.remove', uid: milestone },
    ])
  })

  test('a finish-by day alone is the re-balance, not a step here', () => {
    expect(courseSteps(plan, 'certs', { finishBy: '2027-01-10' }, '2026-12-10')).toEqual([])
  })
})

describe('mergeEdit', () => {
  test('a move and a finish-by day replace each other', () => {
    expect(mergeEdit({ finishBy: '2027-02-01' }, { move: 7 })).toEqual({ move: 7 })
    expect(mergeEdit({ move: 7 }, { finishBy: '2027-02-01' })).toEqual({ finishBy: '2027-02-01' })
  })

  test('a removed deadline is kept', () => {
    expect(mergeEdit(undefined, { deadline: null })).toEqual({ deadline: null })
    expect(mergeEdit({ deadline: null }, { deadline: undefined })).toBeNull()
  })

  test('an entry that asks nothing is dropped', () => {
    expect(mergeEdit({ move: 7, deadlineStays: true }, { move: undefined })).toBeNull()
    expect(mergeEdit({ move: 7 }, { deadlineStays: true })).toEqual({ move: 7, deadlineStays: true })
    expect(mergeEdit({ move: 7, deadlineStays: true }, { deadlineStays: undefined })).toEqual({ move: 7 })
  })
})

test('fixedDeadlines names the courses whose deadline does not follow their move', () => {
  const courses = new Map([
    ['a', { move: 7 }],
    ['b', { move: 7, deadlineStays: true as const }],
    ['c', { move: 7, deadline: '2027-01-01' }],
    ['d', { deadline: null }],
  ])
  expect([...fixedDeadlines(courses)]).toEqual(['b', 'c', 'd'])
})

describe('deadlineEdit', () => {
  test('another day is the deadline the draft sets', () => {
    expect(deadlineEdit('2026-12-30', undefined, '2027-01-05')).toEqual({ deadline: '2027-01-05' })
  })

  test('the stored day again asks nothing of a course that does not move', () => {
    expect(deadlineEdit('2026-12-30', { deadline: '2027-01-05' }, '2026-12-30')).toEqual({ deadline: undefined })
  })

  test('the stored day keeps the deadline of a course that moves', () => {
    expect(deadlineEdit('2026-12-30', { move: 7 }, '2026-12-30')).toEqual({ deadline: '2026-12-30' })
  })
})
