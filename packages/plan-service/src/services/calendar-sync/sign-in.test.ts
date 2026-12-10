import { expect, test } from 'vitest'

import { ownWords } from './sign-in'

test("the app's own words keep its sentence and drop the ids that only its support can read", () => {
  const microsoft =
    "AADSTS50194: Application 'abc'(Mine) is not configured as a multi-tenant application.\r\n" +
    'Trace ID: 01c6 Correlation ID: a699 Timestamp: 2026-12-10 10:04:09Z'
  expect(ownWords(microsoft)).toBe(
    "AADSTS50194: Application 'abc'(Mine) is not configured as a multi-tenant application.",
  )
  expect(ownWords('  Try again\n later.  ')).toBe('Try again later.')
  expect(ownWords('x'.repeat(1000))).toHaveLength(400)
  expect(ownWords('Trace ID: only')).toBe('')
})
