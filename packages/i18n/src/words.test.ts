import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { m } from './paraglide/messages.js'

const texts = (locale: string) =>
  Object.values(JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'))).map((value) =>
    JSON.stringify(value),
  )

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
  const gone = {
    ru: [/без отметки/i, /пропущенн\S* занят/i, /перераспредел/i, /перебаланс/i, /догнать пропущенное/i],
    en: [/re-balanc/i, /rebalanc/i, /\bmissed\b/i],
    es: [/reequilibr/i, /redistribu/i, /perdid/i],
  }
  for (const [locale, words] of Object.entries(gone)) {
    const found = texts(locale).filter((text) => words.some((word) => word.test(text)))
    expect(found, locale).toEqual([])
  }
})
