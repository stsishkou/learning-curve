import { describe, expect, test } from 'vitest'

import { INTAKE_PROVIDERS, intakeAddress, KNOWN_REFUSALS } from './providers'

describe('intakeAddress', () => {
  test('only a provider’s host is read; any other host is refused before a fetch (IN-sites-list)', () => {
    expect(intakeAddress('learn.deeplearning.ai/courses/ai-agents-in-langgraph')).toMatchObject({
      ok: true,
      address: { link: 'https://learn.deeplearning.ai/courses/ai-agents-in-langgraph' },
    })
    expect(intakeAddress('mailto:someone')).toMatchObject({ ok: false, reason: 'invalid' })
    expect(intakeAddress('https://learn.deeplearning.ai/courses/ai-agents-in-langgraph/lesson/qyrpc/x')).toMatchObject({
      ok: true,
      address: { provider: 'deeplearning-ai', slug: 'ai-agents-in-langgraph' },
    })
    expect(intakeAddress('https://www.deeplearning.ai/short-courses/ai-agents-in-langgraph/')).toMatchObject({
      ok: true,
      address: { link: 'https://learn.deeplearning.ai/courses/ai-agents-in-langgraph' },
    })
    expect(intakeAddress('http://huggingface.co/learn/llm-course/chapter1/1')).toMatchObject({
      ok: true,
      address: {
        provider: 'hugging-face',
        course: 'llm-course',
        link: 'https://huggingface.co/learn/llm-course/chapter1/1',
      },
    })
    expect(intakeAddress('https://learn.microsoft.com/EN-US/training/paths/get-started-ai-apps-agents')).toMatchObject({
      ok: true,
      address: { provider: 'microsoft-learn', locale: 'en-us', slug: 'get-started-ai-apps-agents' },
    })
    expect(intakeAddress('https://www.skills.google/paths/2150/course_templates/536')).toMatchObject({
      ok: true,
      address: { provider: 'google-skills', kind: 'course', link: 'https://www.skills.google/course_templates/536' },
    })
    expect(intakeAddress('https://www.udemy.com/course/x/')).toEqual({
      ok: false,
      reason: 'unknown-site',
      host: 'www.udemy.com',
      provider: null,
    })
    expect(intakeAddress('https://evil.huggingface.co.example/learn/x')).toMatchObject({
      ok: false,
      reason: 'unknown-site',
    })
    expect(intakeAddress('не ссылка')).toMatchObject({ ok: false, reason: 'invalid' })
    expect(intakeAddress('ftp://huggingface.co/learn/x')).toMatchObject({ ok: false, reason: 'invalid' })
    expect(intakeAddress('https://me:pw@huggingface.co/learn/x')).toMatchObject({ ok: false, reason: 'invalid' })
  })

  test('a site whose terms forbid automated access is refused by name (IN-sites-terms)', () => {
    expect(intakeAddress('https://www.coursera.org/learn/machine-learning')).toEqual({
      ok: false,
      reason: 'terms',
      host: 'www.coursera.org',
      provider: 'Coursera',
    })
    expect(intakeAddress('https://www.linkedin.com/learning/x')).toMatchObject({
      reason: 'terms',
      provider: 'LinkedIn Learning',
    })
    expect(intakeAddress('https://explore.skillbuilder.aws/learn/course/1')).toMatchObject({ reason: 'terms' })
  })

  test('a provider’s page its reader does not know is refused with the kind it takes (IN-page-kind)', () => {
    expect(intakeAddress('https://learn.microsoft.com/en-us/training/modules/get-started-with-ai-in-azure/')).toEqual({
      ok: false,
      reason: 'page',
      host: 'learn.microsoft.com',
      provider: 'Microsoft Learn',
      takes: 'learn.microsoft.com/…/training/paths/…',
    })
    expect(intakeAddress('https://huggingface.co/models')).toMatchObject({
      reason: 'page',
      provider: 'Hugging Face Learn',
    })
    expect(intakeAddress('https://learn.deeplearning.ai/')).toMatchObject({ reason: 'page' })
  })

  test('every site on either list has its terms recorded with the day they were read', () => {
    for (const { terms } of [...INTAKE_PROVIDERS, ...KNOWN_REFUSALS]) {
      expect(terms.url).toMatch(/^https:\/\//)
      expect(terms.read).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(terms.says.length).toBeGreaterThan(10)
    }
  })
})
