import { expect, test } from 'vitest'

import type { Plan } from '../core'
import { debriefFor, lastNoteFor, prepFor } from './brief'
import { notesByKey, type SessionNote } from './note'
import { planOf, session } from './testing'

const note = (key: string, markdown: string): SessionNote => ({
  key,
  markdown,
  created: '2026-12-08T20:00:00.000Z',
  updated: '2026-12-08T20:00:00.000Z',
  revision: 1,
})

const events = [
  session('t1', 'Tools (1/3)', '2026-12-08T18:00'),
  session('t2', 'Tools (2/3)', '2026-12-09T18:00'),
  session('t3', 'Tools (3/3)', '2026-12-10T18:00'),
  session('solo', 'Solo', '2026-12-14T18:00'),
]
const plan = planOf([...events, session('r1', 'Повтор: Tools (1/3)', '2026-12-12T10:00', { kind: 'review' })])
const bare = new Map<string, SessionNote>()
const asked = notesByKey([note('t1', '## Questions\n\n- One?\n')])
const kindOf = (p: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string) => debriefFor(p, notes, uid)?.kind

test('the end of a session asks the one question its situation calls for, and quiet mode never asks which was hardest', () => {
  expect(kindOf(plan, bare, 't1')).toBe('idea')
  expect(kindOf(plan, bare, 't2')).toBe('resume')
  expect(kindOf(plan, bare, 't3')).toBe('explain')
  expect(kindOf(plan, bare, 'r1')).toBe('explain')
  expect(kindOf(plan, bare, 'solo')).toBe('explain')
  expect(debriefFor(plan, bare, 't1')?.section).toBe('key')
  expect(debriefFor(plan, bare, 't2')?.section).toBe('next')

  // Questions come back in the module's reviews when it has them, so the brief of a part shows none then.
  expect(kindOf(plan, asked, 't2')).toBe('resume')
  const reviewless = planOf(events)
  expect(kindOf(reviewless, asked, 't2')).toBe('hardest')
  const quiet: Plan = { ...reviewless, meta: { ...reviewless.meta, quiet: true } }
  expect(kindOf(quiet, asked, 't2')).toBe('resume')

  // A session cut short, or ended early, asks where it stopped before anything else.
  const cut = planOf(events.map((e) => (e.uid === 't2' ? { ...e, unfinished: true } : e)))
  expect(kindOf(cut, asked, 't2')).toBe('stopped')
  const early = planOf(events.map((e) => (e.uid === 't2' ? { ...e, done: true, actual: 20 } : e)))
  expect(kindOf(early, bare, 't2')).toBe('stopped')
  expect(debriefFor(early, bare, 't2')?.section).toBe('next')

  expect(debriefFor(plan, bare, 'missing')).toBeNull()
  expect(prepFor(plan, bare, 'missing')).toBeNull()
})

test('the last note is the module’s own before a newer one, its Next before its other sections, and never the session’s own', () => {
  const day = planOf([
    session('intro', 'Intro', '2026-12-08T19:00'),
    ...events.slice(0, 3),
    session('t2b', 'Tools (2/3)', '2026-12-09T20:00', { from: 't2' }),
    session('other', 'Other (1/1)', '2026-12-08T08:00', { calendar: 'd' }),
  ])
  const notes = notesByKey([
    note('intro', '## Next\n\n- newer, other module\n'),
    note('other', '## Next\n\n- another course\n'),
    note('t1', '## Done\n\n- 18:00 read\n\n## Key notes\n\n- one tool, one job\n'),
    note('t2', '## Next\n\n- mine\n'),
  ])
  expect(lastNoteFor(day, notes, 't2b')).toMatchObject({ key: 't1', text: '- one tool, one job' })
  expect(lastNoteFor(day, notes, 't1')).toBeNull()
})
