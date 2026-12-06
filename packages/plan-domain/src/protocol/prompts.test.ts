import { expect, test } from 'vitest'

import { DAY, mondayOf, ymd } from '../core/dates'
import { fixtureBase, fixtureNow } from '../fixtures'
import { catchUpPrompt, weekReviewPrompt } from './prompts'

const data = (text: string, tag: string): unknown => {
  const inside = new RegExp(`<${tag}>\\n(.*)\\n</${tag}>`).exec(text)?.[1]
  return inside ? JSON.parse(inside) : null
}

test('a week review opens on the last full week, with its missed sessions and the tools to place them', () => {
  const text = weekReviewPrompt(fixtureBase, fixtureNow)
  const week = ymd(mondayOf(fixtureNow) - 7 * DAY)
  expect(text).toContain(`week of ${week}`)
  expect(data(text, 'week')).toMatchObject({ week })
  expect(data(text, 'week')).toHaveProperty('review.planned')
  expect(text).toContain('find_free_time')
  expect(text).toContain('apply_update')
})

test('a week review may name any day of the week it is about', () => {
  expect(data(weekReviewPrompt(fixtureBase, fixtureNow, '2026-11-26'), 'week')).toMatchObject({ week: '2026-11-23' })
  expect(() => weekReviewPrompt(fixtureBase, fixtureNow, 'last week')).toThrow('week must be a day')
})

test('a catch-up opens with the report, verdict first', () => {
  const text = catchUpPrompt(fixtureBase, fixtureNow)
  expect(data(text, 'catch-up')).toMatchObject({ asIs: { onTrack: false } })
  expect(text).toContain('verdict first')
})
