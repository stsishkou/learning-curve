import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { parseRevisions, providerOfConnection, type CalendarProvider, type PlanId } from '@lc/plan-domain'
import { parseAccountRead, parseCalendarSync, type AccountRead } from '@lc/plan-domain/sync'
import { DEFAULT_PLAN, type SyncStateStore } from '@lc/plan-service'

import { readObject, writeJsonAtomic } from './files'
import { holdLock } from './lock'

const syncFolder = (dir: string, plan: PlanId): string => (plan === DEFAULT_PLAN ? dir : join(dir, 'plans', plan))

const syncFile = (dir: string, plan: PlanId): string => join(syncFolder(dir, plan), 'sync.json')

const readsFile = (dir: string, plan: PlanId): string => join(syncFolder(dir, plan), 'account-calendars.json')

/**
 * What the calendar feeds and each calendar connection were last given, in `sync.json`: one part for the feed and one
 * per connection, named by its id, each replaced whole. The part of an app's first connection has the app's name,
 * which is the part that app had before connections. Local to a checkout and not committed. Another plan than `DEFAULT_PLAN` keeps its own
 * file in `plans/<id>/`.
 *
 * What the connections' own calendars held at their last read is kept beside it in `account-calendars.json`, one part
 * per connection, so a read and a round never write the same file. Only its owner may read it, like `local.json`, and a
 * connection's part goes when it is signed out.
 *
 * Beyond the port: the file is replaced by a rename, so a reader never sees half of it. The lock across processes is
 * the file `sync.lock` beside it (see `holdLock`), there only while a holder works. `calendarIds` says how an app
 * derives an event's id from its uid, for rows stored before they kept the id.
 */
export function createFsSyncState(
  dir: string,
  calendarIds: Partial<Record<CalendarProvider, (uid: string) => string>>,
): SyncStateStore {
  const writePart = (plan: PlanId, part: string, value: unknown): Promise<void> => {
    const file = syncFile(dir, plan)
    mkdirSync(dirname(file), { recursive: true })
    writeJsonAtomic(file, { ...readObject(file), [part]: value })
    return Promise.resolve()
  }
  const writeRead = (plan: PlanId, connection: string, read: AccountRead | undefined): Promise<void> => {
    const file = readsFile(dir, plan)
    mkdirSync(dirname(file), { recursive: true })
    const { [connection]: _left, ...others } = readObject(file)
    writeJsonAtomic(file, read === undefined ? others : { ...others, [connection]: read }, 0o600)
    return Promise.resolve()
  }
  return {
    feedRevisions: (plan) => {
      const { feed } = readObject(syncFile(dir, plan))
      return Promise.resolve(
        parseRevisions(typeof feed === 'object' && feed !== null && 'revisions' in feed ? feed.revisions : null),
      )
    },
    saveFeedRevisions: (plan, revisions) => writePart(plan, 'feed', { revisions }),
    calendarSync: (plan, connection) => {
      const app = providerOfConnection(connection)
      const part = readObject(syncFile(dir, plan))[connection]
      return Promise.resolve(parseCalendarSync(part, app ? calendarIds[app] : undefined))
    },
    saveCalendarSync: (plan, connection, sync) => writePart(plan, connection, sync),
    accountRead: (plan, connection) => Promise.resolve(parseAccountRead(readObject(readsFile(dir, plan))[connection])),
    saveAccountRead: (plan, connection, read) => writeRead(plan, connection, read),
    forgetAccountRead: (plan, connection) => writeRead(plan, connection, undefined),
    exclusive: (plan, work) => holdLock(join(syncFolder(dir, plan), 'sync.lock'), work),
  }
}
