import { isSession, planWithDay, weekday, parseLocal, type Plan } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { expect, test } from 'vitest'

import { offerStands, openedOffer } from './opened-offer'

const TODAY = '2026-11-23'
const open = fixturePlan.events
  .filter((e) => isSession(e) && !e.done && e.start.slice(0, 10) > TODAY)
  .toSorted((a, b) => a.start.localeCompare(b.start))
const first = itemAt(open)
const day = first.start.slice(0, 10)
const off = (plan: Plan, from: string) => planWithDay(plan, { id: `off-${from}`, kind: 'off', from })

test('a day opened for study offers the course whose next session is soonest, until a re-balance or the day kept off again', () => {
  const offer = openedOffer(off(fixturePlan, day), fixturePlan, TODAY, 'step')
  expect(offer).toEqual({ key: 'step', days: [day], calendar: first.calendar })
  if (!offer) return

  // Nothing to bring onto the day, a day already gone, a day the plan does not study on: no offer.
  const past = '2026-11-20'
  const saturday = itemAt(
    [1, 2, 3, 4, 5, 6, 7].map((n) => `2026-11-${23 + n}`).filter((d) => weekday(parseLocal(`${d}T00:00`)) === 6),
  )
  const empty = { ...fixturePlan, events: fixturePlan.events.filter((e) => e.start.slice(0, 10) < TODAY) }
  expect(openedOffer(off(empty, day), empty, TODAY, 'step')).toBeNull()
  expect(openedOffer(off(fixturePlan, past), fixturePlan, TODAY, 'step')).toBeNull()
  expect(openedOffer(off(fixturePlan, saturday), fixturePlan, TODAY, 'step')).toBeNull()
  expect(openedOffer(fixturePlan, off(fixturePlan, day), TODAY, 'step')).toBeNull()

  expect(offerStands(offer, fixturePlan, { type: 'event.patch', uid: first.uid, patch: { title: 'x' } })).toBe(true)
  expect(offerStands(offer, off(fixturePlan, day), { type: 'day.save', entry: { kind: 'off', from: day } })).toBe(false)
  expect(
    offerStands(offer, fixturePlan, { type: 'events.move', moves: [], reason: 'rebalance', calendar: first.calendar }),
  ).toBe(false)
})
