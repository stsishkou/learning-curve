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

const names = (p: EventPick, o: Occurrence) => p.key === eventKey(o) || p.slot === slotOf(o.title, o.s)

export function toggle(picks: readonly EventPick[], o: Occurrence): EventPick[] {
  return picks.some((p) => names(p, o)) ? picks.filter((p) => !names(p, o)) : [...picks, pickOf(o)]
}

export function addAll(picks: readonly EventPick[], os: readonly Occurrence[]): EventPick[] {
  const out = [...picks]
  for (const o of os) {
    if (!out.some((p) => names(p, o))) out.push(pickOf(o))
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

/** How far a member goes: an all-day one by the days only. */
const distance = (o: Occurrence, shift: GroupShift) => shift.days * DAY + (o.allDay ? 0 : shift.time)

/** Where the members stand after the shift. */
export const follow = (members: readonly Occurrence[], shift: GroupShift): EventPick[] =>
  members.map((o) => {
    const s = o.s + distance(o, shift)
    return { key: eventKey({ uid: o.uid, s }), slot: slotOf(o.title, s), s }
  })

/**
 * The day to show after the members moved by `shift`: where the earliest of them lands once none is left in the
 * days shown (`end` excluded), or null while one still is.
 */
export function followDay(
  members: readonly Occurrence[],
  shift: GroupShift,
  shown: { start: number; end: number },
): number | null {
  const landed = members.map((o) => ({ s: o.s + distance(o, shift), e: o.e + distance(o, shift) }))
  if (!landed.length || landed.some(({ s, e }) => e > shown.start && s < shown.end)) return null
  return Math.min(...landed.map(({ s }) => s))
}

/** How long a `keepTurn` call waits for the page to turn; a turn by hand after that clears the selection. */
export const KEEP_TURN_MS = 1000

export const turnKept = (keptAt: number | null, now: number): boolean => keptAt !== null && now - keptAt <= KEEP_TURN_MS
