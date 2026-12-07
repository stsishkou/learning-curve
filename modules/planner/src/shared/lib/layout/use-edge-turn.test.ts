import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { edgeTurner } from './use-edge-turn'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const held = () => {
  const onTurn = vi.fn<(direction: 1 | -1) => void>()
  const onWaiting = vi.fn<(way: -1 | 0 | 1) => void>()
  return { onTurn, onWaiting, turner: edgeTurner(onWaiting) }
}

test('an event swung past the edge turns nothing', () => {
  const { onTurn, onWaiting, turner } = held()
  turner.track(690, 100, 700, onTurn)
  vi.advanceTimersByTime(499)
  expect(onWaiting).toHaveBeenLastCalledWith(1)
  expect(onTurn).not.toHaveBeenCalled()
})

test('held at the edge it turns once, then again while it stays', () => {
  const { onTurn, turner } = held()
  turner.track(690, 100, 700, onTurn)
  vi.advanceTimersByTime(500)
  expect(onTurn).toHaveBeenCalledExactlyOnceWith(1)
  vi.advanceTimersByTime(799)
  expect(onTurn).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1)
  expect(onTurn).toHaveBeenCalledTimes(2)
})

test('moves inside the zone do not start the wait again', () => {
  const { onTurn, turner } = held()
  turner.track(690, 100, 700, onTurn)
  vi.advanceTimersByTime(300)
  turner.track(695, 100, 700, onTurn)
  vi.advanceTimersByTime(200)
  expect(onTurn).toHaveBeenCalledTimes(1)
})

test('leaving the zone resets the wait', () => {
  const { onTurn, onWaiting, turner } = held()
  turner.track(110, 100, 700, onTurn)
  vi.advanceTimersByTime(400)
  turner.track(400, 100, 700, onTurn)
  expect(onWaiting).toHaveBeenLastCalledWith(0)
  vi.advanceTimersByTime(1000)
  expect(onTurn).not.toHaveBeenCalled()
})

test('a pointer beyond the days is held at that end', () => {
  const { onTurn, turner } = held()
  turner.track(20, 100, 700, onTurn)
  vi.advanceTimersByTime(500)
  expect(onTurn).toHaveBeenCalledExactlyOnceWith(-1)
})

test('stop cancels the wait', () => {
  const { onTurn, turner } = held()
  turner.track(690, 100, 700, onTurn)
  turner.stop()
  vi.advanceTimersByTime(2000)
  expect(onTurn).not.toHaveBeenCalled()
})
