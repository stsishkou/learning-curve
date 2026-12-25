import { awayKindOf } from '../core/away'
import type { AwayKind } from '../core/days'
import { isTimeAway } from '../core/kinds'
import type { Revisions } from '../core/revisions'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { buildICS } from './ics'

/** How much of an event a shared address says: all of it, its kind, that the time is taken, or nothing */
export const SHARE_LEVELS = ['full', 'kind', 'busy', 'none'] as const
export type ShareLevel = (typeof SHARE_LEVELS)[number]

export const isShareLevel = (value: unknown): value is ShareLevel => SHARE_LEVELS.some((level) => level === value)

/** What a shared address shows, study and time away apart */
export interface ShareLevels {
  study: ShareLevel
  personal: ShareLevel
}

/** An address of the plan's calendar given to somebody else */
export interface PlanShare extends ShareLevels {
  /** Names it to its owner's calls; never written into the calendar it serves */
  id: string
  /** The secret in the address: whoever has it reads the calendar */
  key: string
  /** The calendar's name as a subscriber sees it */
  name: string
  /** The language of the words that stand for the titles */
  locale: string
  /** UTC epoch ms */
  created: number
}

/** The words that stand for a title the address does not say */
export interface ShareWords {
  busy: string
  study: string
  personal: string
  kinds: Readonly<Record<AwayKind, string>>
}

const CALENDAR = 'shared'

/**
 * The event as somebody else may see it. The hidden levels write a new event out of the few fields named here, so a
 * field added to events later stays in the plan until it is put here.
 */
function asSeen(e: PlanEvent, levels: ShareLevels, words: ShareWords, uidOf: (uid: string) => string): PlanEvent[] {
  const away = isTimeAway(e)
  const level = away ? levels.personal : levels.study
  if (level === 'none') return []
  if (level === 'full') return [e]
  // A label, a deadline or a spare slot takes no time, and a skipped session no longer does.
  if (e.availability === 'free' || e.skipped) return []
  const kind = e.allDay ? awayKindOf(e) : null
  const said = !away ? words.study : kind === null || kind === 'busy' ? words.personal : words.kinds[kind]
  return [
    {
      uid: uidOf(e.uid),
      calendar: CALENDAR,
      title: level === 'busy' ? words.busy : said,
      start: e.start,
      end: e.end,
      description: '',
      kind: 'study',
      availability: 'busy',
      ...(e.allDay ? { allDay: true } : {}),
      ...(e.rrule ? { rrule: e.rrule } : {}),
      ...(e.skip ? { skip: e.skip } : {}),
    },
  ]
}

/**
 * The plan's events as an address of these `levels` shows them. `uidOf` gives an event a name of its own there: the
 * plan's uids say which calendar an event is in.
 */
export const sharedEvents = (
  plan: Plan,
  levels: ShareLevels,
  words: ShareWords,
  uidOf: (uid: string) => string = (uid) => uid,
): PlanEvent[] => plan.events.flatMap((e) => asSeen(e, levels, words, uidOf))

/** The calendar an address serves. `uids` holds, by the plan's uid, the name each event has there. */
export function sharedICS(
  plan: Plan,
  share: PlanShare,
  words: ShareWords,
  uids: ReadonlyMap<string, string>,
  revisions: Revisions,
): string {
  const calendar: PlanCalendar = { id: CALENDAR, name: share.name, color: '', isNew: true }
  // An event without a name of its own would go out under the plan's: it is left out instead.
  const events = sharedEvents(plan, share, words, (uid) => uids.get(uid) ?? '').filter((e) => e.uid)
  const versions = { ...revisions }
  for (const [uid, name] of uids) {
    const revision = revisions[uid]
    if (revision) versions[name] = revision
  }
  return buildICS(
    calendar,
    events,
    plan.meta.timezone,
    { away: plan.meta.away, revisions: versions, unmarked: CALENDAR },
    plan.calendars,
  )
}

/** The shares read from a store: a row that is not one is left out. */
export function parseShares(value: unknown): PlanShare[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((row: unknown): PlanShare[] => {
    if (typeof row !== 'object' || row === null) return []
    const { id, key, name, locale, created, study, personal }: Record<string, unknown> = { ...row }
    if (typeof id !== 'string' || typeof key !== 'string' || !id || !key || typeof name !== 'string') return []
    return [
      {
        id,
        key,
        name,
        locale: typeof locale === 'string' ? locale : '',
        created: typeof created === 'number' ? created : 0,
        // A level this version does not know shows the least.
        study: isShareLevel(study) ? study : 'none',
        personal: isShareLevel(personal) ? personal : 'none',
      },
    ]
  })
}
