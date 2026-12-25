import type { BusyBlock } from '../core/busy'
import { clockMinutes, endClock, parseStudyTime, spanOf } from '../core/study-window'
import type { Plan, StudyWindow } from '../core/types'
import type { Solve } from './lp'
import { searchRebalance } from './plan'
import type { RebalanceOption, RebalanceOptionKind, RebalanceReport, RebalanceRequest } from './types'

const SATURDAY = 6
const SUNDAY = 0
const EXTRA_MINUTES = 60
const DAY_MINUTES = 24 * 60

/**
 * The windows a weekend day takes when it becomes a study day: the set of windows most study days keep, the earliest
 * on a tie.
 */
function usualDay(windows: StudyWindow[]): { from: string; to: string }[] {
  const days = new Map<number, string>()
  const sorted = windows.toSorted((a, b) => clockMinutes(a.from) - clockMinutes(b.from))
  for (const w of sorted) days.set(w.day, [days.get(w.day), `${w.from}-${w.to}`].filter(Boolean).join(','))
  const counts = new Map<string, number>()
  for (const key of days.values()) counts.set(key, (counts.get(key) ?? 0) + 1)
  const [best = '10:00-18:00'] = [...counts].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k)
  return best.split(',').map((hours) => ({ from: hours.slice(0, 5), to: hours.slice(6) }))
}

const withDays = (windows: StudyWindow[], days: number[]): StudyWindow[] => [
  ...windows,
  ...days
    .filter((day) => !windows.some((w) => w.day === day))
    .flatMap((day) => usualDay(windows).map((hours) => ({ day, ...hours }))),
]

/** The last window of its day: the one an hour more goes to, so the windows keep their gaps. */
const lastOfDay = (w: StudyWindow, windows: StudyWindow[]) =>
  !windows.some((other) => other.day === w.day && clockMinutes(other.from) > clockMinutes(w.from))

/**
 * The last window of its day an hour longer. A day that ends by midnight is not taken into the night; one that already
 * runs past it goes an hour further, unless that would reach into the next day's windows.
 */
function hourLonger(w: StudyWindow, windows: StudyWindow[]): StudyWindow {
  if (!lastOfDay(w, windows)) return w
  const { close } = spanOf(w)
  const end = close > DAY_MINUTES ? close + EXTRA_MINUTES : Math.min(DAY_MINUTES, close + EXTRA_MINUTES)
  const longer = { ...w, to: endClock(end) }
  return parseStudyTime(windows.map((other) => (other === w ? longer : other))) ? longer : w
}

/** The requests that add room to `request`, each in one way; a way the request already uses is left out. */
export function roomierRequests(request: RebalanceRequest): { kind: RebalanceOptionKind; request: RebalanceRequest }[] {
  // A named answer is taken as it is: more room is asked for from the answer it stands beside.
  if (request.repair) return []
  const { windows } = request
  const has = (day: number) => windows.some((w) => w.day === day)
  const longer = windows.map((w) => hourLonger(w, windows))
  return [
    ...(request.overBudget ? [] : [{ kind: 'over-budget' as const, request: { ...request, overBudget: true } }]),
    ...(has(SATURDAY)
      ? []
      : [{ kind: 'saturday' as const, request: { ...request, windows: withDays(windows, [SATURDAY]) } }]),
    ...(has(SATURDAY) && has(SUNDAY)
      ? []
      : [{ kind: 'weekend' as const, request: { ...request, windows: withDays(windows, [SATURDAY, SUNDAY]) } }]),
    ...(longer.some((w, i) => w.to !== windows[i]?.to)
      ? [{ kind: 'longer-days' as const, request: { ...request, windows: longer } }]
      : []),
    ...(request.freeze ? [{ kind: 'unfrozen' as const, request: { ...request, freeze: undefined } }] : []),
  ]
}

/** Sessions that find no room, then sessions past the deadline, then the day of the last one: less is better. */
const score = (report: RebalanceReport): [number, number, string] => [report.unplaced, report.late, report.finish ?? '']

const better = (a: RebalanceReport, b: RebalanceReport) => {
  const [x, y] = [score(a), score(b)]
  return x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2]
}

/** Every session has room and none is after its date. */
const met = (report: RebalanceReport) => report.unplaced === 0 && report.late === 0

/** What may give way when no one thing is enough, the mildest first (RB-option-together): never the day limit or a day off. */
const MILDEST_FIRST: readonly RebalanceOptionKind[] = ['longer-days', 'saturday', 'over-budget', 'weekend']

/** The request with two of `MILDEST_FIRST` given up, then three, then all; what it already gives up is left out. */
function combined(request: RebalanceRequest): Omit<RebalanceOption, 'report'>[] {
  let wider = request
  const ways: RebalanceOptionKind[] = []
  return MILDEST_FIRST.flatMap((kind) => {
    const next = roomierRequests(wider).find((way) => way.kind === kind)
    if (!next) return []
    wider = next.request
    // The weekend takes the Saturday in.
    if (kind === 'weekend' && ways.includes('saturday')) ways.splice(ways.indexOf('saturday'), 1)
    ways.push(kind)
    return ways.length > 1 ? [{ kind: 'together' as const, ways: [...ways], request: wider }] : []
  })
}

/**
 * What the person could change to get more from a re-balance: the same request with more room, one way at a time,
 * each solved, and, when none of them brings every session in before its date, the first few of them that do
 * together, the mildest first, or else all. Kept are the ways that do better than `base` (fewer sessions without room, fewer past the deadline,
 * an earlier end), best first. Nothing is stored and the plan's own study time stays as it is: an option is one
 * re-balance on other terms, taken by asking its `request`.
 */
export async function rebalanceOptions(
  plan: Plan,
  request: RebalanceRequest,
  base: RebalanceReport,
  now: number,
  busy: BusyBlock[],
  solve: Solve,
): Promise<RebalanceOption[]> {
  let options: RebalanceOption[] = []
  const tried = async (option: Omit<RebalanceOption, 'report'>): Promise<RebalanceReport | null> => {
    try {
      const { report } = await searchRebalance(plan, option.request, now, busy, solve)
      if (better(report, base)) options.push({ ...option, report })
      return report
    } catch {
      return null
    }
  }
  for (const wider of roomierRequests(request)) {
    // oxlint-disable-next-line no-await-in-loop -- one solve at a time: a solve takes the thread
    await tried(wider)
  }
  if (!met(base) && !options.some((option) => met(option.report))) {
    for (const option of combined(request)) {
      options = options.filter((o) => o.kind !== 'together')
      // oxlint-disable-next-line no-await-in-loop -- one solve at a time, and only until one is enough
      const report = await tried(option)
      if (report && met(report)) break
    }
  }
  return options.toSorted((a, b) => (better(a.report, b.report) ? -1 : better(b.report, a.report) ? 1 : 0))
}
