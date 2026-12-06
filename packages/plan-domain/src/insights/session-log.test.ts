import { expect, test } from 'vitest'

import type { Plan, PlanEvent } from '../core/types'
import { fixtureNow, fixturePlan } from '../fixtures'
import { sessionLog, sessionLogCsv } from './session-log'

test('the log lists every session in time order, with what was planned, what was logged and where it stands', () => {
  const rows = sessionLog(fixturePlan, fixtureNow)
  expect(rows.length).toBeGreaterThan(0)
  expect(rows.map((r) => `${r.day}T${r.start}`)).toEqual(rows.map((r) => `${r.day}T${r.start}`).toSorted())
  expect(new Set(rows.map((r) => r.status))).toContain('planned')
  for (const row of rows) {
    expect(row.plannedMinutes).toBeGreaterThan(0)
    if (row.status !== 'done') expect(row.realMinutes).toBeNull()
  }
})

const session = (extra: Partial<PlanEvent>): PlanEvent => ({
  uid: 'a',
  calendar: 'c',
  title: 'ADK: tools (2/3)',
  start: '2026-12-01T10:00',
  end: '2026-12-01T11:30',
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})
const plan = (events: PlanEvent[]): Plan => ({
  ...fixturePlan,
  calendars: [{ id: 'c', name: 'Курс, часть 1', color: '#2F5BEA', isNew: false }],
  events,
})

test('a done session gives its logged minutes; a skipped one counts as skipped, an old open one as missed', () => {
  const rows = sessionLog(
    plan([
      session({
        uid: 'done',
        start: '2026-11-24T10:00',
        end: '2026-11-24T11:30',
        done: true,
        actual: 100,
        measured: true,
      }),
      session({ uid: 'skipped', start: '2026-11-25T10:00', end: '2026-11-25T11:00', done: true, skipped: true }),
      session({ uid: 'missed', start: '2026-11-26T10:00', end: '2026-11-26T11:00' }),
    ]),
    fixtureNow,
  )
  expect(rows.map((r) => [r.status, r.plannedMinutes, r.realMinutes, r.measured])).toEqual([
    ['done', 90, 100, true],
    ['skipped', 60, null, false],
    ['missed', 60, null, false],
  ])
})

test('the CSV quotes what needs it, keeps a formula as text, and opens as UTF-8', () => {
  const csv = sessionLogCsv(sessionLog(plan([session({ title: '=SUM(A1) "x"', done: true, actual: 95 })]), fixtureNow))
  const [header, row] = csv.replace('﻿', '').trimEnd().split('\r\n')
  expect(csv.startsWith('﻿')).toBe(true)
  expect(header).toBe('day,start,course,title,kind,planned_minutes,real_minutes,measured,status')
  expect(row).toBe(`2026-12-01,10:00,"Курс, часть 1","'=SUM(A1) ""x""",study,90,95,false,done`)
})
