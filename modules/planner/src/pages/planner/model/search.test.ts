import { expect, test } from 'vitest'

import { parsePlannerSearch } from './search'

test('a sign-in comes back with a code the planner knows, never with words of the link', () => {
  for (const signin of ['connected', 'failed', 'denied', 'one-directory', 'secret-id', 'secret-expired']) {
    expect(parsePlannerSearch({ link: 'outlook', signin }).signin).toBe(signin)
  }
  expect(parsePlannerSearch({ link: 'outlook', signin: 'Call +1 555 0100 to finish' }).signin).toBeUndefined()
})

test('a sign-in comes back to a connection, the first of an app or another', () => {
  expect(parsePlannerSearch({ link: 'outlook-0a1b2c3d' }).link).toBe('outlook-0a1b2c3d')
  expect(parsePlannerSearch({ link: 'google' }).link).toBe('google')
  expect(parsePlannerSearch({ link: 'feed' }).link).toBeUndefined()
  expect(parsePlannerSearch({ link: 'outlook-<b>' }).link).toBeUndefined()
})
