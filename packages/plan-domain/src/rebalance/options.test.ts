import { expect, test } from 'vitest'

import { WORK_DAYS, windowsOn } from '../core/study-time'
import { roomierRequests } from './options'
import type { RebalanceRequest } from './types'

const request: RebalanceRequest = {
  calendar: 'c',
  from: '2026-12-07',
  target: { mode: 'rhythm', perDay: 1 },
  overBudget: false,
  windows: [...windowsOn([1, 2, 3, 4], { from: '19:00', to: '22:00' }), { day: 5, from: '10:00', to: '13:00' }],
}

test('each wider request adds room in one way, and a weekend day takes the hours most study days keep', () => {
  const wider = roomierRequests(request)
  expect(wider.map((w) => w.kind)).toEqual(['over-budget', 'saturday', 'weekend', 'longer-days'])
  const [over, saturday, weekend, longer] = wider.map((w) => w.request)
  expect(over).toEqual({ ...request, overBudget: true })
  expect(saturday?.windows).toEqual([...request.windows, { day: 6, from: '19:00', to: '22:00' }])
  expect(weekend?.windows.slice(-2)).toEqual(windowsOn([6, 0], { from: '19:00', to: '22:00' }))
  expect(longer?.windows.map((w) => w.to)).toEqual(['23:00', '23:00', '23:00', '23:00', '14:00'])
  // A frozen part is one more thing to give up.
  expect(roomierRequests({ ...request, freeze: 'week' }).at(-1)).toMatchObject({ kind: 'unfrozen' })
})

test('a weekend day takes the windows most study days keep, and a longer day ends its last window later', () => {
  const morningAndEvening = [1, 2, 3].flatMap((day) => [
    { day, from: '07:00', to: '08:00' },
    { day, from: '19:00', to: '22:00' },
  ])
  const split: RebalanceRequest = {
    ...request,
    windows: [...morningAndEvening, { day: 5, from: '10:00', to: '13:00' }],
  }
  const wider = new Map(roomierRequests(split).map((w) => [w.kind, w.request.windows]))
  expect(wider.get('saturday')?.slice(-2)).toEqual([
    { day: 6, from: '07:00', to: '08:00' },
    { day: 6, from: '19:00', to: '22:00' },
  ])
  expect(wider.get('longer-days')?.map((w) => `${w.day} ${w.from}–${w.to}`)).toEqual([
    '1 07:00–08:00',
    '1 19:00–23:00',
    '2 07:00–08:00',
    '2 19:00–23:00',
    '3 07:00–08:00',
    '3 19:00–23:00',
    '5 10:00–14:00',
  ])
})

test('a way the request already uses is not offered again', () => {
  const full: RebalanceRequest = {
    ...request,
    overBudget: true,
    windows: windowsOn([...WORK_DAYS, 6, 0], { from: '00:00', to: '24:00' }),
  }
  expect(roomierRequests(full)).toEqual([])
  const saturdays = { ...request, windows: windowsOn([6], { from: '10:00', to: '12:00' }) }
  expect(roomierRequests(saturdays).map((w) => w.kind)).toEqual(['over-budget', 'weekend', 'longer-days'])
})

test('an hour longer passes midnight only for a window that already runs past it, and never into the next day', () => {
  const nights: RebalanceRequest = {
    ...request,
    windows: [
      { day: 1, from: '22:00', to: '01:00' },
      { day: 2, from: '01:30', to: '03:00' },
      { day: 2, from: '22:00', to: '01:00' },
      { day: 4, from: '21:00', to: '24:00' },
    ],
  }
  const longer = roomierRequests(nights).find((w) => w.kind === 'longer-days')
  expect(longer?.request.windows.map((w) => `${w.day} ${w.from}–${w.to}`)).toEqual([
    '1 22:00–01:00',
    '2 01:30–03:00',
    '2 22:00–02:00',
    '4 21:00–24:00',
  ])
})
