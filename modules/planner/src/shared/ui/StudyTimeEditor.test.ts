import { m } from '@lc/i18n/messages'
import { expect, test } from 'vitest'

import { addedWindow, studyTimeProblem, studyTimeText, weekdayName } from './StudyTimeEditor'

/** A morning and an evening on `day`, the evening first as the person may have typed them */
const split = (day: number) => [
  { day, from: '20:00', to: '22:00' },
  { day, from: '07:00', to: '08:00' },
]

test('the study time in a line joins the windows of a day, and the days in a row that keep the same ones', () => {
  const text = studyTimeText([
    ...split(1),
    ...split(2),
    { day: 3, from: '07:00', to: '08:00' },
    { day: 6, from: '10:00', to: '12:00' },
  ])
  expect(text).toBe(
    `${weekdayName(1)}–${weekdayName(2)} 07:00–08:00 + 20:00–22:00, ${weekdayName(3)} 07:00–08:00, ${weekdayName(6)} 10:00–12:00`,
  )
})

test('windows of one day that overlap or meet are a problem; a gap between them, or another day, is not', () => {
  const overlap = m.study_time_overlap({ day: weekdayName(1) })
  expect(studyTimeProblem(split(1))).toBeNull()
  const meeting = [
    { day: 1, from: '07:00', to: '08:00' },
    { day: 1, from: '08:00', to: '09:00' },
  ]
  expect(studyTimeProblem(meeting)).toBe(overlap)
  const inside = [
    { day: 1, from: '07:00', to: '12:00' },
    { day: 1, from: '08:00', to: '09:00' },
  ]
  expect(studyTimeProblem(inside)).toBe(overlap)
  const days = [
    { day: 1, from: '07:00', to: '09:00' },
    { day: 2, from: '08:00', to: '10:00' },
  ]
  expect(studyTimeProblem(days)).toBeNull()
})

test('an end before the start runs past midnight; only an end at the start is a problem', () => {
  expect(studyTimeProblem([{ day: 2, from: '22:00', to: '01:00' }])).toBeNull()
  expect(
    studyTimeProblem([
      { day: 2, from: '07:00', to: '08:00' },
      { day: 2, from: '22:00', to: '01:00' },
    ]),
  ).toBeNull()
  expect(studyTimeProblem([{ day: 2, from: '22:00', to: '22:00' }])).toBe(m.study_time_invalid({ day: weekdayName(2) }))
})

const into = (day: number, next: number) =>
  m.study_time_into_next_day({ day: weekdayName(day), next: weekdayName(next) })

test("the hours after midnight may meet the next day's, not overlap them, Sunday's and Monday's as well", () => {
  const night = { day: 2, from: '22:00', to: '01:00' }
  expect(studyTimeProblem([night, { day: 3, from: '00:30', to: '02:00' }])).toBe(into(2, 3))
  expect(studyTimeProblem([night, { day: 3, from: '01:00', to: '02:00' }])).toBeNull()
  const sunday = { day: 0, from: '23:00', to: '01:00' }
  expect(studyTimeProblem([{ day: 1, from: '00:30', to: '02:00' }, sunday])).toBe(into(0, 1))
})

test('an added window is an hour, an hour after the last one ends, or an hour before the first when the day is late', () => {
  expect(addedWindow([{ from: '07:00', to: '08:00' }])).toEqual({ from: '09:00', to: '10:00' })
  expect(addedWindow(split(1))).toEqual({ from: '23:00', to: '24:00' })
  expect(addedWindow([{ from: '19:00', to: '23:00' }])).toEqual({ from: '17:00', to: '18:00' })
  expect(addedWindow([{ from: '22:00', to: '01:00' }])).toEqual({ from: '20:00', to: '21:00' })
  expect(addedWindow([{ from: '01:00', to: '23:30' }])).toBeNull()
})
