import { dueReminders, reminderKey, reminderPush, toMinsk, type PushDevice } from '@lc/plan-domain'

import type { Actor } from '../actor'
import type { PlanFailure } from '../failure'
import type { PlanPorts } from '../ports'
import { fail, ok, type Result } from '../result'
import { ownPlace } from './place'
import type { PlanService } from './plans'

/** A browser's push subscription, with the language and the lead its reminders come in */
export type PushInput = Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth' | 'locale' | 'lead'>

/** What Settings needs to offer reminders with the app closed */
export interface PushStatus {
  /** The key a browser subscribes with; null where the feature is absent: no keys on the host, or no right to edit */
  readonly publicKey: string | null
  /** Whether the device with this address is kept */
  readonly stored: boolean
}

/** Reminders that arrive with no tab open: the devices that asked, and the clock's pass that sends what is due. */
export interface PushService {
  readonly status: (actor: Actor, endpoint: string | null) => Promise<Result<PushStatus, PlanFailure>>
  /** Keeps a device, or changes the language and the lead of one already kept; `forbidden` to a reader. */
  readonly save: (actor: Actor, input: PushInput) => Promise<Result<void, PlanFailure>>
  readonly remove: (actor: Actor, endpoint: string) => Promise<Result<void, PlanFailure>>
  /**
   * Sends every reminder that is due to each device that has not had it, once per session start, and forgets a device
   * its push service reports gone. Answers how many were sent; none on a host without keys.
   */
  readonly remind: (actor: Actor) => Promise<Result<number, PlanFailure>>
}

/** A person has a phone, a laptop and a few more */
const MOST_DEVICES = 10
/** A sent key is forgotten once its session started this long ago, so the list does not grow for ever */
const KEEP_SENT = 24 * 60 * 60_000

export function createPushService(ports: PlanPorts, plans: PlanService): PushService {
  // A tick that finds the one before still running joins it, so a slow push service cannot make a reminder go twice.
  let running: Promise<Result<number, PlanFailure>> | null = null

  async function pass(actor: Actor, pusher: NonNullable<PlanPorts['pusher']>): Promise<Result<number, PlanFailure>> {
    const place = await ownPlace(ports, actor)
    if (!place.ok) return place
    const { owner } = place.value
    const devices = await ports.push.list(owner)
    if (devices.length === 0) return ok(0)
    const read = await plans.read(actor)
    if (!read.ok) return read
    const now = ports.clock.now()
    const wall = toMinsk(now)
    const sent = new Map<string, string[]>()
    const gone = new Set<string>()
    let count = 0
    for (const device of devices) {
      for (const o of dueReminders(read.value, wall, device.lead)) {
        const key = reminderKey(o)
        if (device.sent.includes(key)) continue
        const body = JSON.stringify(reminderPush(read.value, o, device.locale))
        const outcome = await pusher.send(device, body, Math.max(60, Math.floor((o.s - wall) / 1000)))
        if (outcome === 'gone') {
          gone.add(device.endpoint)
          break
        }
        if (outcome === 'sent') {
          sent.set(device.endpoint, [...(sent.get(device.endpoint) ?? []), key])
          count += 1
        }
      }
    }
    if (sent.size > 0 || gone.size > 0) {
      await ports.push.change(owner, (kept) =>
        kept
          .filter((device) => !gone.has(device.endpoint))
          .map((device) => ({
            ...device,
            sent: [...device.sent, ...(sent.get(device.endpoint) ?? [])].filter((key) => !over(key, wall)),
          })),
      )
    }
    return ok(count)
  }

  return {
    status: async (actor, endpoint) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok || ports.pusher === null) return ok({ publicKey: null, stored: false })
      const devices = await ports.push.list(place.value.owner)
      return ok({ publicKey: ports.pusher.publicKey, stored: devices.some((d) => d.endpoint === endpoint) })
    },
    save: async (actor, input) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      if (ports.pusher === null) return fail({ kind: 'not-found' })
      const created = ports.clock.now()
      const next = await ports.push.change(place.value.owner, (devices) => {
        const own = devices.find((d) => d.endpoint === input.endpoint)
        if (own) return devices.map((d) => (d === own ? { ...own, ...input } : d))
        return [...devices, { ...input, sent: [], created }].slice(-MOST_DEVICES)
      })
      return next.some((d) => d.endpoint === input.endpoint) ? ok(undefined) : fail({ kind: 'not-found' })
    },
    remove: async (actor, endpoint) => {
      const place = await ownPlace(ports, actor)
      if (!place.ok) return place
      await ports.push.change(place.value.owner, (devices) => devices.filter((d) => d.endpoint !== endpoint))
      return ok(undefined)
    },
    remind: (actor) => {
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
  }
}

/** A reminder key ends with the session's start, wall-clock ms */
function over(key: string, wall: number): boolean {
  const start = Number(key.slice(key.lastIndexOf('-') + 1))
  return Number.isFinite(start) && start < wall - KEEP_SENT
}
