import { describe, expect, test } from 'vitest'

import { earlyEnd, parseLocal, type Plan, type PlanEvent } from '../core'
import { earlyOffer } from './early'

const NOW = parseLocal('2026-12-02T15:10')

const event = (uid: string, start: string, end: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'course',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...more,
})

const plan = (events: PlanEvent[], meta: Partial<Plan['meta']> = {}): Plan => ({
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-01T00:00',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2026-12-31',
    ...meta,
  },
  calendars: [{ id: 'course', name: 'Course', color: '#112233', isNew: false }],
  events,
})

const early = event('early', '2026-12-02T14:00', '2026-12-02T16:00', { done: true, actual: 70 })

describe('a session done early (PL-early-end, PL-early-offer)', () => {
  test('its block ends where the time logged does, only when 15 minutes or more are left; the offer follows the day', () => {
    expect(earlyEnd(early)).toBe(parseLocal('2026-12-02T15:10'))
    expect(earlyEnd({ ...early, actual: 106 })).toBeNull()
    expect(earlyEnd({ ...early, skipped: true })).toBeNull()
    expect(earlyOffer(plan([{ ...early, actual: 110 }]), 'early', NOW)).toBeNull()

    const later = event('later', '2026-12-02T17:00', '2026-12-02T18:00')
    const tomorrow = event('tomorrow', '2026-12-03T14:00', '2026-12-03T15:00')
    const next = earlyOffer(plan([early, later, tomorrow]), 'early', NOW)
    expect(next).toMatchObject({ kind: 'next', uid: 'later', freed: 50 })

    const ahead = earlyOffer(plan([early, tomorrow]), 'early', NOW)
    expect(ahead).toMatchObject({
      kind: 'ahead',
      uid: 'tomorrow',
      change: { type: 'session.pull', start: '2026-12-02T15:10' },
    })

    const busy = event('busy', '2026-12-02T15:30', '2026-12-02T16:30', { kind: 'personal' })
    expect(earlyOffer(plan([early, tomorrow, busy]), 'early', NOW)).toMatchObject({ kind: 'rest' })
    expect(earlyOffer(plan([early, tomorrow], { dayLimit: 2 }), 'early', NOW)).toMatchObject({ kind: 'rest' })
    const nextWeek = event('nextWeek', '2026-12-09T14:00', '2026-12-09T15:00')
    expect(earlyOffer(plan([early, nextWeek], { weeklyBudgetHours: 3 }), 'early', NOW)).toMatchObject({ kind: 'ahead' })
    expect(earlyOffer(plan([early, nextWeek], { weeklyBudgetHours: 2 }), 'early', NOW)).toMatchObject({ kind: 'rest' })
    expect(earlyOffer(plan([early]), 'early', NOW)).toMatchObject({ kind: 'rest' })
  })
})
