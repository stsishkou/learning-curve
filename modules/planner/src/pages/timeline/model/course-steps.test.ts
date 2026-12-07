import { m } from '@lc/i18n/messages'
import { deadlineEvent } from '@lc/plan-domain'
import { fixturePlan as plan } from '@lc/plan-domain/fixtures'
import type { RebalanceRequest, RebalanceResult } from '@lc/plan-domain/rebalance'
import { describe, expect, test } from 'vitest'

import { courseChanges, courseSteps, deadlineEdit, fixedDeadlines, mergeEdit, resumeDay } from './course-steps'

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

  test('a planned finish picked in the draft is one calendar.finish step, before the shift', () => {
    expect(courseSteps(plan, 'certs', { move: 14, plannedFinish: '2027-01-20' }, '2026-12-10')).toEqual([
      { type: 'calendar.finish', id: 'certs', day: '2027-01-20' },
      { ...shift, deadlines: true },
    ])
    expect(courseSteps(plan, 'certs', { plannedFinish: null }, '2026-12-10')).toEqual([
      { type: 'calendar.finish', id: 'certs', day: null },
    ])
  })

  test('a finish-by day alone is the re-balance, not a step here', () => {
    expect(courseSteps(plan, 'certs', { finishBy: '2027-01-10' }, '2026-12-10')).toEqual([])
  })
})

describe('mergeEdit', () => {
  test('a planned finish stands beside a move, and undefined drops it from the draft', () => {
    expect(mergeEdit({ move: 7 }, { plannedFinish: '2027-02-01' })).toEqual({ move: 7, plannedFinish: '2027-02-01' })
    expect(mergeEdit({}, { plannedFinish: null })).toEqual({ plannedFinish: null })
    expect(mergeEdit({ plannedFinish: '2027-02-01' }, { plannedFinish: undefined })).toBeNull()
  })

  test('a move and a finish-by day stand together', () => {
    expect(mergeEdit({ finishBy: '2027-02-01' }, { move: 7 })).toEqual({ move: 7, finishBy: '2027-02-01' })
    expect(mergeEdit({ move: 7 }, { finishBy: '2027-02-01' })).toEqual({ move: 7, finishBy: '2027-02-01' })
    expect(mergeEdit({ move: 7, finishBy: '2027-02-01' }, { finishBy: undefined })).toEqual({ move: 7 })
  })

  test('a move by odd days goes back to whole weeks, not before its day, once the finish-by day is gone', () => {
    expect(mergeEdit({ move: 10, finishBy: '2027-02-01' }, { finishBy: undefined })).toEqual({ move: 14 })
    expect(mergeEdit({ move: -3, finishBy: '2027-02-01' }, { finishBy: undefined })).toBeNull()
    expect(mergeEdit({ move: 14, finishBy: '2027-02-01' }, { finishBy: undefined })).toEqual({ move: 14 })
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
    ['e', { move: 7, finishBy: '2027-02-01' }],
  ])
  expect([...fixedDeadlines(courses)]).toEqual(['b', 'c', 'd', 'e'])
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

describe('courseChanges', () => {
  const report = {
    finish: null,
    finishBefore: null,
    deadline: null,
    peakWeek: 0,
    peakWeekBefore: 0,
    peakDay: 0,
    overWeeks: [],
    lateBefore: 0,
  }
  /** A solver that keeps what it was asked and moves the course's first session an hour later */
  function solver(unplaced = 0) {
    const asked: RebalanceRequest[] = []
    const rebalance = async (shown: typeof plan, request: RebalanceRequest): Promise<RebalanceResult> => {
      await Promise.resolve()
      asked.push(request)
      const first = shown.events.find((e) => e.calendar === request.calendar && !e.done && e.kind !== 'milestone')
      const moves = first
        ? [{ uid: first.uid, start: `${first.start.slice(0, 10)}T20:00`, end: `${first.start.slice(0, 10)}T21:00` }]
        : []
      return {
        moves,
        report: { ...report, moved: moves.length, late: 0, unplaced, provenBest: true, reasons: [], causes: {} },
      }
    }
    return { asked, rebalance }
  }

  test('the course resumes on its first session that is not done', () => {
    expect(resumeDay(plan, 'certs')).toBe('2026-12-02')
  })

  test('a start and a finish: the shift, then the re-balance from the day the shift leaves', async () => {
    const { asked, rebalance } = solver()
    const changes = await courseChanges(plan, 'certs', { move: 14, finishBy: '2027-02-01' }, '2026-12-10', rebalance)
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({ calendar: 'certs', from: '2026-12-16', deadline: '2027-02-02' })
    expect(changes.map((change) => change.type)).toEqual(['events.shift', 'events.move'])
    // The finish is the one asked for, so the deadline has nothing to follow.
    expect(changes[0]).toEqual(shift)
  })

  test('a finish alone is re-balanced from today', async () => {
    const { asked, rebalance } = solver()
    const changes = await courseChanges(plan, 'certs', { finishBy: '2027-02-01' }, '2026-12-10', rebalance)
    expect(asked[0]?.from).toBe('2026-12-10')
    expect(changes.map((change) => change.type)).toEqual(['events.move'])
  })

  test('a finish before the start is refused before the solver is asked', async () => {
    const { asked, rebalance } = solver()
    const work = courseChanges(plan, 'certs', { move: 14, finishBy: '2026-12-10' }, '2026-12-10', rebalance)
    await expect(work).rejects.toThrow(m.timeline_finish_before_start())
    expect(asked).toHaveLength(0)
  })

  test('sessions without room are the reason it fails', async () => {
    const work = courseChanges(plan, 'certs', { finishBy: '2027-02-01' }, '2026-12-10', solver(3).rebalance)
    await expect(work).rejects.toThrow(m.reschedule_unplaced({ count: 3 }))
  })

  test('without a solver a move is the shift alone', async () => {
    const changes = await courseChanges(plan, 'certs', { move: 14, finishBy: '2027-02-01' }, '2026-12-10', undefined)
    expect(changes).toEqual([shift])
  })
})
