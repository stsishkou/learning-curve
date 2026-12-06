import { expect, test } from 'vitest'

import { fixtureNow, fixturePlan } from '../fixtures'
import { DAY, HOUR, mondayOf, parseLocal, startOfDay, toLocalString, weekday, ymd } from './dates'
import { freeSlots, nextFreeSlot } from './free-slot'
import { occurrences } from './occurrences'
import type { Plan, PlanEvent } from './types'

const clashes = (slot: { s: number; e: number }) =>
  occurrences(fixturePlan, startOfDay(slot.s), startOfDay(slot.s) + DAY, new Set()).filter(
    (o) => !o.allDay && o.availability !== 'free' && o.s < slot.e && slot.s < o.e,
  )

test('the slot is in the future, on a study day and clear of busy events', () => {
  const slot = nextFreeSlot(fixturePlan, { from: fixtureNow, length: HOUR })
  expect(slot).not.toBeNull()
  if (!slot) return
  expect(slot.s).toBeGreaterThanOrEqual(fixtureNow)
  expect(slot.e - slot.s).toBe(HOUR)
  expect(weekday(slot.s) % 6).not.toBe(0)
  expect(fixturePlan.meta.holidays).not.toContain(ymd(slot.s))
  expect(clashes(slot)).toEqual([])
})

test('the preferred hour wins when it is free, and the own calendar blocks a slot', () => {
  const plain = nextFreeSlot(fixturePlan, { from: fixtureNow, length: HOUR, preferHour: 19 })
  expect(plain && new Date(plain.s).getUTCHours()).toBe(19)
  if (!plain) return
  const around = nextFreeSlot(fixturePlan, {
    from: fixtureNow,
    length: HOUR,
    preferHour: 19,
    busy: [{ title: 'Call', s: plain.s - HOUR, e: plain.e + HOUR }],
  })
  expect(around?.s).not.toBe(plain.s)
})

test('nothing is offered when no day has room', () => {
  const from = parseLocal('2026-12-05T00:00')
  expect(nextFreeSlot(fixturePlan, { from, length: HOUR, days: 2 })).toBeNull()
})

const session = (day: string, hour: number): PlanEvent => ({
  uid: `${day}-${hour}`,
  calendar: 'course',
  title: 'Course — Module',
  start: `${day}T${hour}:00`,
  end: `${day}T${hour + 1}:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
})
const week = (days: string[], third: number) => [
  ...days.flatMap((day) => [session(day, 14), session(day, 15)]),
  ...days.slice(0, third).map((day) => session(day, 16)),
]
/** A budget of 12 h: 13 h in the week of 7 December, 12 h in the next and 4 h in the one after. */
const crowded: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  events: [
    ...week(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], 3),
    ...week(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'], 2),
    ...week(['2026-12-21', '2026-12-22'], 0),
  ],
}
const monday = parseLocal('2026-12-07T08:00')
const moved = {
  uid: '2026-12-09-14',
  s: parseLocal('2026-12-09T14:00'),
  e: parseLocal('2026-12-09T15:00'),
  study: true,
}

test('a session moved inside its own week adds nothing to it, so a week over the budget still takes it', () => {
  const slot = nextFreeSlot(crowded, { from: monday, length: HOUR, preferHour: 14, except: moved })
  expect(slot && ymd(mondayOf(slot.s))).toBe('2026-12-07')
})

test('a session that has not started is offered a later time, never its own or an earlier one', () => {
  const slot = nextFreeSlot(crowded, { from: monday, length: HOUR, preferHour: 14, except: moved })
  expect(slot && toLocalString(slot.s)).toBe('2026-12-09T17:00')
})

test('a new session goes past the full weeks to the time nearest its hour, and the sooner slot is named too', () => {
  const { inside, sooner } = freeSlots(crowded, { from: monday, length: HOUR, preferHour: 14 })
  expect(inside && toLocalString(inside.s)).toBe('2026-12-21T13:00')
  expect(sooner && toLocalString(sooner.s)).toBe('2026-12-07T13:00')
  expect(sooner?.weekHours).toBe(14)
})

test('no sooner slot is named when the first free one is inside the budget', () => {
  const from = parseLocal('2026-12-21T08:00')
  expect(freeSlots(crowded, { from, length: HOUR, preferHour: 14 }).sooner).toBeNull()
})

/** The crowded weeks under a budget that never bites: Monday to Wednesday of each hold 3 h, the other days 2 h. */
const limited = (dayLimit: number): Plan => ({ ...crowded, meta: { ...crowded.meta, weeklyBudgetHours: 40, dayLimit } })

const slotUnder = (dayLimit: number) => nextFreeSlot(limited(dayLimit), { from: monday, length: HOUR, preferHour: 14 })

test('a day the session would take past the day limit is passed over', () => {
  expect(slotUnder(4)).toMatchObject({ s: parseLocal('2026-12-07T13:00') })
  expect(slotUnder(3)).toMatchObject({ s: parseLocal('2026-12-10T13:00') })
  expect(slotUnder(2)).toMatchObject({ s: parseLocal('2026-12-23T14:00') })
})

test('a session moved inside its own day adds nothing to it, so a day past the limit still takes it', () => {
  const slot = nextFreeSlot(limited(2), { from: monday, length: HOUR, preferHour: 14, except: moved })
  expect(slot && toLocalString(slot.s)).toBe('2026-12-09T17:00')
})

test('a personal event counts toward neither the budget nor the day limit, so a full week still takes it', () => {
  const gym: PlanEvent = {
    ...session('2026-12-08', 14),
    uid: 'gym',
    calendar: 'personal',
    kind: 'personal',
    start: '2026-12-08T09:00',
    end: '2026-12-08T10:00',
  }
  const plan: Plan = { ...crowded, meta: { ...crowded.meta, dayLimit: 2 }, events: [...crowded.events, gym] }
  const except = { uid: 'gym', s: parseLocal(gym.start), e: parseLocal(gym.end), study: false }
  const { inside, sooner } = freeSlots(plan, { from: monday, length: HOUR, preferHour: 9, except })
  expect(inside && toLocalString(inside.s)).toBe('2026-12-08T09:30')
  expect(sooner).toBeNull()
})

test('a plan with a study time is offered only its days and hours, a weekend day included when it names one', () => {
  const saturdays: Plan = {
    ...fixturePlan,
    meta: { ...fixturePlan.meta, studyTime: [{ day: 6, from: '15:00', to: '17:00' }] },
  }
  const slot = nextFreeSlot(saturdays, { from: fixtureNow, length: HOUR })
  expect(slot && weekday(slot.s)).toBe(6)
  expect(slot && slot.s - startOfDay(slot.s)).toBe(15 * HOUR)
  expect(nextFreeSlot(saturdays, { from: fixtureNow, length: 3 * HOUR })).toBeNull()
})

test('a day with several windows offers each of them, and no slot spans the gap between two', () => {
  const split: Plan = {
    ...fixturePlan,
    meta: {
      ...fixturePlan.meta,
      studyTime: [
        { day: 6, from: '07:00', to: '08:00' },
        { day: 6, from: '20:00', to: '22:00' },
      ],
    },
  }
  const hour = nextFreeSlot(split, { from: fixtureNow, length: HOUR })
  expect(hour && hour.s - startOfDay(hour.s)).toBe(7 * HOUR)
  const two = nextFreeSlot(split, { from: fixtureNow, length: 2 * HOUR })
  expect(two && [weekday(two.s), two.s - startOfDay(two.s)]).toEqual([6, 20 * HOUR])
  expect(nextFreeSlot(split, { from: fixtureNow, length: 3 * HOUR })).toBeNull()
})

test('a window past midnight offers a slot that runs past it, clear of what is busy after midnight', () => {
  const late: Plan = {
    ...fixturePlan,
    meta: { ...fixturePlan.meta, studyTime: [{ day: 6, from: '23:00', to: '01:00' }] },
  }
  const two = nextFreeSlot(late, { from: fixtureNow, length: 2 * HOUR })
  expect(two && [weekday(two.s), two.s - startOfDay(two.s), two.e - two.s]).toEqual([6, 23 * HOUR, 2 * HOUR])
  if (!two) return
  const call: PlanEvent = {
    ...session(ymd(two.s), 0),
    uid: 'call',
    kind: 'personal',
    start: toLocalString(two.e - HOUR / 2),
    end: toLocalString(two.e),
    // A repeat, so the call adds nothing to the week's budget and only its time can refuse the night.
    rrule: 'FREQ=WEEKLY;BYDAY=SU',
  }
  expect(nextFreeSlot({ ...late, events: [...late.events, call] }, { from: fixtureNow, length: 2 * HOUR })).toBeNull()
})
