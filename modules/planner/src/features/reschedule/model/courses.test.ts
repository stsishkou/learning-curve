import { addDays, queueOrder } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import { WORK_DAYS, movingSessions, windowsOn } from '@lc/plan-domain/rebalance'
import { describe, expect, test } from 'vitest'

import { arrange, defaultOrder, keepsUp, moveCourse, queueWith, severalRequest } from './courses'

const FROM = '2026-12-07'
const windows = windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' })

describe('defaultOrder', () => {
  test('the nearest deadline first, then the courses without one in the queue order', () => {
    expect(defaultOrder(fixturePlan, ['pypy', 'hfllm', 'certs'])).toEqual(['certs', 'hfllm', 'pypy'])
    const queued = { ...fixturePlan, meta: { ...fixturePlan.meta, queue: ['pypy'] } }
    expect(defaultOrder(queued, ['pypy', 'hfllm', 'certs'])).toEqual(['certs', 'pypy', 'hfllm'])
  })
})

describe('arrange', () => {
  test('until the person moves a row, the picked courses keep the default order', () => {
    expect(arrange(fixturePlan, ['hfllm'], ['hfllm', 'certs'], false)).toEqual(['certs', 'hfllm'])
  })

  test('once a row is moved, the order stays and a course picked later goes last', () => {
    expect(arrange(fixturePlan, ['hfllm', 'certs'], ['hfllm', 'certs', 'hfagents'], true)).toEqual([
      'hfllm',
      'certs',
      'hfagents',
    ])
    expect(arrange(fixturePlan, ['hfllm', 'certs', 'hfagents'], ['hfagents', 'hfllm'], true)).toEqual([
      'hfllm',
      'hfagents',
    ])
  })
})

describe('queueWith', () => {
  test('puts the courses of a request in its order, each in a place of the queue they held, the others staying', () => {
    const queue = queueOrder(fixturePlan).map((c) => c.id)
    const [a = '', b = '', c = ''] = queue
    expect(queue.length).toBeGreaterThanOrEqual(3)
    expect(queueWith(fixturePlan, [c, a])).toEqual(queue.map((id) => (id === a ? c : id === c ? a : id)))
    expect(queueWith(fixturePlan, [a, b])).toEqual(queue)
  })
})

describe('moveCourse', () => {
  test('moves a course one place up or down, and nowhere past the ends', () => {
    expect(moveCourse(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(moveCourse(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(moveCourse(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(moveCourse(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
  })
})

/** The day after the last open session of a course from the first day: the finish it has now, as a deadline */
const afterFinish = (calendar: string) =>
  addDays(movingSessions(fixturePlan, { calendar, from: FROM }).at(-1)?.start.slice(0, 10) ?? FROM, 1)

describe('severalRequest', () => {
  test('the first course leads, the rest follow in `also`: a deadline aims at it, none aims at the finish of now', () => {
    const request = severalRequest(fixturePlan, {
      order: ['hfllm', 'certs', 'pypy'],
      deadlines: { hfllm: '2027-03-01' },
      paces: {},
      from: FROM,
      overBudget: false,
      windows,
      intoHours: false,
    })
    expect(request).toEqual({
      calendar: 'hfllm',
      target: { mode: 'deadline' },
      deadline: '2027-03-01',
      from: FROM,
      overBudget: false,
      windows,
      also: [
        { calendar: 'certs', target: { mode: 'deadline' }, deadline: '2026-12-30' },
        { calendar: 'pypy', target: { mode: 'deadline' }, deadline: afterFinish('pypy') },
      ],
    })
  })

  test('a rhythm picked for a course without a deadline is asked as it is; a deadline still wins', () => {
    const request = severalRequest(fixturePlan, {
      order: ['certs', 'pypy'],
      deadlines: {},
      paces: { pypy: 1, certs: 2 },
      from: FROM,
      overBudget: false,
      windows,
      intoHours: false,
    })
    expect(request).toMatchObject({
      calendar: 'certs',
      target: { mode: 'deadline' },
      also: [{ calendar: 'pypy', target: { mode: 'rhythm', perDay: 1 } }],
    })
  })

  test('a deadline cleared or on the first day is no deadline: the course aims at its finish of now', () => {
    const request = severalRequest(fixturePlan, {
      order: ['certs', 'hfllm'],
      deadlines: { certs: '', hfllm: FROM },
      paces: {},
      from: FROM,
      overBudget: true,
      windows,
      intoHours: true,
    })
    expect(request).toMatchObject({
      calendar: 'certs',
      target: { mode: 'deadline' },
      deadline: afterFinish('certs'),
      overBudget: true,
      intoHours: true,
      also: [{ calendar: 'hfllm', target: { mode: 'deadline' }, deadline: afterFinish('hfllm') }],
    })
  })
})

describe('keepsUp', () => {
  test('a course keeping its finish, or at a rhythm no slower than its pace, gives way when it ends later', () => {
    expect(keepsUp(fixturePlan, 'pypy', FROM, undefined)).toBe(true)
    expect(keepsUp(fixturePlan, 'pypy', FROM, 1)).toBe(true)
    expect(keepsUp(fixturePlan, 'pypy', FROM, 0.5)).toBe(false)
    expect(keepsUp(fixturePlan, 'hfllm', FROM, 1)).toBe(true)
  })
})
