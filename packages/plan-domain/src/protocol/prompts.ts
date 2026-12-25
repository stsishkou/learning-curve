import { PlanChangeError } from '../core/changes'
import { DAY, mondayOf, parseLocal, ymd } from '../core/dates'
import { goalsBetween, weekReview } from '../core/goals'
import { isSession } from '../core/progress'
import type { Plan } from '../core/types'
import { catchUpReport } from './catch-up'

const READ_GUIDE = 'Read get_guide first if you have not in this conversation: it holds the rules of the plan.'
const STORE =
  'Preview any update with preview_update and show me what it does; store it with apply_update, passing the `revision` the preview answered, only once I agree.'

/**
 * The opening message of a week review: how the week from `week`'s Monday went (the last full week when none is
 * named), its missed sessions and the coming week's goals as data, and how to go through them with the person.
 * Throws a `PlanChangeError` when `week` is not a day.
 */
export function weekReviewPrompt(plan: Plan, now: number, week?: string): string {
  if (week && !/^\d{4}-\d{2}-\d{2}$/.test(week)) throw new PlanChangeError('week must be a day, YYYY-MM-DD')
  const monday = week ? mondayOf(parseLocal(`${week}T00:00`)) : mondayOf(now) - 7 * DAY
  const end = monday + 7 * DAY
  const missed = plan.events
    .filter((e) => {
      const start = parseLocal(e.start)
      return isSession(e) && !e.done && start >= monday && start < end && parseLocal(e.end) <= now
    })
    .toSorted((a, b) => a.start.localeCompare(b.start))
    .map(({ uid, calendar, title, start }) => ({ uid, calendar, title, start }))
  const data = {
    week: ymd(monday),
    review: weekReview(plan, monday, now),
    missed,
    nextGoals: goalsBetween(plan, end, end + 7 * DAY),
    note: plan.weekNotes?.find((n) => n.week === ymd(monday))?.note ?? null,
  }
  return [
    `Review my study week of ${ymd(monday)} with me. ${READ_GUIDE}`,
    `<week>\n${JSON.stringify(data)}\n</week>`,
    'In a few lines say how it went: hours done against planned (`review.planned`, `review.done`), the time really spent and the pace, the module goals met, and what was missed or skipped. Then, for each missed session, offer a place for it: find_free_time with its uid answers free times, each with the update that moves it; when much was missed, get_catch_up weighs the ways back. Say what next week holds (`nextGoals`).',
    STORE,
    'End with one line I could keep as the note of the week, in my words.',
  ].join('\n\n')
}

/** The opening message of a catch-up: the verdict and the ways back as data, and how to put them to the person. */
export function catchUpPrompt(plan: Plan, now: number): string {
  return [
    `Help me catch up with my study plan. ${READ_GUIDE}`,
    `<catch-up>\n${JSON.stringify(catchUpReport(plan, now))}\n</catch-up>`,
    'Say the verdict first, in one line: on track or not, how many sessions are missed, the nearest deadline and the days to spare before it. When it is not on track, give each option in a line or two with what it buys (`buys`) and its price, recommend one and say why. When none fits, rebalance_calendar works out new days for one course at a rhythm or to a deadline.',
    STORE,
  ].join('\n\n')
}
