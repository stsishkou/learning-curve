import { expect, test } from 'vitest'

import { isConnectionId, newConnectionId, providerOfConnection } from './provider'

test("a connection id is an app's name, alone or with a suffix", () => {
  for (const id of ['outlook', 'google', 'outlook-abc123', 'google-0z9y8x7w']) expect(isConnectionId(id)).toBe(true)
  for (const id of ['feed', 'outlook-', 'teams', 'Outlook', 'outlook-ABC123', 'outlook-ab', 1, null]) {
    expect(isConnectionId(id)).toBe(false)
  }
  expect(providerOfConnection('outlook-abc123')).toBe('outlook')
  expect(providerOfConnection('google')).toBe('google')
  expect(providerOfConnection('feed')).toBeNull()
})

test('the first connection of an app takes its name, the next ones a suffix', () => {
  const random = (() => {
    const values = ['aaaaaa', 'bbbbbb']
    return () => values.shift() ?? 'zzzzzz'
  })()
  expect(newConnectionId('outlook', [], random)).toBe('outlook')
  expect(newConnectionId('outlook', ['google'], random)).toBe('outlook')
  expect(newConnectionId('outlook', ['outlook', 'outlook-aaaaaa'], random)).toBe('outlook-bbbbbb')
})
