import { parseUserId, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import { NOTE_MAX_LENGTH } from '@lc/plan-domain/notes'
import { expect, test } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, type Actor } from '../actor'
import { failureMessage, type PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import type { Result } from '../result'
import { createMemoryPorts, type MemoryPortsOptions } from '../testing'
import { createPlanServices } from './create'

/** 2026-12-09 18:42 in Minsk */
const NOW = Date.parse('2026-12-09T15:42:00Z')
const STAMP = '2026-12-09T15:42:00.000Z'

const session = (uid: string, title: string, start: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title,
  start,
  end: start.replace('T18:', 'T19:'),
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

const base: Plan = {
  ...fixtureBase,
  calendars: [{ id: 'c', name: 'Hugging Face: LLM Course', short: 'HF LLM', color: '#2F5BEA', isNew: false }],
  events: [
    session('t1', 'Tools (1/2)', '2026-12-08T18:00'),
    session('t2', 'Tools (2/2)', '2026-12-09T18:00'),
    session('t2b', 'Tools (2/2)', '2026-12-10T18:00', { from: 't2' }),
    session('gym', 'Gym', '2026-12-09T07:00', { kind: 'personal' }),
  ],
}

const value = <T>(result: Result<T, PlanFailure>): T => {
  if (!result.ok) throw new Error(failureMessage(result.error))
  return result.value
}
const failure = <T>(result: Result<T, PlanFailure>): PlanFailure['kind'] | 'ok' =>
  result.ok ? 'ok' : result.error.kind

function setup(options: MemoryPortsOptions = {}, host?: PlanPorts['host']) {
  const memory = createMemoryPorts({ base, now: NOW, ...options })
  const ports: PlanPorts = { ...memory, clock: { now: () => NOW }, ...(host ? { host } : {}) }
  return { ports, notes: createPlanServices(ports).notes }
}

test('the owner starts with no notes and may write', async () => {
  const { notes } = setup()
  expect(value(await notes.list(LOCAL_ACTOR))).toEqual({ notes: [], canWrite: true })
})

test('a new note is stored at revision 1, stamped with the clock', async () => {
  const { notes } = setup()
  const saved = value(await notes.save(LOCAL_ACTOR, 't2', '## Done\n\n- read\n', 0))
  expect(saved).toEqual({ key: 't2', markdown: '## Done\n\n- read\n', created: STAMP, updated: STAMP, revision: 1 })
  expect(value(await notes.list(LOCAL_ACTOR)).notes).toEqual([saved])
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))).toEqual(saved)
})

test('a save over a revision that moved stores nothing and answers conflict', async () => {
  const { notes } = setup()
  await notes.save(LOCAL_ACTOR, 't2', 'first', 0)
  await notes.save(LOCAL_ACTOR, 't2', 'second', 1)
  expect(failure(await notes.save(LOCAL_ACTOR, 't2', 'stale', 1))).toBe('conflict')
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).toBe('second')
})

test('a blank save takes the note away', async () => {
  const { notes } = setup()
  await notes.save(LOCAL_ACTOR, 't2', 'first', 0)
  expect(value(await notes.save(LOCAL_ACTOR, 't2', '  \n', 1))).toBeNull()
  expect(value(await notes.list(LOCAL_ACTOR)).notes).toEqual([])
})

test('a note goes only to a session, and never past its length', async () => {
  const { notes } = setup()
  expect(failure(await notes.save(LOCAL_ACTOR, 'gym', 'x', 0))).toBe('invalid')
  expect(failure(await notes.save(LOCAL_ACTOR, 'nobody', 'x', 0))).toBe('invalid')
  expect(failure(await notes.save(LOCAL_ACTOR, 't2b', 'x', 0))).toBe('invalid')
  expect(failure(await notes.save(LOCAL_ACTOR, 't2', 'x'.repeat(NOTE_MAX_LENGTH + 1), 0))).toBe('invalid')
})

test('a line added to a sitting goes into its session’s note, under its section, with the time', async () => {
  const { notes } = setup()
  const first = value(await notes.append(LOCAL_ACTOR, 't2b', 'done', 'ran the notebook', { locale: 'en' }))
  expect(first).toMatchObject({ key: 't2', markdown: '## Done\n\n- 18:42 ran the notebook\n', revision: 1 })
  const second = value(
    await notes.append(LOCAL_ACTOR, 't2', 'resources', 'https://hf.co/docs', { title: 'Docs', locale: 'en' }),
  )
  expect(second.markdown).toBe('## Done\n\n- 18:42 ran the notebook\n\n## Resources\n\n- [Docs](https://hf.co/docs)\n')
  expect(second.revision).toBe(2)
  expect(value(await notes.session(LOCAL_ACTOR, 't2b'))).toEqual({ key: 't2', title: 'Tools (2/2)', note: second })
})

test('a line for no session, or a blank one, is refused', async () => {
  const { notes } = setup()
  expect(failure(await notes.append(LOCAL_ACTOR, 'nobody', 'done', 'x'))).toBe('not-found')
  expect(failure(await notes.append(LOCAL_ACTOR, 'gym', 'done', 'x'))).toBe('not-found')
  expect(failure(await notes.append(LOCAL_ACTOR, 't2', 'done', '   '))).toBe('invalid')
  expect(failure(await notes.session(LOCAL_ACTOR, 'gym'))).toBe('not-found')
})

test('someone reading a public plan sees no notes and may not write one', async () => {
  const owner = parseUserId('owner')
  const { notes } = setup({ owner }, { writable: () => true, publicPlan: DEFAULT_PLAN })
  const reader: Actor = { kind: 'person', userId: parseUserId('reader') }
  const ownerActor: Actor = { kind: 'person', userId: owner }
  await notes.save(ownerActor, 't2', 'private', 0)
  expect(value(await notes.list(reader))).toEqual({ notes: [], canWrite: false })
  expect(value(await notes.list({ kind: 'anonymous' }))).toEqual({ notes: [], canWrite: false })
  expect(failure(await notes.save(reader, 't2', 'x', 1))).toBe('forbidden')
  expect(failure(await notes.append(reader, 't2', 'done', 'x'))).toBe('forbidden')
  expect(value(await notes.session(reader, 't2')).note).toBeNull()
})

test('the owner on a read-only host reads their notes and cannot change them', async () => {
  const writable = setup()
  await writable.notes.save(LOCAL_ACTOR, 't2', 'kept', 0)
  const { notes } = setup({}, { writable: () => false, publicPlan: null })
  const readOnly = createPlanServices({ ...writable.ports, host: { writable: () => false, publicPlan: null } }).notes
  expect(value(await readOnly.list(LOCAL_ACTOR))).toMatchObject({ canWrite: false, notes: [{ key: 't2' }] })
  expect(failure(await readOnly.save(LOCAL_ACTOR, 't2', 'x', 1))).toBe('forbidden')
  expect(value(await notes.list(LOCAL_ACTOR)).canWrite).toBe(false)
})

test('notes go out as Markdown files and come back by uid', async () => {
  const { notes } = setup()
  await notes.save(LOCAL_ACTOR, 't2', 'before\n', 0)
  const files = value(await notes.exportFiles(LOCAL_ACTOR))
  expect(files.map((f) => f.path)).toEqual(['hf-llm/2026-12-09-1800-tools-2-2.md'])
  const incoming = [
    { name: 'a.md', text: '---\nuid: "t2"\n---\n\nafter\n' },
    { name: 'b.md', text: '---\nuid: "t1"\n---\n\nnew one\n' },
    { name: 'c.md', text: 'nothing' },
  ]
  const preview = value(await notes.previewImport(LOCAL_ACTOR, incoming))
  expect(preview.map((row) => row.status)).toEqual(['changed', 'new', 'unmatched'])
  expect(value(await notes.list(LOCAL_ACTOR)).notes.map((n) => n.markdown)).toEqual(['before\n'])
  value(await notes.applyImport(LOCAL_ACTOR, incoming))
  const after = value(await notes.list(LOCAL_ACTOR)).notes.toSorted((a, b) => a.key.localeCompare(b.key))
  expect(after.map((n) => [n.key, n.markdown, n.revision])).toEqual([
    ['t1', 'new one\n', 1],
    ['t2', 'after\n', 2],
  ])
})
