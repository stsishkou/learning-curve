import { describe, expect, test } from 'vitest'

import { parseModules } from '../core/course-plan'
import { pastedSyllabi } from '../fixtures'
import { draftText, type CourseDraft } from './draft'
import { readPasted } from './paste'

const KINDS = { lab: 'Lab', quiz: 'Quiz', exam: 'Exam' }

function draftOf(text: string, defaultMinutes: number | null = 60): CourseDraft {
  const draft = readPasted(text, { defaultMinutes })
  if (!draft) throw new Error('no draft')
  return draft
}

describe('readPasted over the pasted samples', () => {
  test('a MOOC syllabus: weeks group their items, type lines give the lengths, the chrome is dropped (IN-paste-reader)', () => {
    const draft = draftOf(pastedSyllabi.mooc, null)
    expect(draft).toMatchObject({ provider: 'pasted', name: 'Machine Learning Foundations', guessed: 0 })
    expect(draftText(draft, KINDS)).toBe(
      [
        'Week 1: Introduction',
        '  Welcome to the course — 6 мин',
        '  What is machine learning? — 12 мин',
        '  Supervised and unsupervised learning — 20 мин',
        '  Quiz: Week 1 check — 15 мин',
        'Week 2: Linear regression',
        '  Cost function — 9 мин',
        '  Gradient descent — 1 ч 3 мин',
        '  Lab: Practice lab: Linear regression — 1 ч 30 мин',
        'Week 3: Classification',
        '  Logistic regression — 14 мин',
        '  Overfitting — 25 мин',
      ].join('\n'),
    )
  })

  test('a school list in Russian: numbers stripped, lengths in four forms, the default for the rest, the exam kept (IN-paste-reader, IN-paste-default)', () => {
    const draft = draftOf(pastedSyllabi.school)
    expect(draft.name).toBe('Биология, 9 класс — программа')
    expect(draft.guessed).toBe(2)
    const text = draftText(draft, KINDS)
    expect(text).toBe(
      [
        'Клетка — основа жизни — 2 ч',
        'Обмен веществ и энергия — 1 ч 30 мин',
        'Размножение и развитие организмов — 1 ч 30 мин',
        'Основы генетики — 45 мин',
        'Эволюция — 1 ч',
        'Экосистемы — 1 ч',
        'Повторение перед экзаменом — 2 ч',
        'Exam: Итоговая работа — 2 ч',
      ].join('\n'),
    )
    // What the dialog writes is what New course reads back, lengths and kinds included.
    expect(parseModules(text).map((m) => [m.title, m.minutes, m.kind])).toContainEqual(['Итоговая работа', 120, 'exam'])
  })

  test('a Spanish video course: sections, one reading for every two-part time, a length on the next line (IN-paste-reader)', () => {
    const draft = draftOf(pastedSyllabi.video, null)
    expect(draft.name).toBeNull()
    // 05:32 can only be minutes and seconds, so 3:20 beside it is too.
    expect(draft.twoPart).toEqual({ count: 3, read: 'ms' })
    expect(draftText(draft, KINDS)).toBe(
      [
        'Sección 1: Primeros pasos',
        '  Presentación — 6 мин',
        '  Instalación del entorno — 13 мин',
        '  Tu primer programa — 4 мин',
        'Sección 2: Datos y funciones',
        '  Variables y tipos — 22 мин',
        '  Funciones — 38 мин',
        '  Ejercicio: Calculadora — 1 ч 15 мин',
        'Sección 3: Proyecto final',
        '  Planificación — 45 мин',
        '  Quiz: Repaso — 10 мин',
        '  Entrega y revisión',
      ].join('\n'),
    )

    // All-small times stay a guess: hours and minutes first, the other reading on the person's switch.
    const guessed = draftOf(pastedSyllabi.clips, null)
    expect(guessed.twoPart).toEqual({ count: 3, read: 'hm' })
    expect(draftText(guessed, KINDS)).toContain('Intro — 3 ч 20 мин')
    const switched = readPasted(pastedSyllabi.clips, { defaultMinutes: null, twoPart: 'ms' })
    expect(switched && draftText(switched, KINDS)).toContain('Intro — 4 мин')
  })
})
