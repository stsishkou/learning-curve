import { intakeCourses, intakePages, type RecordedPage } from '@lc/plan-domain/fixtures'
import { describe, expect, test } from 'vitest'

import type { CoursePages } from '../../ports'

const gone = 'https://huggingface.co/learn/no-such-course/chapter1/1'
const failing = 'https://learn.microsoft.com/api/catalog/?type=learningPaths&locale=xx-xx'

/** The recordings, a page that is gone and a server error. */
const served: Readonly<Record<string, RecordedPage>> = {
  ...intakePages,
  [gone]: { status: 404, type: 'text/html', body: 'Not found' },
  [failing]: { status: 503, type: 'text/plain', body: 'Unavailable' },
}

/**
 * The promises every `CoursePages` keeps, as a Vitest suite. An adapter's tests call it with a `make` that builds a
 * fetcher serving `pages`, the recordings of `@lc/plan-domain/fixtures` and two more, by address and nothing else.
 */
export function describeCoursePages(
  name: string,
  make: (pages: Readonly<Record<string, RecordedPage>>) => CoursePages,
) {
  describe(`${name} keeps the CoursePages contract`, () => {
    test('a page answers its text and content type', async () => {
      const page = await make(served).fetch(intakeCourses.huggingFace)
      expect(page).toMatchObject({ kind: 'page', url: intakeCourses.huggingFace })
      if (page.kind !== 'page') return
      expect(page.text).toBe(served[intakeCourses.huggingFace]?.body)
      expect(page.type).toMatch(/^text\/html/)
    })

    test('a redirect is answered with its absolute target, not followed', async () => {
      expect(await make(served).fetch(intakeCourses.deepLearningAi)).toEqual({
        kind: 'redirect',
        url: intakeCourses.deepLearningAi,
        location: `${intakeCourses.deepLearningAi}/lesson/qyrpc/introduction`,
      })
    })

    test('any other status is answered as it is', async () => {
      const pages = make(served)
      expect(await pages.fetch(gone)).toEqual({ kind: 'status', url: gone, status: 404 })
      expect(await pages.fetch(failing)).toEqual({ kind: 'status', url: failing, status: 503 })
    })

    test('an address not https on the default port, with user info, or to a private IP is refused', async () => {
      const pages = make(served)
      const refused = [
        'http://huggingface.co/learn/llm-course/chapter1/1',
        'https://huggingface.co:444/learn/llm-course/chapter1/1',
        'https://me:secret@huggingface.co/learn/llm-course/chapter1/1',
        'https://127.0.0.1/robots.txt',
        'https://[::1]/robots.txt',
        'https://169.254.169.254/latest/meta-data',
        'not an address',
      ]
      expect(await Promise.all(refused.map((url) => pages.fetch(url)))).toEqual(
        refused.map((url) => ({ kind: 'failed', url, reason: 'address' })),
      )
    })
  })
}
