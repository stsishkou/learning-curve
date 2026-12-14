import { toMinsk } from '@lc/plan-domain'
import { choicesOf, readWindow, type AccountEvent, type AccountRead } from '@lc/plan-domain/sync'

import type { CalendarConnection, PlanPorts } from '../../ports'
import type { PlanPlace } from '../place'
import { problemOf } from './problem'

/**
 * One read of `connection`'s account for the plan at `place`: its calendars listed, the events of its shown calendars
 * read in the read window, and what was found kept in place of the last read. A calendar that could not be read keeps
 * the events it had and is named in `failed`, or in `gone` when the account no longer has it; a listing that failed
 * keeps everything and names the problem. Reads nothing for a connection that is signed out or cannot read. Never
 * rejects: what failed is in the read. `listed`, when given, is called once the list is kept, before the events are
 * read: the events kept are the last read's until then.
 */
export async function readAccount(
  ports: PlanPorts,
  place: PlanPlace,
  connection: CalendarConnection,
  timeZone: string,
  listed?: () => void,
): Promise<void> {
  const { id, provider } = connection
  if (connection.connectedAt === null || !connection.reads) return
  const connector = ports.connectors[provider]
  const before = await ports.syncState.accountRead(place.id, id)
  const { shown } = choicesOf(await ports.syncState.calendarSync(place.id, id))
  const reader = connector.reader((renew) => ports.calendarTokens.token(place.owner, id, renew), timeZone)
  const now = ports.clock.now()
  const span = readWindow(toMinsk(now))
  const next: AccountRead = { ...before, readAt: now, error: undefined, failed: [], gone: [] }
  try {
    const found = await reader.calendars()
    // A shown calendar gone from the list keeps its name, so the dialog can say which one is gone.
    const gone = before.calendars.filter((c) => shown.includes(c.id) && !found.some((l) => l.id === c.id))
    next.calendars = [...found, ...gone]
  } catch (err) {
    await ports.syncState.saveAccountRead(place.id, id, { ...next, error: problemOf(connector, err).error })
    return
  }
  if (listed) {
    await ports.syncState.saveAccountRead(place.id, id, { ...before, calendars: next.calendars })
    listed()
  }
  const read = await Promise.all(
    shown.map(async (calendar): Promise<[string, readonly AccountEvent[] | 'missing' | { error: string }]> => {
      try {
        return [calendar, await reader.events(calendar, span.from, span.to)]
      } catch (err) {
        return [calendar, problemOf(connector, err)]
      }
    }),
  )
  const events: Record<string, AccountEvent[]> = {}
  for (const [calendar, found] of read) {
    if (found === 'missing') {
      events[calendar] = before.events[calendar] ?? []
      next.gone.push(calendar)
    } else if ('error' in found) {
      events[calendar] = before.events[calendar] ?? []
      next.failed.push(calendar)
      next.error ??= found.error
    } else events[calendar] = [...found]
  }
  await ports.syncState.saveAccountRead(place.id, id, { ...next, events, ...span })
}
