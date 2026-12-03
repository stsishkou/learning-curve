import { expect, test } from 'vitest'

import { fixturePlan, itemAt } from '../fixtures'
import { weeklyHours } from './weekly-hours'

const session = itemAt(fixturePlan.events.filter((e) => e.kind === 'study'))

test('a session counts toward the week of its study day, after midnight on a Monday too', () => {
  const monday = { ...session, start: '2026-12-07T00:30', end: '2026-12-07T01:30' }
  const plain = { ...fixturePlan, events: [monday] }
  expect(weeklyHours(plain)).toEqual({ '2026-12-07': 1 })
  const sundayNights = { ...plain, meta: { ...plain.meta, studyTime: [{ day: 0, from: '22:00', to: '02:00' }] } }
  expect(weeklyHours(sundayNights)).toEqual({ '2026-11-30': 1 })
})
