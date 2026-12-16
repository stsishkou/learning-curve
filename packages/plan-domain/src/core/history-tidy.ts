import { DAY, mondayOf, toMinsk } from './dates'
import {
  HISTORY_KEEP_DAYS,
  KEPT_LIMIT,
  foldInto,
  historyView,
  isKept,
  restorable,
  withinKeptLimit,
  withinLimit,
  withRoad,
  type HistoryStep,
  type HistoryView,
  type PlanHistory,
  type StoredStep,
} from './history'

/** What tidying can take: detours, fidgeting, undone steps, earlier weeks, finished courses */
export type TidyRecipe = 'detours' | 'fidgets' | 'undone' | 'weeks' | 'finished'
/** In the order they claim a step that several of them take */
export const TIDY_RECIPES: readonly TidyRecipe[] = ['detours', 'fidgets', 'undone', 'weeks', 'finished']
export const NAME_MAX = 60

export interface TidyPreview {
  /** Step index → the first recipe that takes it */
  going: Map<number, TidyRecipe>
  /** How many steps each recipe would take alone */
  counts: Record<TidyRecipe, number>
  /** Steps left after the picked recipes */
  left: number
}

export const canTidy = (view: HistoryView) => view.steps.length > 1

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)

const weekOf = (at: string) => mondayOf(toMinsk(Date.parse(at)))

/** The steps each recipe takes on its own. A kept step never goes, nor the current one: the plan stands on it. */
function takes(view: HistoryView, finished: readonly string[], now: number): Record<TidyRecipe, Set<number>> {
  const goes = (i: number) => {
    const step = view.steps[i]
    return step !== undefined && !isKept(step) && i !== view.cursor - 1
  }
  const pick = (list: number[]) => new Set(list.filter(goes))
  const applied = view.steps.slice(0, view.cursor)
  const current = mondayOf(toMinsk(now))
  return {
    detours: pick(view.detours.flatMap(([first, last]) => range(first, last + 1))),
    fidgets: pick(view.fidgets.flatMap((run) => run.slice(0, -1))),
    undone: pick(range(view.cursor, view.steps.length)),
    // Every step of an earlier week but the week's last
    weeks: pick(
      applied.flatMap((step, i) => {
        const week = weekOf(step.at)
        const next = applied[i + 1]
        return week < current && next !== undefined && weekOf(next.at) === week ? [i] : []
      }),
    ),
    finished: pick(
      applied.flatMap((step, i) => (step.calendar !== undefined && finished.includes(step.calendar) ? [i] : [])),
    ),
  }
}

/**
 * What tidying by `recipes` would take. It reads the view, so the planner can ask without the stored edits.
 * `finished`: ids of calendars whose course is finished. `now` picks the current week (Monday, Europe/Minsk).
 */
export function tidyPreview(
  view: HistoryView,
  recipes: readonly TidyRecipe[],
  finished: readonly string[],
  now: number,
): TidyPreview {
  const taken = takes(view, finished, now)
  const picked = TIDY_RECIPES.filter((recipe) => recipes.includes(recipe))
  const going = new Map<number, TidyRecipe>()
  for (const i of range(0, view.steps.length)) {
    const recipe = picked.find((one) => taken[one].has(i))
    if (recipe) going.set(i, recipe)
  }
  return {
    going,
    counts: {
      detours: taken.detours.size,
      fidgets: taken.fidgets.size,
      undone: taken.undone.size,
      weeks: taken.weeks.size,
      finished: taken.finished.size,
    },
    left: view.steps.length - going.size,
  }
}

/**
 * The history without the steps `tidyPreview` says go, and with what it was kept as `cleared` to be put back. A step
 * that goes lands inside the next step that stays, so undoing that one takes it back too. Two kinds leave nothing to
 * hold: undone steps with no step after them, and a detour that goes whole, since the step after it carries its own
 * edits. The plan stays where it is. A new tidy replaces what an earlier one cleared.
 */
export function tidy(
  history: PlanHistory,
  recipes: readonly TidyRecipe[],
  finished: readonly string[],
  now: number,
): PlanHistory {
  const view = historyView(history)
  const { going } = tidyPreview(view, recipes, finished, now)
  if (!going.size) return history
  const dropped = new Set(
    recipes.includes('detours')
      ? view.detours.flatMap(([first, last]) => {
          const loop = range(first, last + 1)
          return loop.every((i) => going.has(i)) ? loop : []
        })
      : [],
  )
  const steps: StoredStep[] = []
  let held: StoredStep[] = []
  let cursor = 0
  for (const [i, step] of history.steps.entries()) {
    if (going.has(i)) {
      if (!dropped.has(i)) held.push(step)
      continue
    }
    steps.push(held.reduceRight((next, folded) => foldInto(folded, next), step))
    held = []
    if (i < history.cursor) cursor += 1
  }
  const { cleared: _cleared, ...rest } = history
  return {
    ...rest,
    steps,
    cursor,
    cleared: {
      at: new Date(now).toISOString(),
      origin: history.origin,
      steps: history.steps,
      cursor: history.cursor,
      kept: cursor,
      count: going.size,
      took: held.length,
    },
  }
}

/**
 * The steps of the last tidy back, with the steps recorded since on top of them. The redo tail the tidy took comes
 * back only when nothing was recorded since; otherwise the undone steps it took with nothing after them to hold them
 * are kept as a road, written over at `now`. Names and automatic marks given to the tidied steps after the tidy are not
 * carried back. null when there is nothing to put back.
 */
export function putBack(history: PlanHistory, now: number): PlanHistory | null {
  const cleared = restorable(history)
  if (!cleared) return null
  const since = history.steps.slice(cleared.kept)
  const redone = history.cursor - cleared.kept
  const applied = [...cleared.steps.slice(0, cleared.cursor), ...since.slice(0, redone)]
  const tail = since.length ? since.slice(redone) : cleared.steps.slice(cleared.cursor)
  const lost = since.length ? cleared.steps.slice(cleared.steps.length - cleared.took) : []
  const roads = withRoad(history.roads ?? [], lost, now)
  const { origin, steps } = withinLimit(cleared.origin, withinKeptLimit(applied))
  const { cleared: _cleared, roads: _roads, ...rest } = history
  return { ...rest, origin, steps: [...steps, ...tail], cursor: steps.length, ...(roads.length ? { roads } : {}) }
}

/**
 * Whether the step at `index` can take a name within `KEPT_LIMIT`: it is a kept point already, fewer are kept, or an
 * automatic mark can make way for it.
 */
export function canName(steps: readonly HistoryStep[], index: number): boolean {
  const step = steps[index]
  if (!step) return false
  if (isKept(step) || steps.filter(isKept).length < KEPT_LIMIT) return true
  return steps.some((one) => one.auto !== undefined && one.name === undefined)
}

/**
 * `name` trimmed, cut to `NAME_MAX`; empty takes the name, and an automatic mark, off. Past `KEPT_LIMIT` the oldest
 * automatic mark is taken off first. null for a missing step, or when every kept point is named.
 */
export function nameStep(history: PlanHistory, index: number, name: string): PlanHistory | null {
  const step = history.steps[index]
  if (!step) return null
  const text = name.trim().slice(0, NAME_MAX).trimEnd()
  if (text && !canName(history.steps, index)) return null
  const { name: _name, auto: _auto, ...plain } = step
  return { ...history, steps: withinKeptLimit(history.steps.with(index, text ? { ...step, name: text } : plain)) }
}

/**
 * Folds the applied steps after `cursor` into the current one, which then holds them: undoing it goes back to
 * `cursor`. Kept steps fold too, since the person picked the point. A fold that reaches the tidied steps forgets what
 * the tidy cleared, as a change made there does.
 */
export function foldTo(history: PlanHistory, cursor: number): PlanHistory {
  const current = history.steps[history.cursor - 1]
  if (!current || !Number.isInteger(cursor) || cursor < 0 || cursor >= history.cursor - 1) return history
  const folded = history.steps
    .slice(cursor, history.cursor - 1)
    .reduceRight((next, step) => foldInto(step, next), current)
  const { cleared, ...rest } = history
  return {
    ...rest,
    steps: [...history.steps.slice(0, cursor), folded, ...history.steps.slice(history.cursor)],
    cursor: cursor + 1,
    ...(cleared && cursor >= cleared.kept ? { cleared } : {}),
  }
}

export function forgetRoad(history: PlanHistory, id: string): PlanHistory {
  const roads = (history.roads ?? []).filter((road) => road.id !== id)
  if (roads.length === (history.roads?.length ?? 0)) return history
  const { roads: _roads, ...rest } = history
  return roads.length ? { ...rest, roads } : rest
}

/** Drops roads and cleared steps older than `HISTORY_KEEP_DAYS` */
export function purgeHistory(history: PlanHistory, now: number): PlanHistory {
  // An instant that does not read is not kept either.
  const fresh = (at: string) => now - Date.parse(at) <= HISTORY_KEEP_DAYS * DAY
  const roads = (history.roads ?? []).filter((road) => fresh(road.at))
  const cleared = history.cleared && fresh(history.cleared.at) ? history.cleared : undefined
  if (roads.length === (history.roads?.length ?? 0) && cleared === history.cleared) return history
  const { roads: _roads, cleared: _cleared, ...rest } = history
  return { ...rest, ...(roads.length ? { roads } : {}), ...(cleared ? { cleared } : {}) }
}
