import { expect, test } from 'vitest'

import { paceOf, paceValue } from './pace'

test('the pace field holds the pace in steps of 0.05, without float noise', () => {
  expect(paceValue(19 * 0.05)).toBe('0.95')
  expect(paceValue(0.9500000000000001)).toBe('0.95')
  expect(paceValue(1)).toBe('1')
  expect(paceValue(1.333)).toBe('1.35')
  expect(paceValue(1.1)).toBe('1.1')
})

test('a typed pace counts inside ×0.5 to ×3, with a comma or a point', () => {
  expect(paceOf('1,25')).toBe(1.25)
  expect(paceOf('0.4')).toBeNull()
  expect(paceOf('')).toBeNull()
})
