import type { SessionNote } from '@lc/plan-domain/notes'
import { expect, test } from 'vitest'

import { mergeNotes } from './merge'

const note = (key: string, revision: number, markdown = `r${revision}`): SessionNote => ({
  key,
  markdown,
  created: '2026-12-09T15:00:00.000Z',
  updated: '2026-12-09T15:00:00.000Z',
  revision,
})

test('a note the page wrote shows until the host reads one as new or newer', () => {
  const merged = mergeNotes(
    [note('a', 1), note('b', 4)],
    new Map([
      ['a', note('a', 2)],
      ['b', note('b', 3)],
    ]),
  )
  expect(merged.get('a')?.revision).toBe(2)
  expect(merged.get('b')?.revision).toBe(4)
})

test('a note the page took away stays away, unless the host has a later one', () => {
  expect(mergeNotes([note('a', 2)], new Map([['a', { removed: 2 }]])).has('a')).toBe(false)
  expect(mergeNotes([note('a', 3)], new Map([['a', { removed: 2 }]])).get('a')?.revision).toBe(3)
})

test('a note the page wrote that the host does not have yet shows', () => {
  expect(mergeNotes([], new Map([['c', note('c', 1)]])).get('c')?.markdown).toBe('r1')
})
