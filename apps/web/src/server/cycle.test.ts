import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'

import { cycleFor } from './cycle.ts'

const EVERY = 1_000

beforeEach(() => {
  mock.timers.enable({ apis: ['setInterval'] })
})

afterEach(() => {
  mock.timers.reset()
})

void test('the same owner keeps its one cycle', () => {
  const owner = {}
  const work = mock.fn()
  const first = cycleFor(undefined, owner, EVERY, work)
  assert.equal(cycleFor(first, owner, EVERY, work), first)
  mock.timers.tick(EVERY)
  assert.equal(work.mock.callCount(), 1)
})

void test('a new owner, as after the dev server reloads the services, stops the cycle of the one before', () => {
  const before = mock.fn()
  const after = mock.fn()
  const old = cycleFor(undefined, {}, EVERY, before)
  const next = cycleFor(old, {}, EVERY, after)
  assert.notEqual(next, old)
  mock.timers.tick(EVERY)
  assert.equal(before.mock.callCount(), 0)
  assert.equal(after.mock.callCount(), 1)
})
