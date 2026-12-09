import { DAY, HOUR, type Occurrence, occurrences, parseLocal } from '@lc/plan-domain'
import { fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import { describe, expect, it } from 'vitest'

import { boxBetween, eventsInBox } from './box'

const MON = parseLocal('2026-12-07T00:00')
const [template] = occurrences(fixturePlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set())
const at = (day: number, from: number, to: number, extra: Partial<Occurrence> = {}): Occurrence => {
  if (!template) throw new Error('the fixture week is empty')
  return {
    ...template,
    uid: `u${day}-${from}`,
    s: MON + day * DAY + from * HOUR,
    e: MON + day * DAY + to * HOUR,
    ...extra,
  }
}

describe('eventsInBox', () => {
  const box = boxBetween({ day: MON + 2 * DAY, time: 12 * HOUR }, { day: MON, time: 9 * HOUR })

  it('takes the events whose column and time the box touches', () => {
    const inside = at(1, 10, 11)
    const touching = at(0, 8, 9.5)
    expect(eventsInBox([inside, touching, at(1, 13, 14), at(3, 10, 11), at(1, 8, 9)], box)).toEqual([inside, touching])
  })

  it('returns an event that spans days once, whichever part is hit', () => {
    const overnight = at(1, 22, 26)
    const found = eventsInBox(
      [overnight],
      boxBetween({ day: MON + 2 * DAY, time: 0 }, { day: MON + 2 * DAY, time: 3 * HOUR }),
    )
    expect(found).toEqual([overnight])
    const both = boxBetween({ day: MON + DAY, time: 0 }, { day: MON + 2 * DAY, time: 23 * HOUR })
    expect(eventsInBox([overnight], both)).toEqual([overnight])
  })

  it('leaves out events of whole days', () => {
    expect(eventsInBox([at(1, 0, 24, { allDay: true })], box)).toEqual([])
  })
})
