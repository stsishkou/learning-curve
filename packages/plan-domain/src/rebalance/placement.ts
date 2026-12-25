import { parseLocal, toLocalString, weekday } from '../core/dates'
import type { PlanEvent, SessionMove } from '../core/types'
import { HALF_HOUR, type Room, type RoomDay } from './room'

const lengthOf = (e: PlanEvent) => parseLocal(e.end) - parseLocal(e.start)

/** A calendar's usual start on a weekday, in ms after midnight; undefined when it has none */
export type UsualStart = (calendar: string, weekday: number) => number | undefined

/**
 * Step 3 of a re-balance: the start time of each session of one day, in their order. A session prefers, in turn:
 *
 * 1. its current slot, when its day did not change and the slot is still free (a slot outside the study hours is
 *    its own room and stays);
 * 2. the calendar's usual start for that weekday;
 * 3. the slot right after the previous session of the day;
 * 4. the free slot nearest to where the day's sessions are heading, the later one on a tie.
 *
 * Each session starts after the one before it in its course ends, and takes whole half hours of the day's free slots;
 * sessions of different courses never meet but keep no order between them. A choice is
 * taken only when the sessions after it still fit, each at its earliest start, so an early session's slot never
 * shuts out the rest of the day. With `keep` that is all; otherwise, among those, the one that leaves the day's sessions in the most study windows wins,
 * the order above breaking ties: a window takes a second session only when the others are full. A session that
 * finds no room is returned as failed, never squeezed in.
 */
export function placeDay(
  day: RoomDay,
  sessions: PlanEvent[],
  usual: UsualStart,
  own: Room['own'],
  keep = false,
): { placed: SessionMove[]; failed: PlanEvent[] } {
  const dayStart = parseLocal(`${day.day}T00:00`)
  const free = new Set(day.slots)
  const cells = (start: number, length: number) => {
    const first = dayStart + Math.floor((start - dayStart) / HALF_HOUR) * HALF_HOUR
    const out: number[] = []
    for (let cell = first; cell < start + length; cell += HALF_HOUR) out.push(cell)
    return out
  }
  const fits = (start: number, length: number, taken: Set<number>) =>
    cells(start, length).every((cell) => taken.has(cell))
  const usualOn = weekday(dayStart)
  const outsideOf = (e: PlanEvent) => {
    const current = own.get(e.uid)
    return current?.day === day.day && current.outside ? current : undefined
  }

  /** The end of the last session of each course placed so far on the day: a course's next session starts after it */
  type Ends = ReadonlyMap<string, number>
  const after = (ends: Ends, e: PlanEvent) => ends.get(e.calendar) ?? Number.NEGATIVE_INFINITY
  const ending = (ends: Ends, e: PlanEvent, end: number): Ends => new Map(ends).set(e.calendar, end)

  /** Whether the sessions from `k` on fit, each after the one before it in its course, where it ends soonest */
  const restFits = (k: number, ends: Ends, taken: Set<number>) => {
    const left = new Set(taken)
    let last = ends
    for (const e of sessions.slice(k)) {
      const length = lengthOf(e)
      const previous = after(last, e)
      const inside = day.slots.find((s) => s >= previous && fits(s, length, left))
      const outside = outsideOf(e)
      const kept = outside && outside.start >= previous ? outside : undefined
      if (kept && (inside === undefined || kept.end <= inside + length)) {
        last = ending(last, e, kept.end)
        continue
      }
      if (inside === undefined) return false
      for (const cell of cells(inside, length)) left.delete(cell)
      last = ending(last, e, inside + length)
    }
    return true
  }

  const spans = day.windows ?? []
  const windowOf = (start: number) => spans.findIndex((w) => start >= w.open && start < w.close)
  const held = new Set(spans.flatMap((w, i) => (w.held ? [i] : [])))

  /**
   * How many windows the day's sessions use when the sessions from `k` on follow, each after the one before it in its
   * course, taking the first window no session holds yet where the rest still fits after it, else its earliest start;
   * null when they do not fit. A slot outside the study hours counts as a window of its own.
   */
  const windowsUsed = (k: number, ends: Ends, taken: Set<number>, used: Set<number>): number | null => {
    const left = new Set(taken)
    const using = new Set(used)
    let last = ends
    let outsides = 0
    for (const [j, e] of sessions.slice(k).entries()) {
      const length = lengthOf(e)
      const previous = after(last, e)
      const outside = outsideOf(e)
      if (outside && outside.start >= previous) {
        last = ending(last, e, outside.end)
        outsides += 1
        continue
      }
      const open = day.slots.filter((s) => s >= previous && fits(s, length, left))
      const without = (s: number) => {
        const rest = new Set(left)
        for (const cell of cells(s, length)) rest.delete(cell)
        return rest
      }
      const fresh = open.find(
        (s) => !using.has(windowOf(s)) && restFits(k + j + 1, ending(last, e, s + length), without(s)),
      )
      const start = fresh ?? open[0]
      if (start === undefined) return null
      for (const cell of cells(start, length)) left.delete(cell)
      using.add(windowOf(start))
      last = ending(last, e, start + length)
    }
    using.delete(-1)
    return using.size + outsides
  }

  const placed: SessionMove[] = []
  const failed: PlanEvent[] = []
  /** The windows the day's own sessions take so far, and those with the windows sessions that stay already hold */
  const mine = new Set<number>()
  const used = new Set(held)
  let ends: Ends = new Map()
  for (const [k, e] of sessions.entries()) {
    const length = lengthOf(e)
    const typical = usual(e.calendar, usualOn)
    const current = own.get(e.uid)
    const stays = current?.day === day.day
    const previousEnd = after(ends, e)
    const next = Number.isFinite(previousEnd) ? Math.ceil(previousEnd / HALF_HOUR) * HALF_HOUR : undefined
    const toward = next ?? (typical === undefined ? undefined : dayStart + typical) ?? day.slots[0] ?? dayStart
    const nearest = day.slots.toSorted((a, b) => Math.abs(a - toward) - Math.abs(b - toward) || b - a)
    const candidates = [
      ...(stays ? [{ start: current.start, inside: !current.outside }] : []),
      ...[
        ...(typical === undefined ? [] : [dayStart + typical]),
        ...(next === undefined ? [] : [next]),
        ...nearest,
      ].map((start) => ({ start, inside: true })),
    ].filter(({ start, inside }) => start >= previousEnd && (!inside || fits(start, length, free)))
    const leaving = (c: { start: number; inside: boolean }) => {
      if (!c.inside) return free
      const taken = new Set(free)
      for (const cell of cells(c.start, length)) taken.delete(cell)
      return taken
    }
    const fitting = candidates.filter((c) => restFits(k + 1, ending(ends, e, c.start + length), leaving(c)))
    // A session that would keep its slot moves only to spread the day's own sessions: a window another session holds
    // never pushes it out, so one session alone on its day stays where it is.
    const keeps = stays && fitting[0]?.start === current.start
    const base = keeps ? mine : used
    const spread = (c: { start: number; inside: boolean }) =>
      (windowsUsed(
        k + 1,
        ending(ends, e, c.start + length),
        leaving(c),
        c.inside ? new Set([...base, windowOf(c.start)]) : base,
      ) ?? 0) + (c.inside ? 0 : 1)
    const widest =
      spans.length > 1 && fitting.length > 1 && !(keep && keeps)
        ? fitting.reduce<{ c: (typeof fitting)[number]; n: number } | null>((best, c) => {
            const n = spread(c)
            return best === null || n > best.n ? { c, n } : best
          }, null)?.c
        : fitting[0]
    const chosen = widest ?? candidates[0]
    if (!chosen) {
      failed.push(e)
      continue
    }
    if (chosen.inside) {
      used.add(windowOf(chosen.start))
      mine.add(windowOf(chosen.start))
      for (const cell of cells(chosen.start, length)) free.delete(cell)
    }
    placed.push({ uid: e.uid, start: toLocalString(chosen.start), end: toLocalString(chosen.start + length) })
    ends = ending(ends, e, chosen.start + length)
  }
  return { placed, failed }
}
