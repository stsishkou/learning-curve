import { expect, test } from 'vitest'

import { parseLocal } from '../core/dates'
import type { Plan, PlanEvent } from '../core/types'
import { fixtureBase } from '../fixtures'
import { reviewOffers } from './reviews'

const part = (n: number, description: string): PlanEvent => ({
  uid: `probe-${n}`,
  calendar: 'pypy',
  title: `Probe module (${n}/2)`,
  start: `2026-12-0${n}T10:00`,
  end: `2026-12-0${n}T11:00`,
  description,
  kind: 'study',
  availability: 'busy',
  done: true,
})

const planWith = (description: string): Plan => ({
  ...fixtureBase,
  events: [part(1, description), part(2, description)],
})

test("a module's reviews link the course and the module the brief reads, a module line with words after it too", () => {
  const [offer] = reviewOffers(
    planWith(
      'Course: https://a.test/course\nModule: https://a.test/module (раздел 1)\nЧисла.\nDone: упражнения решены.',
    ),
    parseLocal('2026-12-03T12:00'),
  )
  const lines = offer?.reviews[0]?.description.split('\n')
  expect(lines?.slice(0, 2)).toEqual(['Course: https://a.test/course', 'Module: https://a.test/module'])
})

test('a module link equal to the course link is written once', () => {
  const [offer] = reviewOffers(
    planWith('Course: https://a.test/course\nModule: https://a.test/course (раздел 1)\nDone: всё.'),
    parseLocal('2026-12-03T12:00'),
  )
  expect(offer?.reviews[0]?.description.split('\n').filter((l) => l.includes('https://'))).toEqual([
    'Course: https://a.test/course',
  ])
})
