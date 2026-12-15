// The parsers and the fixtures describe what a client sends and reads; the Swift client decodes the same fixtures.
import { expect, test } from 'vitest'

import appends from './fixtures/appends.json'
import empty from './fixtures/session-empty.json'
import written from './fixtures/session.json'
import { NOTE_MAX_LENGTH } from './note'
import {
  parseIncomingFiles,
  parseNoteAppend,
  parseNoteKey,
  parseNoteRestore,
  parseNoteSave,
  parseNotesImport,
  parseSessionNoteView,
} from './protocol'

test('a save names the note, its text and the revision it read', () => {
  expect(parseNoteSave({ key: 'a', markdown: 'x', revision: 0 })).toEqual({ key: 'a', markdown: 'x', revision: 0 })
  expect(() => parseNoteSave({ key: '', markdown: 'x', revision: 0 })).toThrow('key')
  expect(() => parseNoteSave({ key: 'a', markdown: 3, revision: 0 })).toThrow('markdown')
  expect(() => parseNoteSave({ key: 'a', markdown: 'x', revision: -1 })).toThrow('revision')
  expect(() => parseNoteSave({ key: 'a', markdown: 'x', revision: 1.5 })).toThrow('revision')
  expect(() => parseNoteSave('a')).toThrow('object')
})

test('every append a client may send reads', () => {
  expect(appends.map((raw) => parseNoteAppend(raw))).toEqual([
    { uid: 'hf-tools-2@learning-curve', section: 'done', text: 'ran the notebook' },
    {
      uid: 'hf-tools-2@learning-curve',
      section: 'resources',
      text: 'https://huggingface.co/docs/transformers/main_classes/trainer',
      title: 'Trainer',
      locale: 'en',
    },
    { uid: 'hf-tools-2@learning-curve', section: 'next', text: 'start at §4', locale: 'ru' },
  ])
})

test('an append names a session, a known section and some text', () => {
  const good = { uid: 'a', section: 'done', text: 'x' }
  expect(() => parseNoteAppend({ ...good, uid: '' })).toThrow('uid')
  expect(() => parseNoteAppend({ ...good, section: 'later' })).toThrow('section')
  expect(() => parseNoteAppend({ ...good, text: '' })).toThrow('text')
  expect(() => parseNoteAppend({ ...good, text: 'x'.repeat(NOTE_MAX_LENGTH + 1) })).toThrow('text')
  expect(() => parseNoteAppend({ ...good, locale: 'de' })).toThrow('locale')
  expect(() => parseNoteAppend({ ...good, title: 3 })).toThrow('title')
  expect(parseNoteAppend({ ...good, title: '  ', locale: undefined })).toEqual(good)
})

test('files for import are names and texts', () => {
  expect(parseIncomingFiles([{ name: 'a.md', text: 'x' }])).toEqual([{ name: 'a.md', text: 'x' }])
  expect(parseIncomingFiles([{ name: 'a.md', text: 'x', action: 'skip' }])).toEqual([
    { name: 'a.md', text: 'x', action: 'skip' },
  ])
  expect(() => parseIncomingFiles([{ name: 'a.md', text: 'x', action: 'merge' }])).toThrow('action')
  expect(() => parseIncomingFiles({ name: 'a.md' })).toThrow('list')
  expect(() => parseIncomingFiles([{ name: 'a.md' }])).toThrow('text')
  expect(() => parseIncomingFiles([{ name: '', text: 'x' }])).toThrow('name')
  expect(() => parseIncomingFiles(Array.from({ length: 2001 }, () => ({ name: 'a', text: '' })))).toThrow('2000')
  expect(parseNotesImport({ files: [] })).toEqual({ files: [], apply: false })
  expect(parseNotesImport({ files: [], apply: true })).toEqual({ files: [], apply: true })
  expect(() => parseNotesImport({ files: [], apply: 'yes' })).toThrow('apply')
})

test('the views of a session’s note a client reads', () => {
  expect(parseSessionNoteView(empty)).toEqual({ key: 'hf-tools-2@learning-curve', title: 'Tools (2/3)', note: null })
  expect(parseSessionNoteView(written)?.note?.markdown).toContain('## Done')
  expect(parseSessionNoteView({ key: 'a' })).toBeNull()
})

test('a restore names the note and the revision of its version', () => {
  expect(parseNoteRestore({ key: 'a', revision: 2 })).toEqual({ key: 'a', revision: 2 })
  expect(() => parseNoteRestore({ key: '', revision: 2 })).toThrow('key')
  expect(() => parseNoteRestore({ key: 'a', revision: 0 })).toThrow('revision')
  expect(parseNoteKey('a')).toBe('a')
  expect(parseNoteKey({ key: 'a' })).toBe('a')
  expect(() => parseNoteKey('')).toThrow('key')
})
