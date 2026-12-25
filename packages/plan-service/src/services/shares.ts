import type { Plan, Revisions } from '@lc/plan-domain'
import type { PlanShare, ShareLevels } from '@lc/plan-domain/ics'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { ownPlace } from './place'
import type { PlanService } from './plans'

/** An address as its owner sets it: without `id` it is a new one */
export interface ShareInput extends ShareLevels {
  readonly id?: string | undefined
  readonly name: string
  readonly locale: string
}

/** What an address serves: the owner's plan, and the name each of its events goes out under */
export interface OpenedShare {
  readonly share: PlanShare
  readonly plan: Plan
  readonly revisions: Revisions
  readonly uids: ReadonlyMap<string, string>
}

/** Addresses of the plan's calendar for other people. Only `open` answers a caller nobody is signed in as. */
export interface ShareService {
  /** The owner's addresses, secrets included; `forbidden` to a reader, as the owner is on a read-only host. */
  readonly list: (actor: Actor) => Promise<Result<PlanShare[], PlanFailure>>
  /** Adds an address with a secret of its own, or changes what one shows; its address stays. */
  readonly save: (actor: Actor, input: ShareInput) => Promise<Result<PlanShare[], PlanFailure>>
  /** Gives an address a new secret: whoever has the old one reads nothing from then on. */
  readonly renew: (actor: Actor, id: string) => Promise<Result<PlanShare[], PlanFailure>>
  readonly remove: (actor: Actor, id: string) => Promise<Result<PlanShare[], PlanFailure>>
  /** The plan behind an address, for whoever knows its secret; `not-found` for any other. */
  readonly open: (key: string) => Promise<Result<OpenedShare, PlanFailure>>
}

/** A person hands out a few of these, not hundreds */
const MOST = 20
const TOO_MANY: PlanFailure = { kind: 'invalid', index: 0, message: `At most ${MOST} addresses can be shared` }

const secret = () => crypto.randomUUID().replaceAll('-', '')

/**
 * A name for each event that says nothing of the plan's own uid, which starts with its calendar. Keyed by the
 * address's id, which no subscriber sees: without it nobody can check a guess.
 */
async function namesFor(share: PlanShare, plan: Plan): Promise<Map<string, string>> {
  const text = new TextEncoder()
  const algorithm = { name: 'HMAC', hash: 'SHA-256' }
  const key = await crypto.subtle.importKey('raw', text.encode(share.id), algorithm, false, ['sign'])
  const named = plan.events.map(async ({ uid }): Promise<[string, string]> => {
    const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(uid)))
    return [uid, Array.from(bytes.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('')]
  })
  return new Map(await Promise.all(named))
}

export function createShareService(ports: PlanPorts, plans: PlanService): ShareService {
  /** Changes one address the owner has; `not-found` for an id that is none of theirs. */
  async function change(
    actor: Actor,
    id: string,
    next: (share: PlanShare) => PlanShare[],
  ): Promise<Result<PlanShare[], PlanFailure>> {
    const place = await ownPlace(ports, actor)
    if (!place.ok) return place
    const { owner } = place.value
    const stored = await ports.shares.list(owner)
    if (!stored.some((share) => share.id === id)) return fail({ kind: 'not-found' })
    return ok(
      await ports.shares.change(owner, (shares) =>
        shares.flatMap((share) => (share.id === id ? next(share) : [share])),
      ),
    )
  }

  return {
    list: async (actor) => {
      const place = await ownPlace(ports, actor)
      return place.ok ? ok(await ports.shares.list(place.value.owner)) : place
    },

    save: async (actor, { id, ...set }) => {
      if (id !== undefined) return change(actor, id, (share) => [{ ...share, ...set }])
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const { owner } = place.value
      const kept = await ports.shares.list(owner)
      if (kept.length >= MOST) return fail(TOO_MANY)
      const added = { ...set, id: crypto.randomUUID(), key: secret(), created: ports.clock.now() }
      return ok(await ports.shares.change(owner, (shares) => [...shares, added]))
    },

    renew: (actor, id) => change(actor, id, (share) => [{ ...share, key: secret() }]),
    remove: (actor, id) => change(actor, id, () => []),

    open: async (key) => {
      const found = await ports.shares.find(key)
      if (!found) return fail({ kind: 'not-found' })
      const feed = await plans.feed({ kind: 'person', userId: found.owner })
      if (!feed.ok) return feed
      const { share } = found
      return ok({ ...feed.value, share, uids: await namesFor(share, feed.value.plan) })
    },
  }
}
