import { describe, expect, test } from 'vitest'

import { fixtureBase, itemAt } from '../fixtures'
import { applyChange, type NewEvent, type PlanChange } from './changes'
import { DAY, HOUR, parseLocal, toLocalString } from './dates'
import { applyEdits, emptyEdits } from './edits'
import { moveGroup } from './occurrence-changes'
import { occurrences } from './occurrences'

const draft = (overrides: Partial<NewEvent>): NewEvent => ({
  calendar: 'journey',
  title: 'Extra',
  start: '2026-11-23T10:00',
  end: '2026-11-23T11:00',
  description: '',
  availability: 'busy',
  ...overrides,
})

const planWith = (events: Partial<NewEvent>[]) => {
  const edits = events.reduce(
    (sofar, event) => applyChange(fixtureBase, sofar, { type: 'event.add', event: draft(event) }),
    emptyEdits(),
  )
  const uids = edits.added.map((_, i) => itemAt(edits.added, i).uid)
  const plan = applyEdits(fixtureBase, edits).plan
  const at = (uid: string) =>
    occurrences(plan, parseLocal('2026-11-23T00:00'), parseLocal('2026-12-07T00:00'), new Set()).filter(
      (o) => o.uid === uid,
    )
  return { edits, uids, at }
}

describe('moveGroup', () => {
  test("keeps every member's offset", () => {
    const { uids, at } = planWith([{}, { start: '2026-11-24T14:00', end: '2026-11-24T15:30' }])
    const [a, b] = uids
    const members = [...at(a ?? ''), ...at(b ?? '')]
    expect(moveGroup(members, { days: 1, time: HOUR })).toEqual({
      type: 'events.move',
      moves: [
        { uid: a, start: '2026-11-24T11:00', end: '2026-11-24T12:00' },
        { uid: b, start: '2026-11-25T15:00', end: '2026-11-25T16:30' },
      ],
    })
  })

  test('a repeat moves alone, by its day', () => {
    const { uids, at } = planWith([
      { start: '2026-11-25T10:00', end: '2026-11-25T11:00', rrule: 'FREQ=WEEKLY;BYDAY=WE' },
    ])
    const [uid] = uids
    const wed = at(uid ?? '').find((o) => o.start === '2026-11-25T10:00' && o.s === parseLocal('2026-11-25T10:00'))
    expect(wed).toBeDefined()
    expect(moveGroup(wed ? [wed] : [], { days: -1, time: 0 })).toEqual({
      type: 'events.move',
      moves: [{ uid, day: '2026-11-25', start: '2026-11-24T10:00', end: '2026-11-24T11:00' }],
    })
  })

  test('an all-day member moves by days only', () => {
    const { uids, at } = planWith([{ allDay: true, start: '2026-11-23T00:00', end: '2026-11-24T00:00' }])
    const members = at(uids[0] ?? '')
    expect(moveGroup(members, { days: 2, time: 3 * HOUR })).toEqual({
      type: 'events.move',
      moves: [{ uid: uids[0], start: '2026-11-25T00:00', end: '2026-11-26T00:00' }],
    })
  })

  test('nothing to move is no change', () => {
    const { uids, at } = planWith([{}])
    expect(moveGroup(at(uids[0] ?? ''), { days: 0, time: 0 })).toBeNull()
    expect(moveGroup([], { days: 1, time: HOUR })).toBeNull()
  })

  test('the change applies', () => {
    const { edits, uids, at } = planWith([{}, { start: '2026-11-24T14:00', end: '2026-11-24T15:30' }])
    const [a, b] = uids
    const change: PlanChange | null = moveGroup([...at(a ?? ''), ...at(b ?? '')], { days: 1, time: DAY / 24 })
    expect(change).not.toBeNull()
    if (!change) return
    const events = applyEdits(fixtureBase, applyChange(fixtureBase, edits, change)).plan.events
    expect(events.find((e) => e.uid === a)).toMatchObject({ start: '2026-11-24T11:00', end: '2026-11-24T12:00' })
    expect(events.find((e) => e.uid === b)).toMatchObject({ start: '2026-11-25T15:00', end: '2026-11-25T16:30' })
  })

  test('a group with repeats lands whole when applied', () => {
    const { edits, uids, at } = planWith([
      {},
      { start: '2026-11-25T10:00', end: '2026-11-25T11:00', rrule: 'FREQ=WEEKLY;BYDAY=WE' },
    ])
    const [plain, weekly] = uids
    const wed = (day: string) => at(weekly ?? '').find((o) => o.s === parseLocal(`${day}T10:00`))
    const members = [...at(plain ?? ''), wed('2026-11-25'), wed('2026-12-02')].filter((o) => o !== undefined)
    expect(members).toHaveLength(3)
    const change = moveGroup(members, { days: 1, time: 0 })
    expect(change).not.toBeNull()
    if (!change) return
    const plan = applyEdits(fixtureBase, applyChange(fixtureBase, edits, change)).plan
    const starts = (pick: (uid: string) => boolean) =>
      occurrences(plan, parseLocal('2026-11-23T00:00'), parseLocal('2026-12-14T00:00'), new Set())
        .filter((o) => pick(o.uid))
        .map((o) => toLocalString(o.s))
        .toSorted()
    expect(starts((uid) => uid === plain)).toEqual(['2026-11-24T10:00'])
    expect(starts((uid) => uid === weekly)).toEqual(['2026-12-09T10:00'])
    const detached = starts((uid) => plan.events.some((e) => e.uid === uid && e.series === weekly))
    expect(detached).toEqual(['2026-11-26T10:00', '2026-12-03T10:00'])
  })
})
