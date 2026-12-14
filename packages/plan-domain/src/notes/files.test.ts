import { expect, test } from 'vitest'

import { importRows, noteFiles, noteSlug, parseNoteFile, withImported, type IncomingFile } from './files'
import { NOTE_MAX_LENGTH, type SessionNote } from './note'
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
    updated: null,
    body: 'body\n',
  })
  expect(parseNoteFile('﻿---\nuid: t2\n---\nbody')).toEqual({ uid: 't2', title: null, updated: null, body: 'body' })
  const bare = { uid: null, title: null, updated: null }
  expect(parseNoteFile('# No front matter\n')).toEqual({ ...bare, body: '# No front matter\n' })
  expect(parseNoteFile('---\nuid: ""\n---\n')).toEqual({ ...bare, body: '' })
  expect(parseNoteFile('---\nuid: t2\nupdated: 2026-12-11T06:12:00.000Z\n---\nx').updated).toBe(
    '2026-12-11T06:12:00.000Z',
  )
})

test('an export reads back as the same notes', () => {
  const notes = [note('t2', '## Done\n\n- a\n'), note('ru', 'x\n')]
  const files = noteFiles(plan, notes).map((f) => ({ name: f.path, text: f.text }))
  expect(importRows(files, plan, notes).map((row) => row.status)).toEqual(['same', 'same'])
})

test('an import says which files are new, changed on one side or both, the same, or match no session', () => {
  const rows = importRows(
    [
      { name: 'c.md', text: '---\nuid: "t2b"\nupdated: 2026-12-11T06:12:00.000Z\n---\n\nsitting\n' },
      { name: 'a.md', text: '---\nuid: "t2"\n---\n\nchanged\n' },
      { name: 'b.md', text: '---\nuid: "ru"\n---\n\nfresh\n' },
      { name: 'd.md', text: 'no front matter' },
      { name: 'e.md', text: '---\nuid: "nobody"\ntitle: "Lost"\n---\nx' },
    ],
    plan,
    [note('t2', 'before\n')],
  )
  const both = { actions: ['add', 'replace', 'skip'] }
  const none = { actions: [], action: 'skip' }
  expect(rows).toEqual([
    { name: 'c.md', key: 't2', title: 'Tools (2/3)', status: 'edited', ...both, action: 'replace' },
    { name: 'a.md', key: 't2', title: 'Tools (2/3)', status: 'diverged', ...both, action: 'add' },
    { name: 'b.md', key: 'ru', title: 'Токенизаторы: BPE', status: 'new', actions: ['add', 'skip'], action: 'add' },
    { name: 'd.md', key: null, title: 'd.md', status: 'unmatched', ...none },
    { name: 'e.md', key: null, title: 'Lost', status: 'unmatched', ...none },
  ])
})

const exported = (updated: string) => ({ name: 'a.md', text: `---\nuid: t2\nupdated: ${updated}\n---\n\nnew\n` })

test('a file replaces its note only when the note’s updated is the one the file carries', () => {
  const stored = [note('t2', 'old\n')]
  expect(importRows([exported('2026-12-11T06:12:00.000Z')], plan, stored)[0]?.action).toBe('replace')
  expect(importRows([exported('2026-12-11T06:12:00Z')], plan, stored)[0]?.action).toBe('replace')
  expect(importRows([exported('2026-12-11T06:13:00.000Z')], plan, stored)[0]?.action).toBe('add')
})

test('an export of an unchanged note with lines deleted replaces it, so the deletion is kept', () => {
  const stored = [note('t2', '## Key\n\n- one\n\n## Next\n\n- two\n')]
  const text = '---\nuid: t2\nupdated: 2026-12-11T06:12:00.000Z\n---\n\n## Key\n\n- one\n'
  expect(importRows([{ name: 'a.md', text }], plan, stored)[0]).toMatchObject({ status: 'edited', action: 'replace' })
  const same = '---\nuid: t2\nupdated: 2026-12-11T06:12:00.000Z\n---\n\n## Key\n\n- one\n\n## Next\n\n- two\n'
  expect(importRows([{ name: 'a.md', text: same }], plan, stored)[0]?.status).toBe('same')
})

test('a file whose text the note already holds changes nothing, so a second import adds nothing', () => {
  const file = { name: 'a.md', text: '---\nuid: t2\n---\n\n- from the file\n' }
  const joined = withImported('## Done\n\n- mine\n', '- from the file\n')
  expect(importRows([file], plan, [note('t2', joined)])[0]?.status).toBe('same')
  expect(importRows([{ ...file, text: '---\nuid: t2\n---\n\n' }], plan, [note('t2', 'x')])[0]?.status).toBe('same')
})

test('the preview decides each file after the files before it, so two files of one text add it once', () => {
  const theirs = { name: 'a.md', text: '---\nuid: t2\n---\n\ntheirs\n' }
  const rows = importRows([theirs, { ...theirs, name: 'b.md' }], plan, [note('t2', 'mine\n')])
  expect(rows.map((r) => r.status)).toEqual(['diverged', 'same'])
  const fresh = { name: 'c.md', text: '---\nuid: ru\n---\n\nfresh\n' }
  expect(importRows([fresh, { ...fresh, name: 'd.md' }], plan, []).map((r) => r.status)).toEqual(['new', 'same'])
})

test('a file added to a note goes after its text under a divider', () => {
  expect(withImported('## Done\n\n- mine\n\n', '\n- theirs\n')).toBe('## Done\n\n- mine\n\n---\n\n- theirs\n')
})

test('add is not offered when the joined note would pass the limit, and a changed file then skips', () => {
  const long = note('t2', 'x'.repeat(NOTE_MAX_LENGTH - 5))
  const [row] = importRows([{ name: 'a.md', text: '---\nuid: t2\n---\n\nmore text\n' }], plan, [long])
  expect(row).toMatchObject({ status: 'diverged', actions: ['replace', 'skip'], action: 'skip' })
})

test('a file longer than a note can hold says so, since what it writes is cut at the limit', () => {
  const long = { name: 'a.md', text: `---\nuid: ru\n---\n\n${'x'.repeat(NOTE_MAX_LENGTH + 1)}\n` }
  expect(importRows([long], plan, [])[0]).toMatchObject({ status: 'new', long: true })
  expect(importRows([{ name: 'b.md', text: '---\nuid: ru\n---\n\nshort\n' }], plan, [])[0]).not.toHaveProperty('long')
})

test('the choice that comes with a file wins when its row offers it', () => {
  const text = '---\nuid: t2\nupdated: 2026-12-11T06:12:00.000Z\n---\n\nnew\n'
  const stored = [note('t2', 'old\n')]
  expect(importRows([{ name: 'a.md', text, action: 'skip' }], plan, stored)[0]?.action).toBe('skip')
  expect(importRows([{ name: 'a.md', text, action: 'add' }], plan, stored)[0]?.action).toBe('add')
  const stray: IncomingFile = { name: 'b.md', text: '---\nuid: nobody\n---\nx', action: 'replace' }
  expect(importRows([stray], plan, stored)[0]?.action).toBe('skip')
})
