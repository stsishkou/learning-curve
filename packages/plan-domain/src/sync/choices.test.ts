import { expect, test } from 'vitest'

import { isSession } from '../core/progress'
import { fixturePlan, itemAt } from '../fixtures'
import { parseCalendarSync } from './calendar-sync'
import {
  choicesOf,
  FIRST_CHOICES,
  LEGACY_CHOICES,
  modeOf,
  parseSyncChoices,
  splitOneWay,
  type SyncChoices,
} from './choices'

const [first, second] = fixturePlan.calendars

test('a calendar never chosen follows Send new plan calendars', () => {
  expect(modeOf({ calendars: {}, sendNew: true, saved: true }, 'any')).toBe('two-way')
  expect(modeOf({ calendars: {}, sendNew: false, saved: true }, 'any')).toBeNull()
  expect(modeOf({ calendars: { a: 'one-way' }, sendNew: false, saved: true }, 'a')).toBe('one-way')
})

test('off is not sent', () => {
  expect(modeOf({ calendars: { a: 'off' }, sendNew: true, saved: true }, 'a')).toBeNull()
})

test('a part written before choices sends everything Two-way, and a new connection waits for its choice', () => {
  expect(choicesOf(parseCalendarSync({ calendars: {}, lastRound: 1 }))).toEqual(LEGACY_CHOICES)
  expect(LEGACY_CHOICES).toEqual({ calendars: {}, sendNew: true, saved: true })
  expect(FIRST_CHOICES.saved).toBe(false)
  expect(choicesOf(parseCalendarSync({ calendars: { a: { id: 'c-a', summary: 'A' } } }))).toEqual(LEGACY_CHOICES)
  expect(choicesOf(parseCalendarSync(null))).toEqual(FIRST_CHOICES)
  expect(choicesOf({ ...parseCalendarSync(null), choices: { ...FIRST_CHOICES, saved: true } }).saved).toBe(true)
})

test('choices read from a file drop what is not a choice', () => {
  expect(
    parseSyncChoices({ calendars: { a: 'two-way', b: 'one-way', c: 'off', d: 'both', e: 1 }, sendNew: false }),
  ).toEqual({ calendars: { a: 'two-way', b: 'one-way', c: 'off' }, sendNew: false, saved: false })
  expect(parseSyncChoices({ calendars: {}, sendNew: true, saved: true })).toEqual(LEGACY_CHOICES)
  expect(parseSyncChoices(null)).toBeUndefined()
  expect(parseSyncChoices('two-way')).toBeUndefined()
})

test('only the proposals of One-way calendars are set aside', () => {
  if (!first || !second) throw new Error('The fixture has two calendars')
  const inFirst = itemAt(fixturePlan.events.filter((e) => isSession(e) && e.calendar === first.id))
  const inSecond = itemAt(fixturePlan.events.filter((e) => isSession(e) && e.calendar === second.id))
  const proposals = [{ uid: inFirst.uid }, { uid: inSecond.uid }, { uid: 'not-in-the-plan' }]
  const choices: SyncChoices = { calendars: { [first.id]: 'one-way' }, sendNew: true, saved: true }
  expect(splitOneWay(fixturePlan, choices, proposals)).toEqual({
    twoWay: [{ uid: inSecond.uid }, { uid: 'not-in-the-plan' }],
    oneWay: [{ uid: inFirst.uid }],
  })
})
