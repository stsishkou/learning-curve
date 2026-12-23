import { expect, test } from 'vitest'

import type { Plan, PlanEvent } from '../core/types'
import { fixturePlan } from '../fixtures'
import { sharedICS, type PlanShare, type ShareWords } from './share'

const words: ShareWords = {
  busy: 'Busy',
  study: 'Study',
  personal: 'Personal',
  kinds: { holiday: 'Holiday', off: 'Day off', sick: 'Sick leave', vacation: 'Vacation', note: 'Note', busy: 'Busy' },
}
const event = (uid: string, fields: Partial<PlanEvent>): PlanEvent => ({
  uid,
  calendar: 'personal',
  title: 'Кардиолог, ул. Ленина 5',
  start: '2026-12-01T12:00',
  end: '2026-12-01T13:00',
  description: 'секрет https://clinic.example',
  kind: 'personal',
  availability: 'busy',
  ...fields,
})
const plan: Plan = {
  ...fixturePlan,
  events: [
    event('personal-doctor', {}),
    event('personal-trip', { title: 'Горы', away: 'vacation', allDay: true, start: '2026-12-05', end: '2026-12-08' }),
    event('personal-label', { title: 'Канун', availability: 'free', allDay: true }),
    event('certs-agents', { calendar: 'certs', kind: 'study', title: 'Агенты (1/2)' }),
  ],
}
const share: PlanShare = {
  id: 'the-id',
  key: 'the-key',
  name: 'Me',
  locale: 'en',
  created: 0,
  study: 'busy',
  personal: 'busy',
}
const uids = new Map(plan.events.map((e, i) => [e.uid, `n${i}`]))
const served = (levels: Partial<PlanShare>) => sharedICS(plan, { ...share, ...levels }, words, uids, {})
const titles = (ics: string) => [...ics.matchAll(/^SUMMARY:(.*)\r$/gm)].map(([, title]) => title)

test('busy says when and nothing else: no title, note, place, category, calendar or uid of the plan', () => {
  const ics = served({})
  expect(titles(ics)).toEqual(['Busy', 'Busy', 'Busy'])
  expect(ics).toContain('DTSTART;TZID=Europe/Minsk:20261201T120000')
  expect(ics).not.toMatch(
    /DESCRIPTION|URL|CATEGORIES|X-LC|VALARM|personal|certs|Кардиолог|секрет|Агенты|Канун|the-id|the-key/,
  )
})

test('each side has its own level: the kind of time away, all of study, or nothing of either', () => {
  expect(titles(served({ personal: 'kind', study: 'none' }))).toEqual(['Personal', 'Vacation'])
  const open = served({ personal: 'busy', study: 'full' })
  expect(titles(open).filter((title) => title === 'Busy')).toHaveLength(2)
  expect(open).toContain('Агенты (1/2)')
  expect(open).not.toContain('Кардиолог')
  expect(titles(served({ personal: 'none', study: 'none' }))).toEqual([])
})
