import { expect, test } from 'vitest'

import { applyChange, applyEdits, emptyEdits, parseLocal } from '../core'
import { recallReview } from '../insights'
import { knowledgeMap } from './knowledge'
import type { SessionNote } from './note'
import { planOf, session } from './testing'

const done = { done: true }
const now = parseLocal('2026-12-24T12:00')

const plan = planOf([
  session('z1', 'Zero (1/1)', '2026-12-30T18:00'),
  session('h1', 'Half (1/2)', '2026-12-20T18:00', done),
  session('h2', 'Half (2/2)', '2026-12-28T18:00'),
  session('f1', 'Fresh (1/1)', '2026-12-20T18:00', done),
  session('o1', 'Old (1/1)', '2026-11-01T18:00', done),
  session('v1', 'Recalled (1/1)', '2026-11-01T18:00', done),
  session('v2', 'Повтор: Recalled (1/3)', '2026-12-10T10:00', { ...done, kind: 'review' }),
  session('s1', 'Stale (1/1)', '2026-10-01T18:00', done),
  session('s2', 'Повтор: Stale (1/3)', '2026-10-05T10:00', { ...done, kind: 'review' }),
  session('k1', 'Shaky (1/1)', '2026-12-01T18:00', done),
  session('k2', 'Skipped (1/1)', '2026-12-02T18:00', { done: true, skipped: true }),
])

const asked: SessionNote = {
  key: 'k1',
  markdown: '## Questions\n\n- Why one tool per action?\n',
  created: '2026-12-01T16:00:00.000Z',
  updated: '2026-12-01T16:30:00.000Z',
  revision: 1,
  recall: { 'Why one tool per action?': { at: '2026-12-15T10:00', verdict: 'again' } },
}

test('a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)', () => {
  const topics = knowledgeMap(plan, [asked], now)
  const state = (title: string) => topics.find((t) => t.title === title)?.state
  // In the order each topic begins.
  expect(topics.map((t) => t.title)).toEqual(['Stale', 'Old', 'Recalled', 'Shaky', 'Skipped', 'Half', 'Fresh', 'Zero'])
  expect(Object.fromEntries(topics.map((t) => [t.title, t.state]))).toEqual({
    Zero: 'not-started',
    Half: 'in-progress',
    Fresh: 'learned',
    Old: 'fading',
    Recalled: 'reviewed',
    Stale: 'fading',
    Shaky: 'shaky',
    Skipped: 'not-started',
  })
  expect(topics.find((t) => t.title === 'Half')).toMatchObject({ done: 1, parts: 2, touched: '2026-12-20T19:00' })
  expect(topics.find((t) => t.title === 'Recalled')).toMatchObject({
    reviewsDone: 1,
    reviews: 1,
    last: { uid: 'v2', start: '2026-12-10T10:00' },
  })
  expect(topics.find((t) => t.title === 'Zero')?.touched).toBeNull()
  // The same answer without the notes: nothing is guessed about a question nobody was asked.
  expect(state('Shaky')).toBe('shaky')
  expect(knowledgeMap(plan, [], now).find((t) => t.title === 'Shaky')?.state).toBe('fading')
})

test('a topic not revisited gets one review asked for by name, a session like any other; done, it reads as reviewed (KNOW-recall-offer)', () => {
  const topic = { calendar: plan.events[0]?.calendar ?? '', title: 'Old' }
  const review = recallReview(plan, topic, now)
  if (!review) throw new Error('no room for the review')
  expect(review.start > '2026-12-25').toBe(true)
  const edits = applyChange(plan, emptyEdits(), { type: 'reviews.plan', reviews: [review] }, now)
  const planned = applyEdits(plan, edits).plan
  const old = (given: typeof plan, at: number) => knowledgeMap(given, [], at).find((t) => t.title === 'Old')
  expect(old(planned, now)).toMatchObject({ state: 'fading', reviews: 1, nextReview: review.start })
  const recalled = { ...planned, events: planned.events.map((e) => (e.kind === 'review' ? { ...e, done: true } : e)) }
  expect(old(recalled, parseLocal(review.end))).toMatchObject({ state: 'reviewed', nextReview: null })
  // Nothing was studied in a topic not started: there is nothing to recall.
  expect(recallReview(plan, { ...topic, title: 'Zero' }, now)).toBeNull()
})
