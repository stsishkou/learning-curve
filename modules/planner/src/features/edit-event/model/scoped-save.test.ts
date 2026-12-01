import type { PlanEvent } from '@lc/plan-domain'
import { describe, expect, test } from 'vitest'

import { repeatOn, scopedSave } from './scoped-save'

const gym: PlanEvent = {
  uid: 'gym',
  calendar: 'personal',
  title: 'Спортзал',
  description: '',
  start: '2026-11-24T08:30',
  end: '2026-11-24T10:30',
  kind: 'personal',
  availability: 'busy',
  rrule: 'FREQ=WEEKLY;BYDAY=TU,TH',
}
const fields = { title: 'Бассейн', description: '', calendar: 'personal' }
const later = { ...fields, start: '2026-12-03T18:00', end: '2026-12-03T19:00' }

describe('scopedSave', () => {
  test('the repeat of a day keeps the hours of its series', () => {
    expect(repeatOn(gym, '2026-12-03')).toEqual({ start: '2026-12-03T08:30', end: '2026-12-03T10:30' })
  })

  test('this one leaves its series with fields of its own', () => {
    expect(scopedSave(gym, '2026-12-03', later, 'this')).toEqual({
      type: 'event.detach',
      uid: 'gym',
      day: '2026-12-03',
      start: later.start,
      end: later.end,
      fields,
    })
  })

  test('this and the following ones start a series on that repeat', () => {
    const rrule = 'FREQ=WEEKLY;BYDAY=TH'
    expect(scopedSave(gym, '2026-12-03', { ...later, rrule }, 'following')).toEqual({
      type: 'event.following',
      uid: 'gym',
      day: '2026-12-03',
      patch: { ...later, rrule },
    })
  })

  test('all of them shift the series by as much as the repeat moved', () => {
    expect(scopedSave(gym, '2026-12-03', later, 'all')).toEqual({
      type: 'event.patch',
      uid: 'gym',
      patch: { ...fields, start: '2026-11-24T18:00', end: '2026-11-24T19:00' },
    })
  })
})
