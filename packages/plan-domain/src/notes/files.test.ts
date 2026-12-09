import { expect, test } from 'vitest'

import { importRows, noteFiles, noteSlug, parseNoteFile } from './files'
import type { SessionNote } from './note'
import { planOf, session } from './testing'

const note = (key: string, markdown: string): SessionNote => ({
  key,
  markdown,
  created: '2026-12-09T15:40:00.000Z',
  updated: '2026-12-11T06:12:00.000Z',
  revision: 3,
})

const plan = {
  ...planOf([
    session('t2', 'Tools (2/3)', '2026-12-09T18:00', { done: true, actual: 50, began: '2026-12-09T18:07' }),
    session('t2b', 'Tools (2/3)', '2026-12-10T18:00', {
      from: 't2',
      done: true,
      actual: 35,
      unfinished: true,
    }),
    session('ru', 'Токенизаторы: BPE', '2026-12-12T09:30'),
  ]),
}
plan.calendars = plan.calendars.map((c) => ({ ...c, labels: ['Hugging Face'] }))

test('a slug keeps letters of any script and drops the rest', () => {
  expect(noteSlug('ADK: tools (2/3)')).toBe('adk-tools-2-3')
  expect(noteSlug('Токенизаторы: BPE')).toBe('токенизаторы-bpe')
  expect(noteSlug('***')).toBe('note')
})

test('a note goes out as Markdown with flat front matter, in its course’s folder', () => {
  const [file] = noteFiles(plan, [note('t2', '## Done\n\n- see https://hf.co/a and <https://hf.co/b>\n')])
  expect(file?.path).toBe('hf-llm/2026-12-09-1800-tools-2-3.md')
  expect(file?.text).toBe(
    [
      '---',
      'uid: "t2"',
      'title: "Tools (2/3)"',
      'course: "Hugging Face: LLM Course"',
      'course_id: "c"',
      'kind: "study"',
      'date: 2026-12-09',
      'start: 2026-12-09T18:00:00',
      'end: 2026-12-10T19:00:00',
      'timezone: "Europe/Minsk"',
      'done: true',
      'actual_minutes: 85',
      'began: 2026-12-09T18:07:00',
      'unfinished: true',
      'tags:',
      '  - "hf-llm"',
      '  - "hugging-face"',
      'links:',
      '  - "https://hf.co/a"',
      '  - "https://hf.co/b"',
      'created: 2026-12-09T15:40:00.000Z',
      'updated: 2026-12-11T06:12:00.000Z',
      '---',
      '',
      '## Done',
      '',
      '- see https://hf.co/a and <https://hf.co/b>',
      '',
    ].join('\n'),
  )
})

test('a session not done leaves out what was not logged', () => {
  const [file] = noteFiles(plan, [note('ru', 'x')])
  expect(file?.path).toBe('hf-llm/2026-12-12-0930-токенизаторы-bpe.md')
  expect(file?.text).toContain('done: false\n')
  expect(file?.text).not.toContain('actual_minutes')
  expect(file?.text).not.toContain('began')
  expect(file?.text).not.toContain('links')
  expect(file?.text.endsWith('---\n\nx\n')).toBe(true)
})

test('a note whose session is gone goes to its own folder, marked removed', () => {
  const [file] = noteFiles(plan, [note('gone@learning-curve', 'kept')])
  expect(file?.path).toBe('_removed/gone-learning-curve.md')
  expect(file?.text).toContain('uid: "gone@learning-curve"\n')
  expect(file?.text).toContain('removed: true\n')
})

test('two notes that would share a path get a number', () => {
  const twin = planOf([session('a', 'Same', '2026-12-09T18:00'), session('b', 'Same', '2026-12-09T18:00')])
  expect(noteFiles(twin, [note('a', 'x'), note('b', 'y')]).map((f) => f.path)).toEqual([
    'hf-llm/2026-12-09-1800-same.md',
    'hf-llm/2026-12-09-1800-same-2.md',
  ])
})

test('a file reads back to its uid, title and body, CRLF and quotes included', () => {
  expect(parseNoteFile("---\r\nuid: \"t2\"\r\ntitle: 'It''s'\r\n---\r\n\r\nbody\r\n")).toEqual({
    uid: 't2',
    title: "It's",
    body: 'body\n',
  })
  expect(parseNoteFile('﻿---\nuid: t2\n---\nbody')).toEqual({ uid: 't2', title: null, body: 'body' })
  expect(parseNoteFile('# No front matter\n')).toEqual({ uid: null, title: null, body: '# No front matter\n' })
  expect(parseNoteFile('---\nuid: ""\n---\n')).toEqual({ uid: null, title: null, body: '' })
})

test('an export reads back as the same notes', () => {
  const notes = [note('t2', '## Done\n\n- a\n'), note('ru', 'x\n')]
  const files = noteFiles(plan, notes).map((f) => ({ name: f.path, text: f.text }))
  expect(importRows(files, plan, notes).map((row) => row.status)).toEqual(['same', 'same'])
})

test('an import says which files are new, changed, the same, or match no session', () => {
  const rows = importRows(
    [
      { name: 'a.md', text: '---\nuid: "t2"\n---\n\nchanged\n' },
      { name: 'b.md', text: '---\nuid: "ru"\n---\n\nfresh\n' },
      { name: 'c.md', text: '---\nuid: "t2b"\n---\n\nsitting\n' },
      { name: 'd.md', text: 'no front matter' },
      { name: 'e.md', text: '---\nuid: "nobody"\ntitle: "Lost"\n---\nx' },
    ],
    plan,
    [note('t2', 'before\n')],
  )
  expect(rows).toEqual([
    { name: 'a.md', key: 't2', title: 'Tools (2/3)', status: 'changed' },
    { name: 'b.md', key: 'ru', title: 'Токенизаторы: BPE', status: 'new' },
    { name: 'c.md', key: 't2', title: 'Tools (2/3)', status: 'changed' },
    { name: 'd.md', key: null, title: 'd.md', status: 'unmatched' },
    { name: 'e.md', key: null, title: 'Lost', status: 'unmatched' },
  ])
})
