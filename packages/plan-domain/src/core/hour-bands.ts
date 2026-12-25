/** The parts of a study day the planner tells apart, as minutes from midnight: late runs through midnight to 05:00 */
export const DAY_PARTS = ['morning', 'day', 'evening', 'late'] as const
export type DayPart = (typeof DAY_PARTS)[number]

const MINUTES_IN_DAY = 24 * 60

/** The part a time of day falls in; a time past midnight is late, as is any from 22:00. */
export function partOfMinute(minute: number): DayPart {
  const m = ((minute % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY
  if (m >= 22 * 60 || m < 5 * 60) return 'late'
  if (m < 12 * 60) return 'morning'
  if (m < 18 * 60) return 'day'
  return 'evening'
}

/**
 * How well the person's own history says a time of a study day suits them: above 0 a good hour, below 0 a weak one,
 * 0 when it says nothing. `weekday` is the study day's (0 = Sunday; a time past midnight belongs to the evening
 * before) and `minute` the start in minutes from that day's midnight. The placer reads it only to order slots that
 * the other rules already allow (docs/specs/good-hours.md).
 */
export type HourPreference = (weekday: number, minute: number) => number
