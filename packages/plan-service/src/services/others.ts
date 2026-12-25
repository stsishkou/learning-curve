import type { BusyBlock, PlanId } from '@lc/plan-domain'
import {
  blocksOf,
  choicesOf,
  eventsIn,
  otherKey,
  ownCalendars,
  type OtherCalendar,
  type OtherEvent,
} from '@lc/plan-domain/sync'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { ok, type Result } from '../result'
import { placeOf } from './place'

/** The other calendars and their events in a stretch, as the planner draws them. */
export interface OtherCalendars {
  readonly calendars: readonly OtherCalendar[]
  readonly events: readonly OtherEvent[]
}

/**
 * The account calendars the owner chose to show beside the plan, as their last read found them: read-only, never part
 * of the plan. Answers `signed-out` or `not-found` as the plan's own reads do.
 */
export interface OtherCalendarsService {
  /**
   * The shown calendars of every signed-in connection that reads, and their events that touch the stretch between
   * two Minsk wall-clock moments. None where the plan is read-only: a reader sees the plan alone.
   */
  readonly shown: (actor: Actor, from: number, to: number) => Promise<Result<OtherCalendars, PlanFailure>>
}

const NONE: OtherCalendars = { calendars: [], events: [] }

/** The other calendars of the plan `plan`, read from what each connection's last read kept. */
export async function othersOf(ports: PlanPorts, plan: PlanId, from: number, to: number): Promise<OtherCalendars> {
  const connections = await ports.calendarSignIn.connections()
  const parts = await Promise.all(
    connections
      .filter((c) => c.connectedAt !== null && c.reads)
      .map(async (connection): Promise<OtherCalendars> => {
        const sync = await ports.syncState.calendarSync(plan, connection.id)
        const read = await ports.syncState.accountRead(plan, connection.id)
        const offered = ownCalendars(read.calendars, sync)
        const shown = offered.filter((c) => choicesOf(sync).shown.includes(c.id))
        return {
          calendars: shown.map((c) => ({
            key: otherKey(connection.id, c.id),
            connection: connection.id,
            provider: connection.provider,
            account: connection.account,
            name: c.name,
            color: c.color,
          })),
          events: eventsIn(
            read,
            connection.id,
            shown.map((c) => c.id),
            from,
            to,
          ),
        }
      }),
  )
  return {
    calendars: parts.flatMap((p) => p.calendars),
    events: parts.flatMap((p) => p.events).toSorted((a, b) => a.s - b.s),
  }
}

/**
 * The busy time of the other calendars of `plan` between two Minsk wall-clock moments, untitled, as placement on the
 * server reads it: an agent's answer built from it can never carry a title from the person's calendars.
 */
export async function otherBlocks(ports: PlanPorts, plan: PlanId, from: number, to: number): Promise<BusyBlock[]> {
  const { events } = await othersOf(ports, plan, from, to)
  return blocksOf(events, false)
}

/** The other calendars service over `ports`. */
export function createOtherCalendarsService(ports: PlanPorts): OtherCalendarsService {
  return {
    shown: async (actor, from, to) => {
      const place = await placeOf(ports, actor)
      if (!place.ok) return place
      if (place.value.access !== 'owner') return ok(NONE)
      return ok(await othersOf(ports, place.value.id, from, to))
    },
  }
}
