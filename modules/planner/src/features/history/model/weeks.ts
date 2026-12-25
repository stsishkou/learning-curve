import { mondayOf, startOfDay, toMinsk, ymd, type HistoryStep } from '@lc/plan-domain'

export interface HistoryDay {
  /** Midnight, Minsk wall-clock ms */
  day: number
  /** Step indexes, newest first */
  steps: number[]
}

export interface HistoryWeek {
  /** Monday's midnight, Minsk wall-clock ms */
  monday: number
  /** Newest first */
  days: HistoryDay[]
  /** Step indexes, newest first */
  steps: number[]
}

/** When the step was made, Minsk wall-clock ms */
export const stepTime = (step: HistoryStep) => toMinsk(Date.parse(step.at))

/** The steps by the week and the day they were made in, newest first. */
export function weeksOf(steps: readonly HistoryStep[]): HistoryWeek[] {
  const weeks: HistoryWeek[] = []
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    if (!step) continue
    const at = stepTime(step)
    const monday = mondayOf(at)
    const day = startOfDay(at)
    let week = weeks.at(-1)
    if (week?.monday !== monday) {
      week = { monday, days: [], steps: [] }
      weeks.push(week)
    }
    let last = week.days.at(-1)
    if (last?.day !== day) {
      last = { day, steps: [] }
      week.days.push(last)
    }
    last.steps.push(i)
    week.steps.push(i)
  }
  return weeks
}

/** The line the person kept in the review of the week of `monday`, from its latest review step */
export function reviewNote(steps: readonly HistoryStep[], monday: number): string {
  const week = ymd(monday)
  const review = steps.findLast(({ change }) => change.type === 'week.review' && change.week === week)
  return review?.change.type === 'week.review' ? review.change.note.trim() : ''
}
