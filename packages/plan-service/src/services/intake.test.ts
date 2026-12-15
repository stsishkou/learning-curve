import { intakeCourses, intakePages, type RecordedPage } from '@lc/plan-domain/fixtures'
import { expect, test, vi } from 'vitest'

import { DEFAULT_PLAN, LOCAL_ACTOR, type Actor } from '../actor'
import type { FetchedPage, PlanPorts } from '../ports'
import { fail, ok } from '../result'
import { createMemoryPorts, type MemoryPortsOptions } from '../testing'
import { createPlanServices } from './create'
import { MAX_PAGES } from './intake'

/** The intake service over memory pages, recording every address fetched */
function intakeOf(options: MemoryPortsOptions = {}, answer?: (url: string) => FetchedPage | undefined) {
  const memory = createMemoryPorts(options)
  const fetch = vi.fn((url: string) => {
    const own = answer?.(url)
    return own ? Promise.resolve(own) : memory.coursePages.fetch(url)
  })
  const ports: PlanPorts = { ...memory, coursePages: { fetch } }
  const asked = () => fetch.mock.calls.map(([url]) => url)
  return { ports, asked, intake: createPlanServices(ports).intake }
}

const robotsOf = (host: string) => `https://${host}/robots.txt`

const replacing = (url: string, page: RecordedPage | null): Record<string, RecordedPage> => ({
  ...Object.fromEntries(Object.entries(intakePages).filter(([own]) => own !== url)),
  ...(page ? { [url]: page } : {}),
})

test('a provider’s course is read into a draft: robots first, the redirect followed', async () => {
  const { intake, asked } = intakeOf()
  expect(await intake.read(LOCAL_ACTOR, intakeCourses.deepLearningAi)).toMatchObject(
    ok({ kind: 'draft', draft: { provider: 'deeplearning-ai', name: 'AI Agents in LangGraph' } }),
  )
  expect(asked()).toEqual([
    robotsOf('learn.deeplearning.ai'),
    intakeCourses.deepLearningAi,
    `${intakeCourses.deepLearningAi}/lesson/qyrpc/introduction`,
  ])
})

test('every recorded course reads into a draft, robots read once a host', async () => {
  const reads = Object.values(intakeCourses).map(async (url) => {
    const { intake, asked } = intakeOf()
    const answer = await intake.read(LOCAL_ACTOR, url)
    return {
      kind: answer.ok ? answer.value.kind : answer.error.kind,
      robots: asked().filter((own) => own.endsWith('/robots.txt')),
    }
  })
  for (const read of await Promise.all(reads)) expect(read).toEqual({ kind: 'draft', robots: [expect.any(String)] })
})

test('a read stores nothing (IN-nothing-stored)', async () => {
  const { intake, ports } = intakeOf()
  const before = await ports.plans.get(DEFAULT_PLAN)
  await Promise.all(Object.values(intakeCourses).map((url) => intake.read(LOCAL_ACTOR, url)))
  expect(await ports.plans.get(DEFAULT_PLAN)).toEqual(before)
})

test('only the person who may edit the plan makes the server read (IN-fetch-owner)', async () => {
  const nobody: Actor = { kind: 'anonymous' }
  const anonymous = intakeOf()
  expect(await anonymous.intake.read(nobody, intakeCourses.huggingFace)).toEqual(fail({ kind: 'signed-out' }))
  expect(anonymous.asked()).toEqual([])
  const readOnly = intakeOf({ writable: false })
  expect(await readOnly.intake.read(LOCAL_ACTOR, intakeCourses.huggingFace)).toEqual(fail({ kind: 'forbidden' }))
  expect(readOnly.asked()).toEqual([])
})

test('a refused address fetches nothing, and a string that is no address is invalid', async () => {
  const { intake, asked } = intakeOf()
  expect(await intake.read(LOCAL_ACTOR, 'https://www.coursera.org/learn/x')).toEqual(
    ok({ kind: 'refused', reason: 'terms', host: 'www.coursera.org', provider: 'Coursera' }),
  )
  expect(await intake.read(LOCAL_ACTOR, 'https://learn.microsoft.com/en-us/training/modules/x/')).toEqual(
    ok({
      kind: 'refused',
      reason: 'page',
      host: 'learn.microsoft.com',
      provider: 'Microsoft Learn',
      takes: 'learn.microsoft.com/…/training/paths/…',
    }),
  )
  expect(asked()).toEqual([])
})

test('an address without a scheme is read as https; one that is no address is refused, not failed (IN-invalid)', async () => {
  const { intake } = intakeOf()
  expect(await intake.read(LOCAL_ACTOR, 'learn.deeplearning.ai/courses/ai-agents-in-langgraph')).toMatchObject(
    ok({ kind: 'draft', draft: { provider: 'deeplearning-ai' } }),
  )
  expect(await intake.read(LOCAL_ACTOR, 'курс по агентам')).toEqual(
    ok({ kind: 'refused', reason: 'invalid', host: '', provider: null }),
  )
  expect(await intake.read(LOCAL_ACTOR, `https://huggingface.co/learn/${'a'.repeat(2100)}`)).toEqual(
    ok({ kind: 'refused', reason: 'invalid', host: '', provider: null }),
  )
})

test('a page robots disallows is refused, and a redirect off the providers is refused', async () => {
  const blocked = intakeOf({
    pages: replacing(robotsOf('huggingface.co'), {
      status: 200,
      type: 'text/plain',
      body: 'User-agent: *\nDisallow: /learn/',
    }),
  })
  expect(await blocked.intake.read(LOCAL_ACTOR, intakeCourses.huggingFace)).toEqual(
    ok({ kind: 'refused', reason: 'robots', host: 'huggingface.co', provider: null }),
  )
  expect(blocked.asked()).toEqual([robotsOf('huggingface.co')])

  const away = intakeOf({
    pages: replacing(intakeCourses.deepLearningAi, {
      status: 302,
      type: 'text/plain',
      body: '',
      location: 'https://intranet.example/',
    }),
  })
  expect(await away.intake.read(LOCAL_ACTOR, intakeCourses.deepLearningAi)).toEqual(
    ok({ kind: 'refused', reason: 'unknown-site', host: 'intranet.example', provider: null }),
  )
  expect(away.asked()).not.toContain('https://intranet.example/')
})

test('robots answering 4xx allows every page; 5xx or no answer refuses the read (IN-robots-unreachable)', async () => {
  const missing = intakeOf({ pages: replacing(robotsOf('huggingface.co'), null) })
  expect(await missing.intake.read(LOCAL_ACTOR, intakeCourses.huggingFace)).toMatchObject(ok({ kind: 'draft' }))

  const broken = intakeOf({
    pages: replacing(robotsOf('huggingface.co'), { status: 503, type: 'text/plain', body: '' }),
  })
  expect(await broken.intake.read(LOCAL_ACTOR, intakeCourses.huggingFace)).toEqual(
    ok({ kind: 'failed', reason: 'robots-unreachable', host: 'huggingface.co' }),
  )
  expect(broken.asked()).toEqual([robotsOf('huggingface.co')])

  const silent = intakeOf({}, (url) =>
    url === robotsOf('huggingface.co') ? { kind: 'failed', url, reason: 'timeout' } : undefined,
  )
  expect(await silent.intake.read(LOCAL_ACTOR, intakeCourses.huggingFace)).toEqual(
    ok({ kind: 'failed', reason: 'robots-unreachable', host: 'huggingface.co' }),
  )
})

test('a read fetches at most 8 pages and follows at most 5 redirects (IN-fetch-limits)', async () => {
  const loop = intakeOf({}, (url) =>
    url.startsWith(intakeCourses.deepLearningAi) ? { kind: 'redirect', url, location: `${url}/x` } : undefined,
  )
  expect(await loop.intake.read(LOCAL_ACTOR, intakeCourses.deepLearningAi)).toEqual(
    ok({ kind: 'failed', reason: 'unreachable', host: 'learn.deeplearning.ai' }),
  )
  expect(loop.asked().filter((url) => !url.endsWith('/robots.txt'))).toHaveLength(6)

  // A Microsoft Learn path that keeps asking for one more page of units.
  const endless = intakeOf({}, (url) =>
    url.includes('type=units') ? { kind: 'page', url, type: 'application/json', text: '{"units":[]}' } : undefined,
  )
  const answer = await endless.intake.read(LOCAL_ACTOR, intakeCourses.microsoftLearn)
  expect(answer.ok).toBe(true)
  expect(endless.asked().filter((url) => !url.endsWith('/robots.txt')).length).toBeLessThanOrEqual(MAX_PAGES)

  // Each page of units answers through a redirect: two fetches a page.
  const many = intakeOf({}, (url) => {
    if (url.includes('&again')) return { kind: 'page', url, type: 'application/json', text: '{"units":[]}' }
    return url.includes('type=units') ? { kind: 'redirect', url, location: `${url}&again` } : undefined
  })
  expect(await many.intake.read(LOCAL_ACTOR, intakeCourses.microsoftLearn)).toEqual(
    ok({ kind: 'failed', reason: 'too-large', host: 'learn.microsoft.com' }),
  )
  expect(many.asked().filter((url) => !url.endsWith('/robots.txt'))).toHaveLength(MAX_PAGES)
})

test('a page too large, too slow, gone, failing or without a course says so', async () => {
  const course = intakeCourses.huggingFace
  const cases: [FetchedPage, string][] = [
    [{ kind: 'failed', url: course, reason: 'too-large' }, 'too-large'],
    [{ kind: 'failed', url: course, reason: 'timeout' }, 'timeout'],
    [{ kind: 'failed', url: course, reason: 'network' }, 'unreachable'],
    [{ kind: 'failed', url: course, reason: 'address' }, 'unreachable'],
    [{ kind: 'status', url: course, status: 404 }, 'no-course'],
    [{ kind: 'status', url: course, status: 500 }, 'unreachable'],
    [{ kind: 'page', url: course, type: 'text/html', text: '<html></html>' }, 'no-course'],
  ]
  const answers = await Promise.all(
    cases.map(([page]) => intakeOf({}, (url) => (url === course ? page : undefined)).intake.read(LOCAL_ACTOR, course)),
  )
  expect(answers).toEqual(cases.map(([, reason]) => ok({ kind: 'failed', reason, host: 'huggingface.co' })))
})
