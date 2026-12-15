import { expect, test } from 'vitest'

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
    [es, [/reequilibr/i, /redistribu/i, /perdid/i]],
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
