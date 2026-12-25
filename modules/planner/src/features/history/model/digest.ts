import { m } from '@lc/i18n/messages'
import {
  slotLength,
  stepSize,
  type EventPatch,
  type HistoryStep,
  type PlanChange,
  type StepLine,
} from '@lc/plan-domain'

/** What a change did, as a week or a fold counts it */
export type StepKind =
  | 'moved'
  | 'resized'
  | 'added'
  | 'removed'
  | 'done'
  | 'replanned'
  | 'review'
  | 'course'
  | 'setting'
  | 'other'

/** What a digest counts: the kinds, and the lines of an old fold that no longer says what they were */
export type DigestKind = StepKind | 'unlisted'

/** The order of kinds that are counted as often as each other */
const KINDS: readonly DigestKind[] = [
  'moved',
  'resized',
  'done',
  'added',
  'removed',
  'replanned',
  'review',
  'course',
  'setting',
  'other',
  'unlisted',
]

const KIND_OF: Record<Exclude<PlanChange['type'], 'event.patch' | 'calendar.save'>, StepKind> = {
  'event.detach': 'moved',
  'session.pull': 'moved',
  'events.done': 'done',
  'session.finish': 'done',
  'event.add': 'added',
  'events.add': 'added',
  'reviews.plan': 'added',
  'event.remove': 'removed',
  'calendar.remove': 'removed',
  'calendar.clear': 'removed',
  // Going back over it fills the trash again, not the plan.
  'trash.empty': 'other',
  'events.move': 'replanned',
  'events.shift': 'replanned',
  'events.slide': 'replanned',
  'week.review': 'review',
  'course.add': 'course',
  'calendar.hide': 'setting',
  'calendar.labels': 'setting',
  'calendar.pause': 'setting',
  'calendar.aside': 'setting',
  'calendar.finish': 'setting',
  'calendar.exam': 'setting',
  'calendars.order': 'setting',
  'queue.order': 'setting',
  'label.rename': 'setting',
  'label.hide': 'setting',
  'plan.rename': 'setting',
  'plan.budget': 'setting',
  'plan.dayLimit': 'setting',
  'plan.studyTime': 'setting',
  'plan.away': 'setting',
  'plan.quiet': 'setting',
  'plan.goodHours': 'setting',
  'plan.streak': 'setting',
  'streak.pause': 'setting',
  'week.capacity': 'setting',
  'plan.countdown': 'setting',
  'day.save': 'setting',
  'day.remove': 'setting',
  'event.following': 'other',
  'event.split': 'other',
  'goal.decide': 'other',
  'goal.draft': 'other',
  'session.continue': 'other',
  'trash.restore': 'other',
}

/** A change of an event's start or end alone moved it, or made it longer or shorter: `was` tells which */
function patchKind(patch: EventPatch | null, was: StepLine['was']): StepKind {
  if (!patch) return 'other'
  if (patch.done !== undefined) return 'done'
  if (!Object.keys(patch).every((key) => key === 'start' || key === 'end' || key === 'rrule')) return 'other'
  const { start, end } = patch
  if (start === undefined && end === undefined) return 'moved'
  if (start === undefined || end === undefined) return 'resized'
  return was && slotLength(was.start, was.end) !== slotLength(start, end) ? 'resized' : 'moved'
}

export function stepKind({ change, was }: StepLine): StepKind {
  if (change.type === 'event.patch') return patchKind(change.patch, was)
  if (change.type === 'calendar.save') return change.id ? 'setting' : 'course'
  return KIND_OF[change.type]
}

/** How many changes the steps take back or bring, the changes folded into them included */
export const changesIn = (steps: readonly HistoryStep[]) => steps.reduce((sum, step) => sum + stepSize(step), 0)

/**
 * Counts of a run of steps by what they did, the most frequent first. A fold counts the lines it lists by their kind
 * and the ones it no longer lists (a history trimmed before 16 Dec 2026) as `unlisted`: they were changes of any kind.
 */
export function digest(steps: readonly HistoryStep[]): { kind: DigestKind; count: number }[] {
  const counts = new Map<DigestKind, number>()
  const add = (kind: DigestKind, n = 1) => counts.set(kind, (counts.get(kind) ?? 0) + n)
  for (const step of steps) {
    const inside = step.inside ?? []
    for (const line of inside) add(stepKind(line))
    const unlisted = (step.folded ?? 0) - inside.length
    if (unlisted > 0) add('unlisted', unlisted)
    add(stepKind(step))
  }
  return KINDS.flatMap((kind) => {
    const count = counts.get(kind)
    return count ? [{ kind, count }] : []
  }).toSorted((a, b) => b.count - a.count)
}

const KIND_TEXT: Record<DigestKind, (count: number) => string> = {
  moved: (count) => m.history_kind_moved({ count }),
  resized: (count) => m.history_kind_resized({ count }),
  added: (count) => m.history_kind_added({ count }),
  removed: (count) => m.history_kind_removed({ count }),
  done: (count) => m.history_kind_done({ count }),
  replanned: (count) => m.history_kind_replanned({ count }),
  review: (count) => m.history_kind_review({ count }),
  course: (count) => m.history_kind_course({ count }),
  setting: (count) => m.history_kind_setting({ count }),
  other: (count) => m.history_kind_other({ count }),
  unlisted: (count) => m.history_kind_unlisted({ count }),
}

/** `6 moved · 3 done` */
export const digestText = (steps: readonly HistoryStep[]): string =>
  digest(steps)
    .map(({ kind, count }) => KIND_TEXT[kind](count))
    .join(' · ')

/** `41 changes: 40 not listed · 1 to the trash`: what undoing a step that holds others takes back */
export const foldText = (step: HistoryStep): string =>
  m.history_fold({ count: stepSize(step), digest: digestText([step]) })
