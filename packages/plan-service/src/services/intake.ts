import {
  INTAKE_PROVIDERS,
  intakeAddress,
  readCourse,
  robotsAllow,
  type IntakeAnswer,
  type IntakeFailure,
} from '@lc/plan-domain/intake'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { FetchedPage, PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { ownPlace } from './place'

/** The most pages one read fetches, robots files aside */
export const MAX_PAGES = 8
/** The most redirects followed from one address */
export const MAX_REDIRECTS = 5

/** Reading a course's web page into a draft for New course. */
export interface IntakeService {
  /**
   * Reads the course at `url` when its site is a provider and its robots allow it, and answers the draft, the
   * refusal or why it failed. Stores nothing (IN-nothing-stored). Only the person who may edit the plan makes the
   * server fetch (IN-fetch-owner): anyone else gets `forbidden` or `signed-out` before anything is fetched. An
   * address that is not a web address is `invalid`.
   */
  readonly read: (actor: Actor, url: string) => Promise<Result<IntakeAnswer, PlanFailure>>
}

type Robots = { kind: 'rules'; text: string } | { kind: 'all' } | { kind: 'unreachable' }

const hostOf = (url: string) => new URL(url).hostname

const isProviderHost = (host: string) => INTAKE_PROVIDERS.some((provider) => provider.hosts.includes(host))

const failed = (reason: IntakeFailure, url: string): IntakeAnswer => ({ kind: 'failed', reason, host: hostOf(url) })

/** One read: its own robots files and page count, so nothing carries over from another person's read. */
function reading(ports: PlanPorts) {
  const robots = new Map<string, Promise<Robots>>()
  let fetched = 0

  async function robotsFile(origin: string): Promise<Robots> {
    let url = `${origin}/robots.txt`
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      // oxlint-disable-next-line no-await-in-loop -- a redirect is fetched only after the answer that names it
      const answer: FetchedPage = await ports.coursePages.fetch(url)
      if (answer.kind === 'page') return { kind: 'rules', text: answer.text }
      // A robots file is followed only within the providers, so it cannot send the server elsewhere.
      if (answer.kind === 'redirect' && isProviderHost(hostOf(answer.location))) url = answer.location
      // RFC 9309: a robots file that is not there allows every page; one that cannot be read, none.
      else if (answer.kind === 'status' && answer.status >= 400 && answer.status < 500) return { kind: 'all' }
      else return { kind: 'unreachable' }
    }
    return { kind: 'unreachable' }
  }

  async function allowed(url: string): Promise<'yes' | 'robots' | 'robots-unreachable'> {
    const { origin } = new URL(url)
    const known = robots.get(origin) ?? robotsFile(origin)
    robots.set(origin, known)
    const rules = await known
    if (rules.kind === 'unreachable') return 'robots-unreachable'
    return rules.kind === 'all' || robotsAllow(rules.text, url) ? 'yes' : 'robots'
  }

  /** The text of the page at `url`, its redirects followed, each target checked as a new address; or the answer. */
  async function page(start: string): Promise<{ text: string } | { answer: IntakeAnswer }> {
    let url = start
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const host = hostOf(url)
      if (!isProviderHost(host)) {
        const refusal = intakeAddress(url)
        return {
          answer: {
            kind: 'refused',
            reason: !refusal.ok && refusal.reason === 'terms' ? 'terms' : 'unknown-site',
            host,
            provider: refusal.ok ? null : refusal.provider,
          },
        }
      }
      // oxlint-disable-next-line no-await-in-loop -- each target of a redirect is checked before it is fetched
      const verdict = await allowed(url)
      if (verdict === 'robots') return { answer: { kind: 'refused', reason: 'robots', host, provider: null } }
      if (verdict === 'robots-unreachable') return { answer: failed('robots-unreachable', url) }
      if (++fetched > MAX_PAGES) return { answer: failed('too-large', url) }
      // oxlint-disable-next-line no-await-in-loop -- a redirect is fetched only after the answer that names it
      const answer = await ports.coursePages.fetch(url)
      switch (answer.kind) {
        case 'page':
          return { text: answer.text }
        case 'redirect':
          url = answer.location
          break
        case 'status':
          return { answer: failed(answer.status === 404 || answer.status === 410 ? 'no-course' : 'unreachable', url) }
        case 'failed':
          return {
            answer: failed(
              answer.reason === 'timeout' || answer.reason === 'too-large' ? answer.reason : 'unreachable',
              url,
            ),
          }
        default:
          return answer satisfies never
      }
    }
    return { answer: failed('unreachable', url) }
  }

  return { page }
}

/** The intake service over `ports`. */
export function createIntakeService(ports: PlanPorts): IntakeService {
  return {
    read: async (actor, url) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const address = intakeAddress(url)
      if (!address.ok) {
        if (address.reason === 'invalid')
          return fail({ kind: 'invalid', index: 0, message: 'A web address is required' })
        const { reason, host, provider, takes } = address
        return ok({ kind: 'refused', reason, host, provider, ...(takes ? { takes } : {}) })
      }
      const { page } = reading(ports)
      const pages = new Map<string, string>()
      for (;;) {
        const step = readCourse(address.address, pages)
        if ('draft' in step) return ok({ kind: 'draft', draft: step.draft })
        if ('none' in step) return ok(failed('no-course', address.address.link))
        for (const need of step.need) {
          // oxlint-disable-next-line no-await-in-loop -- one page at a time keeps the count and stops at the first refusal
          const got = await page(need)
          if ('answer' in got) return ok(got.answer)
          pages.set(need, got.text)
        }
      }
    },
  }
}
