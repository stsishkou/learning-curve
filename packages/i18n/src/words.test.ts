import { expect, test } from 'vitest'

import mac from '../../../apps/apple/Mac/Localizable.xcstrings?raw'
import en from '../messages/en.json'
import es from '../messages/es.json'
import ru from '../messages/ru.json'
import { m } from './paraglide/messages.js'

const texts = (messages: object) => Object.values(messages).map((value) => JSON.stringify(value))

test('one word per idea: missed, waiting, skipped, not done and reschedule read the same everywhere', () => {
  expect([m.missed({}, { locale: 'ru' }), m.missed({}, { locale: 'en' }), m.missed({}, { locale: 'es' })]).toEqual([
    'не отмечено',
    'not marked',
    'sin marcar',
  ])
  expect(m.waiting_mark({}, { locale: 'ru' })).toBe('ждёт отметки')
  expect(m.skipped_mark({}, { locale: 'ru' })).toBe('пропущено')
  expect(m.dash_missed({}, { locale: 'ru' })).toBe('Не сделано')
  expect(m.reschedule_rebalance({}, { locale: 'ru' })).toBe('Перепланировать')
  expect(m.reschedule_rebalance({}, { locale: 'en' })).toBe('Reschedule')
  expect(m.reschedule_rebalance({}, { locale: 'es' })).toBe('Reprogramar')
})

test('the words that stood for the same ideas are gone from every message', () => {
  const gone: [object, RegExp[]][] = [
    [ru, [/без отметки/i, /пропущенн\S* занят/i, /перераспредел/i, /перебаланс/i, /догнать пропущенное/i]],
    [en, [/re-balanc/i, /rebalanc/i, /\bmissed\b/i]],
    // The forecast is «previsión» in Spanish, on the card, the tile, the burn-up and the help alike.
    [es, [/reequilibr/i, /redistribu/i, /perdid/i, /pronóstic/i]],
  ]
  for (const [messages, words] of gone) {
    const found = texts(messages).filter((text) => words.some((word) => word.test(text)))
    expect(found).toEqual([])
  }
})

/** The messages that name the pace, the hours spent ÷ the planned hours of logged sessions (SC-one-pace) */
const PACE = [
  'catchup_hint_pace',
  'catchup_nothing',
  'catchup_pace_hint',
  'dash_forecast_hint',
  'dash_forecast_none',
  'dash_forecast_pace',
  'dash_forecast_title',
  'dash_pace_wait',
  'dash_section_pace',
  'focus_check_why',
  'focus_logged_pace_all',
  'focus_logged_pace_course',
  'focus_pace_all',
  'focus_pace_course',
  'help_burnup',
  'help_courses',
  'help_focus',
  'help_forecast_advice_fill',
  'help_forecast_legend_left',
  'help_forecast_legend_pace',
  'log_done_hint',
  'pace_note_logged',
  'pace_wait_n',
  'spent_hint',
  'unlogged_bar',
]

test('темп, pace and ritmo name only the pace; every other ratio says what it covers (SC-one-pace)', () => {
  const word: [object, RegExp][] = [
    [ru, /темп/i],
    [en, /\bpace/i],
    [es, /ritmo/i],
  ]
  for (const [messages, pace] of word) {
    const saying = Object.entries(messages)
      .filter(([, value]) => pace.test(JSON.stringify(value).replaceAll(/\{[^}]*\}/g, '')))
      .map(([key]) => key)
      .toSorted()
    expect(saying).toEqual(PACE)
  }
})

/** The Mac app's strings that name the pace (SC-one-pace) */
const MAC_PACE = [
  'At this pace the work runs out before the plan ends. Days to spare: %lld',
  "At this pace the work runs past the plan's end. Days over: %lld",
  'At this pace, with each week doing %lld%% of its plan, the work runs out before the plan ends. Days to spare: %lld',
  "At this pace, with each week doing %lld%% of its plan, the work runs past the plan's end. Days over: %lld",
]

const field = (value: unknown, key: string): unknown => {
  if (value === null || typeof value !== 'object') return undefined
  const entries: [string, unknown][] = Object.entries(value)
  return entries.find(([name]) => name === key)?.[1]
}

/** What a string of the Mac app says in `locale` */
const said = (entry: unknown, locale: string): string => {
  const text = field(field(field(field(entry, 'localizations'), locale), 'stringUnit'), 'value')
  return typeof text === 'string' ? text : ''
}

test('the Mac app says темп, pace and ritmo only of the pace too (SC-one-pace)', () => {
  const table = field(JSON.parse(mac), 'strings')
  if (table === null || typeof table !== 'object') throw new Error('Localizable.xcstrings has no strings')
  const word: [string, RegExp][] = [
    ['ru', /темп/i],
    ['en', /\bpace/i],
    ['es', /ritmo/i],
  ]
  for (const [locale, pace] of word) {
    const saying = Object.entries(table)
      .filter(([, entry]) => pace.test(said(entry, locale)))
      .map(([key]) => key)
      .toSorted()
    expect(saying).toEqual(MAC_PACE)
  }
})
