import { expect, test } from 'vitest'

import { fixtureNow, fixturePlan } from '../fixtures'
import { DAY, HOUR, mondayOf, parseLocal, startOfDay, toLocalString, weekday, ymd } from './dates'
import { freeSlots, nearestFreeSlot, nextFreeSlot, openWindows, slotIn } from './free-slot'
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

/** At most 3 h a day: Monday to Wednesday of the week of 7 December are full, Thursday has an hour left. */
const limited: Plan = { ...crowded, meta: { ...crowded.meta, dayLimit: 3 } }

test('a study day at the day limit is skipped, by the sooner slot and the one inside the budget alike', () => {
  const { inside, sooner } = freeSlots(limited, { from: monday, length: HOUR, preferHour: 14 })
  expect(sooner && toLocalString(sooner.s)).toBe('2026-12-10T13:00')
  expect(inside && toLocalString(inside.s)).toBe('2026-12-21T13:00')
})

test('a session moved inside its own study day adds nothing to it, so a day at the limit still takes it', () => {
  const slot = nextFreeSlot(limited, { from: monday, length: HOUR, preferHour: 14, except: moved })
  expect(slot && toLocalString(slot.s)).toBe('2026-12-09T17:00')
})

test('an event that is not study is not held to the day limit', () => {
  // From another day, so no study day can count it as its own: Monday at its limit takes it only as not study.
  const personal = { uid: 'call', s: parseLocal('2026-12-06T07:00'), e: parseLocal('2026-12-06T08:00'), study: false }
  const { sooner } = freeSlots(limited, { from: monday, length: HOUR, preferHour: 14, except: personal })
  expect(sooner && toLocalString(sooner.s)).toBe('2026-12-07T13:00')
})

test('the nearest slot is the sooner one over the budget, with the hours this move adds over it', () => {
  // The week holds 13 h of 12 already: one more hour adds one, not the week's two.
  const slot = nearestFreeSlot(crowded, { from: monday, length: HOUR, preferHour: 14 })
  expect(slot && toLocalString(slot.s)).toBe('2026-12-07T13:00')
  expect(slot?.over).toBe(1)
})

test('a move that takes a week from within its budget past it adds only the hours past the budget', () => {
  const tight: Plan = { ...crowded, meta: { ...crowded.meta, weeklyBudgetHours: 12.5 } }
  const slot = nearestFreeSlot(tight, { from: parseLocal('2026-12-14T08:00'), length: HOUR, preferHour: 14 })
  expect(slot && ymd(mondayOf(slot.s))).toBe('2026-12-14')
  expect(slot?.over).toBe(0.5)
})

test('the nearest slot inside the budget is over by nothing, and none is offered when no day has room', () => {
  const slot = nearestFreeSlot(crowded, { from: parseLocal('2026-12-21T08:00'), length: HOUR, preferHour: 14 })
  expect(slot && toLocalString(slot.s)).toBe('2026-12-21T13:00')
  expect(slot?.over).toBe(0)
  const from = parseLocal('2026-12-05T00:00')
  expect(nearestFreeSlot(fixturePlan, { from, length: HOUR, days: 2 })).toBeNull()
})

/** A limit of 2 h a day, a session of 3 h on Monday 14 December, and an hour of study on Tuesday. */
const study = (uid: string, start: string, end: string): PlanEvent => ({
  uid,
  calendar: 'certs',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
})
const longer: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [], dayLimit: 2 },
  events: [study('long', '2026-12-14T09:00', '2026-12-14T12:00'), study('tue', '2026-12-15T10:00', '2026-12-15T11:00')],
}
const long = { uid: 'long', s: parseLocal('2026-12-14T09:00'), e: parseLocal('2026-12-14T12:00'), study: true }
const afterIt = { from: parseLocal('2026-12-15T08:00'), length: 3 * HOUR, preferHour: 9, except: long }

test('a session longer than the day limit fits no day within it, so the free slot offers none', () => {
  expect(freeSlots(longer, afterIt)).toEqual({ inside: null, sooner: null })
})

test('the nearest slot of a session longer than the day limit is the nearest day with no other study, past the limit', () => {
  const slot = nearestFreeSlot(longer, afterIt)
  expect(slot && toLocalString(slot.s)).toBe('2026-12-16T09:00')
  expect(slot).toMatchObject({ overDay: 1, over: 0 })
})

test('a slot within the day limit is past it by nothing', () => {
  const slot = nearestFreeSlot(longer, { ...afterIt, length: HOUR })
  expect(slot?.overDay).toBe(0)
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

test('the open windows are what is left of the study time, and a session lands in one at its own hour when it can', () => {
  const gym: PlanEvent = { ...session('2026-12-15', 14), uid: 'gym', kind: 'personal' }
  const tuesday: Plan = {
    ...fixturePlan,
    meta: {
      ...fixturePlan.meta,
      dayLimit: 2,
      studyTime: [
        { day: 2, from: '09:00', to: '10:00' },
        { day: 2, from: '13:00', to: '17:00' },
        { day: 2, from: '23:00', to: '01:00' },
      ],
    },
    events: [gym, session('2026-12-15', 23)],
  }
  const windows = openWindows(tuesday, {
    from: parseLocal('2026-12-15T09:40'),
    to: parseLocal('2026-12-22T00:00'),
  })
  expect(windows.map((w) => [toLocalString(w.s), toLocalString(w.e), w.left])).toEqual([
    ['2026-12-15T13:00', '2026-12-15T14:00', 1],
    ['2026-12-15T15:00', '2026-12-15T17:00', 1],
    ['2026-12-16T00:00', '2026-12-16T01:00', 1],
  ])
  const [hour, two, night] = windows
  if (!hour || !two || !night) throw new Error('a window is missing')
  const lands = (window: typeof hour, start: string, hours: number, uid = 'other') => {
    const s = parseLocal(start)
    const slot = slotIn(tuesday, window, { ...session('2026-12-16', 10), uid }, { s, e: s + hours * HOUR })
    return slot && toLocalString(slot.s)
  }
  expect(lands(two, '2026-12-16T16:00', 1)).toBe('2026-12-15T16:00')
  expect(lands(two, '2026-12-16T20:00', 1)).toBe('2026-12-15T16:00')
  expect(lands(night, '2026-12-16T10:00', 1)).toBe('2026-12-16T00:00')
  // Too long for the window, then past the day limit, unless it is of that study day already.
  expect(lands(hour, '2026-12-16T10:00', 2)).toBeNull()
  expect(lands(two, '2026-12-16T10:00', 2)).toBeNull()
  expect(lands(two, '2026-12-15T23:00', 2, '2026-12-15-23')).toBe('2026-12-15T15:00')
})
