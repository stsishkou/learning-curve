import type { Plan, PlanEvent } from '@lc/plan-domain'
import { expect, test } from 'vitest'

import { chainsOf } from './chains'

const session = (uid: string, title: string, day: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title,
  start: `${day}T11:00`,
  end: `${day}T12:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

const plan = (events: PlanEvent[]): Plan => ({
  meta: {
    title: 'Test',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-22',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2027-12-31',
  },
  calendars: [{ id: 'c', name: 'Course', color: '#2F5BEA', isNew: false }],
  events,
})

/** Each event of the chain `uid` is in: its label, with `~` before it when the link into it is a tie of one session */
const marked = (chains: ReturnType<typeof chainsOf>, uid: string) =>
  chains.get(uid)?.events.map((e) => {
    const mark = chains.get(uid)?.marks.get(e.uid)
    return `${mark?.tied ? '~' : ''}${mark?.label ?? '?'}`
  })

test('a part is joined to its topic, a split part too, and a lone session to nothing', () => {
  const chains = chainsOf(
    plan([
      session('intro', 'Intro', '2026-12-07'),
      session('t1', 'Tools (1/3)', '2026-12-08'),
      session('t2', 'Tools (2/3)', '2026-12-09'),
      session('t2b', 'Tools (2/3)', '2026-12-10', { from: 't2' }),
      session('t3', 'Tools (3/3)', '2026-12-11'),
    ]),
  )
  expect(chains.has('intro')).toBe(false)
  expect(chains.get('t1')).toMatchObject({ kind: 'topic', calendar: 'c' })
  expect(chains.get('t1')?.events.map((e) => e.uid)).toEqual(['t1', 't2', 't2b', 't3'])
  expect(chains.get('t1')?.before?.uid).toBe('intro')
  for (const uid of ['t2', 't2b', 't3']) expect(chains.get(uid)).toBe(chains.get('t1'))
  expect(marked(chains, 't2b')).toEqual(['1', '2a', '~2b', '3'])
})

test('a split session in no topic keeps its own chain, numbered by sitting and tied all along', () => {
  const chains = chainsOf(
    plan([
      session('s1', 'Intro', '2026-12-07'),
      session('s2', 'Intro', '2026-12-08', { from: 's1' }),
      session('s3', 'Intro', '2026-12-09', { from: 's1' }),
    ]),
  )
  expect(chains.get('s2')).toMatchObject({ kind: 'sittings', key: 's1', before: null, after: null })
  expect(marked(chains, 's2')).toEqual(['1', '~2', '~3'])
})

test('a sitting moved past the next part keeps its part number and is tied to no neighbour', () => {
  const chains = chainsOf(
    plan([
      session('t1', 'Tools (1/3)', '2026-12-07'),
      session('t2', 'Tools (2/3)', '2026-12-08'),
      session('t3', 'Tools (3/3)', '2026-12-09'),
      session('t2b', 'Tools (2/3)', '2026-12-10', { from: 't2' }),
    ]),
  )
  expect(marked(chains, 't2b')).toEqual(['1', '2a', '3', '2b'])
})
