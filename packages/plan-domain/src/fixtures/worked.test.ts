import { expect, test } from 'vitest'

import { weekHours } from '../insights/forecast'
import { fixtureWorked, fixtureWorkedNow } from './index'

test('the worked fixture gives a forecast the share of the budget its four weeks were worked at', () => {
  expect(weekHours(fixtureWorked(0.6), fixtureWorkedNow)).toMatchObject({ basis: 'worked', weeks: 4, share: 0.6 })
  expect(weekHours(fixtureWorked(1), fixtureWorkedNow)).toMatchObject({ basis: 'worked', weeks: 4, share: 1 })
})
