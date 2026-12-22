import { expect, test } from 'vitest'

import type { PlanEvent, SessionMove } from '../core/types'
import type { Room } from './room'
import { whyMoved } from './why'

const session = (uid: string, day: string, calendar = 'a'): PlanEvent => ({
  uid,
  calendar,
  title: uid,
  start: `${day}T10:00`,
  end: `${day}T11:00`,
  description: '',
  kind: 'study',
  availability: 'busy',
})
const to = (uid: string, day: string): SessionMove => ({ uid, start: `${day}T10:00`, end: `${day}T11:00` })

/** Mon 4 to Fri 15 Jan 2027: an hour of room a day, and `left` hours of budget in each week. */
const room = (left: [number, number], faults: Room['causes'] = new Map(), deadline: string | null = null): Room => ({
  days: ['04', '05', '06', '07', '08', '11', '12', '13', '14', '15'].map((d, i) => ({
    day: `2027-01-${d}`,
    week: i < 5 ? '2027-01-04' : '2027-01-11',
    index: i + 1,
    slots: [],
    cap: 1,
    lab: false,
    limited: false,
  })),
  weeks: new Map([
    ['2027-01-04', { left: left[0], fixed: 0 }],
    ['2027-01-11', { left: left[1], fixed: 0 }],
  ]),
  deadline,
  daysOff: [],
  own: new Map(),
  causes: faults,
})

const why = (
  given: Room,
  sessions: PlanEvent[],
  days: string[],
  others: { sessions: PlanEvent[]; days: string[] } = { sessions: [], days: [] },
  peaks = { peakWeek: 12, peakDay: 1, behind: false },
) => {
  const slots = sessions.map((e, i) => to(e.uid, days[i] ?? ''))
  const all = {
    sessions: [...others.sessions, ...sessions],
    slots: [...others.sessions.map((e, i) => to(e.uid, others.days[i] ?? '')), ...slots],
  }
  return Object.fromEntries(
    whyMoved({ room: given, sessions, slots, all, dayOf: (start) => start.slice(0, 10), overBudget: false, ...peaks }),
  )
}

test('a moved session says what would break were it put back alone: the room first, then an aim', () => {
  const b = session('b', '2027-01-07', 'b')
  // Another course took the day; the two after it only follow, and a day the course itself took is no reason.
  expect(
    why(
      room([12, 12]),
      [session('s1', '2027-01-04'), session('s2', '2027-01-05'), session('s3', '2027-01-06')],
      ['2027-01-05', '2027-01-06', '2027-01-07'],
      { sessions: [b], days: ['2027-01-04'] },
    ),
  ).toEqual({ s1: 'day-full', s2: 'order', s3: 'order' })
  // The week's budget is used up by the other course.
  expect(
    why(room([1, 12]), [session('s1', '2027-01-06')], ['2027-01-11'], { sessions: [b], days: ['2027-01-05'] }),
  ).toEqual({ s1: 'week-full' })
  // After the date where it stood, before it now; the one before it moved to keep the order, for the same date.
  expect(
    why(
      room([12, 12], new Map(), '2027-01-13'),
      [session('s1', '2027-01-12'), session('s2', '2027-01-14')],
      ['2027-01-07', '2027-01-08'],
    ),
  ).toEqual({ s2: 'in-time', s1: 'in-time' })
  // Two of the course on one day would be its heaviest; the week it left would be the heaviest of all.
  expect(
    why(room([12, 12]), [session('s1', '2027-01-04'), session('s2', '2027-01-04')], ['2027-01-04', '2027-01-05']),
  ).toEqual({ s2: 'lighter-day' })
  expect(
    why(room([12, 12]), [session('s1', '2027-01-08')], ['2027-01-11'], undefined, {
      peakWeek: 0.5,
      peakDay: 1,
      behind: false,
    }),
  ).toEqual({ s1: 'lighter-week' })
  // Nothing breaks: it moved for the rhythm and is not listed. A slot at fault has its own cause, and none here.
  expect(why(room([12, 12]), [session('s1', '2027-01-04')], ['2027-01-06'])).toEqual({})
  // Earlier in a course that stays behind its date: it ends sooner for it.
  expect(
    why(room([12, 12]), [session('s1', '2027-01-08')], ['2027-01-05'], undefined, {
      peakWeek: 12,
      peakDay: 1,
      behind: true,
    }),
  ).toEqual({ s1: 'sooner' })
  expect(why(room([12, 12], new Map([['s1', 'day-off']])), [session('s1', '2027-01-04')], ['2027-01-06'])).toEqual({})
})
