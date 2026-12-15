import type { LookupAddress } from 'node:dns'

import type { RecordedPage } from '@lc/plan-domain/fixtures'
import { describeCoursePages } from '@lc/plan-service/testing'
import { describe, expect, test, vi } from 'vitest'

import {
  ADDRESS_REFUSED,
  COURSE_PAGE_HEADERS,
  COURSE_READER_AGENT,
  createCoursePages,
  guardedLookup,
  MAX_PAGE_BYTES,
  PAGE_TIMEOUT_MS,
  REUSE_MS,
  type RawAnswer,
  type Transport,
} from './index'

/** A body in chunks, as a socket streams it. */
function chunksOf(text: string, size = 64 * 1024): AsyncIterable<Uint8Array> {
  const bytes = Buffer.from(text, 'utf8')
  const chunks: Uint8Array[] = []
  for (let at = 0; at < bytes.length; at += size) chunks.push(bytes.subarray(at, at + size))
  let next = 0
  return {
    [Symbol.asyncIterator]: () => ({
      next: (): Promise<IteratorResult<Uint8Array, undefined>> => {
        const value = chunks[next]
        next += 1
        return Promise.resolve(value ? { done: false, value } : { done: true, value: undefined })
      },
    }),
  }
}

const hanging: Transport = () => new Promise<RawAnswer>(() => undefined)

/** A transport that serves recorded pages by address and nothing else. */
const served =
  (pages: Readonly<Record<string, RecordedPage>>): Transport =>
  (url) => {
    const page = pages[url]
    const answer: RawAnswer = page
      ? { status: page.status, location: page.location ?? null, type: page.type, body: chunksOf(page.body) }
      : { status: 404, location: null, type: 'text/plain', body: chunksOf('') }
    return Promise.resolve(answer)
  }

describeCoursePages('https CoursePages over recorded answers', (pages) =>
  createCoursePages({ transport: served(pages) }),
)

const COURSE = 'https://huggingface.co/learn/llm-course/chapter1/1'

const lookupOf = (addresses: LookupAddress[], options: { all?: boolean; family?: number } = {}) =>
  new Promise<{ error: Error | null; address: unknown }>((resolve) => {
    guardedLookup(() => Promise.resolve(addresses))('course.example', { all: false, ...options }, (error, address) =>
      resolve({ error, address }),
    )
  })

describe('the fetcher', () => {
  test('a host resolving to a private address is refused when the socket connects (IN-fetch-guard)', async () => {
    expect(await lookupOf([{ address: '93.184.216.34', family: 4 }])).toEqual({ error: null, address: '93.184.216.34' })
    expect(await lookupOf([{ address: '93.184.216.34', family: 4 }], { all: true })).toEqual({
      error: null,
      address: [{ address: '93.184.216.34', family: 4 }],
    })
    for (const addresses of [
      [{ address: '127.0.0.1', family: 4 }],
      [{ address: '10.0.0.8', family: 4 }],
      [{ address: '::1', family: 6 }],
      [{ address: '::ffff:169.254.169.254', family: 6 }],
      [
        { address: '93.184.216.34', family: 4 },
        { address: '192.168.0.10', family: 4 },
      ],
      [],
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- one lookup at a time, each with its own answer
      const { error } = await lookupOf(addresses)
      expect(error, JSON.stringify(addresses)).toMatchObject({ code: ADDRESS_REFUSED })
    }
    // The real transport, for a name the machine itself resolves to loopback: nothing leaves it.
    expect(await createCoursePages().fetch('https://localhost/robots.txt')).toEqual({
      kind: 'failed',
      url: 'https://localhost/robots.txt',
      reason: 'address',
    })
  })

  test('a fetch gives up after its time or past its size (IN-fetch-limits)', async () => {
    expect(PAGE_TIMEOUT_MS).toBe(10_000)
    expect(MAX_PAGE_BYTES).toBe(5 * 1024 * 1024)
    expect(await createCoursePages({ transport: hanging, timeoutMs: 20 }).fetch(COURSE)).toEqual({
      kind: 'failed',
      url: COURSE,
      reason: 'timeout',
    })

    let read = 0
    const endless = {
      [Symbol.asyncIterator]: () => ({
        next: () => {
          read += 1024
          return Promise.resolve({ done: false, value: new Uint8Array(1024) })
        },
      }),
    }
    const huge: Transport = () => Promise.resolve({ status: 200, location: null, type: 'text/html', body: endless })
    expect(await createCoursePages({ transport: huge, maxBytes: 10_000 }).fetch(COURSE)).toEqual({
      kind: 'failed',
      url: COURSE,
      reason: 'too-large',
    })
    expect(read).toBeLessThanOrEqual(11 * 1024)
  })

  test('a fetch sends the reader’s User-Agent and Accept and nothing else (IN-fetch-anonymous)', async () => {
    const transport = vi.fn<Transport>(served({}))
    await createCoursePages({ transport }).fetch(COURSE)
    expect(transport).toHaveBeenCalledWith(COURSE, expect.objectContaining({ headers: COURSE_PAGE_HEADERS }))
    expect(Object.keys(COURSE_PAGE_HEADERS).toSorted()).toEqual(['Accept', 'User-Agent'])
    expect(COURSE_READER_AGENT).toMatch(/^learning-curve\/1\.0 \(/)
    expect(COURSE_READER_AGENT).not.toMatch(/@|https?:/)
  })

  test('an answer is reused for ten minutes; a failure is not kept', async () => {
    let at = 0
    const transport = vi.fn<Transport>(served({ [COURSE]: { status: 200, type: 'text/html', body: '<html></html>' } }))
    const pages = createCoursePages({ transport, now: () => at })
    await pages.fetch(COURSE)
    at = REUSE_MS - 1
    await pages.fetch(COURSE)
    expect(transport).toHaveBeenCalledTimes(1)
    at = REUSE_MS
    await pages.fetch(COURSE)
    expect(transport).toHaveBeenCalledTimes(2)

    const failing = vi.fn<Transport>(() => Promise.reject(new Error('reset')))
    const flaky = createCoursePages({ transport: failing })
    expect(await flaky.fetch(COURSE)).toEqual({ kind: 'failed', url: COURSE, reason: 'network' })
    await flaky.fetch(COURSE)
    expect(failing).toHaveBeenCalledTimes(2)
  })

  test('kept answers are pruned when they expire and stay under a size, the oldest going first', async () => {
    let at = 0
    const body = 'x'.repeat(1000)
    const page = { status: 200, type: 'text/html', body }
    const [a, b, c] = ['a', 'b', 'c'].map((name) => `https://learn.deeplearning.ai/courses/${name}`)
    if (!a || !b || !c) throw new Error('three addresses')
    const transport = vi.fn<Transport>(served({ [a]: page, [b]: page, [c]: page }))
    const pages = createCoursePages({ transport, now: () => at, maxKeptBytes: 2500 })
    await pages.fetch(a)
    await pages.fetch(b)
    await pages.fetch(c)
    expect(pages.keptBytes()).toBeLessThanOrEqual(2500)
    await pages.fetch(c)
    expect(transport).toHaveBeenCalledTimes(3)
    await pages.fetch(a)
    expect(transport).toHaveBeenCalledTimes(4)

    at = REUSE_MS
    await pages.fetch(b)
    expect(pages.keptBytes()).toBe(1000)
  })
})
