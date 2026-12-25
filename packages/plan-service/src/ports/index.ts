import type { CalendarProvider } from '@lc/plan-domain'
import type { Solve } from '@lc/plan-domain/rebalance'

import type { BackupStore } from './backup'
import type { BusyFeedReader } from './busy'
import type { CalendarConnector, CalendarSignIn, CalendarTokens } from './calendar'
import type { Clock } from './clock'
import type { ConflictStore } from './conflicts'
import type { CoursePages } from './course-pages'
import type { FocusFeed, FocusStore } from './focus'
import type { HostRules } from './host'
import type { PlanLibrary } from './library'
import type { NotesStore } from './notes'
import type { PlanRepository } from './plans'
import type { PushSender, PushStore } from './push'
import type { PrivateSettings } from './settings'
import type { ShareStore } from './shares'
import type { SyncStateStore } from './sync-state'

export type { BackupStore } from './backup'
export type { BusyFeedReader } from './busy'
export {
  CalendarAuthError,
  CalendarNameTaken,
  type AccountReader,
  type CalendarAdapter,
  type CalendarConnector,
  type CalendarProblem,
  type CalendarConnection,
  type CalendarSignIn,
  type CalendarTokens,
  type OAuthConfig,
  type Saved,
  type SignInProblem,
} from './calendar'
export type { Clock } from './clock'
export type { ConflictStore } from './conflicts'
export type { CoursePages, FetchedPage, FetchFailure } from './course-pages'
export type { FocusFeed, FocusStore } from './focus'
export type { HostRules } from './host'
export type { PlanLibrary } from './library'
export type { NotesStore } from './notes'
export type { PushOutcome, PushSender, PushStore } from './push'
export type { PlanRepository, PlanRevision, PlanSummary, PlanWrite, StoredPlan } from './plans'
export type { BusyFeedSetting, PrivateSettings } from './settings'
export type { ShareStore } from './shares'
export type { SyncStateStore } from './sync-state'

/**
 * Everything the use cases need from outside: the stores, the outside services and the host's rules. Each
 * composition root (the web app, the MCP server, `pnpm run plan`) builds one and passes it in; tests pass in-memory
 * ones.
 */
export interface PlanPorts {
  readonly plans: PlanRepository
  readonly library: PlanLibrary
  readonly syncState: SyncStateStore
  readonly settings: PrivateSettings
  readonly focus: FocusStore
  readonly focusFeed: FocusFeed
  /** Each person's session notes, apart from the plan */
  readonly notes: NotesStore
  /** The addresses each person gave to others for their calendar */
  readonly shares: ShareStore
  /** The devices that asked for reminders with the app closed */
  readonly push: PushStore
  /** What each person answered to, and was told of, their conflicts with other calendars, and the offers a notification holds */
  readonly conflicts: ConflictStore
  /** Null on a host without VAPID keys, where reminders with the app closed do not exist */
  readonly pusher: PushSender | null
  /** Every file of a person's data a backup holds, read and replaced together */
  readonly backup: BackupStore
  readonly busy: BusyFeedReader
  /** The pages of course sites, read when the person asks New course to fill a course in */
  readonly coursePages: CoursePages
  /** The LP solver a re-balance runs on */
  readonly solve: Solve
  /** Every calendar app the plan can be kept in */
  readonly connectors: Readonly<Record<CalendarProvider, CalendarConnector>>
  readonly calendarSignIn: CalendarSignIn
  readonly calendarTokens: CalendarTokens
  readonly clock: Clock
  readonly host: HostRules
}
