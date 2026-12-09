import { DAY, type GroupShift, type Occurrence } from '@lc/plan-domain'

import { eventKey } from '../../../shared/lib/event-key'

/**
 * One selected occurrence. The key names it while its series is intact; the slot is `data-slot` of its card in the
 * grid, which finds it again after a move turned a repeat into an event of its own (the uid changed, the place did
 * not).
 */
export interface EventPick {
  key: string
  slot: string
  s: number
}

const slotOf = (title: string, s: number) => `${title}@${s}`

export const pickOf = (o: Occurrence): EventPick => ({ key: eventKey(o), slot: slotOf(o.title, o.s), s: o.s })

export function toggle(picks: readonly EventPick[], o: Occurrence): EventPick[] {
  const key = eventKey(o)
  return picks.some((p) => p.key === key) ? picks.filter((p) => p.key !== key) : [...picks, pickOf(o)]
}

export function addAll(picks: readonly EventPick[], os: readonly Occurrence[]): EventPick[] {
  const out = [...picks]
  const seen = new Set(picks.map((p) => p.key))
  for (const o of os) {
    if (!seen.has(eventKey(o))) {
      seen.add(eventKey(o))
      out.push(pickOf(o))
    }
  }
  return out
}

/** The occurrences in `items` that the picks name, by key and else by slot, in order of start; the rest are dropped. */
export function resolve(picks: readonly EventPick[], items: readonly Occurrence[]): Occurrence[] {
  const byKey = new Map(items.map((o) => [eventKey(o), o]))
  const bySlot = new Map(items.map((o) => [slotOf(o.title, o.s), o]))
  const found = new Set<Occurrence>()
  for (const p of picks) {
    const o = byKey.get(p.key) ?? bySlot.get(p.slot)
    if (o) found.add(o)
  }
  return [...found].toSorted((x, y) => x.s - y.s)
}

/** Where the members stand after the shift: an all-day one moves by the days only. */
export const follow = (members: readonly Occurrence[], shift: GroupShift): EventPick[] =>
  members.map((o) => {
    const s = o.s + shift.days * DAY + (o.allDay ? 0 : shift.time)
    return { key: eventKey({ uid: o.uid, s }), slot: slotOf(o.title, s), s }
  })

/** How long a `keepTurn` call waits for the page to turn; a turn by hand after that clears the selection. */
export const KEEP_TURN_MS = 1000

export const turnKept = (keptAt: number | null, now: number): boolean => keptAt !== null && now - keptAt <= KEEP_TURN_MS
