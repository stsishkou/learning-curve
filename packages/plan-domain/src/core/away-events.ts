import { addDays, DAY, parseLocal, weekday, ymd } from './dates'
import { parseDayDraft, type DayEntry, type DayKind } from './days'
import type { EventPatch } from './edits'
import { PERSONAL_CALENDAR } from './kinds'
import { intervalOf, untilOf, weeklyRule } from './recurrence'
import type { PlanEvent } from './types'

const AWAY_UID = /^away-(.+)@learning-curve$/

/** The uid of the event of «Личное» a day set apart is shown as. */
export const awayUid = (id: string): string => `away-${id}@learning-curve`

/** The id of the entry an event shows, or null for an event that is not a day set apart. */
export const entryOfUid = (uid: string): string | null => AWAY_UID.exec(uid)?.[1] ?? null

/** What a day set apart is called in the plan when it has no name of its own: the plan's content is Russian. */
export const DAY_KIND_TITLES: Readonly<Record<DayKind, string>> = {
  holiday: 'Праздник',
  off: 'Выходной',
  sick: 'Больничный',
  vacation: 'Отпуск',
  note: 'Метка',
}

/**
 * The all-day event of «Личное» an entry for every calendar is shown as: its name, its days, busy unless it is a label,
 * and a weekly repeat on its first weekday for one that comes back. Every reader of events sees it; the entry stays
 * the one thing stored. Busy or free is what other calendars see, so it follows the kind alone: the switches are the
 * planner's, and travel beside it (the owner's ruling of 14 Dec).
 */
export function entryEvent(entry: DayEntry): PlanEvent {
  const first = parseLocal(`${entry.from}T00:00`)
  return {
    uid: awayUid(entry.id),
    calendar: PERSONAL_CALENDAR,
    title: entry.name ?? DAY_KIND_TITLES[entry.kind],
    start: `${entry.from}T00:00`,
    end: `${addDays(entry.to ?? entry.from, 1)}T00:00`,
    description: '',
    kind: 'personal',
    availability: entry.kind === 'note' ? 'free' : 'busy',
    allDay: true,
    ...(entry.repeat
      ? { rrule: weeklyRule([weekday(first)], { until: entry.repeat.until, interval: entry.repeat.weeks }) }
      : {}),
    away: entry.kind,
    ...(entry.dayOff === undefined ? {} : { dayOff: entry.dayOff }),
    ...(entry.study === undefined ? {} : { study: entry.study }),
  }
}

/** Fields a calendar app sends back with an event that say nothing an entry keeps. */
const PASSED: ReadonlySet<string> = new Set(['description', 'reminder'])

/**
 * The entry as a patch of its event leaves it: the title is its name, the days its days, a weekly rule its repeat. It
 * stays in «Личное» with its kind; what an entry cannot hold is an error, as a string.
 */
export function patchedEntry(entry: DayEntry, patch: EventPatch): DayEntry | string {
  const { title, start, end, rrule, calendar, dayOff, study, ...rest } = patch
  const other = Object.keys(rest).find((key) => !PASSED.has(key))
  if (other !== undefined || (calendar !== undefined && calendar !== PERSONAL_CALENDAR)) {
    return `"${awayUid(entry.id)}" is a day set apart: it stays in «Личное» with its kind; change it with day.save`
  }
  if (rrule === null || (rrule !== undefined && untilOf(rrule) === null)) {
    return `"${awayUid(entry.id)}" repeats only up to a last day: change it with day.save`
  }
  const from = start === undefined ? entry.from : start.slice(0, 10)
  const last =
    end === undefined
      ? addDays(
          entry.to ?? entry.from,
          Math.round((parseLocal(`${from}T00:00`) - parseLocal(`${entry.from}T00:00`)) / DAY),
        )
      : ymd(parseLocal(`${end.slice(0, 10)}T00:00`) - DAY)
  const name =
    title === undefined ? entry.name : title.trim() === DAY_KIND_TITLES[entry.kind] ? undefined : title.trim()
  const until = rrule === undefined ? entry.repeat?.until : (untilOf(rrule) ?? undefined)
  const weeks = rrule === undefined ? entry.repeat?.weeks : intervalOf(rrule)
  const draft = parseDayDraft({
    kind: entry.kind,
    from,
    ...(last > from ? { to: last } : {}),
    ...(name ? { name } : {}),
    ...(entry.calendars ? { calendars: entry.calendars } : {}),
    ...(until !== undefined && weeks !== undefined ? { repeat: { weeks, until } } : {}),
    dayOff: dayOff ?? entry.dayOff,
    study: study ?? entry.study,
  })
  return draft ? { id: entry.id, ...draft } : `"${awayUid(entry.id)}" cannot take these days: change it with day.save`
}
