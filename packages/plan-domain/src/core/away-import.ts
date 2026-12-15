import { AWAY_CATEGORIES } from './away'
import { DAY_KIND_TITLES } from './away-events'
import type { BusyBlock } from './busy'
import type { PlanChange } from './changes'
import { addDays, DAY, ymd } from './dates'
import { AWAY_DEFAULTS, AWAY_KINDS, dayEntries, type AwayKind } from './days'
import { isSystemCalendar, PERSONAL_CALENDAR } from './kinds'
import type { Plan } from './types'

/** Whole days of time away found outside the plan, offered to be kept in it. */
export interface AwayOffer {
  /** The same offer has the same key: its title and days */
  key: string
  title: string
  /** `YYYY-MM-DD`, the first and the last day */
  from: string
  to: string
  kind: AwayKind
  /** Its own switches, where they differ from its kind's */
  dayOff?: boolean
  study?: boolean
}

const keyOf = (title: string, from: string, to: string) => `${title}|${from}|${to}`

const offer = (title: string, from: string, to: string, kind: AwayKind): AwayOffer => ({
  key: keyOf(title, from, to),
  title,
  from,
  to,
  kind,
})

const daysOfBlock = (block: BusyBlock) => ({ from: ymd(block.s), to: ymd(block.e - DAY) })

/** Whether the plan keeps a whole busy day of a connected calendar already: an event or a day set apart so named. */
export function keptAway(plan: Plan, block: BusyBlock): boolean {
  const { from } = daysOfBlock(block)
  // A block without a name is kept under its kind's, as `offerChange` names it.
  const title = block.title || AWAY_CATEGORIES.busy
  return (
    plan.events.some(
      (e) => isSystemCalendar(e.calendar) && e.allDay === true && e.title === title && e.start.startsWith(from),
    ) || dayEntries(plan).some((entry) => entry.from === from && entry.name === title)
  )
}

/**
 * The whole busy days of a connected calendar that the plan does not keep, each as a busy whole day to keep in
 * «Личное». Busy time of a connected calendar is drawn, never stored, until the person keeps it.
 */
export function awayOffers(plan: Plan, blocks: readonly BusyBlock[]): AwayOffer[] {
  return blocks
    .filter((block) => block.allDay === true && !keptAway(plan, block))
    .map((block) => {
      const { from, to } = daysOfBlock(block)
      return offer(block.title, from, to, 'busy')
    })
}

const unfold = (text: string) => text.replaceAll(/\r?\n[ \t]/g, '')
const unescape = (value: string) => value.replaceAll(/\\n/gi, '\n').replaceAll(/\\([,;\\])/g, '$1')
const dayOf = (compact: string) => `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`
const flag = (text: string | undefined) => (text === 'TRUE' ? true : text === 'FALSE' ? false : undefined)
const isAwayKind = (value: string | undefined): value is AwayKind => AWAY_KINDS.some((kind) => kind === value)

/** The kind a category names, in the planner's words or a calendar app's common English ones. */
const CATEGORY_KINDS: ReadonlyMap<string, AwayKind> = new Map([
  ...AWAY_KINDS.map((kind): [string, AwayKind] => [AWAY_CATEGORIES[kind].toLowerCase(), kind]),
  ['holiday', 'holiday'],
  ['vacation', 'vacation'],
  ['sick', 'sick'],
  ['day off', 'off'],
])

/**
 * The whole days of a calendar file (`.ics`) as time away: the kind from the planner's own `X-LC-AWAY`, else from a
 * category, else a day off, with the switches the file carries where they differ from the kind's. Timed events and
 * repeats are left out: a repeat of whole days is set apart in Days off.
 */
export function parseAwayIcs(text: string): AwayOffer[] {
  const offers: AwayOffer[] = []
  for (const part of unfold(text).split('BEGIN:VEVENT').slice(1)) {
    const props = new Map<string, string>()
    for (const line of part.split(/\r?\n/)) {
      const colon = line.indexOf(':')
      if (colon < 1) continue
      const name = (line.slice(0, colon).split(';')[0] ?? '').toUpperCase()
      if (!props.has(name)) props.set(name, line.slice(colon + 1))
    }
    const start = props.get('DTSTART') ?? ''
    if (!/^\d{8}$/.test(start) || props.has('RRULE')) continue
    const end = props.get('DTEND') ?? ''
    const from = dayOf(start)
    const to = /^\d{8}$/.test(end) && end > start ? addDays(dayOf(end), -1) : from
    const own = props.get('X-LC-AWAY')
    const categories = unescape(props.get('CATEGORIES') ?? '')
      .split(',')
      .map((c) => c.trim().toLowerCase())
    const kind = isAwayKind(own) ? own : (categories.map((c) => CATEGORY_KINDS.get(c)).find(Boolean) ?? 'off')
    const usual = AWAY_DEFAULTS[kind]
    const dayOff = flag(props.get('X-LC-DAY-OFF'))
    const study = flag(props.get('X-LC-STUDY'))
    const title = unescape(props.get('SUMMARY') ?? '').trim()
    offers.push({
      ...offer(title, from, to, kind),
      ...(dayOff === undefined || dayOff === usual.dayOff ? {} : { dayOff }),
      ...(study === undefined || study === usual.study ? {} : { study }),
    })
  }
  return offers
}

/** The change that keeps an offer: a busy whole day in «Личное», or a day set apart with its name and switches. */
export function offerChange(item: AwayOffer): PlanChange {
  if (item.kind === 'busy') {
    return {
      type: 'event.add',
      event: {
        calendar: PERSONAL_CALENDAR,
        title: item.title || AWAY_CATEGORIES.busy,
        start: `${item.from}T00:00`,
        end: `${addDays(item.to, 1)}T00:00`,
        description: '',
        availability: 'busy',
        kind: 'personal',
        allDay: true,
      },
    }
  }
  const name = item.title && item.title !== DAY_KIND_TITLES[item.kind] ? item.title : ''
  return {
    type: 'day.save',
    entry: {
      kind: item.kind,
      from: item.from,
      ...(item.to === item.from ? {} : { to: item.to }),
      ...(name ? { name } : {}),
      ...(item.dayOff === undefined ? {} : { dayOff: item.dayOff }),
      ...(item.study === undefined ? {} : { study: item.study }),
    },
  }
}
