import { describe, expect, test } from 'vitest'

import type { SessionNote } from './note'
import {
  VERSION_DAYS,
  VERSION_GAP_MS,
  VERSIONS_MAX_TEXT,
  VERSIONS_PER_NOTE,
  deletedNotes,
  keepVersion,
  lastRevision,
  linesGone,
  parseNoteVersions,
  versionsOf,
  type NoteVersion,
} from './versions'

const T0 = Date.parse('2026-12-14T10:00:00.000Z')
const MINUTE = 60_000
const DAY = 86_400_000
const iso = (t: number) => new Date(t).toISOString()

const note = (markdown: string, revision = 1, key = 'a'): SessionNote => ({
  key,
  markdown,
  created: '2026-12-01T09:00:00.000Z',
  updated: iso(T0 - MINUTE),
  revision,
})

describe('a version a save keeps', () => {
  test('a save keeps the text it replaces when the newest version is 5 minutes old, or there is none', () => {
    const first = keepVersion([], note('one'), T0, 'save')
    expect(first).toEqual([{ ...note('one'), kept: iso(T0) }])
    const later = keepVersion(first, note('two', 2), T0 + VERSION_GAP_MS, 'save')
    expect(versionsOf(later, 'a', T0 + VERSION_GAP_MS).map((v) => v.markdown)).toEqual(['two', 'one'])
  })

  test('a save within 5 minutes of the newest version keeps nothing; another note keeps its own', () => {
    const first = keepVersion([], note('one'), T0, 'save')
    expect(keepVersion(first, note('two', 2), T0 + VERSION_GAP_MS - 1, 'save')).toEqual(first)
    const other = keepVersion(first, note('b text', 1, 'b'), T0 + MINUTE, 'save')
    expect(versionsOf(other, 'b', T0 + MINUTE).map((v) => v.markdown)).toEqual(['b text'])
  })

  test('a restore, an import that replaces and a clear keep the text they replace however recent the newest', () => {
    const first = keepVersion([], note('one'), T0, 'save')
    const forced = keepVersion(first, note('two', 2), T0 + MINUTE, 'force')
    const cleared = keepVersion(forced, note('three', 3), T0 + 2 * MINUTE, 'clear')
    const kept = versionsOf(cleared, 'a', T0 + 2 * MINUTE)
    expect(kept.map((v) => [v.markdown, v.cleared ?? false])).toEqual([
      ['three', true],
      ['two', false],
      ['one', false],
    ])
  })

  test('a revision of a note is kept once at most', () => {
    const first = keepVersion([], note('one'), T0, 'force')
    expect(keepVersion(first, note('one'), T0 + MINUTE, 'force')).toEqual(first)
  })

  test('blank text is never a version', () => {
    expect(keepVersion([], note('  \n'), T0, 'force')).toEqual([])
  })
})

describe('how long and how many', () => {
  test('a version is dropped 30 days after it was kept, and never shown after', () => {
    const old = keepVersion([], note('old'), T0, 'save')
    const end = T0 + VERSION_DAYS * DAY
    expect(versionsOf(old, 'a', end - 1)).toHaveLength(1)
    expect(versionsOf(old, 'a', end)).toEqual([])
    expect(keepVersion(old, note('new', 2), end, 'save').map((v) => v.markdown)).toEqual(['new'])
  })

  test('at most 60 versions of a note are kept, the oldest going first', () => {
    let versions: NoteVersion[] = []
    for (let i = 0; i <= VERSIONS_PER_NOTE; i += 1) {
      versions = keepVersion(versions, note(`v${i}`, i + 1), T0 + i * VERSION_GAP_MS, 'save')
    }
    const kept = versionsOf(versions, 'a', T0 + VERSIONS_PER_NOTE * VERSION_GAP_MS)
    expect(kept).toHaveLength(VERSIONS_PER_NOTE)
    expect(kept.at(-1)?.markdown).toBe('v1')
    expect(kept[0]?.markdown).toBe(`v${VERSIONS_PER_NOTE}`)
  })

  test('versions hold at most 2 MiB of text in all, the oldest going first', () => {
    const big = 'x'.repeat(60_000)
    let versions: NoteVersion[] = []
    const count = Math.ceil(VERSIONS_MAX_TEXT / big.length) + 2
    for (let i = 0; i < count; i += 1) {
      versions = keepVersion(versions, note(big, 1, `k${i}`), T0 + i * MINUTE, 'save')
    }
    const total = versions.reduce((sum, v) => sum + v.markdown.length, 0)
    expect(total).toBeLessThanOrEqual(VERSIONS_MAX_TEXT)
    expect(versions.some((v) => v.key === 'k0')).toBe(false)
    expect(versions.some((v) => v.key === `k${count - 1}`)).toBe(true)
  })
})

describe('the bin', () => {
  test('a cleared note is deleted for 30 days, with the days left, until it is written again', () => {
    const cleared = keepVersion([], note('gone', 4), T0, 'clear')
    const [deleted] = deletedNotes(cleared, [], T0 + DAY)
    expect(deleted?.version.markdown).toBe('gone')
    expect(deleted?.daysLeft).toBe(VERSION_DAYS - 1)
    expect(deletedNotes(cleared, [], T0 + VERSION_DAYS * DAY - 1)[0]?.daysLeft).toBe(1)
    expect(deletedNotes(cleared, [], T0 + VERSION_DAYS * DAY)).toEqual([])
    expect(deletedNotes(cleared, [note('again', 5)], T0 + DAY)).toEqual([])
  })

  test('a note whose newest version was kept by a save is not deleted', () => {
    expect(deletedNotes(keepVersion([], note('one'), T0, 'save'), [], T0)).toEqual([])
  })

  test('a note written again after a clear goes on from its last revision', () => {
    const cleared = keepVersion([], note('gone', 4), T0, 'clear')
    expect(lastRevision(cleared, 'a')).toBe(4)
    expect(lastRevision(cleared, 'b')).toBe(0)
  })
})

test('the lines of a version the note no longer has are counted, each as often as it is missing', () => {
  expect(linesGone('## Done\n\n- a\n- b\n- b\n', '## Done\n\n- b\n- c\n')).toBe(2)
  expect(linesGone('same', 'same\n')).toBe(0)
})

test('the stored versions read back, and entries that cannot be read are dropped', () => {
  const version: NoteVersion = { ...note('one'), kept: iso(T0) }
  const cleared: NoteVersion = { ...note('two', 2), kept: iso(T0 + MINUTE), cleared: true }
  expect(parseNoteVersions({ version: 1, versions: [version, cleared, { key: 3 }, null] })).toEqual([version, cleared])
  expect(parseNoteVersions('nothing')).toEqual([])
})
