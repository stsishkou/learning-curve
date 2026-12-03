import { describe, expect, test } from 'vitest'

import { parseLocal } from './dates'
import { parseStudyTime, studyDayOf, windowsByDay } from './study-window'

const TUESDAY = 2
const WEDNESDAY = 3

describe('a study window past midnight', () => {
  test('a window whose end is before its start ends the next day, and midnight as an end is 24:00', () => {
    const night = [{ day: TUESDAY, from: '22:00', to: '01:00' }]
    expect(parseStudyTime(night)).toEqual(night)
    expect(windowsByDay(night).get(TUESDAY)).toEqual([{ open: 22 * 60, close: 25 * 60 }])
    // Midnight as an end is written 24:00, however it was typed.
    expect(parseStudyTime([{ day: TUESDAY, from: '22:00', to: '00:00' }])).toEqual([
      { day: TUESDAY, from: '22:00', to: '24:00' },
    ])
  })

  test('a window is shorter than a day and starts before midnight', () => {
    expect(parseStudyTime([{ day: TUESDAY, from: '22:00', to: '22:00' }])).toBeNull()
    expect(parseStudyTime([{ day: TUESDAY, from: '24:00', to: '01:00' }])).toBeNull()
  })

  test('the part after midnight shares no time with the next day, Sunday into Monday as well', () => {
    const night = { day: TUESDAY, from: '22:00', to: '01:00' }
    expect(parseStudyTime([night, { day: WEDNESDAY, from: '00:30', to: '02:00' }])).toBeNull()
    // Each study day keeps its own free time, so windows of two days may touch.
    expect(parseStudyTime([night, { day: WEDNESDAY, from: '01:00', to: '02:00' }])).not.toBeNull()
    expect(
      parseStudyTime([
        { day: 0, from: '23:00', to: '01:00' },
        { day: 1, from: '00:30', to: '02:00' },
      ]),
    ).toBeNull()
  })
})

describe('the study day of a moment', () => {
  const byDay = windowsByDay([{ day: TUESDAY, from: '22:00', to: '02:00' }])

  test('after midnight, inside a window that began the evening before, it is that evening', () => {
    expect(studyDayOf(parseLocal('2026-12-02T00:30'), byDay)).toBe(parseLocal('2026-12-01T00:00'))
    expect(studyDayOf(parseLocal('2026-12-01T23:00'), byDay)).toBe(parseLocal('2026-12-01T00:00'))
  })

  test('anywhere else it is the day it falls on', () => {
    expect(studyDayOf(parseLocal('2026-12-02T02:00'), byDay)).toBe(parseLocal('2026-12-02T00:00'))
    expect(studyDayOf(parseLocal('2026-12-03T00:30'), byDay)).toBe(parseLocal('2026-12-03T00:00'))
    expect(studyDayOf(parseLocal('2026-12-02T00:30'), new Map())).toBe(parseLocal('2026-12-02T00:00'))
  })
})
