import { expect, test } from 'vitest'

import { goalOf, sessionBrief, withGoal } from './brief'

const brief = (description: string, title = 'Topic') => sessionBrief({ title, description })

test('a brief takes the course and module links, the goal and the free lines in order', () => {
  expect(
    brief(
      'Course: https://goo.gle/cps\nModule: https://partner.skills.google/paths/3581\nВойти в Google Skills.\nПролистать модули.\nDone: доступ есть.',
    ),
  ).toEqual({
    courseUrl: 'https://goo.gle/cps',
    moduleUrl: 'https://partner.skills.google/paths/3581',
    goal: 'доступ есть.',
    lines: ['Войти в Google Skills.', 'Пролистать модули.'],
    part: null,
    moduleMinutes: null,
  })
})

test('a module link equal to the course link is no module link, and its trailing words are a free line', () => {
  const { courseUrl, moduleUrl, lines } = brief(
    'Course: https://dabeaz-course.github.io/practical-python\nModule: https://dabeaz-course.github.io/practical-python (раздел 1. Introduction to Python)\nЧисла, строки.\nDone: упражнения решены.',
  )
  expect(courseUrl).toBe('https://dabeaz-course.github.io/practical-python')
  expect(moduleUrl).toBeNull()
  expect(lines).toEqual(['раздел 1. Introduction to Python', 'Числа, строки.'])
})

test('the generated line of New course gives the part and the module length and is not a free line', () => {
  expect(
    brief(
      'Course: https://partner.skills.google/paths/4740\nCraft ADK Agents with Persistent Memories (7 ч 15 мин), часть 2 из 8.',
      'Craft ADK Agents with Persistent Memories (2/8)',
    ),
  ).toEqual({
    courseUrl: 'https://partner.skills.google/paths/4740',
    moduleUrl: null,
    goal: null,
    lines: [],
    part: { index: 2, count: 8 },
    moduleMinutes: 435,
  })
  const single = brief('Course: https://x.test/c\nAccelerate Agent Development with Antigravity (1 ч).')
  expect(single.moduleMinutes).toBe(60)
  expect(single.part).toBeNull()
  expect(single.lines).toEqual([])
})

test("without a generated line the part comes from the title's counter", () => {
  expect(brief('Done: модель загружена.', 'Ch 2: Using Transformers (2/4)').part).toEqual({ index: 2, count: 4 })
  expect(brief('', 'Unit 0: Onboarding').part).toBeNull()
})

test('a label and a link alone, or a bare link, is the course link when no Course line is there', () => {
  expect(brief('Ссылка: https://a.test/x\nDone: всё').courseUrl).toBe('https://a.test/x')
  expect(brief('https://a.test/y').courseUrl).toBe('https://a.test/y')
  expect(brief('Course: https://a.test/c\nhttps://a.test/extra').lines).toEqual(['https://a.test/extra'])
})

test('a text without links or a goal has only free lines, and an empty one has nothing', () => {
  expect(brief('Резерв на случай отставания.')).toEqual({
    courseUrl: null,
    moduleUrl: null,
    goal: null,
    lines: ['Резерв на случай отставания.'],
    part: null,
    moduleMinutes: null,
  })
  expect(brief('  \n')).toEqual({
    courseUrl: null,
    moduleUrl: null,
    goal: null,
    lines: [],
    part: null,
    moduleMinutes: null,
  })
})

test('the first Done line is the goal; a later one stays a free line', () => {
  const { goal, lines } = brief('Done: one\nDone: two')
  expect(goal).toBe('one')
  expect(lines).toEqual(['Done: two'])
  expect(goalOf({ title: 't', description: 'Course: https://a.test\nDone:   tests pass ' })).toBe('tests pass')
  expect(goalOf({ title: 't', description: 'Done:' })).toBeNull()
})

test('a goal is written as the Done line, in place of the one there or at the end', () => {
  expect(withGoal('Course: https://a.test\nDone: old', 'new goal')).toBe('Course: https://a.test\nDone: new goal')
  expect(withGoal('Course: https://a.test\nСтрока.', 'goal')).toBe('Course: https://a.test\nСтрока.\nDone: goal')
  expect(withGoal('', 'goal')).toBe('Done: goal')
  expect(withGoal('Course: https://a.test\n', ' two\nlines ')).toBe('Course: https://a.test\nDone: two lines')
})
