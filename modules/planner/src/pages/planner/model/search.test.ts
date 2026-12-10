import { expect, test } from 'vitest'

import { parsePlannerSearch } from './search'

test('a sign-in comes back with a code the planner knows, never with words of the link', () => {
  for (const signin of ['connected', 'failed', 'denied', 'one-directory', 'secret-id', 'secret-expired']) {
    expect(parsePlannerSearch({ link: 'outlook', signin }).signin).toBe(signin)
  }
  expect(parsePlannerSearch({ link: 'outlook', signin: 'Call +1 555 0100 to finish' }).signin).toBeUndefined()
})
