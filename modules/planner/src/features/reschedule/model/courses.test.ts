import { fixturePlan } from '@lc/plan-domain/fixtures'
import { WORK_DAYS, windowsOn } from '@lc/plan-domain/rebalance'
import { describe, expect, test } from 'vitest'

import { arrange, defaultOrder, keepsItsPace, moveCourse, severalRequest } from './courses'

const FROM = '2026-12-07'
const windows = windowsOn(WORK_DAYS, { from: '11:00', to: '14:00' })

describe('defaultOrder', () => {
  test('the nearest deadline first, then the courses without one in the order of the Calendars list', () => {
    expect(defaultOrder(fixturePlan, ['pypy', 'hfllm', 'certs'])).toEqual(['certs', 'hfllm', 'pypy'])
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

describe('moveCourse', () => {
  test('moves a course one place up or down, and nowhere past the ends', () => {
    expect(moveCourse(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(moveCourse(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(moveCourse(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(moveCourse(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
  })
})

describe('severalRequest', () => {
  test('the first course leads, the rest follow in `also`: a deadline aims at it, none keeps the pace of now', () => {
    const request = severalRequest(fixturePlan, {
      order: ['hfllm', 'certs', 'pypy'],
      deadlines: { hfllm: '2027-03-01' },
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
        { calendar: 'pypy', target: { mode: 'rhythm', perDay: 0.5 } },
      ],
    })
  })

  test('a deadline cleared or on the first day is no deadline: the course keeps its pace', () => {
    const request = severalRequest(fixturePlan, {
      order: ['certs', 'hfllm'],
      deadlines: { certs: '', hfllm: FROM },
      from: FROM,
      overBudget: true,
      windows,
      intoHours: true,
    })
    expect(request).toMatchObject({
      calendar: 'certs',
      target: { mode: 'rhythm', perDay: 1.5 },
      overBudget: true,
      intoHours: true,
      also: [{ calendar: 'hfllm', target: { mode: 'rhythm', perDay: 1 } }],
    })
    expect(request?.deadline).toBeUndefined()
  })
})

describe('keepsItsPace', () => {
  test('a course whose pace is an offered rhythm keeps it; one between two is moved to the nearer and does not', () => {
    expect(keepsItsPace(fixturePlan, 'hfllm', FROM)).toBe(true)
    expect(keepsItsPace(fixturePlan, 'pypy', FROM)).toBe(false)
  })
})
