import type { CalendarProvider, Plan, UserId } from '@lc/plan-domain'
import type {
  AccountCalendar,
  AccountEvent,
  RemoteEvent,
  SyncCalendarRow,
  SyncRow,
  SyncState,
  Written,
} from '@lc/plan-domain/sync'

/** An event as the app stored it: its id there and its version. */
export interface Saved {
  readonly id: string
  readonly etag: string
}

/**
 * One calendar app's API calls for one round of the sync, already in the sync rules' terms. A call the app refuses
 * rejects with the app's own error, which the connector's `problemOf` names.
 */
export interface CalendarAdapter {
  /** Makes a calendar and returns its id */
  readonly insertCalendar: (name: string) => Promise<string>
  readonly renameCalendar: (id: string, name: string) => Promise<void>
  /** Best effort: a calendar the app may not delete stays, empty */
  readonly deleteCalendar: (id: string) => Promise<void>
  /**
   * What the calendar `row` says now, or what changed in it since `row.cursor`, with where the reading ended;
   * `missing` when the calendar is gone.
   */
  readonly readCalendar: (
    row: SyncCalendarRow,
    plan: Plan,
    state: SyncState,
  ) => Promise<{ readonly events: readonly RemoteEvent[]; readonly cursor?: string | undefined } | 'missing'>
  /** The event `uid` was written as, as it is now; null when it is gone */
  readonly getEvent: (uid: string, row: SyncRow) => Promise<RemoteEvent | null>
  readonly insertEvent: (calendar: string, uid: string, written: Written) => Promise<Saved>
  /** `conflict` when the event changed in the app since `row.etag`; `missing` when it is not there */
  readonly patchEvent: (uid: string, row: SyncRow, written: Written) => Promise<Saved | 'conflict' | 'missing'>
  /** Moves the event to calendar `to`; `written` is what it should say there */
  readonly moveEvent: (uid: string, row: SyncRow, to: string, written: Written) => Promise<Saved | 'missing'>
  readonly deleteEvent: (calendar: string, id: string) => Promise<void>
  /**
   * Puts repeat `source` of the series `row` back on its slot, bare dates for a whole-day one. `gone` when that took deleting the series, which the
   * next round writes again.
   */
  readonly restoreRepeat: (
    row: SyncRow,
    source: string,
    slot: { readonly start: string; readonly end: string },
  ) => Promise<'done' | 'gone'>
}

/**
 * Reads the calendars a connection's account has of its own, and their events, for the planner to show them
 * read-only (From the app). It writes nothing. A call the app refuses rejects with the app's own error, which the
 * connector's `problemOf` names.
 */
export interface AccountReader {
  /** The account's own calendars, the planner's copies among them; calendars others shared with it are left out */
  readonly calendars: () => Promise<readonly AccountCalendar[]>
  /**
   * The events of calendar `id` that touch the stretch between two Minsk wall-clock moments, each repeat of a series
   * on its own, cancelled ones left out, sorted by start; `missing` when the calendar is gone.
   */
  readonly events: (id: string, from: number, to: number) => Promise<readonly AccountEvent[] | 'missing'>
}

/**
 * How a calendar app signs a person in: OAuth 2.0 with the authorization code, PKCE and the person's own client.
 * Where a host sets the client is the host's business, not the app's.
 */
export interface OAuthConfig {
  readonly authorize: string
  readonly token: string
  /** Where a refresh token is revoked; absent when the app has no such endpoint */
  readonly revoke?: string | undefined
  readonly scope: string
  /** More parameters of the sign-in page */
  readonly page: Readonly<Record<string, string>>
  /** The scope is sent with the token requests too */
  readonly scopeOnToken: boolean
  /** Whether the scope a sign-in granted covers the calendars */
  readonly granted: (scope: string) => boolean
  /**
   * The scope of a sign-in that also reads the account's own calendars, asked only when the person wants them shown;
   * absent where `scope` already reads them
   */
  readonly readScope?: string | undefined
  /** Whether the scope a sign-in granted lets the connection read the account's own calendars */
  readonly reads: (scope: string) => boolean
}

/**
 * What stopped the last round of the sync, in words the planner turns into advice: the sign-in ended, the client was
 * refused, access to the calendars was not granted, the app was out of reach; for Google, the Calendar API is off in
 * the person's Cloud project; for Outlook, the account has no mailbox Graph can reach; the app already has a calendar
 * with the name the plan's needs there.
 */
export type CalendarProblem = 'reconnect' | 'client' | 'scope' | 'offline' | 'api-off' | 'mailbox' | 'name-taken'

/**
 * The app refused a calendar name because it already has a calendar with it, one the planner did not make: Outlook
 * keeps calendar names unique. The planner never writes into a calendar it did not make, so the person decides.
 */
export class CalendarNameTaken extends Error {
  readonly calendar: string

  constructor(calendar: string) {
    super(`The calendar app already has a calendar named ${calendar}`)
    this.calendar = calendar
  }
}

/**
 * Why signing in to a calendar app did not work: no client saved or the app refused it, a sign-in that expired or is
 * not this one, one to redo, or access to the calendars left out on the app's page.
 */
export class CalendarAuthError extends Error {
  readonly reason: 'client' | 'state' | 'reconnect' | 'token' | 'scope'
  /** The app's `error` code, when it gave one */
  readonly detail: string
  /** The app's own words (`error_description`), when it gave any */
  readonly description: string

  constructor(reason: CalendarAuthError['reason'], detail = '', description = '') {
    super(`Calendar sign-in: ${reason}${detail ? ` (${detail})` : ''}`)
    this.reason = reason
    this.detail = detail
    this.description = description
  }
}

/**
 * A sign-in the app refused for a reason the planner can tell the person how to fix, for Microsoft: the app
 * registration lets in one directory only, the secret's ID was pasted for the secret, or the secret expired.
 */
export type SignInProblem = 'one-directory' | 'secret-id' | 'secret-expired'

/**
 * One calendar app the plan can be kept in, as the sync needs it: its sign-in, its API calls and how to read its
 * errors. It holds no secret and no state; a token comes from `CalendarTokens`.
 */
export interface CalendarConnector {
  readonly provider: CalendarProvider
  readonly auth: OAuthConfig
  /** The app's calls, with `token` giving an access token, a new one when `renew` is set */
  readonly adapter: (token: (renew: boolean) => Promise<string>, timeZone: string) => CalendarAdapter
  /** The app's reading calls for the account's own calendars, with `token` as for `adapter` */
  readonly reader: (token: (renew: boolean) => Promise<string>, timeZone: string) => AccountReader
  /** The problem the planner explains for an error of the app's API; null for an error it does not know */
  readonly problemOf: (err: unknown) => CalendarProblem | null
  /**
   * The problem the planner explains for a sign-in the app refused, from its OAuth `error` and `error_description`;
   * null, or absent, for one it does not know
   */
  readonly signInProblemOf?: ((error: string, description: string) => SignInProblem | null) | undefined
  /** The id of an event stored before the sync kept ids, for an app whose ids follow from the uid */
  readonly idOf?: ((uid: string) => string) | undefined
  /**
   * The address of the account a sign-in just reached, from its access token or the `id_token` the app gave with it;
   * null when the app does not say. Never rejects: a connection without an address still works.
   */
  readonly accountOf: (grant: { readonly access: string; readonly idToken: string | null }) => Promise<string | null>
}

/** One signed-in account of a calendar app on this host, as the sync knows it; nothing secret. */
export interface CalendarConnection {
  /** The app's name for the app's first connection, `<app>-<suffix>` for the next ones (`isConnectionId`) */
  readonly id: string
  readonly provider: CalendarProvider
  /** The account's address in the app; null until the app told it */
  readonly account: string | null
  /** When it was signed in; null once it was disconnected */
  readonly connectedAt: number | null
  /** Its sign-in lets it list and read the account's own calendars (`OAuthConfig.reads`) */
  readonly reads: boolean
}

/**
 * Connecting the host to accounts of a calendar app with the person's own OAuth client, one client per app and as
 * many accounts as the person signs in. Connections belong to the host until accounts arrive (phase 3 of the sign-in
 * design): whoever connects one, every plan on the host is kept in it.
 *
 * In every implementation the client secret and the refresh tokens stay on the server; a client the host sets wins
 * over a saved one. An account signed in again is the connection it was, never a second one.
 */
export interface CalendarSignIn {
  /** Whether a client id and secret are known for the app, the host's or a saved one. */
  readonly configured: (provider: CalendarProvider) => Promise<boolean>
  /** Every connection the host knows, signed in or not: the apps in `CALENDAR_PROVIDERS` order, each app's first first. */
  readonly connections: () => Promise<readonly CalendarConnection[]>
  /**
   * Keeps the client, trimmed, for the next sign-in. Called only where the store can be written: the service checks
   * `host.writable()` first.
   */
  readonly saveClient: (provider: CalendarProvider, id: string, secret: string) => Promise<void>
  /**
   * The app's sign-in page for the client, coming back to `redirect` with a code, for the connection `connection`
   * or, when null, for an account not connected yet. With `reads`, or for a connection that reads already, it asks
   * for `readScope` too. Starts a one-time sign-in, which expires unless `finishConnect` finishes it soon. Rejects
   * with `CalendarAuthError` `client` when no client is known. Called only where the store can be written.
   */
  readonly connectAddress: (
    provider: CalendarProvider,
    redirect: string,
    connection: string | null,
    reads: boolean,
  ) => Promise<string>
  /**
   * The sign-in the app's page came back from with `state`: the connection it was started for, null for a new one,
   * and whether it asked to read the account's calendars. Null when no such sign-in was started or it expired.
   */
  readonly pending: (
    provider: CalendarProvider,
    state: string,
  ) => Promise<{ readonly connection: string | null; readonly reads: boolean } | null>
  /**
   * Finishes the sign-in `connectAddress` started and keeps the account: under the connection that already has its
   * address, else the one the sign-in was started for while that one's address is unknown or the same, else a new
   * connection. Answers the connection. Rejects with `CalendarAuthError`: `state` for a sign-in that expired or is not
   * this one, `scope` when access to the calendars was left out, `client`, `reconnect` or `token` when the app
   * refused. Called only where the store can be written.
   */
  readonly finishConnect: (provider: CalendarProvider, code: string, state: string) => Promise<CalendarConnection>
  /**
   * Signs the connection out here and, where the app can be told, has it forget the grant; the calendars there stay
   * as they are, and the connection stays known with its account, so signing that account in again brings it back.
   * Signing out here works even when the app cannot be reached. Called only where the store can be written.
   */
  readonly disconnect: (connection: string) => Promise<void>
}

/** An access token to a person's account in a calendar app. */
export interface CalendarTokens {
  /**
   * A token for the account of `connection`, `owner`'s, in its app's API, reused until shortly before it expires;
   * `renew` gets a new one, after the app refused the last. Rejects with `CalendarAuthError` `reconnect` when the account must be
   * connected again (it is then forgotten) and `client` when no client is known or the app refuses it; other
   * failures reject as they come. Asked only by a round or a decision, which run only where the store can be
   * written, since a renewed token is kept.
   */
  readonly token: (owner: UserId, connection: string, renew: boolean) => Promise<string>
}
