import { expect, test } from 'vitest'

import { afterFinish, connectedKeys, moduleOf, sessionOfKey } from './connected'
import { planOf, session } from './testing'

const plan = planOf([
  session('intro', 'Intro', '2026-12-07T18:00'),
  session('t1', 'Tools (1/3)', '2026-12-08T18:00'),
  session('t2', 'Tools (2/3)', '2026-12-09T18:00'),
  session('t2b', 'Tools (2/3)', '2026-12-10T18:00', { from: 't2' }),
  session('t3', 'Tools (3/3)', '2026-12-11T18:00'),
  session('r1', 'Повтор: Tools (1/3)', '2026-12-12T10:00', { kind: 'review' }),
  session('other', 'Tools (1/2)', '2026-12-08T10:00', { calendar: 'd' }),
  session('gym', 'Gym', '2026-12-08T07:00', { kind: 'personal' }),
])

test('a review is about the module it names', () => {
  expect(moduleOf(session('r', 'Повтор: Tools (2/3)', '2026-12-12T10:00', { kind: 'review' }))).toBe('Tools')
  expect(moduleOf(session('r', 'HF — Повтор: Tools (1/3)', '2026-12-12T10:00', { kind: 'review' }))).toBe('HF — Tools')
  expect(moduleOf(session('t', 'Tools (2/3)', '2026-12-09T18:00'))).toBe('Tools')
})

test('a part is connected to the parts of its module, its sittings as one, and to its reviews', () => {
  expect(connectedKeys(plan, 't2b')).toEqual(['t1', 't2', 't3', 'r1'])
  expect(connectedKeys(plan, 'r1')).toEqual(['t1', 't2', 't3', 'r1'])
})

test('a lone session is connected to itself, and what is no session to nothing', () => {
  expect(connectedKeys(plan, 'intro')).toEqual(['intro'])
  expect(connectedKeys(plan, 'gym')).toEqual([])
  expect(connectedKeys(plan, 'missing')).toEqual([])
})

test('a key names its root, or its earliest sitting once the root is gone', () => {
  expect(sessionOfKey(plan, 't2')?.uid).toBe('t2')
  const rootless = planOf(plan.events.filter((e) => e.uid !== 't2'))
  expect(sessionOfKey(rootless, 't2')?.uid).toBe('t2b')
  expect(sessionOfKey(plan, 'nothing')).toBeNull()
})

test('Finish asks where to start next in the middle of a module, and for its key notes at its last part', () => {
  expect(afterFinish(plan, 't1')).toBe('next')
  expect(afterFinish(plan, 't2b')).toBe('next')
  // The reviews after the last part are not parts of the module.
  expect(afterFinish(plan, 't3')).toBe('key')
  expect(afterFinish(plan, 'r1')).toBe('key')
  expect(afterFinish(plan, 'intro')).toBe('key')
  expect(afterFinish(plan, 'gym')).toBeNull()
})
