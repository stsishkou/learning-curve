import { DAY, hm, toMinsk, ymd, type Plan, type PlanId, type UserId } from '@lc/plan-domain'
import {
  conflictMove,
  conflictOffers,
  type ConflictMark,
  type ConflictOffer,
  type ConflictPush,
  type ConflictState,
  type OutsideEvent,
} from '@lc/plan-domain/insights'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { ok, type Result } from '../result'
import type { BusyService } from './busy'
import { othersOf } from './others'
import { ownPlace } from './place'
import type { PlanService } from './plans'

/** What pressing Accept on a notification did: the place the session moved to, or that it did not move. */
export type Accepted =
  | { readonly moved: true; readonly title: string; readonly s: number; readonly e: number }
  | { readonly moved: false }

/**
 * The open sessions an event of the owner's other calendars sits on, each with the nearest places it could go, and
 * what is done with them. Nothing moves by itself: a person accepts, or a notification's Accept presses the one offer
 * it holds. Every method can answer `signed-out`, `not-found` or `forbidden` (to a reader) as the plan's own do.
 */
export interface ConflictService {
  /**
   * The conflicts as they stand, without those answered Keep. With `feed` the person's iCal calendar is read too, as
   * the page does when it opens; without it, only what the last read of each connection kept, so no outside service
   * is asked.
   */
  readonly offers: (
    actor: Actor,
    options?: { feed?: boolean },
  ) => Promise<Result<readonly ConflictOffer[], PlanFailure>>
  /** Remembers the answer Keep for the pair of that key, until its session has started. */
  readonly keep: (actor: Actor, key: string) => Promise<Result<void, PlanFailure>>
  /**
   * Tells each device of every conflict seen for the first time, once, the one that holds an offer with the id of its
   * Accept. The first pass tells nothing: it marks what was there. Held back in quiet mode and from 22:00 to 08:00.
   * Answers how many were sent; none on a host without keys.
   */
  readonly notify: (actor: Actor) => Promise<Result<number, PlanFailure>>
  /**
   * Presses the offer held under `id`, once: the session moves only if it is still where it was and the place is still
   * the one offered, as an ordinary change of the plan; else nothing moves and the app is the place to decide.
   */
  readonly accept: (actor: Actor, id: string) => Promise<Result<Accepted, PlanFailure>>
}

/** Conflicts are looked for this far ahead, which is as far as a session is moved */
const AHEAD = 56 * DAY
const QUIET_FROM = 22
const QUIET_TO = 8

const markOf = (offer: ConflictOffer): ConflictMark => ({ key: offer.key, until: offer.session.s })

/** The state without what is over: a mark or an offer lives until its session starts. */
const current = (state: ConflictState, now: number): ConflictState => ({
  ...state,
  kept: state.kept.filter((mark) => mark.until > now),
  told: state.told.filter((mark) => mark.until > now),
  offers: state.offers.filter((offer) => offer.until > now),
})

export function createConflictService(ports: PlanPorts, plans: PlanService, busy: BusyService): ConflictService {
  // A tick that finds the one before still running joins it, so a slow push service cannot make a notice go twice.
  let running: Promise<Result<number, PlanFailure>> | null = null

  /** The events outside the plan from `now` on, and the session on the stopwatch. */
  async function outside(actor: Actor, plan: PlanId, owner: UserId, now: number, feed: boolean) {
    const { events } = await othersOf(ports, plan, now, now + AHEAD)
    const own: OutsideEvent[] = []
    if (feed) {
      try {
        const read = await busy.blocks(actor, now, now + AHEAD)
        if (read.ok) own.push(...read.value)
      } catch {
        // The address that does not answer is the sync dialog's to say; what is known of the others still counts.
      }
    }
    const { watch } = await ports.focus.read(owner)
    return { events: [...events, ...own], running: watch?.uid ?? null }
  }

  async function offersOf(
    actor: Actor,
    feed: boolean,
  ): Promise<
    Result<
      {
        offers: ConflictOffer[]
        plan: Plan
        state: ConflictState
        owner: UserId
        now: number
      },
      PlanFailure
    >
  > {
    const place = await ownPlace(ports, actor)
    if (!place.ok) return place
    const read = await plans.read(actor)
    if (!read.ok) return read
    const now = toMinsk(ports.clock.now())
    const { owner, id } = place.value
    const state = current(await ports.conflicts.read(owner), now)
    const found = await outside(actor, id, owner, now, feed)
    const kept = new Set(state.kept.map((mark) => mark.key))
    return ok({
      offers: conflictOffers(read.value, found.events, now, { running: found.running, kept }),
      plan: read.value,
      state,
      owner,
      now,
    })
  }

  async function pass(actor: Actor, pusher: NonNullable<PlanPorts['pusher']>): Promise<Result<number, PlanFailure>> {
    const seen = await offersOf(actor, false)
    if (!seen.ok) return seen
    const { offers, plan, state, owner, now } = seen.value
    const devices = await ports.push.list(owner)
    if (devices.length === 0) return ok(0)
    if (!state.seeded) {
      await ports.conflicts.change(owner, (kept) => ({
        ...current(kept, now),
        seeded: true,
        told: [...current(kept, now).told, ...offers.map(markOf)],
      }))
      return ok(0)
    }
    const told = new Set(state.told.map((mark) => mark.key))
    const fresh = offers.filter((offer) => !told.has(offer.key))
    const hour = new Date(now).getUTCHours()
    if (fresh.length === 0 || plan.meta.quiet === true || hour >= QUIET_FROM || hour < QUIET_TO) return ok(0)

    const gone = new Set<string>()
    const sent: ConflictOffer[] = []
    const held: ConflictState['offers'] = []
    for (const offer of fresh) {
      const [place] = offer.slots
      const id = place ? crypto.randomUUID() : undefined
      let any = false
      for (const device of devices) {
        if (gone.has(device.endpoint)) continue
        const push: ConflictPush = {
          kind: 'conflict',
          title: offer.session.title,
          to: place && { day: ymd(place.s), time: hm(place.s) },
          locale: device.locale,
          uid: offer.session.uid,
          offer: id,
          s: offer.session.s,
        }
        const outcome = await pusher.send(
          device,
          JSON.stringify(push),
          Math.max(60, Math.floor((offer.session.s - now) / 1000)),
        )
        if (outcome === 'gone') gone.add(device.endpoint)
        if (outcome === 'sent') any = true
      }
      if (!any) continue
      sent.push(offer)
      if (id && place) {
        held.push({
          id,
          key: offer.key,
          uid: offer.session.uid,
          from: offer.session.s,
          to: place,
          until: offer.session.s,
        })
      }
    }
    if (sent.length > 0) {
      await ports.conflicts.change(owner, (kept) => {
        const live = current(kept, now)
        return { ...live, told: [...live.told, ...sent.map(markOf)], offers: [...live.offers, ...held] }
      })
    }
    if (gone.size > 0) await ports.push.change(owner, (kept) => kept.filter((device) => !gone.has(device.endpoint)))
    return ok(sent.length)
  }

  return {
    offers: async (actor, options) => {
      const seen = await offersOf(actor, options?.feed === true)
      return seen.ok ? ok(seen.value.offers) : seen
    },
    keep: async (actor, key) => {
      const seen = await offersOf(actor, true)
      if (!seen.ok) return seen
      const offer = seen.value.offers.find((one) => one.key === key)
      if (!offer) return ok(undefined)
      const { owner, now } = seen.value
      await ports.conflicts.change(owner, (kept) => {
        const live = current(kept, now)
        return { ...live, kept: [...live.kept, markOf(offer)] }
      })
      return ok(undefined)
    },
    notify: (actor) => {
      const { pusher } = ports
      if (pusher === null) return Promise.resolve(ok(0))
      running ??= (async () => {
        try {
          return await pass(actor, pusher)
        } finally {
          running = null
        }
      })()
      return running
    },
    accept: async (actor, id) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      const { owner } = place.value
      const stored = await ports.conflicts.read(owner)
      const held = stored.offers.find((offer) => offer.id === id)
      if (!held) return ok({ moved: false })
      // Taken out first: a second press, or the same one twice, finds nothing.
      await ports.conflicts.change(owner, (kept) => ({
        ...kept,
        offers: kept.offers.filter((offer) => offer.id !== id),
      }))
      const seen = await offersOf(actor, false)
      if (!seen.ok) return seen
      const now = seen.value.offers.find((offer) => offer.key === held.key)
      const [first] = now?.slots ?? []
      if (!now || !first || first.s !== held.to.s || first.e !== held.to.e) return ok({ moved: false })
      const applied = await plans.apply(actor, conflictMove(now, first))
      return applied.ok ? ok({ moved: true, title: now.session.title, s: first.s, e: first.e }) : applied
    },
  }
}
