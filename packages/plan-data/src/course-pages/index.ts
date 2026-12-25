// Node-only: the fetcher of course pages behind `CoursePages`, over `node:https` with a lookup that refuses private
// addresses when the socket connects.
import { fetchableUrl } from '@lc/plan-domain/intake'
import type { CoursePages, FetchedPage } from '@lc/plan-service'

import { ADDRESS_REFUSED } from './guard'
import { httpsTransport, type Transport } from './transport'

export { ADDRESS_REFUSED, guardedLookup, type Resolve } from './guard'
export { httpsTransport, type RawAnswer, type Transport } from './transport'

/** How long a fetch may take, the body included */
export const PAGE_TIMEOUT_MS = 10_000
/** The most bytes of a body read */
export const MAX_PAGE_BYTES = 5 * 1024 * 1024
/** How long an answer is reused for the same address */
export const REUSE_MS = 10 * 60_000
/** The most characters of answers kept for reuse, the oldest dropped first */
export const MAX_KEPT_BYTES = 4 * MAX_PAGE_BYTES
/** What a redirect or a status costs in the kept answers, so many small ones are bounded too */
const SMALL_ANSWER_BYTES = 256

/** The User-Agent of every fetch: what reads and why, and nothing of the person it reads for (IN-fetch-anonymous). */
export const COURSE_READER_AGENT = 'learning-curve/1.0 (course page reader; fetches a page only when its learner asks)'

/** The only headers a fetch sends. */
export const COURSE_PAGE_HEADERS: Readonly<Record<string, string>> = {
  'User-Agent': COURSE_READER_AGENT,
  Accept: 'text/html, application/json;q=0.9, text/plain;q=0.8',
}

export interface CoursePagesOptions {
  readonly transport?: Transport | undefined
  readonly timeoutMs?: number | undefined
  readonly maxKeptBytes?: number | undefined
  readonly maxBytes?: number | undefined
  readonly now?: (() => number) | undefined
}

const hasCode = (error: unknown, code: string) => error instanceof Error && 'code' in error && error.code === code

class TooLarge extends Error {}

async function readBody(body: AsyncIterable<Uint8Array>, maxBytes: number): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of body) {
    size += chunk.byteLength
    if (size > maxBytes) throw new TooLarge()
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * Course pages fetched over HTTPS: only `https:` on the default port without user info, refused at connect time for
 * a private address (IN-fetch-guard); 10 s for the whole answer and 5 MB of body (IN-fetch-limits); one User-Agent and
 * Accept, no cookie, referrer or agent kept between fetches (IN-fetch-anonymous); redirects answered, not followed.
 * An answer is reused for ten minutes, so a second press does not fetch again.
 */
export interface CoursePagesFetcher extends CoursePages {
  /** The size of the answers kept for reuse */
  keptBytes(): number
}

const sizeOf = (answer: FetchedPage) => (answer.kind === 'page' ? answer.text.length : SMALL_ANSWER_BYTES)

export function createCoursePages(options: CoursePagesOptions = {}): CoursePagesFetcher {
  const transport = options.transport ?? httpsTransport
  const timeoutMs = options.timeoutMs ?? PAGE_TIMEOUT_MS
  const maxBytes = options.maxBytes ?? MAX_PAGE_BYTES
  const now = options.now ?? Date.now
  const maxKeptBytes = options.maxKeptBytes ?? MAX_KEPT_BYTES
  const kept = new Map<string, { at: number; answer: FetchedPage }>()
  let keptBytes = 0

  function forget(url: string) {
    const own = kept.get(url)
    if (!own) return
    keptBytes -= sizeOf(own.answer)
    kept.delete(url)
  }

  function keep(url: string, answer: FetchedPage) {
    forget(url)
    const at = now()
    for (const [old, own] of kept) if (at - own.at >= REUSE_MS) forget(old)
    // A Map iterates in insertion order, so the first entries are the oldest.
    for (const old of kept.keys()) {
      if (keptBytes + sizeOf(answer) <= maxKeptBytes) break
      forget(old)
    }
    if (sizeOf(answer) > maxKeptBytes) return
    kept.set(url, { at, answer })
    keptBytes += sizeOf(answer)
  }

  async function fetchOnce(url: string): Promise<FetchedPage> {
    if (!fetchableUrl(url)) return { kind: 'failed', url, reason: 'address' }
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    // The time covers the body too, and holds even for a transport that does not stop when aborted.
    const timeout = new Promise<FetchedPage>((resolve) => {
      timer = setTimeout(() => {
        controller.abort()
        resolve({ kind: 'failed', url, reason: 'timeout' })
      }, timeoutMs)
    })
    try {
      return await Promise.race([answerOf(url, controller), timeout])
    } finally {
      clearTimeout(timer)
    }
  }

  async function answerOf(url: string, controller: AbortController): Promise<FetchedPage> {
    try {
      const raw = await transport(url, { headers: COURSE_PAGE_HEADERS, signal: controller.signal })
      if (raw.status >= 300 && raw.status < 400 && raw.location) {
        controller.abort()
        return { kind: 'redirect', url, location: new URL(raw.location, url).href }
      }
      if (raw.status < 200 || raw.status >= 300) {
        controller.abort()
        return { kind: 'status', url, status: raw.status }
      }
      return { kind: 'page', url, type: raw.type, text: await readBody(raw.body, maxBytes) }
    } catch (err) {
      controller.abort()
      if (err instanceof TooLarge) return { kind: 'failed', url, reason: 'too-large' }
      return { kind: 'failed', url, reason: hasCode(err, ADDRESS_REFUSED) ? 'address' : 'network' }
    }
  }

  return {
    fetch: async (url) => {
      const own = kept.get(url)
      if (own && now() - own.at < REUSE_MS) return own.answer
      const answer = await fetchOnce(url)
      // A failure is not kept: the next press tries again.
      if (answer.kind !== 'failed') keep(url, answer)
      return answer
    },
    keptBytes: () => keptBytes,
  }
}
