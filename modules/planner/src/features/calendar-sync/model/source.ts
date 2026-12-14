import type { CalendarProvider } from '@lc/plan-domain'
import type { AccountCalendar, CalendarChoice, InboxItem, SyncChoices } from '@lc/plan-domain/sync'

/** What the host says about keeping the plan in one calendar connection, one account of an app; nothing secret. */
export interface CalendarSyncStatus {
  /** The connection's id; an app with no connection shows as one named by the app, not connected */
  connection: string
  provider: CalendarProvider
  /** The account's address in the app; null until the app told it */
  account: string | null
  /** False where the plan cannot be changed, and nothing is synced */
  writable: boolean
  /** An OAuth client is saved */
  configured: boolean
  /** When the account was connected, UTC epoch ms; null when it is not */
  connectedAt: number | null
  calendars: number
  events: number
  /** Edits made in the app that wait for a decision: the planner changed the same thing, or the plan cannot take them */
  inbox: InboxItem[]
  /** When the last round ended, UTC epoch ms */
  lastRound: number | null
  /** When an edit made in the app was last taken into the plan, UTC epoch ms */
  takenAt: number | null
  /**
   * A problem the dialog explains (`reconnect`, `client`, `scope`, `offline`, `name-taken`; `api-off` for Google,
   * `mailbox` for Outlook), or what failed
   */
  error: string | null
  /** The calendar name the app already has, with the error `name-taken` */
  errorCalendar: string | null
  /** The app's own words for the last sign-in that ended `failed`, kept by the server */
  signInError: string | null
  /** The plan calendars the connection receives, and how */
  choices: SyncChoices
  /** The choice waits to be saved: nothing is written to the account until then */
  choosing: boolean
  /** The sign-in may read the account's own calendars; Google needs a second sign-in for it */
  reads: boolean
  /** The account's own calendars the connection can show, as last read: the default first */
  accountCalendars: AccountCalendar[]
  /** When the account's calendars were last read, UTC epoch ms; null before the first read */
  readAt: number | null
  /** What stopped the last read: a problem the dialog explains, or what failed */
  readError: string | null
  /** Shown calendars the last read could not read; their events read before are still shown */
  readFailed: string[]
  /** Shown calendars the last read found gone from the account */
  readGone: string[]
}

/** What the owner chose for one connection: what it receives, and which of the account's calendars it shows. */
export interface ChoicesDraft {
  calendars: Record<string, CalendarChoice>
  sendNew: boolean
  shown: string[]
}

/**
 * How a sign-in to a calendar app came back to the planner. A code from this list is all the address carries: words
 * from a link would be anyone's.
 */
export const SIGN_IN_ENDS = [
  'connected',
  'failed',
  'denied',
  'scope',
  'no-read',
  'client',
  'one-directory',
  'secret-id',
  'secret-expired',
] as const
export type SignInEnd = (typeof SIGN_IN_ENDS)[number]

/** One calendar connection as the host offers it. Every call rejects with the reason when it fails. */
export interface CalendarSyncSource {
  status: CalendarSyncStatus
  /** Where the browser goes to sign in to this connection's account */
  connectUrl: string
  /** Where the browser goes to sign in to another account of the app */
  addUrl: string
  /** Where the app's sign-in comes back, on the address the planner is open at: the client's redirect URI */
  callbackPath: string
  saveClient: (id: string, secret: string) => Promise<void>
  /** One round now: reads the app, writes the plan; resolves with the state after it, and the plan read again if it changed */
  sync: () => Promise<CalendarSyncStatus>
  /** Takes the app's version of these held edits into the plan; resolves once the plan is fresh */
  accept: (ids: string[]) => Promise<CalendarSyncStatus>
  /** Writes the plan's version back over these held edits */
  reject: (ids: string[]) => Promise<CalendarSyncStatus>
  /** Keeps what the connection receives; resolves after the round that makes and deletes copies to match */
  saveChoices: (choices: ChoicesDraft) => Promise<CalendarSyncStatus>
  disconnect: () => Promise<void>
}

/**
 * Whether a connection's sync asks for the person: edits wait for a decision, its calendar choice waits to be saved,
 * or something stopped it that is theirs to fix. Being offline is not: the planner tries again by itself.
 */
export function attentionOf(status: CalendarSyncStatus): 'waiting' | 'choose' | 'problem' | null {
  if (status.inbox.length) return 'waiting'
  if (status.choosing && status.connectedAt !== null && status.writable) return 'choose'
  const { error, connectedAt } = status
  if (!error || error === 'offline') return null
  return connectedAt !== null || error === 'reconnect' ? 'problem' : null
}

/** A held edit, with the connection it was made in. */
export interface HeldEdit extends InboxItem {
  connection: string
  provider: CalendarProvider
  account: string | null
}
