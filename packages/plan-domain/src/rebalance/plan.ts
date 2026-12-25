import type { BusyBlock } from '../core/busy'
import type { SessionSplit } from '../core/changes'
import { parseLocal, weekday, ymd } from '../core/dates'
import { isSession } from '../core/progress'
import { studyDayOf, windowsByDay } from '../core/study-window'
import type { Plan, PlanEvent, SessionMove } from '../core/types'
import { weekBudget } from '../core/weekly-hours'
import { solveInOrder, type OrderedSolution, type Solve } from './lp'
import { buildCourses, courseModels, readDays, type Joined } from './model'
import { paceTable } from './paces'
import { placeDay, type UsualStart } from './placement'
import { reportOf, wholeOf } from './report'
import { courseRequest, coursesOf, frozenUntil, movingSessions, towardsDates } from './request'
import { HALF_HOUR, roomFor, roomOf, type Room } from './room'
import { slideDays } from './slide'
import { soonestDays } from './soonest'
import { linkedSittings, sittingsOf, type Split } from './split'
import {
  soundSlot,
  type MoveCause,
  type RebalanceRepair,
  type RebalanceReport,
  type RebalanceRequest,
  type RebalanceResult,
  type RepairOffer,
} from './types'

/** The most sessions one re-balance takes: beyond it the program stops being quick to solve */
export const MAX_SESSIONS = 300
/** Solves at most this many times when fragmented free time refuses a session the day's room counted on */
const ROUNDS = 3

const MINUTE = 60_000
const roomHours = (e: PlanEvent) => Math.ceil((parseLocal(e.end) - parseLocal(e.start)) / HALF_HOUR - 1e-9) / 2

/**
 * Each course's most common start on each weekday, among its sessions inside the study hours, on the half-hour grid:
 * where a session that changes day goes first. A tie goes to the earlier start. A start after midnight inside a window
 * that opened the evening before is that evening's, 24 h on.
 */
function usualStarts(plan: Plan, request: RebalanceRequest): UsualStart {
  const windows = windowsByDay(request.windows)
  const calendars = new Set(coursesOf(request).map((c) => c.calendar))
  const counts = new Map<string, Map<number, number>>()
  for (const e of plan.events) {
    if (!calendars.has(e.calendar) || !isSession(e) || e.kind === 'review') continue
    const start = parseLocal(e.start)
    const studyDay = studyDayOf(start, windows)
    const offset = Math.round((start - studyDay) / HALF_HOUR) * HALF_HOUR
    const end = offset + (parseLocal(e.end) - start)
    const spans = windows.get(weekday(studyDay))
    if (!spans?.some((w) => offset >= w.open * MINUTE && end <= w.close * MINUTE)) continue
    const key = `${e.calendar}|${weekday(studyDay)}`
    const day = counts.get(key) ?? new Map<number, number>()
    day.set(offset, (day.get(offset) ?? 0) + 1)
    counts.set(key, day)
  }
  const usual = new Map<string, number>()
  for (const [key, offsets] of counts) {
    const [best] = [...offsets].toSorted((a, b) => b[1] - a[1] || a[0] - b[0])
    if (best) usual.set(key, best[0])
  }
  return (calendar, day) => usual.get(`${calendar}|${day}`)
}

/** Step 3 on every day: the slots, and the room each day lacked for the sessions it could not take. */
function place(room: Room, sessions: PlanEvent[], days: (string | null)[], usual: UsualStart, keep = false) {
  const slots = new Map<string, SessionMove>()
  const short = new Map<string, { hours: number; lab: boolean }>()
  for (const day of room.days) {
    const here = sessions.filter((_, i) => days[i] === day.day)
    if (!here.length) continue
    const { placed, failed } = placeDay(day, here, usual, room.own, keep)
    for (const slot of placed) slots.set(slot.uid, slot)
    if (failed.length) {
      short.set(day.day, {
        hours: failed.reduce((sum, e) => sum + roomHours(e), 0),
        lab: failed.some((e) => e.kind === 'lab'),
      })
    }
  }
  return { slots: sessions.map((e) => slots.get(e.uid) ?? null), short }
}

/** The room with less on the days that could not take what the model put there. */
const lowered = (room: Room, short: Map<string, { hours: number; lab: boolean }>): Room => ({
  ...room,
  days: room.days.map((d) => {
    const lack = short.get(d.day)
    return lack ? { ...d, cap: Math.max(0, d.cap - lack.hours), lab: d.lab && !lack.lab } : d
  }),
})

/** One solve of a re-balance, every round of it: the room it ended with, the solution and each session's slot */
interface Solved {
  room: Room
  solved: OrderedSolution
  slots: (SessionMove | null)[]
}

/**
 * Steps 2 and 3, again in a lower room while a day cannot hold what the program put there. `joined` sittings count
 * with the session they are part of in the rhythm.
 */
async function solveRounds(
  start: Room,
  request: RebalanceRequest,
  sessions: PlanEvent[],
  usual: UsualStart,
  solve: Solve,
  joined?: Joined,
): Promise<Solved> {
  const fewest = request.repair === 'fewest-moves'
  let room = start
  let solved: OrderedSolution = { values: {}, provenBest: true, gap: 0 }
  let slots: (SessionMove | null)[] = sessions.map(() => null)
  for (let round = 1; round <= ROUNDS; round++) {
    const courses = courseModels(room, request, sessions, joined)
    const last = Math.max(...courses.map((c) => c.last))
    const {
      model,
      levels,
      start: from,
    } = buildCourses(
      { ...room, days: room.days.filter((d) => d.index <= last) },
      courses,
      request.overBudget,
      request.repair === 'fewest-moves',
    )
    // oxlint-disable-next-line no-await-in-loop -- each round solves the room the round before it lowered
    solved = await solveInOrder(model, levels, solve, { start: from })
    const result = place(room, sessions, readDays(solved.values, room, sessions).days, usual, fewest)
    ;({ slots } = result)
    if (!result.short.size) break
    room = lowered(room, result.short)
  }
  return { room, solved, slots }
}

/**
 * For each session, whether the answer leaves it out or late: after its own course's deadline. Sittings count with
 * the session before them, so the counts are of sessions, as the person sees them.
 */
function standing(room: Room, request: RebalanceRequest, sessions: PlanEvent[], slots: (SessionMove | null)[]) {
  const byDay = windowsByDay(request.windows)
  const deadlines = new Map(coursesOf(request).map((c) => [c.calendar, roomFor(room, c.calendar).deadline]))
  return sessions.map((e, i) => {
    const slot = slots[i]
    const deadline = deadlines.get(e.calendar) ?? null
    if (!slot) return { out: true, late: false }
    return { out: false, late: deadline !== null && ymd(studyDayOf(parseLocal(slot.start), byDay)) >= deadline }
  })
}

/** Sessions left out and late, sittings counted with their session, to weigh an answer with sittings against one without */
function tally(missed: { out: boolean; late: boolean }[], sessions: PlanEvent[], joined: Joined) {
  const heads: number[] = []
  for (const [i, e] of sessions.entries()) heads.push(joined.has(e.uid) ? (heads.at(-1) ?? i) : i)
  const of = (key: 'out' | 'late') => new Set(missed.flatMap((m, i) => (m[key] ? [heads[i]] : []))).size
  return { out: of('out'), late: of('late') }
}

/** The sessions of a request, course by course in order of priority, each course in order of start; none under way. */
const sessionsOf = (plan: Plan, request: RebalanceRequest, now: number): PlanEvent[] =>
  coursesOf(request).flatMap((course) => movingSessions(plan, { calendar: course.calendar, from: request.from }, now))

/**
 * The sessions without those the request's `freeze` holds. Of each course it holds the sessions at the head that are
 * still ahead, on or before the last frozen day and in a sound slot: the first one that is not ends the run, so a
 * session never stays behind one of its course that moves. `holds` is the day of each course's last held session,
 * `kept` how many each course keeps, `loose` how many it would keep were the run not ended before them.
 */
function withoutFrozen(plan: Plan, request: RebalanceRequest, open: PlanEvent[], now: number, busy: BusyBlock[]) {
  const holds = new Map<string, string>()
  const kept: Kept = { held: new Map(), loose: new Map() }
  if (!request.freeze || !open.length) return { sessions: open, holds, kept }
  const until = frozenUntil(request.freeze, request.windows, now)
  const byDay = windowsByDay(request.windows)
  const { causes } = roomOf(plan, request, open, now, busy)
  const frozen = new Set<string>()
  for (const { calendar } of coursesOf(request)) {
    let run = true
    for (const e of open.filter((o) => o.calendar === calendar)) {
      const day = ymd(studyDayOf(parseLocal(e.start), byDay))
      if (day > until) break
      const holdable = parseLocal(e.start) > now && !causes.has(e.uid)
      run &&= holdable
      if (!holdable) continue
      const counted = run ? kept.held : kept.loose
      counted.set(calendar, (counted.get(calendar) ?? 0) + 1)
      if (!run) continue
      frozen.add(e.uid)
      holds.set(calendar, day)
    }
  }
  return { sessions: open.filter((e) => !frozen.has(e.uid)), holds, kept }
}

/** By calendar: the sessions `freeze` holds, and those in its part it cannot hold behind one that has to move */
interface Kept {
  held: Map<string, number>
  loose: Map<string, number>
}

/** No aim moved a session of a slide: each follows the one before it, unless its own slot was at fault. */
const following = (report: RebalanceReport): RebalanceReport => ({
  ...report,
  causes: Object.fromEntries(Object.entries(report.causes).map(([uid, c]) => [uid, soundSlot(c) ? 'order' : c])),
})

const FULL: ReadonlySet<MoveCause> = new Set<MoveCause>(['day-full', 'week-full', 'in-time'])

/**
 * The causes of an answer that aims at no rhythm: a session with a sound slot that went earlier did so to end sooner,
 * when that is the aim; any other made way for one that moved, unless its day or week has no room.
 */
function unpaced(report: RebalanceReport, moved: SessionMove[], earlier: ReadonlySet<string>): RebalanceReport {
  const causes = moved.map(({ uid }): [string, MoveCause] => {
    const cause = report.causes[uid] ?? 'order'
    if (!soundSlot(cause)) return [uid, cause]
    return [uid, earlier.has(uid) ? 'sooner' : FULL.has(cause) ? cause : 'order']
  })
  return { ...report, causes: { ...report.causes, ...Object.fromEntries(causes) } }
}

/** `answer` with the causes of `unpaced`, in the whole and in each course. */
function withoutPace(answer: RebalanceResult, sessions: PlanEvent[], sooner: boolean): RebalanceResult {
  const before = new Map(sessions.map((e) => [e.uid, e]))
  const earlier = new Set(
    sooner ? answer.moves.filter((m) => m.start < (before.get(m.uid)?.start ?? '')).map((m) => m.uid) : [],
  )
  const of = (calendar: string) => answer.moves.filter((m) => before.get(m.uid)?.calendar === calendar)
  return {
    ...answer,
    report: unpaced(answer.report, answer.moves, earlier),
    ...(answer.courses
      ? { courses: answer.courses.map((c) => ({ ...c, report: unpaced(c.report, of(c.calendar), earlier) })) }
      : {}),
  }
}

/** The sessions a re-balance moves, with what its `freeze` holds left out. */
interface Open {
  sessions: PlanEvent[]
  holds?: Map<string, string>
  kept?: Kept
}

/** An answer without a search: the days by rule, the times as in any re-balance. */
function ruled(
  plan: Plan,
  request: RebalanceRequest,
  now: number,
  busy: BusyBlock[],
  { sessions, holds, kept }: Open,
  daysOf: (room: Room) => (string | null)[],
): RebalanceResult {
  const usual = usualStarts(plan, request)
  let room = roomOf(plan, request, sessions, now, busy, holds)
  let slots: (SessionMove | null)[] = sessions.map(() => null)
  for (let round = 1; round <= ROUNDS; round++) {
    const result = place(room, sessions, daysOf(room), usual)
    ;({ slots } = result)
    if (!result.short.size) break
    room = lowered(room, result.short)
  }
  const moves = sessions.flatMap((e, i) => {
    const slot = slots[i]
    return slot && (slot.start !== e.start || slot.end !== e.end) ? [slot] : []
  })
  const solved = { values: {}, provenBest: true, gap: 0 }
  const joined = linkedSittings(sessions)
  return answerOf({ plan, request, room, sessions, slots, moves, solved, joined, ...(kept ? { kept } : {}) })
}

/** The answer of the repair `slide` (`slideDays`). It moves whole courses, the frozen part too. */
function slid(plan: Plan, request: RebalanceRequest, now: number, busy: BusyBlock[]): RebalanceResult {
  const sessions = sessionsOf(plan, request, now)
  const days = (room: Room) => slideDays(room, sessions, now, request.overBudget)
  const answer = ruled(plan, request, now, busy, { sessions }, days)
  return {
    ...answer,
    report: following(answer.report),
    ...(answer.courses ? { courses: answer.courses.map((c) => ({ ...c, report: following(c.report) })) } : {}),
  }
}

/** Every session on the first day it fits (`soonestDays`). */
function soonest(plan: Plan, request: RebalanceRequest, now: number, busy: BusyBlock[]): RebalanceResult {
  const open = withoutFrozen(plan, request, sessionsOf(plan, request, now), now, busy)
  const days = (room: Room) => soonestDays(room, open.sessions, request.overBudget)
  return withoutPace(ruled(plan, request, now, busy, open, days), open.sessions, true)
}

/** The answer of a named repair. */
async function repaired(
  plan: Plan,
  request: RebalanceRequest & { repair: RebalanceRepair },
  now: number,
  busy: BusyBlock[],
  solve: Solve,
): Promise<RebalanceResult> {
  if (request.repair === 'slide') return slid(plan, request, now, busy)
  if (request.repair === 'soonest') return soonest(plan, request, now, busy)
  const { courses } = roomOf(plan, request, [], now, busy)
  const dated = towardsDates(request, (calendar) => typeof courses?.get(calendar)?.deadline === 'string')
  const answer = await searched(plan, dated, now, busy, solve)
  return withoutPace(answer, sessionsOf(plan, request, now), false)
}

const slotsOf = ({ moves, splits = [] }: Pick<RebalanceResult, 'moves' | 'splits'>) =>
  JSON.stringify([moves.map((move) => `${move.uid} ${move.start}`).toSorted(), splits])

/** True when two answers to one plan leave every session in the same place. */
export const sameAnswer = (
  a: Pick<RebalanceResult, 'moves' | 'splits'>,
  b: Pick<RebalanceResult, 'moves' | 'splits'>,
): boolean => slotsOf(a) === slotsOf(b)

/**
 * The named answers beside `answer` that take no search: the slide, while a session of the request is not marked
 * (RB-slide-offered), and the soonest end (RB-shapes). The fewest moves is a search of its own, so it is only named
 * by a request.
 */
function repairsOf(
  plan: Plan,
  request: RebalanceRequest,
  answer: RebalanceResult,
  now: number,
  busy: BusyBlock[],
): RepairOffer[] {
  const sessions = sessionsOf(plan, request, now)
  if (!sessions.length) return []
  const offers: RepairOffer[] = []
  const add = (kind: RebalanceRepair, work: typeof slid) => {
    const asked = { ...request, repair: kind }
    const offer = work(plan, asked, now, busy)
    if (!offer.report.unplaced && ![answer, ...offers].some((other) => sameAnswer(other, offer))) {
      offers.push({ kind, request: asked, ...offer })
    }
  }
  if (sessions.some((e) => parseLocal(e.start) <= now)) add('slide', slid)
  add('soonest', soonest)
  return offers
}

/** The re-balance of `request` with what stands beside it: the named answers, and for one course the table of rhythms. */
export async function planRebalance(
  plan: Plan,
  request: RebalanceRequest,
  now: number,
  busy: BusyBlock[],
  solve: Solve,
): Promise<RebalanceResult> {
  const answer = await searchRebalance(plan, request, now, busy, solve)
  if (request.repair) return answer
  const repairs = repairsOf(plan, request, answer, now, busy)
  const open = request.also?.length ? [] : sessionsOf(plan, request, now)
  const paces = open.length ? paceTable(roomOf(plan, request, open, now, busy), open, request) : []
  return { ...answer, ...(repairs.length ? { repairs } : {}), ...(paces.length ? { paces } : {}) }
}

/** The re-balance of `request` alone. */
export async function searchRebalance(
  plan: Plan,
  request: RebalanceRequest,
  now: number,
  busy: BusyBlock[],
  solve: Solve,
): Promise<RebalanceResult> {
  const { repair } = request
  return repair ? repaired(plan, { ...request, repair }, now, busy, solve) : searched(plan, request, now, busy, solve)
}

/**
 * Re-balances the courses of a request in one room: room (step 1), which session on which day as an integer program
 * solved level by level with the injected `solve` (step 2), and the start times (step 3). `docs/rebalancing.md`
 * explains each step.
 *
 * `moves` lists only the sessions whose slot changes, so asking twice moves nothing the second time. With several
 * courses, `courses` gives each one's report, and `report` is the whole.
 */
async function searched(
  plan: Plan,
  request: RebalanceRequest,
  now: number,
  busy: BusyBlock[],
  solve: Solve,
): Promise<RebalanceResult> {
  const { sessions, holds, kept } = withoutFrozen(plan, request, sessionsOf(plan, request, now), now, busy)
  if (sessions.length > MAX_SESSIONS) {
    throw new Error(`A re-balance takes at most ${MAX_SESSIONS} sessions; this one has ${sessions.length}`)
  }
  const room = roomOf(plan, request, sessions, now, busy, holds)
  if (!sessions.length) {
    const solved = { values: {}, provenBest: true, gap: 0 }
    return answerOf({ plan, request, room, sessions, slots: [], moves: [], solved, kept })
  }
  const usual = usualStarts(plan, request)
  const linked = linkedSittings(sessions)
  const whole = await solveRounds(room, request, sessions, usual, solve, linked)
  const missed = standing(whole.room, request, sessions, whole.slots)
  const parted = sittingsOf(
    room,
    sessions,
    missed.map((m) => m.out || m.late),
  )
  // Sittings are the last resort: kept only when they leave fewer sessions out, or as many and fewer late.
  if (parted) {
    const joined = new Set([...linked, ...parted.joined])
    const split = await solveRounds(room, request, parted.sessions, usual, solve, joined)
    const before = tally(missed, sessions, linked)
    const after = tally(standing(split.room, request, parted.sessions, split.slots), parted.sessions, joined)
    if (after.out < before.out || (after.out === before.out && after.late < before.late)) {
      const parts = splitAnswer(parted.sessions, split.slots, parted.split)
      return answerOf({ plan, request, ...split, ...parts, joined, kept })
    }
  }
  const moves = sessions.flatMap((e, i) => {
    const slot = whole.slots[i]
    return slot && (slot.start !== e.start || slot.end !== e.end) ? [slot] : []
  })
  return answerOf({ plan, request, ...whole, sessions, moves, joined: linked, kept })
}

/**
 * The moves and splits of an answer with sittings: a split session is not a move, its sittings' slots are its parts.
 * The sessions stay as sittings, so the report counts their hours where they are.
 */
function splitAnswer(sessions: PlanEvent[], placed: (SessionMove | null)[], split: Split[]) {
  const sittings = new Set(split.flatMap((s) => s.sittings))
  const slotOf = new Map(sessions.map((e, i) => [e.uid, placed[i] ?? null]))
  const moves = sessions.flatMap((e, i) => {
    const slot = placed[i]
    return slot && !sittings.has(e.uid) && (slot.start !== e.start || slot.end !== e.end) ? [slot] : []
  })
  const splits: SessionSplit[] = split.map((s) => ({
    uid: s.session.uid,
    parts: s.sittings.flatMap((uid) => {
      const slot = slotOf.get(uid)
      return slot ? [{ start: slot.start, end: slot.end }] : []
    }),
  }))
  return { sessions, slots: placed, moves, splits, split }
}

/** The report of a re-balance: of its one course, or of the whole and of each of several. */
function answerOf(input: {
  plan: Plan
  request: RebalanceRequest
  room: Room
  sessions: PlanEvent[]
  slots: (SessionMove | null)[]
  moves: SessionMove[]
  solved: OrderedSolution
  splits?: SessionSplit[]
  joined?: Joined
  split?: Split[]
  kept?: Kept
}): RebalanceResult {
  const { plan, request, room, sessions, slots, moves, solved, joined } = input
  const { provenBest, gap } = solved
  const budget = (week: string) => weekBudget(plan, parseLocal(`${week}T00:00`))
  const shared = { sessions, slots }
  const reports = coursesOf(request).map((course) => {
    const mine = sessions.flatMap((e, i) => (e.calendar === course.calendar ? [i] : []))
    const uids = new Set(mine.map((i) => sessions[i]?.uid))
    return {
      calendar: course.calendar,
      report: reportOf({
        request: courseRequest(request, course),
        room: roomFor(room, course.calendar),
        sessions: mine.flatMap((i) => sessions[i] ?? []),
        slots: mine.map((i) => slots[i] ?? null),
        moves: moves.filter((m) => uids.has(m.uid)),
        provenBest,
        gap,
        budget,
        dayLimit: plan.meta.dayLimit,
        kept: input.kept?.held.get(course.calendar),
        loose: input.kept?.loose.get(course.calendar),
        shared,
        joined,
        split: input.split
          ?.filter((s) => s.session.calendar === course.calendar)
          .map((s) => ({ session: s.session, longest: s.longest, parts: s.sittings.length })),
      }),
    }
  })
  const splits = input.splits?.length ? { splits: input.splits } : {}
  const [only] = reports
  if (reports.length === 1 && only) return { moves, report: only.report, ...splits }
  return {
    moves,
    ...splits,
    report: wholeOf(
      reports.map((r) => r.report),
      sessions,
      slots,
      request,
    ),
    courses: reports,
  }
}
