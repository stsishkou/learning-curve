import { expect, test } from 'vitest'

import { weekShare } from '../insights/forecast'
import { fixtureWorked, fixtureWorkedNow } from './index'

test('the worked fixture gives a forecast the share of their work its four weeks did', () => {
  expect(weekShare(fixtureWorked(0.6), fixtureWorkedNow)).toMatchObject({ basis: 'worked', weeks: 4, share: 0.6 })
  expect(weekShare(fixtureWorked(1), fixtureWorkedNow)).toMatchObject({ basis: 'worked', weeks: 4, share: 1 })
  expect(weekShare(fixtureWorked([1, 0, 0, 0]), fixtureWorkedNow)).toMatchObject({ weeks: 4, share: 0.25 })
})
