import { DAY, groupOf, isSession, parseLocal, startOfDay, type BusyBlock, type SessionGroup } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { describe, expect, it, vi } from 'vitest'

import { busyForRest, restWindow } from './rest-busy'

const session = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && parseLocal(e.start) > fixtureNow))
const found = groupOf(fixturePlan, session.uid)
if (!found) throw new Error('The session has no group')
const group: SessionGroup = found
const end = parseLocal(session.end)
const meeting: BusyBlock = { title: 'Встреча', s: end, e: end + DAY / 24 }

describe('restWindow', () => {
  it('starts at the end of the latest sitting while that is ahead, and spans the four weeks a slot is looked for in', () => {
    expect(restWindow(group, fixtureNow)).toEqual({ from: end, to: startOfDay(end) + 28 * DAY })
  })

  it('starts now once the latest sitting is over', () => {
    const later = end + 3 * DAY
    expect(restWindow(group, later)).toEqual({ from: later, to: startOfDay(later) + 28 * DAY })
  })
})

describe('busyForRest', () => {
  it('reads the person’s own calendar over that window', async () => {
    const load = vi.fn((_from: number, _to: number) => Promise.resolve([meeting]))
    await expect(busyForRest({ host: 'calendar.example.com', load }, undefined, group, fixtureNow)).resolves.toEqual({
      blocks: [meeting],
      error: '',
    })
    expect(load).toHaveBeenCalledWith(end, startOfDay(end) + 28 * DAY)
  })

  it('reads nothing without a calendar set', async () => {
    const load = vi.fn((_from: number, _to: number) => Promise.resolve([meeting]))
    await expect(busyForRest(undefined, undefined, group, fixtureNow)).resolves.toEqual({ blocks: [], error: '' })
    await expect(busyForRest({ host: null, load }, undefined, group, fixtureNow)).resolves.toEqual({
      blocks: [],
      error: '',
    })
    expect(load).not.toHaveBeenCalled()
  })

  it('reads the busy events of the other calendars over that window too, a free one aside', async () => {
    const event = { s: end + DAY, e: end + DAY + DAY / 24, calendar: 'outlook/main' }
    const load = vi.fn((_from: number, _to: number) =>
      Promise.resolve({
        calendars: [],
        events: [
          { ...event, title: 'Планёрка' },
          { ...event, title: 'Обед', free: true },
        ],
      }),
    )
    const own = { host: 'calendar.example.com', load: () => Promise.resolve([meeting]) }
    await expect(busyForRest(own, { load }, group, fixtureNow)).resolves.toEqual({
      blocks: [meeting, { title: 'Планёрка', s: event.s, e: event.e }],
      error: '',
    })
    expect(load).toHaveBeenCalledWith(end, startOfDay(end) + 28 * DAY)
    const failing = { load: () => Promise.reject(new Error('signed out')) }
    await expect(busyForRest(own, failing, group, fixtureNow)).resolves.toEqual({ blocks: [meeting], error: '' })
  })

  it('gives no blocks and the reason when the calendar cannot be read', async () => {
    const load = vi.fn((_from: number, _to: number): Promise<BusyBlock[]> => Promise.reject(new Error('timeout')))
    await expect(busyForRest({ host: 'calendar.example.com', load }, undefined, group, fixtureNow)).resolves.toEqual({
      blocks: [],
      error: 'timeout',
    })
  })
})
