import type { PlanPorts } from '../ports'
import { createBackupService, type BackupService } from './backup'
import { createBusyService, type BusyService } from './busy'
import { createCalendarSyncService, type CalendarSyncService } from './calendar-sync/service'
import { createConflictService, type ConflictService } from './conflicts'
import { createFocusService, type FocusService } from './focus'
import { createForecastService, type ForecastService } from './forecast'
import { createIntakeService, type IntakeService } from './intake'
import { createLibraryService, type LibraryService } from './library'
import { createNotesService, type NotesService } from './notes'
import { createOtherCalendarsService, type OtherCalendarsService } from './others'
import { createPlanService, type PlanService } from './plans'
import { createPushService, type PushService } from './push'
import { createRebalanceService, type RebalanceService } from './rebalance'
import { createShareService, type ShareService } from './shares'
import { createWhatIfService, type WhatIfService } from './what-if'

/** Every use case on the plan, built over one set of ports. */
export interface PlanServices {
  readonly plans: PlanService
  readonly library: LibraryService
  readonly busy: BusyService
  readonly rebalance: RebalanceService
  readonly calendars: CalendarSyncService
  readonly focus: FocusService
  readonly forecast: ForecastService
  readonly notes: NotesService
  readonly intake: IntakeService
  readonly others: OtherCalendarsService
  readonly shares: ShareService
  readonly backup: BackupService
  readonly push: PushService
  readonly conflicts: ConflictService
  readonly whatIf: WhatIfService
}

/** Builds the services from their ports. Called once by each composition root: the web app, the MCP server, a script. */
export function createPlanServices(ports: PlanPorts): PlanServices {
  // A round stores the edits it takes in from an app: telling the apps of that save would start another round.
  const calendars = createCalendarSyncService(
    ports,
    createPlanService(ports, () => undefined),
  )
  const plans = createPlanService(ports, (actor) => {
    void calendars.syncAll(actor)
    // Only the owner saves a plan, and their screens list its sessions.
    if (actor.kind === 'person') ports.focusFeed.publish(actor.userId)
  })
  const busy = createBusyService(ports)
  return {
    plans,
    library: createLibraryService(ports),
    busy,
    rebalance: createRebalanceService(ports),
    calendars,
    focus: createFocusService(ports, plans),
    forecast: createForecastService(plans),
    notes: createNotesService(ports, plans),
    intake: createIntakeService(ports),
    others: createOtherCalendarsService(ports),
    shares: createShareService(ports, plans),
    backup: createBackupService(ports),
    push: createPushService(ports, plans),
    conflicts: createConflictService(ports, plans, busy),
    whatIf: createWhatIfService(ports, plans),
  }
}
