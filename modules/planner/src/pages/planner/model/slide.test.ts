import { DAY, parseLocal } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { slideTo } from './slide'

const start = parseLocal('2026-12-07T00:00')
const week = { start, days: 7 }

test('a day before the period is back', () => {
  expect(slideTo(week, start - DAY)).toBe('back')
})

test('the day after the last one is forward', () => {
  expect(slideTo(week, start + 7 * DAY)).toBe('forward')
})

test('the first and the last day are on screen', () => {
  expect(slideTo(week, start)).toBeNull()
  expect(slideTo(week, start + 6 * DAY)).toBeNull()
})
