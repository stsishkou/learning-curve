import {
  DAY,
  goalsBetween,
  isMissed,
  isSession,
  parseLocal,
  topicOf,
  weekFigures,
  weekReview,
  type CapacityReasons,
  type Plan,
} from '../core'
import { noteKeyOf, type SessionNote } from './note'
import { sectionOf } from './sections'

/** The Key notes lines a draft carries, newest first */
export const DRAFT_KEY_LINES = 3

/** What a week's review can say about the week, in facts; the words are the client's, in the person's language. */
export interface WeekDraft {
  /** The week has no session: there is nothing to say but that */
  empty: boolean
  /** The plan's quiet mode is on: the draft carries no capacity, no open session and no skipped one */
  quiet: boolean
  /** Hours as planned of the done sessions, against the week's capacity (`weekBudget`, lowered weeks as lowered) */
  done: number
  /** Null in quiet mode */
  capacity: number | null
  /** What lowered the capacity below the budget; null in quiet mode */
  reasons: CapacityReasons | null
  /** Modules whose every session is done and whose last session is in the week, as the plan writes them */
  finished: string[]
  /** Sessions of the week that are over and not done, each by its topic; empty in quiet mode */
  open: string[]
  /** Null in quiet mode */
  skipped: number | null
  /** The first line of the Key notes of the week's done sessions, up to `DRAFT_KEY_LINES` */
  keyLines: string[]
  /** Modules of the next week that are not done yet */
  next: string[]
}

const bullet = /^\s*(?:[-*+]|\d+[.)])\s+/

/**
 * The facts of the week of `monday` for a review to start from (WKR-facts): rules only, no scores and no
 * judgement. `notes` are the person's session notes by key; nothing in them is changed.
 */
export function weekDraft(plan: Plan, notes: ReadonlyMap<string, SessionNote>, monday: number, now: number): WeekDraft {
  const end = monday + 7 * DAY
  const week = plan.events
    .filter((e) => isSession(e) && parseLocal(e.start) >= monday && parseLocal(e.start) < end)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const quiet = plan.meta.quiet === true
  const review = weekReview(plan, monday, now)
  const figures = weekFigures(plan, monday)

  const keyLines: string[] = []
  for (const e of week.toReversed()) {
    if (!e.done || e.skipped) continue
    const note = notes.get(noteKeyOf(e))
    const line = note
      ? sectionOf(note.markdown, 'key')
          .split('\n')
          .map((l) => l.replace(bullet, '').trim())
          .find((l) => l !== '')
      : undefined
    if (line && !keyLines.includes(line)) keyLines.push(line)
    if (keyLines.length === DRAFT_KEY_LINES) break
  }

  const open = quiet
    ? []
    : week.filter((e) => !e.done && !e.skipped && isMissed(e, now, plan.meta.studyTime)).map((e) => topicOf(e))

  return {
    empty: week.length === 0,
    quiet,
    done: review.done,
    capacity: quiet ? null : figures.capacity,
    reasons: quiet ? null : figures.reasons,
    finished: review.goals.filter((goal) => goal.done === goal.sessions).map((goal) => goal.title),
    open: [...new Set(open)],
    skipped: quiet ? null : review.skipped,
    keyLines,
    next: goalsBetween(plan, end, end + 7 * DAY)
      .filter((goal) => goal.done < goal.sessions)
      .map((goal) => goal.title),
  }
}
