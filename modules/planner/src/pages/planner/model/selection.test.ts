import { DAY, HOUR, parseLocal, type Occurrence } from '@lc/plan-domain'
import { describe, expect, it } from 'vitest'

import { eventKey } from '../../../shared/lib/event-key'
import { addAll, follow, followDay, pickOf, resolve, toggle, turnKept } from './selection'

const occ = (uid: string, start: string, over: Partial<Occurrence> = {}): Occurrence => {
  const s = parseLocal(start)
  return {
    uid,
    calendar: 'c',
    title: `T ${uid}`,
    start,
    end: start,
    description: '',
    kind: 'study',
    availability: 'busy',
    ...over,
    s,
    e: s + HOUR,
  }
}

const a = occ('a', '2026-03-02T10:00')
const b = occ('b', '2026-03-03T10:00')

describe('selection', () => {
  it('toggle adds and takes out', () => {
    const one = toggle([], a)
    expect(one.map((p) => p.key)).toEqual([eventKey(a)])
    expect(toggle(one, b)).toHaveLength(2)
    expect(toggle(one, a)).toEqual([])
  })

  it('addAll keeps one of each', () => {
    const picks = addAll([pickOf(a)], [a, b, b])
    expect(picks.map((p) => p.key)).toEqual([eventKey(a), eventKey(b)])
  })

  it('resolve finds a moved-out repeat by its slot', () => {
    const repeat = occ('r', '2026-03-04T10:00', { rrule: 'FREQ=DAILY' })
    const picked = pickOf(repeat)
    const detached = { ...repeat, uid: 'r-detached' }
    expect(resolve([picked], [detached])).toEqual([detached])
  })

  it('resolve drops what is hidden or filtered, and orders by start', () => {
    const picks = [pickOf(b), pickOf(a)]
    expect(resolve(picks, [a])).toEqual([a])
    expect(resolve(picks, [b, a])).toEqual([a, b])
  })

  it('follow gives the new keys', () => {
    const allDay = occ('d', '2026-03-05T00:00', { allDay: true })
    const [timed, whole] = follow([a, allDay], { days: 1, time: HOUR })
    expect(timed?.s).toBe(a.s + 24 * HOUR + HOUR)
    expect(timed?.key).toBe(`a-${a.s + 25 * HOUR}`)
    expect(timed?.slot).toBe(`T a@${a.s + 25 * HOUR}`)
    expect(whole?.s).toBe(allDay.s + 24 * HOUR)
  })

  it('keepTurn lapses after a second', () => {
    expect(turnKept(null, 500)).toBe(false)
    expect(turnKept(0, 1000)).toBe(true)
    expect(turnKept(0, 1001)).toBe(false)
  })

  it('toggle and addAll recognise a repeat that a move detached', () => {
    const repeat = occ('r', '2026-03-04T10:00', { rrule: 'FREQ=DAILY' })
    const picks = [pickOf(repeat)]
    const detached = { ...repeat, uid: 'r-detached' }
    expect(toggle(picks, detached)).toEqual([])
    expect(addAll(picks, [detached])).toEqual(picks)
  })

  it('followDay names the earliest landing once no member is left in the days shown', () => {
    const week = { start: parseLocal('2026-03-02T00:00'), end: parseLocal('2026-03-09T00:00') }
    expect(followDay([a, b], { days: 1, time: 0 }, week)).toBeNull()
    expect(followDay([a, b], { days: 5, time: 0 }, week)).toBeNull()
    expect(followDay([a, b], { days: 7, time: HOUR }, week)).toBe(a.s + 7 * DAY + HOUR)
    expect(followDay([a, b], { days: -1, time: 0 }, week)).toBeNull()
    expect(followDay([a, b], { days: -2, time: 0 }, week)).toBe(a.s - 2 * DAY)
  })

  it('followDay counts a member that reaches into the days shown, and moves an all-day one by days only', () => {
    const week = { start: parseLocal('2026-03-09T00:00'), end: parseLocal('2026-03-16T00:00') }
    const late = occ('l', '2026-03-08T22:30')
    const overnight = { ...late, e: late.s + 2 * HOUR }
    expect(followDay([overnight], { days: 0, time: HOUR / 2 }, week)).toBeNull()
    const allDay = { ...occ('d', '2026-03-07T00:00', { allDay: true }), e: parseLocal('2026-03-08T00:00') }
    expect(followDay([allDay], { days: 1, time: 3 * HOUR }, week)).toBe(allDay.s + DAY)
  })
})
