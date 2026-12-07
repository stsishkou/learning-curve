import { expect, test } from 'vitest'

import { courseShort, splitCounter, titleInside, titleOutside } from './course-title'

const course = { name: 'Hugging Face: LLM Course', short: 'HF LLM' }
const unnamed = { name: 'Practical Python' }
const session = (title: string) => ({ title, kind: 'study' as const })

test('the course is named by the short name of its calendar, or by the calendar', () => {
  expect(courseShort(course)).toBe('HF LLM')
  expect(courseShort(unnamed)).toBe('Practical Python')
  expect(courseShort({ name: 'Practical Python', short: '  ' })).toBe('Practical Python')
})

test('outside the plan a session, a checkpoint and a review open with their course', () => {
  expect(titleOutside(session('Токенизаторы (1/2)'), course)).toBe('HF LLM — Токенизаторы (1/2)')
  expect(titleOutside({ title: 'Лаба 1: Deploy', kind: 'lab' }, unnamed)).toBe('Practical Python — Лаба 1: Deploy')
  expect(titleOutside({ title: 'Повтор: Токенизаторы (1/3)', kind: 'review' }, course)).toBe(
    'HF LLM — Повтор: Токенизаторы (1/3)',
  )
})

test('an event that is not a session of a course keeps its title outside the plan', () => {
  expect(titleOutside({ title: 'Спортзал', kind: 'personal' }, course)).toBe('Спортзал')
  expect(titleOutside({ title: 'Дедлайн: HF LLM', kind: 'milestone' }, course)).toBe('Дедлайн: HF LLM')
  expect(titleOutside(session('Токенизаторы'), undefined)).toBe('Токенизаторы')
})

test('a title that names a course itself is not given a second one', () => {
  expect(titleOutside(session('GE Agent Dev — ADK: tools (2/3)'), { name: 'Gemini Certs' })).toBe(
    'GE Agent Dev — ADK: tools (2/3)',
  )
  expect(titleOutside(session('HF LLM — Токенизаторы'), course)).toBe('HF LLM — Токенизаторы')
})

test('inside the plan only the exact course of the calendar is taken off a session', () => {
  expect(titleInside(session('HF LLM — Токенизаторы'), course)).toBe('Токенизаторы')
  expect(titleInside(session('GE Agent Dev — ADK'), course)).toBe('GE Agent Dev — ADK')
  expect(titleInside(session('HF LLM — '), course)).toBe('HF LLM — ')
  expect(titleInside({ title: 'HF LLM — встреча', kind: 'personal' }, course)).toBe('HF LLM — встреча')
  expect(titleInside(session('Обзор — что дальше'), course)).toBe('Обзор — что дальше')
})

test('a title splits into its topic and the counter of its part', () => {
  expect(splitCounter('ADK: tools (2/3)')).toEqual({ topic: 'ADK: tools', counter: '(2/3)' })
  expect(splitCounter('Буфер — догнать отставание')).toEqual({ topic: 'Буфер — догнать отставание', counter: null })
  expect(splitCounter('Unit (1/2) intro')).toEqual({ topic: 'Unit (1/2) intro', counter: null })
})
