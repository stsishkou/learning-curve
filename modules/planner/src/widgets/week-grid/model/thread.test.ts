import { applyEdits, DAY, emptyEdits, groupOf, type PlanEvent, type SessionGroup } from '@lc/plan-domain'
import { fixtureBase, fixtureWeek, itemAt } from '@lc/plan-domain/fixtures'
import { describe, expect, it } from 'vitest'

import { threadPoints } from './thread'

/** Friday of the week before `fixtureWeek` */
const ROOT = 'certs-010@learning-curve'
const root = itemAt(fixtureBase.events.filter((e) => e.uid === ROOT))
const sitting = (uid: string, start: string, end: string): PlanEvent => ({ ...root, uid, start, end, from: ROOT })

function groupWith(added: PlanEvent[]): SessionGroup {
  const edits = { ...emptyEdits(), events: { [ROOT]: { done: true, actual: 25, unfinished: true } }, added }
  const group = groupOf(applyEdits(fixtureBase, edits).plan, ROOT)
  if (!group) throw new Error('The root has no group')
  return group
}

const week = { from: fixtureWeek, to: fixtureWeek + 7 * DAY }

describe('threadPoints', () => {
  it('takes the sittings inside the shown days in start order and counts the ones before and after', () => {
    const group = groupWith([
      sitting('third', '2026-12-03T18:00', '2026-12-03T18:15'),
      sitting('second', '2026-11-30T18:00', '2026-11-30T18:30'),
    ])
    const points = threadPoints(group.sittings, week)
    expect(points.inside.map((e) => e.uid)).toEqual(['second', 'third'])
    expect(points).toMatchObject({ before: 1, after: 0, next: null })
  })

  it('counts a sitting from the first shown minute as inside and one from the end of the range as after', () => {
    const group = groupWith([
      sitting('monday', '2026-11-30T00:00', '2026-11-30T00:30'),
      sitting('next', '2026-12-07T00:00', '2026-12-07T00:30'),
    ])
    const points = threadPoints(group.sittings, week)
    expect(points.inside.map((e) => e.uid)).toEqual(['monday'])
    expect(points).toMatchObject({ before: 1, after: 1 })
    expect(points.next?.uid).toBe('next')
  })
})
