// Node-only: Outlook (Microsoft 365 and Outlook.com, through Microsoft Graph) as a calendar app the plan is kept in,
// behind the `CalendarConnector` port.
import { addDays, parseLocal, toMinsk } from '@lc/plan-domain'
import {
  accountCalendarOfOutlook,
  accountEventOfOutlook,
  isGoneRepeat,
  OUTLOOK_SCOPES,
  outlookBody,
  outlookZone,
  readOutlookCalendar,
  remoteOfOutlook,
  repeatWindow,
  type Written,
} from '@lc/plan-domain/sync'
import {
  CalendarNameTaken,
  type AccountReader,
  type CalendarAdapter,
  type CalendarConnector,
  type Saved,
  type SignInProblem,
} from '@lc/plan-service'

import { OutlookApiError, OutlookCalendarApi } from './api'

/** Gives a calendar `name`; Outlook refuses a name another calendar of the mailbox has. */
async function named<T>(name: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (err) {
    if (err instanceof OutlookApiError && err.status === 409 && err.code === 'ErrorFolderExists') {
      throw new CalendarNameTaken(name)
    }
    throw err
  }
}

/** A plan day's midnight as a UTC instant, the way Graph takes the ends of a range. */
const utcOf = (day: string) => new Date(parseLocal(day) - toMinsk(0)).toISOString()

function outlookAdapter(api: OutlookCalendarApi, timeZone: string): CalendarAdapter {
  // Each cancelled repeat changes its series, and Graph refuses a change to a series while another is under way
  // (412 ErrorIrresolvableConflict): the repeats of one series are cancelled one after another.
  const cancelDays = async (series: string, days: readonly string[]) => {
    for (const day of days) {
      // oxlint-disable-next-line no-await-in-loop -- one change to the series at a time
      const repeats = await api.instances(series, utcOf(day), utcOf(addDays(day, 1)))
      // oxlint-disable-next-line no-await-in-loop -- one change to the series at a time
      for (const repeat of repeats) await api.deleteEvent(repeat.id)
    }
  }

  const insertEvent = async (calendar: string, written: Written): Promise<Saved> => {
    const event = await api.insertEvent(calendar, outlookBody(written, timeZone))
    const skip = written.repeat?.skip ?? []
    if (!skip.length) return { id: event.id, etag: event.changeKey ?? '' }
    // Graph has no skipped days in a pattern: each is cancelled on its own. A series left half written would never be
    // known to the sync, and the next round would write it again beside it.
    try {
      await cancelDays(event.id, skip)
    } catch (err) {
      await api.deleteEvent(event.id).catch(() => undefined)
      throw err
    }
    const series = await api.getEvent(event.id)
    return { id: event.id, etag: series?.changeKey ?? event.changeKey ?? '' }
  }

  // The sync keeps the old event's id until the new one is written: with the old one deleted first, a failure in
  // between would read as the person deleting it, and with the new one kept after the old failed to go, it would be
  // written again beside it.
  const replace = async (old: string, write: () => Promise<Saved>): Promise<Saved> => {
    const saved = await write()
    try {
      await api.deleteEvent(old)
    } catch (err) {
      await api.deleteEvent(saved.id).catch(() => undefined)
      throw err
    }
    return saved
  }

  return {
    insertCalendar: (name) => named(name, () => api.insertCalendar(name)),
    renameCalendar: (id, name) => named(name, () => api.renameCalendar(id, name)),
    deleteCalendar: (id) => api.deleteCalendar(id),
    readCalendar: async (row, plan, state) => {
      const events = await api.listEvents(row.id)
      if (events === 'missing') return 'missing'
      const { from, to } = repeatWindow(Date.now())
      // Only a series has repeats to read.
      const repeats = events.some((e) => e.type === 'seriesMaster')
        ? await api.calendarView(row.id, utcOf(from), utcOf(to))
        : []
      if (repeats === 'missing') return 'missing'
      return { events: readOutlookCalendar({ events, repeats, from, to }, row.id, plan, state) }
    },
    getEvent: async (uid, row) => {
      const item = await api.getEvent(row.id)
      return item && remoteOfOutlook(item, () => uid)
    },
    insertEvent: (calendar, _uid, written) => insertEvent(calendar, written),
    // Graph takes no version with a change, so the event is read first: one changed meanwhile is a conflict.
    patchEvent: async (_uid, row, written) => {
      const now = await api.getEvent(row.id)
      if (!now) return 'missing'
      if ((now.changeKey ?? '') !== row.etag) return 'conflict'
      // A new pattern would bring cancelled repeats back, and one cannot be brought back on its own: a series that
      // changed is written anew.
      if (written.repeat || now.type === 'seriesMaster') {
        return replace(row.id, () => insertEvent(row.calendar, written))
      }
      const patched = await api.patchEvent(row.id, outlookBody(written, timeZone))
      return patched === 'missing' ? patched : { id: row.id, etag: patched.changeKey ?? '' }
    },
    // Graph cannot move an event to another calendar: it is written there and deleted here.
    moveEvent: (_uid, row, to, written) => replace(row.id, () => insertEvent(to, written)),
    deleteEvent: async (_calendar, id) => {
      // A repeat that is gone from Outlook has nothing left to delete.
      if (!isGoneRepeat(id)) await api.deleteEvent(id)
    },
    restoreRepeat: async (row, source, slot) => {
      if (isGoneRepeat(source)) {
        await api.deleteEvent(row.id)
        return 'gone'
      }
      const zone = outlookZone(timeZone)
      await api.patchEvent(source, {
        start: { dateTime: `${slot.start}:00`, timeZone: zone },
        end: { dateTime: `${slot.end}:00`, timeZone: zone },
      })
      return 'done'
    },
  }
}

/** A plan wall-clock moment as the UTC instant Graph takes for the ends of a range. */
const instantOf = (wall: number) => new Date(wall - toMinsk(0)).toISOString()

/**
 * The account's own calendars and their events, which `Calendars.ReadWrite` already reads. A calendar is the
 * account's own when its owner is the default calendar's.
 */
function outlookReader(api: OutlookCalendarApi): AccountReader {
  return {
    calendars: async () => {
      const listed = await api.listCalendars()
      const owner = listed.find((c) => c.isDefaultCalendar)?.owner?.address ?? (await api.owner())
      return listed.flatMap((calendar) => accountCalendarOfOutlook(calendar, owner) ?? [])
    },
    events: async (id, from, to) => {
      const items = await api.shownView(id, instantOf(from), instantOf(to))
      if (items === 'missing') return items
      return items
        .flatMap((item) => accountEventOfOutlook(item) ?? [])
        .filter((event) => event.s < to && event.e > from)
        .toSorted((a, b) => a.s - b.s)
    },
  }
}

/** Microsoft's sign-in errors the planner explains, by the AADSTS code its description starts with. */
const SIGN_IN_PROBLEMS: Readonly<Record<string, SignInProblem>> = {
  // The registration lets in its own directory only, and the planner signs in through `/common`.
  '50194': 'one-directory',
  '7000215': 'secret-id',
  '7000222': 'secret-expired',
}

/** Errors that mean the account has no Exchange Online mailbox Graph can reach. */
const NO_MAILBOX = new Set(['MailboxNotEnabledForRESTAPI', 'MailboxNotSupportedForRESTAPI', 'ResourceNotFound'])

/** The address of the account `access` reaches: the owner of its default calendar, which the calendar scope reads. */
async function ownerOf(access: string): Promise<string | null> {
  try {
    const response = await fetch('https://graph.microsoft.com/v1.0/me/calendar?$select=owner', {
      headers: { authorization: `Bearer ${access}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) return null
    const data: unknown = await response.json()
    const owner = typeof data === 'object' && data !== null && 'owner' in data ? data.owner : null
    const address = typeof owner === 'object' && owner !== null && 'address' in owner ? owner.address : null
    return typeof address === 'string' && address ? address : null
  } catch {
    return null
  }
}

/**
 * Outlook through Microsoft Graph, for a work or a personal Microsoft account, signed in with the person's own OAuth
 * client. Graph gives event ids of its own, kept in the sync state.
 */
export const outlookConnector: CalendarConnector = {
  provider: 'outlook',
  auth: {
    authorize: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: OUTLOOK_SCOPES.join(' '),
    // The person picks the account: a work and a personal one are often both signed in.
    page: { response_mode: 'query', prompt: 'select_account' },
    scopeOnToken: true,
    granted: (scope) => /calendars\.readwrite/i.test(decodeURIComponent(scope)),
    // `Calendars.ReadWrite` reads every calendar of the account's own: no second sign-in.
    reads: () => true,
  },
  adapter: (token, timeZone) => outlookAdapter(new OutlookCalendarApi(token, outlookZone(timeZone)), timeZone),
  reader: (token, timeZone) => outlookReader(new OutlookCalendarApi(token, outlookZone(timeZone))),
  signInProblemOf: (_error, description) => SIGN_IN_PROBLEMS[/^AADSTS(\d+)\b/.exec(description)?.[1] ?? ''] ?? null,
  accountOf: ({ access }) => ownerOf(access),
  problemOf: (err) => {
    if (!(err instanceof OutlookApiError)) return null
    if (err.code === 'ErrorAccessDenied' || err.status === 403) return 'scope'
    if (NO_MAILBOX.has(err.code)) return 'mailbox'
    return null
  },
}
