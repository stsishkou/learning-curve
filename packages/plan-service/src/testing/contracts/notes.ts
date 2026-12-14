import { parseUserId, type UserId } from '@lc/plan-domain'
import type { NoteVersion, SessionNote } from '@lc/plan-domain/notes'
import { describe, expect, test } from 'vitest'

import type { NotesStore } from '../../ports'

const stranger = parseUserId('stranger')
const first: SessionNote = {
  key: 'a@learning-curve',
  markdown: '## Done\n\n- 18:42 read\n',
  created: '2026-12-09T15:42:00.000Z',
  updated: '2026-12-09T15:42:00.000Z',
  revision: 1,
}

const version: NoteVersion = { ...first, kept: '2026-12-09T16:00:00.000Z' }

/**
 * The promises every `NotesStore` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fresh, empty, writable store and the `owner` the suite writes for.
 */
export function describeNotesStore(name: string, make: () => Promise<{ store: NotesStore; owner: UserId }>): void {
  describe(name, () => {
    test('there are no notes at first', async () => {
      const { store, owner } = await make()
      expect(await store.read(owner)).toEqual([])
    })

    test('a note written as new reads back, and a newer revision replaces it', async () => {
      const { store, owner } = await make()
      expect(await store.write(owner, first, 0)).toEqual({ ok: true, value: undefined })
      const second = { ...first, markdown: 'changed', revision: 2 }
      expect(await store.write(owner, second, 1)).toEqual({ ok: true, value: undefined })
      expect(await store.read(owner)).toEqual([second])
    })

    test('a write or a removal at another revision changes nothing', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      expect(await store.write(owner, { ...first, revision: 2 }, 0)).toEqual({ ok: false, error: 'conflict' })
      expect(await store.remove(owner, first.key, 7)).toEqual({ ok: false, error: 'conflict' })
      expect(await store.read(owner)).toEqual([first])
    })

    test('a note taken away is gone', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      await store.write(owner, { ...first, key: 'b' }, 0)
      expect(await store.remove(owner, first.key, 1)).toEqual({ ok: true, value: undefined })
      const left = await store.read(owner)
      expect(left.map((n) => n.key)).toEqual(['b'])
    })

    test('notes read are the reader’s own', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      const [read] = await store.read(owner)
      if (read) read.markdown = 'scribbled'
      const again = await store.read(owner)
      expect(again[0]?.markdown).toBe(first.markdown)
    })

    test('another owner has no notes', async () => {
      const { store, owner } = await make()
      await store.write(owner, first, 0)
      expect(await store.read(stranger)).toEqual([])
    })

    test('there are no versions at first, and a change of them sees what is stored and reads back', async () => {
      const { store, owner } = await make()
      expect(await store.versions(owner)).toEqual([])
      await store.changeVersions(owner, (stored) => [...stored, version])
      const seen: NoteVersion[][] = []
      await store.changeVersions(owner, (stored) => {
        seen.push(stored)
        return [...stored, { ...version, kept: '2026-12-09T17:00:00.000Z', cleared: true }]
      })
      expect(seen).toEqual([[version]])
      expect(await store.versions(owner)).toEqual([
        version,
        { ...version, kept: '2026-12-09T17:00:00.000Z', cleared: true },
      ])
    })

    test('a change that answers null leaves the versions as they are', async () => {
      const { store, owner } = await make()
      await store.changeVersions(owner, () => [version])
      await store.changeVersions(owner, () => null)
      expect(await store.versions(owner)).toEqual([version])
    })

    test('versions read are the reader’s own, and another owner has none', async () => {
      const { store, owner } = await make()
      await store.changeVersions(owner, () => [version])
      const [read] = await store.versions(owner)
      if (read) read.markdown = 'scribbled'
      const [again] = await store.versions(owner)
      expect(again?.markdown).toBe(version.markdown)
      expect(await store.versions(stranger)).toEqual([])
    })
  })
}
