import { DAY, HOUR, parseLocal, type BusyBlock } from '@lc/plan-domain'
import { expect, test, vi } from 'vitest'

import { readAll } from './place-busy'

const FROM = parseLocal('2026-12-15T00:00')

test('a long stretch is read in parts the host takes, from every calendar, a block across two parts once', async () => {
  const across: BusyBlock = { title: 'Ночная смена', s: FROM + 56 * DAY - HOUR, e: FROM + 56 * DAY + HOUR }
  const own = vi.fn((from: number, to: number): Promise<BusyBlock[]> => {
    const blocks = [{ title: 'Планёрка', s: FROM + 100 * DAY, e: FROM + 100 * DAY + HOUR }, across]
    return Promise.resolve(blocks.filter((b) => b.s < to && b.e > from))
  })
  const others = vi.fn(() => Promise.resolve([{ title: 'Созвон', s: FROM + DAY, e: FROM + DAY + HOUR }]))
  const failing = vi.fn((): Promise<BusyBlock[]> => Promise.reject(new Error('signed out')))

  const blocks = await readAll([own, others, failing])(FROM, FROM + 120 * DAY)

  expect(own.mock.calls).toEqual([
    [FROM, FROM + 56 * DAY],
    [FROM + 56 * DAY, FROM + 112 * DAY],
    [FROM + 112 * DAY, FROM + 120 * DAY],
  ])
  expect(blocks.map((b) => b.title)).toEqual(['Созвон', 'Ночная смена', 'Планёрка'])
})
