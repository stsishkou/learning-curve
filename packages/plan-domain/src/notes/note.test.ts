import { expect, test } from 'vitest'

import { NOTE_MAX_LENGTH, noteKeyOf, notesByKey, parseNotes, type SessionNote } from './note'
import { session } from './testing'

const note: SessionNote = {
  key: 'a',
  markdown: '## Done\n\n- x\n',
  created: '2026-12-09T15:00:00.000Z',
  updated: '2026-12-09T15:10:00.000Z',
  revision: 2,
}

test('a sitting’s note is its session’s: the key is the root’s uid', () => {
  expect(noteKeyOf(session('a', 'Tools (2/3)', '2026-12-09T18:00'))).toBe('a')
  expect(noteKeyOf(session('b', 'Tools (2/3)', '2026-12-10T18:00', { from: 'a' }))).toBe('a')
})

test('the stored file reads back, and entries that cannot be read are dropped', () => {
  expect(parseNotes({ version: 1, notes: [note] })).toEqual([note])
  expect(
    parseNotes({
      version: 1,
      notes: [note, { ...note, key: '' }, { ...note, revision: 0 }, { ...note, markdown: 3 }, 'junk'],
    }),
  ).toEqual([note])
  expect(parseNotes(null)).toEqual([])
  expect(parseNotes({ notes: 'x' })).toEqual([])
})

test('a note longer than the limit is cut to it when read', () => {
  const [long] = parseNotes({ version: 1, notes: [{ ...note, markdown: 'x'.repeat(NOTE_MAX_LENGTH + 5) }] })
  expect(long?.markdown.length).toBe(NOTE_MAX_LENGTH)
})

test('notes by key keep one note per key, the latest revision', () => {
  const byKey = notesByKey([note, { ...note, revision: 5, markdown: 'new' }])
  expect(byKey.get('a')?.markdown).toBe('new')
})
