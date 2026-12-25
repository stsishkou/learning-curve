import { expect, test } from 'vitest'

import { PlanChangeError } from '../core/changes'
import { addDays, ymd } from '../core/dates'
import { fixtureNow, fixturePlan } from '../fixtures'
import { quickUpdate } from './quick'
import { previewUpdate } from './update'

const tomorrow = addDays(ymd(fixtureNow), 1)

test('a typed line becomes one event in the own calendar of the person, and the update adds it', () => {
  const { event, changes } = quickUpdate(fixturePlan, 'Dentist tomorrow 14:00 30 min', fixtureNow)
  expect(event).toEqual({
    calendar: 'personal',
    title: 'Dentist',
    start: `${tomorrow}T14:00`,
    end: `${tomorrow}T14:30`,
    description: '',
    availability: 'busy',
  })
  const preview = previewUpdate(fixturePlan, changes, fixtureNow)
  expect(preview.problem).toBeNull()
  expect(preview.diff.added.map((e) => e.title)).toEqual(['Dentist'])
})

test('a line may name the calendar it goes into', () => {
  const course = fixturePlan.calendars.find((c) => c.id !== 'personal')
  if (!course) throw new Error('the fixture has a course')
  expect(quickUpdate(fixturePlan, 'Notes tomorrow 9:00', fixtureNow, course.id).event.calendar).toBe(course.id)
})

test('a line without a time, or into a calendar the plan lacks, is refused with what is wrong', () => {
  expect(() => quickUpdate(fixturePlan, 'Dentist tomorrow', fixtureNow)).toThrow(PlanChangeError)
  expect(() => quickUpdate(fixturePlan, 'Dentist 14:00', fixtureNow, 'nope')).toThrow('Unknown calendar "nope"')
})
