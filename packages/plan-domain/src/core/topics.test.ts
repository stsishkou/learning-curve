import { describe, expect, test } from 'vitest'

import { topicGroups, topicKey } from './topics'
import type { Plan, PlanEvent } from './types'

const session = (uid: string, title: string, start: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title,
  start,
  end: `${start.slice(0, 11)}${String(Number(start.slice(11, 13)) + 1).padStart(2, '0')}:00`,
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
  calendars: [
    { id: 'c', name: 'Course', color: '#2F5BEA', isNew: false },
    { id: 'o', name: 'Other', color: '#0A7F5A', isNew: false },
  ],
  events,
})

const intro = session('intro', 'Intro', '2026-12-07T11:00')
const tools = [
  session('t1', 'ADK: tools (1/3)', '2026-12-08T11:00'),
  session('t2', 'ADK: tools (2/3)', '2026-12-09T11:00'),
  session('t3', 'ADK: tools (3/3)', '2026-12-14T11:00'),
]
const memory = [
  session('m1', 'ADK: memory (1/2)', '2026-12-15T11:00'),
  session('m2', 'ADK: memory (2/2)', '2026-12-16T11:00'),
]

describe('topicGroups', () => {
  test('the sessions of a calendar that share a topic are its parts, in start order, whatever their counters say', () => {
    const [group, next] = topicGroups(
      plan([memory[1], tools[2], intro, tools[0], memory[0], tools[1]].flatMap((e) => e ?? [])),
    )
    expect(group).toMatchObject({ key: 'c\nADK: tools', calendar: 'c', title: 'ADK: tools' })
    expect(group?.parts.map((e) => e.uid)).toEqual(['t1', 't2', 't3'])
    expect(next?.parts.map((e) => e.uid)).toEqual(['m1', 'm2'])
  })

  test('a part that is missing or stands out of order leaves the rest one topic', () => {
    const moved = session('t1', 'ADK: tools (1/3)', '2026-12-10T11:00')
    const [group] = topicGroups(plan([moved, ...tools.slice(1)]))
    expect(group?.parts.map((e) => e.uid)).toEqual(['t2', 't1', 't3'])
    expect(topicGroups(plan(tools.slice(1)))[0]?.parts.map((e) => e.uid)).toEqual(['t2', 't3'])
  })

  test("a topic knows the course's session before its first part and after its last", () => {
    const [first, second] = topicGroups(plan([intro, ...tools, ...memory]))
    expect([first?.before?.uid, first?.after?.uid]).toEqual(['intro', 'm1'])
    expect([second?.before?.uid, second?.after]).toEqual(['t3', null])
  })

  test('a session alone in its topic, a review, another calendar and an event that is no session are not parts', () => {
    const events = [
      session('alone', 'Deploy (1/2)', '2026-12-07T11:00'),
      session('review', 'ADK: tools (1/3)', '2026-12-10T11:00', { kind: 'review' }),
      session('other', 'ADK: tools (2/3)', '2026-12-11T11:00', { calendar: 'o' }),
      session('gym', 'Gym (1/2)', '2026-12-11T18:00', { kind: 'personal' }),
      tools[0],
    ].flatMap((e) => e ?? [])
    expect(topicGroups(plan(events))).toEqual([])
    expect(events.map(topicKey)).toEqual(['c\nDeploy', null, 'o\nADK: tools', null, 'c\nADK: tools'])
    expect(topicKey(intro)).toBeNull()
  })

  test('a session split into sittings is one part, and its sittings are all in the topic', () => {
    const rest = session('t1b', 'ADK: tools (1/3)', '2026-12-08T15:00', { from: 't1' })
    const first = tools.at(0)
    expect(topicGroups(plan(first ? [first, rest] : []))).toEqual([])
    expect(topicGroups(plan([...tools, rest]))[0]?.parts.map((e) => e.uid)).toEqual(['t1', 't1b', 't2', 't3'])
  })
})
