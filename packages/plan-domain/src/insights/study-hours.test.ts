import { expect, test } from 'vitest'

import { HOUR, parseLocal, toLocalString } from '../core/dates'
import type { Plan, PlanEvent, StudyWindow } from '../core/types'
import { BEST_HOURS_AT, bestHours, measuredSittings, realHours, studyHoursOffer } from './study-hours'

const MINUTE = 60_000
const WEEKDAYS_11_14: StudyWindow[] = [1, 2, 3, 4, 5].map((day) => ({ day, from: '11:00', to: '14:00' }))

const planOf = (events: PlanEvent[], studyTime?: StudyWindow[]): Plan => ({
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-25',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2027-03-01',
    ...(studyTime ? { studyTime } : {}),
  },
  calendars: [
    { id: 'certs', name: 'Certs', color: '#2F5BEA', isNew: false },
    { id: 'hfllm', name: 'HF', color: '#C98A0B', isNew: false },
  ],
  events,
})

let made = 0
/** A done session measured by the stopwatch from `began`, planned at an hour */
const sat = (began: string, actual: number, more: Partial<PlanEvent> = {}): PlanEvent => {
  made += 1
  return {
    uid: `s${made}`,
    calendar: 'certs',
    title: `S${made}`,
    start: began,
    end: toLocalString(parseLocal(began) + HOUR),
    description: '',
    kind: 'study',
    availability: 'busy',
    done: true,
    measured: true,
    began,
    actual,
    ...more,
  }
}
const open = (start: string): PlanEvent => ({
  uid: `o${start}`,
  calendar: 'certs',
  title: 'Open',
  start,
  end: toLocalString(parseLocal(start) + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
})

/** The owner's thirteen measured sittings by their real starts, 30 Nov – 5 Dec 2026. */
const OWNER = [
  sat('2026-11-30T09:40', 50),
  sat('2026-12-01T10:30', 60),
  sat('2026-12-02T11:05', 55),
  sat('2026-12-03T12:10', 60),
  sat('2026-12-04T13:00', 55),
  sat('2026-11-30T15:10', 50),
  sat('2026-12-01T16:00', 60),
  sat('2026-12-02T16:40', 70),
  sat('2026-12-03T23:05', 60),
  sat('2026-12-05T00:20', 70),
  sat('2026-12-02T01:00', 90),
  sat('2026-12-01T20:00', 45),
  sat('2026-11-30T07:00', 30),
]
const NOW = parseLocal('2026-12-06T12:00')

test('a measured sitting is a done, unskipped session with the stopwatch start, its real end and its place', () => {
  const { measured: _measured, ...recalled } = sat('2026-12-02T15:00', 60)
  const plan = planOf(
    [
      sat('2026-12-02T11:05', 55, { paused: 10 }),
      recalled,
      sat('2026-12-02T16:00', 60, { skipped: true }),
      open('2026-12-09T11:00'),
    ],
    WEEKDAYS_11_14,
  )
  const [only, ...rest] = measuredSittings(plan)
  expect(rest).toEqual([])
  expect(only).toMatchObject({ actual: 55, paused: 10, planned: 60, inside: true })
  expect(only && (only.end - only.start) / MINUTE).toBe(65)
})

test('the real hours of the owner: three stretches, the lone morning and evening sittings left out', () => {
  expect(realHours(measuredSittings(planOf(OWNER, WEEKDAYS_11_14)))).toEqual([
    { from: '09:30', to: '14:00', sittings: 5 },
    { from: '15:00', to: '18:00', sittings: 3 },
    { from: '23:00', to: '02:30', sittings: 3 },
  ])
})

/** The owner's thirteen sittings as the stopwatch kept them, 3–10 Dec 2026: two paused 279 and 244 minutes. */
const OWNER_KEPT = [
  sat('2026-12-03T10:25', 77),
  sat('2026-12-03T12:28', 75, { paused: 54 }),
  sat('2026-12-03T15:57', 59),
  sat('2026-12-03T23:24', 83),
  sat('2026-12-04T09:34', 73, { paused: 279 }),
  sat('2026-12-04T16:51', 43),
  sat('2026-12-08T00:59', 62),
  sat('2026-12-08T15:48', 37, { paused: 23 }),
  sat('2026-12-08T23:07', 49, { paused: 3 }),
  sat('2026-12-09T10:05', 52, { paused: 244 }),
  sat('2026-12-09T15:20', 53, { paused: 6 }),
  sat('2026-12-10T15:02', 40, { paused: 14 }),
  sat('2026-12-10T16:14', 49),
]

test('a pause of half an hour or less stays in the sitting; a longer one is a break, and the sitting ends with its work', () => {
  const sittings = measuredSittings(planOf(OWNER_KEPT))
  const at = (began: string) => sittings.find((s) => s.start === parseLocal(began))
  expect(at('2026-12-08T15:48')).toMatchObject({ paused: 23, end: parseLocal('2026-12-08T16:48') })
  expect(at('2026-12-04T09:34')).toMatchObject({ paused: 0, end: parseLocal('2026-12-04T10:47') })
  expect(realHours(sittings)).toEqual([
    { from: '09:30', to: '14:00', sittings: 4 },
    { from: '15:00', to: '18:00', sittings: 6 },
    { from: '23:00', to: '02:30', sittings: 3 },
  ])
  const morning = bestHours(planOf(OWNER_KEPT)).bands.find((b) => b.band === 'morning')
  expect(morning?.pausedPerHour).toBe(0)
})

test('below six measured sittings there are no real hours, and at most the three fullest stretches are kept', () => {
  expect(realHours(measuredSittings(planOf(OWNER.slice(0, 5))))).toBeNull()
  const four = [
    ...['08:00', '08:30', '09:00', '09:10'].map((t, i) => sat(`2026-12-0${i + 1}T${t}`, 30)),
    ...['12:00', '12:30', '12:40'].map((t, i) => sat(`2026-12-0${i + 1}T${t}`, 30)),
    ...['15:00', '15:30'].map((t, i) => sat(`2026-12-0${i + 1}T${t}`, 30)),
    ...['18:00', '18:30'].map((t, i) => sat(`2026-12-0${i + 1}T${t}`, 90)),
  ]
  expect(realHours(measuredSittings(planOf(four)))).toEqual([
    { from: '08:00', to: '10:00', sittings: 4 },
    { from: '12:00', to: '13:30', sittings: 3 },
    { from: '18:00', to: '20:00', sittings: 2 },
  ])
})

test('the offer puts the real hours on the study days, counts what starts outside and the room a week holds', () => {
  const plan = planOf([...OWNER, open('2026-12-07T10:00'), open('2026-12-07T19:00'), open('2026-12-12T10:00')])
  const offer = studyHoursOffer(plan, NOW)
  expect(offer).toMatchObject({ measured: 13, guessed: true, openOutside: 2, weekRoom: 55, night: true })
  expect(offer.proposal?.filter((w) => w.day === 1)).toEqual([
    { day: 1, from: '09:30', to: '14:00' },
    { day: 1, from: '15:00', to: '18:00' },
    { day: 1, from: '23:00', to: '02:30' },
  ])
  expect(new Set(offer.proposal?.map((w) => w.day))).toEqual(new Set([1, 2, 3, 4, 5]))
  const kept = studyHoursOffer(planOf(OWNER, WEEKDAYS_11_14), NOW)
  expect(kept).toMatchObject({ outside: 10, guessed: false, weekBefore: 15, weekRoom: 55 })
  const days = studyHoursOffer(planOf(OWNER.slice(0, 8), WEEKDAYS_11_14), NOW)
  expect(days.proposal?.some((w) => w.to === '02:30')).toBe(false)
  expect(days.night).toBe(false)
})

test('nothing is offered when the windows are the real hours already, or too few sittings show any', () => {
  const real = studyHoursOffer(planOf(OWNER), NOW).proposal ?? []
  expect(studyHoursOffer(planOf(OWNER, real), NOW).proposal).toBeNull()
  expect(studyHoursOffer(planOf(OWNER.slice(0, 4)), NOW)).toMatchObject({ hours: null, proposal: null, weekRoom: 0 })
})

/** A repeatable spread of ratios around 1, ±`spread` */
function noise(seed: number, spread: number) {
  let state = seed
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31
    return 1 + spread * (2 * (state / 2 ** 31) - 1)
  }
}

/** `perBand` sittings in each band, at ratio × noise, over consecutive days from 1 Dec */
function banded(perBand: number, ratios: Record<'morning' | 'day' | 'evening', number>, spread: number, seed = 7) {
  const next = noise(seed, spread)
  const hours = { morning: '09:00', day: '14:00', evening: '21:00' } as const
  return (['morning', 'day', 'evening'] as const).flatMap((band) =>
    Array.from({ length: perBand }, (_, i) => {
      const day = toLocalString(parseLocal('2026-12-01T00:00') + i * 24 * HOUR).slice(0, 10)
      return sat(`${day}T${hours[band]}`, Math.round(60 * ratios[band] * next()), {
        paused: band === 'evening' ? 6 : 0,
        unfinished: band === 'evening' && i % 4 === 0,
      })
    }),
  )
}

test('«Лучшие часы» name nothing below sixty measured sittings, however clear the bands look', () => {
  const best = bestHours(planOf(banded(15, { morning: 1, day: 0.7, evening: 1.4 }, 0.02)))
  expect(best).toMatchObject({ measured: 45, settled: false, best: null })
  expect(best.bands.map((b) => b.sittings)).toEqual([15, 15, 15])
  const evening = best.bands.find((b) => b.band === 'evening')
  expect(evening?.pausedPerHour).toBeGreaterThan(0)
  expect(evening?.unfinished).toBeCloseTo(4 / 15)
})

test('from sixty on a real gap is named, with its shrunk ratio against the others', () => {
  const best = bestHours(planOf(banded(22, { morning: 1, day: 0.8, evening: 1.3 }, 0.1)))
  expect(best.settled).toBe(true)
  expect(best.measured).toBeGreaterThanOrEqual(BEST_HOURS_AT)
  expect(best.best?.band).toBe('day')
  expect(best.best && best.best.others / best.best.ratio).toBeGreaterThanOrEqual(1.15)
})

test('from sixty on noise alone names no band', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    expect(bestHours(planOf(banded(22, { morning: 1, day: 1, evening: 1 }, 0.3, seed))).best).toBeNull()
  }
})

test("a slow course studied in the evening does not make the evening slow: each course's own pace is taken out", () => {
  const evenings = banded(22, { morning: 1, day: 1, evening: 1.5 }, 0.1).map((e) =>
    e.start.slice(11) === '21:00' ? { ...e, calendar: 'hfllm' } : e,
  )
  expect(bestHours(planOf(evenings)).best).toBeNull()
})
