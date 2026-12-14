import { expect, test } from 'vitest'

import { m } from './paraglide/messages.js'

test('the counts of the day-off ask agree with their number in every language', () => {
  expect(m.day_off_ask_moves({ count: 1 }, { locale: 'en' })).toBe('Moves 1 session.')
  expect(m.day_off_ask_moves({ count: 3 }, { locale: 'en' })).toBe('Moves 3 sessions.')
  expect(m.day_off_ask_moves({ count: 1 }, { locale: 'es' })).toBe('Mueve 1 sesión.')
  expect(m.day_off_ask_moves({ count: 1 }, { locale: 'ru' })).toBe('Переносит 1 занятие.')
  expect(m.day_off_ask_moves({ count: 3 }, { locale: 'ru' })).toBe('Переносит 3 занятия.')
  expect(m.day_off_ask_moves({ count: 5 }, { locale: 'ru' })).toBe('Переносит 5 занятий.')
  expect(m.day_off_ask_no_room({ count: 1 }, { locale: 'en' })).toBe('No room found for 1 session. Pick another way.')
  expect(m.day_off_ask_late({ name: 'PyPy', day: '1 Feb', count: 1 }, { locale: 'en' })).toBe(
    'PyPy: 1 session after its deadline, 1 Feb.',
  )
})
