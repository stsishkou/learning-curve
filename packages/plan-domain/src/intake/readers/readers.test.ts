import { describe, expect, test } from 'vitest'

import { parseModules } from '../../core/course-plan'
import { intakeCourses, intakePages, itemAt } from '../../fixtures'
import { draftCounts, draftLinks, draftText, type CourseDraft } from '../draft'
import { intakeAddress } from '../providers'
import { readCourse, type ReadStep } from './index'

/** The recorded answer to an address, its redirects followed. */
function recorded(url: string, hops = 5): string | undefined {
  const page = intakePages[url]
  if (page?.location && hops > 0) return recorded(new URL(page.location, url).href, hops - 1)
  return page?.status === 200 ? page.body : undefined
}

/** Reads a recorded course to its end, as the service does, and the addresses it asked for. */
function read(url: string): { step: ReadStep; asked: string[] } {
  const answer = intakeAddress(url)
  if (!answer.ok) throw new Error(`${url} is not read: ${answer.reason}`)
  const pages = new Map<string, string>()
  const asked: string[] = []
  for (;;) {
    const step = readCourse(answer.address, pages)
    if (!('need' in step)) return { step, asked }
    for (const need of step.need) {
      asked.push(need)
      const body = recorded(need)
      if (body === undefined) throw new Error(`no recording of ${need}`)
      pages.set(need, body)
    }
  }
}

function draftOf(url: string): CourseDraft {
  const { step } = read(url)
  if (!('draft' in step)) throw new Error(`${url} answered no draft`)
  return step.draft
}

describe('readCourse over the recorded pages', () => {
  test('DeepLearning.AI: one module of its lessons with their minutes, the optional ones left out', () => {
    const draft = draftOf(intakeCourses.deepLearningAi)
    expect(draft).toMatchObject({ provider: 'deeplearning-ai', source: 'page-data', name: 'AI Agents in LangGraph' })
    expect(draft.modules).toHaveLength(1)
    const module = itemAt(draft.modules)
    expect(module.title).toBe('AI Agents in LangGraph')
    expect(module.lessons.map((lesson) => lesson.title).slice(0, 2)).toEqual([
      'Introduction',
      'Build an Agent from Scratch',
    ])
    expect(draftCounts(draft)).toEqual({ modules: 1, lessons: 10, minutes: 103 })
    // The page's own total counts the optional lessons too.
    expect(draft.totalMinutes).toBe(107)
    expect(draft.shared).toBe(false)
  })

  test('Hugging Face: chapters as modules, sections as lessons with links, the stated rate quoted', () => {
    const draft = draftOf(intakeCourses.huggingFace)
    expect(draft).toMatchObject({ provider: 'hugging-face', name: 'LLM Course', totalMinutes: null, shared: false })
    expect(draft.modules).toHaveLength(14)
    expect(itemAt(draft.modules).title).toBe('Setup')
    const first = itemAt(draft.modules, 1)
    expect(first.title).toBe('Transformer models')
    expect(first.link).toBe('https://huggingface.co/learn/llm-course/chapter1/1')
    expect(first.lessons.some((lesson) => lesson.kind === 'quiz')).toBe(true)
    expect(draft.rate).toEqual({ quote: 'approximately 6-8 hours of work per week', hours: 7 })
    expect(draftCounts(draft).minutes).toBeNull()
  })

  test('Microsoft Learn: the path’s modules in its order, units with minutes, checks as quizzes', () => {
    const { step, asked } = read(intakeCourses.microsoftLearn)
    if (!('draft' in step)) throw new Error('no draft')
    const { draft } = step
    expect(draft).toMatchObject({ source: 'catalog', name: 'Get started with AI applications and agents on Azure' })
    expect(draft.totalMinutes).toBe(389)
    expect(draftCounts(draft)).toMatchObject({ modules: 8, lessons: 56 })
    expect(asked).toHaveLength(6)
    const first = itemAt(draft.modules)
    expect(first.link).toBe('https://learn.microsoft.com/en-us/training/modules/get-started-with-ai-in-azure/')
    expect(first.lessons.filter((lesson) => lesson.kind === 'quiz').map((lesson) => lesson.title)).toEqual([
      'Knowledge check',
    ])
    expect(first.minutes).toBeNull()
  })

  test('Google Skills: activities as lessons, the credential left out, the workload shared (IN-shared-total)', () => {
    const draft = draftOf(intakeCourses.googleSkills)
    expect(draft).toMatchObject({ source: 'json-ld', name: 'Introduction to Generative AI', totalMinutes: 45 })
    expect(draft.shared).toBe(true)
    const module = itemAt(draft.modules)
    expect(module.lessons.map((lesson) => lesson.kind)).toContain('quiz')
    expect(module.lessons[0]?.link).toBe('https://www.skills.google/course_templates/536/video/645344')
    expect(draft.modules.reduce((sum, m) => sum + (m.minutes ?? 0), 0)).toBeGreaterThanOrEqual(40)
    for (const m of draft.modules) expect((m.minutes ?? 0) % 5).toBe(0)

    const path = draftOf(intakeCourses.googleSkillsPath)
    expect(path.modules).toHaveLength(12)
    expect(path.shared).toBe(true)
    expect(itemAt(path.modules).link).toMatch(/^https:\/\/www\.skills\.google\//)
  })

  test('pages without a course answer none', () => {
    const answer = intakeAddress('https://huggingface.co/learn/llm-course/chapter1/1')
    if (!answer.ok) throw new Error('refused')
    expect(readCourse(answer.address, new Map([[answer.address.link, '<html></html>']]))).toEqual({ none: true })
  })
})

describe('the draft as New course’s text', () => {
  test('modules and their indented lessons read back as the same modules and lessons', () => {
    const draft = draftOf(intakeCourses.microsoftLearn)
    const modules = parseModules(draftText(draft))
    expect(modules.map((m) => m.title)).toEqual(draft.modules.map((m) => m.title))
    expect(modules.map((m) => m.lessons?.length)).toEqual(draft.modules.map((m) => m.lessons.length))
    expect(itemAt(modules).lessons?.filter((lesson) => lesson.kind === 'quiz')).toHaveLength(1)
    expect(draftLinks(draft)[itemAt(draft.modules).title]).toBe(itemAt(draft.modules).link)
  })

  test('lesson links and lengths survive the text; a shared length sits on the module', () => {
    const hf = parseModules(draftText(draftOf(intakeCourses.huggingFace)))
    expect(itemAt(itemAt(hf, 1).lessons ?? []).link).toBe('https://huggingface.co/learn/llm-course/chapter1/1')
    const dlai = parseModules(draftText(draftOf(intakeCourses.deepLearningAi)))
    expect((itemAt(dlai).lessons ?? []).reduce((sum, lesson) => sum + (lesson.minutes ?? 0), 0)).toBe(103)
    const google = draftOf(intakeCourses.googleSkills)
    expect(itemAt(parseModules(draftText(google))).minutes).toBe(itemAt(google.modules).minutes)
  })
})
