import {
  parseBusyWindow,
  parseCalendarChoices,
  parseCalendarClient,
  parseConnection,
  parseProposalIds,
  type CalendarStatus,
  type OtherCalendars,
} from '@lc/plan-service'
import { createServerFn } from '@tanstack/react-start'

import { actorOf } from './actor'
import { unwrap } from './respond'
import { services } from './services'

/** How the plan is kept in each calendar connection; the client secrets and the tokens never leave the server. */
export const getCalendarStatuses = createServerFn({ method: 'GET' }).handler(
  async (): Promise<readonly CalendarStatus[]> => unwrap(await services.calendars.statuses(actorOf())),
)

/** Keeps the person's own OAuth client for a calendar app, which every sign-in to it then uses. */
export const saveCalendarClientFn = createServerFn({ method: 'POST' })
  .validator(parseCalendarClient)
  .handler(async ({ data }): Promise<CalendarStatus> =>
    unwrap(await services.calendars.saveClient(actorOf(), data.provider, data.id, data.secret)),
  )

/** Reads what changed in a connection's calendars and writes what the plan changed: one round, now. */
export const syncCalendarNow = createServerFn({ method: 'POST' })
  .validator(parseConnection)
  .handler(async ({ data }): Promise<CalendarStatus> => unwrap(await services.calendars.sync(actorOf(), data)))

export const acceptCalendarProposals = createServerFn({ method: 'POST' })
  .validator(parseProposalIds)
  .handler(async ({ data }): Promise<CalendarStatus> =>
    unwrap(await services.calendars.accept(actorOf(), data.connection, data.ids)),
  )

export const rejectCalendarProposals = createServerFn({ method: 'POST' })
  .validator(parseProposalIds)
  .handler(async ({ data }): Promise<CalendarStatus> =>
    unwrap(await services.calendars.reject(actorOf(), data.connection, data.ids)),
  )

/**
 * Keeps the plan calendars a connection receives, and how, and the account calendars it shows; a round then makes and
 * deletes copies to match, and the shown calendars are read at once.
 */
export const saveCalendarChoicesFn = createServerFn({ method: 'POST' })
  .validator(parseCalendarChoices)
  .handler(async ({ data }): Promise<CalendarStatus> =>
    unwrap(
      await services.calendars.saveChoices(actorOf(), data.connection, {
        calendars: data.calendars,
        sendNew: data.sendNew,
        shown: data.shown,
      }),
    ),
  )

/** Signs a connection out; its copies stay in the account, and signing that account in again picks them up. */
export const disconnectCalendarFn = createServerFn({ method: 'POST' })
  .validator(parseConnection)
  .handler(async ({ data }): Promise<CalendarStatus> => unwrap(await services.calendars.disconnect(actorOf(), data)))

/** The account calendars shown beside the plan, and their events between two Minsk wall-clock moments; read-only. */
export const getOtherCalendars = createServerFn({ method: 'GET' })
  .validator(parseBusyWindow)
  .handler(async ({ data }): Promise<OtherCalendars> =>
    unwrap(await services.others.shown(actorOf(), data.from, data.to)),
  )
