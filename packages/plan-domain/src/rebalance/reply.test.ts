import { Ajv } from 'ajv'
import { expect, test } from 'vitest'

import { windowsOn, WORK_DAYS } from '../core/study-time'
import { REBALANCE_REPLY_SCHEMA, rebalanceReply } from './reply'
import type { RebalanceAnswer, RebalanceReport } from './types'

const valid = new Ajv({ allErrors: true, strict: true }).compile(REBALANCE_REPLY_SCHEMA)

const report: RebalanceReport = {
  finish: '2027-02-10',
  finishBefore: '2027-02-17',
  deadline: '2027-02-20',
  peakWeek: 11.5,
  peakWeekBefore: 12,
  peakDay: 3,
  overWeeks: [],
  moved: 2,
  late: 0,
  lateBefore: 1,
  unplaced: 0,
  provenBest: false,
  reasons: [
    { kind: 'nothing-to-move' },
    { kind: 'full-weeks', from: '2027-01-04', to: '2027-01-11' },
    { kind: 'days-off', days: ['2027-01-07'] },
    { kind: 'day-limit', hours: 3, days: ['2027-01-08'] },
    { kind: 'late', placed: 3, total: 4, deadline: '2027-02-20' },
    { kind: 'no-lab-block', title: 'Lab 2' },
    { kind: 'limit' },
    { kind: 'not-proven', gap: 0.5 },
  ],
  causes: { a: 'taken', b: 'pace' },
}

const answer: RebalanceAnswer = {
  moves: [
    { uid: 'a', start: '2027-01-05T10:00', end: '2027-01-05T11:00' },
    { uid: 'b', start: '2027-01-06T10:00', end: '2027-01-06T11:00' },
  ],
  report,
  options: [
    {
      kind: 'saturday',
      request: {
        calendar: 'c',
        from: '2027-01-04',
        target: { mode: 'deadline' },
        overBudget: false,
        windows: windowsOn([...WORK_DAYS, 6], { from: '10:00', to: '14:00' }),
      },
      report: { ...report, finish: '2027-02-03' },
    },
  ],
}

test('a re-balance reply is the update to store, what it buys and the options, each with what it buys', () => {
  const reply = rebalanceReply(answer, 'c')
  expect(reply.update?.changes).toEqual([
    { type: 'events.move', moves: answer.moves, reason: 'rebalance', calendar: 'c' },
  ])
  expect(reply.gain).toEqual({ kind: 'change', days: -7, peak: -0.5 })
  expect(reply.options?.[0]?.gain.days).toBe(-14)
  expect(valid(reply), JSON.stringify(valid.errors, null, 2)).toBe(true)
})

test('a reply with a session that finds no room has no update, and fits the schema', () => {
  const reply = rebalanceReply({ moves: answer.moves, report: { ...report, unplaced: 1 } }, 'c')
  expect(reply.update).toBeNull()
  expect(reply).not.toHaveProperty('options')
  expect(valid(reply), JSON.stringify(valid.errors, null, 2)).toBe(true)
})
