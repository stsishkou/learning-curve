import { parseLocal, parseUserId, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureBase } from '@lc/plan-domain/fixtures'
import { NOTE_MAX_LENGTH, type IncomingFile } from '@lc/plan-domain/notes'
import { expect, test } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, type Actor } from '../actor'
import { failureMessage, type PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, type Result } from '../result'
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
  await notes.save(ownerActor, 't2', '', 1)
  expect(value(await notes.versions(reader, 't2'))).toEqual([])
  expect(value(await notes.deleted(reader))).toEqual([])
  expect(value(await notes.deleted(ownerActor))).toHaveLength(1)
  expect(failure(await notes.restore(reader, 't2', 1))).toBe('forbidden')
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
  expect(preview.map((row) => row.status)).toEqual(['diverged', 'new', 'unmatched'])
  expect(value(await notes.list(LOCAL_ACTOR)).notes.map((n) => n.markdown)).toEqual(['before\n'])
  value(await notes.applyImport(LOCAL_ACTOR, incoming))
  const after = value(await notes.list(LOCAL_ACTOR)).notes.toSorted((a, b) => a.key.localeCompare(b.key))
  expect(after.map((n) => [n.key, n.markdown, n.revision])).toEqual([
    ['t1', 'new one\n', 1],
    ['t2', 'before\n\n---\n\nafter\n', 2],
  ])
})

/** Services over a clock that `wait` moves on. */
function timed() {
  let at = NOW
  const memory = createMemoryPorts({ base, now: NOW })
  const ports: PlanPorts = { ...memory, clock: { now: () => at } }
  return {
    notes: createPlanServices(ports).notes,
    wait: (ms: number) => {
      at += ms
    },
  }
}
const MINUTE = 60_000
const texts = (versions: readonly { markdown: string }[]) => versions.map((v) => v.markdown)

test('a save keeps the text it replaces as a version, at most every 5 minutes', async () => {
  const { notes, wait } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'one', 0)
  await notes.save(LOCAL_ACTOR, 't2', 'two', 1)
  wait(MINUTE)
  await notes.save(LOCAL_ACTOR, 't2', 'three', 2)
  wait(5 * MINUTE)
  await notes.append(LOCAL_ACTOR, 't2b', 'done', 'four')
  expect(texts(value(await notes.versions(LOCAL_ACTOR, 't2')))).toEqual(['three', 'one'])
})

test('a blank save puts the note in Deleted notes for 30 days, and a note written again goes on from it', async () => {
  const { notes, wait } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'one', 0)
  await notes.save(LOCAL_ACTOR, 't2', 'two', 1)
  await notes.save(LOCAL_ACTOR, 't2', '', 2)
  wait(MINUTE)
  const [deleted] = value(await notes.deleted(LOCAL_ACTOR))
  expect(deleted).toMatchObject({ version: { key: 't2', markdown: 'two', cleared: true, revision: 2 }, daysLeft: 30 })
  const again = value(await notes.save(LOCAL_ACTOR, 't2', 'fresh', 0))
  expect(again?.revision).toBe(3)
  expect(value(await notes.deleted(LOCAL_ACTOR))).toEqual([])
  expect(texts(value(await notes.versions(LOCAL_ACTOR, 't2')))).toEqual(['two', 'one'])
})

test('a restore makes a version the note, and keeps what it replaced, so another restore undoes it', async () => {
  const { notes, wait } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'one', 0)
  await notes.save(LOCAL_ACTOR, 't2', 'two', 1)
  const [one] = value(await notes.versions(LOCAL_ACTOR, 't2'))
  if (!one) throw new Error('No version of one')
  wait(MINUTE)
  const restored = value(await notes.restore(LOCAL_ACTOR, 't2', one.revision))
  expect(restored).toMatchObject({ markdown: 'one', revision: 3, created: STAMP })
  const [two] = value(await notes.versions(LOCAL_ACTOR, 't2'))
  expect(two?.markdown).toBe('two')
  if (!two) throw new Error('No version of two')
  expect(value(await notes.restore(LOCAL_ACTOR, 't2', two.revision)).markdown).toBe('two')
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.revision).toBe(4)
})

test('a deleted note restores from its cleared version and leaves Deleted notes', async () => {
  const { notes } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'kept', 0)
  await notes.save(LOCAL_ACTOR, 't2', '', 1)
  const [deleted] = value(await notes.deleted(LOCAL_ACTOR))
  if (!deleted) throw new Error('Nothing deleted')
  const back = value(await notes.restore(LOCAL_ACTOR, 't2', deleted.version.revision))
  expect(back).toMatchObject({ markdown: 'kept', revision: 2 })
  expect(value(await notes.deleted(LOCAL_ACTOR))).toEqual([])
})

test('a restore of a version that is not there is not found, and a read-only host may not restore', async () => {
  const { notes } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'one', 0)
  expect(failure(await notes.restore(LOCAL_ACTOR, 't2', 99))).toBe('not-found')
  const readOnly = setup({}, { writable: () => false, publicPlan: null }).notes
  expect(failure(await readOnly.restore(LOCAL_ACTOR, 't2', 1))).toBe('forbidden')
})

test('each file of an import is decided against the note as the files before it left it', async () => {
  const { notes } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'mine\n', 0)
  const theirs = { name: 'a.md', text: '---\nuid: t2\n---\n\ntheirs\n' }
  const rows = value(await notes.applyImport(LOCAL_ACTOR, [theirs, { ...theirs, name: 'b.md' }]))
  expect(rows.map((r) => r.status)).toEqual(['diverged', 'same'])
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).toBe('mine\n\n---\n\ntheirs\n')
})

test('a file whose note moved while it was written is marked failed, and the files after it are still written', async () => {
  const memory = createMemoryPorts({ base, now: NOW })
  const store = memory.notes
  const notes = createPlanServices({
    ...memory,
    clock: { now: () => NOW },
    notes: {
      ...store,
      write: (owner, note, expected) =>
        note.key === 't1' ? Promise.resolve(fail('conflict')) : store.write(owner, note, expected),
    },
  }).notes
  const files = [
    { name: 'a.md', text: '---\nuid: t1\n---\n\nmine\n' },
    { name: 'b.md', text: '---\nuid: t2\n---\n\nfresh\n' },
  ]
  const rows = value(await notes.applyImport(LOCAL_ACTOR, files))
  expect(rows.map((r) => [r.name, r.failed ?? false])).toEqual([
    ['a.md', true],
    ['b.md', false],
  ])
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).toBe('fresh\n')
})

test('an import replaces only a note unchanged since its export, keeping what it replaced; else it adds', async () => {
  const { notes, wait } = timed()
  await notes.save(LOCAL_ACTOR, 't2', 'before\n', 0)
  const [file] = value(await notes.exportFiles(LOCAL_ACTOR))
  if (!file) throw new Error('No file')
  const edited = { name: 'a.md', text: file.text.replace('before', 'edited outside') }
  expect(value(await notes.previewImport(LOCAL_ACTOR, [edited]))[0]).toMatchObject({
    status: 'edited',
    action: 'replace',
  })
  wait(MINUTE)
  await notes.applyImport(LOCAL_ACTOR, [edited])
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).toBe('edited outside\n')
  expect(texts(value(await notes.versions(LOCAL_ACTOR, 't2')))).toEqual(['before\n'])
  const rows = value(await notes.applyImport(LOCAL_ACTOR, [{ ...edited, text: file.text.replace('before', 'other') }]))
  expect(rows[0]).toMatchObject({ status: 'diverged', action: 'add' })
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).toBe('edited outside\n\n---\n\nother\n')
  const again = value(await notes.applyImport(LOCAL_ACTOR, [{ ...edited, text: file.text.replace('before', 'other') }]))
  expect(again[0]?.status).toBe('same')
  const skipped: IncomingFile = { name: 'b.md', text: '---\nuid: t2\n---\n\nnot this\n', action: 'skip' }
  await notes.applyImport(LOCAL_ACTOR, [skipped])
  expect(value(await notes.get(LOCAL_ACTOR, 't2'))?.markdown).not.toContain('not this')
})

test('a question answered in a session is kept with its note, without a new revision, and goes when the question does', async () => {
  const { notes } = setup()
  const text = '## Questions\n\n- Why one tool?\n  It is picked by description.\n'
  value(await notes.save(LOCAL_ACTOR, 't1', text, 0))
  const asked = { uid: 't2', key: 't1', question: 'Why  one tool?', verdict: 'got' } as const
  const marked = value(await notes.recall(LOCAL_ACTOR, asked))
  expect(marked).toMatchObject({ revision: 1, updated: STAMP, recall: { 'Why one tool?': { verdict: 'got' } } })
  expect(failure(await notes.recall(LOCAL_ACTOR, { ...asked, question: 'Another?' }))).toBe('not-found')
  const edited = value(await notes.save(LOCAL_ACTOR, 't1', `${text}- Next?\n`, 1))
  expect(edited?.recall).toHaveProperty(['Why one tool?'])
  expect(value(await notes.save(LOCAL_ACTOR, 't1', '## Questions\n\n- Different?\n', 2))?.recall).toBeUndefined()
})

test('a brief brings the module’s last note and three questions, and the answer to its debrief lands in the note', async () => {
  const events = [
    session('intro', 'Intro', '2026-12-08T19:00'),
    session('t1', 'Tools (1/3)', '2026-12-08T18:00'),
    session('t2', 'Tools (2/3)', '2026-12-09T18:00', {
      description: 'Module: https://learn.example/tools\nDone: call a tool',
    }),
    session('t3', 'Tools (3/3)', '2026-12-10T18:00'),
  ]
  const later = Date.parse('2026-12-08T20:00:00Z')
  const memory = createMemoryPorts({ base: { ...base, events }, now: later })
  const ports: PlanPorts = { ...memory, clock: { now: () => later } }
  const { notes } = createPlanServices(ports)
  const questions = ['One?', 'Two?', 'Three?', 'Four?'].map((q) => `- ${q}`).join('\n')
  value(await notes.save(LOCAL_ACTOR, 'intro', '## Next\n\n- the older, newer one\n', 0))
  value(await notes.save(LOCAL_ACTOR, 't1', `## Next\n\n- start at §4\n\n## Questions\n\n${questions}\n`, 0))

  const brief = value(await notes.brief(LOCAL_ACTOR, parseLocal('2026-12-09T08:00'), 't2'))
  expect(brief?.prep.brief).toMatchObject({ moduleUrl: 'https://learn.example/tools', goal: 'call a tool' })
  expect(brief?.prep.last).toMatchObject({ key: 't1', text: '- start at §4' })
  expect(brief?.prep.questions.map((q) => q.text)).toEqual(['One?', 'Two?', 'Three?'])
  expect(brief?.debrief).toEqual({ kind: 'hardest', section: 'next' })
  // Without a session named, the next open one from `now` is briefed.
  expect(value(await notes.brief(LOCAL_ACTOR, parseLocal('2026-12-09T08:00')))?.session.uid).toBe('t2')

  // A session with nothing before it has a brief of its own text alone, and asks for the idea of its first part.
  const first = value(await notes.brief(LOCAL_ACTOR, parseLocal('2026-12-08T08:00'), 't1'))
  expect(first?.prep).toMatchObject({ last: null, questions: [] })
  expect(first?.debrief).toEqual({ kind: 'idea', section: 'key' })

  const asked = brief?.debrief.section ?? 'next'
  const filed = value(await notes.append(LOCAL_ACTOR, 't2', asked, 'the third was hardest', { locale: 'en' }))
  expect(filed.markdown).toBe('## Next\n\n- the third was hardest\n')
  expect(failure(await notes.brief(LOCAL_ACTOR, NOW, 'gym'))).toBe('not-found')
})
