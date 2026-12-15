# Calendar sync rules: from the app

Reviewed: 2026-12-15 at 91c873c6. Prefix: SYNC. Why and how: the guide's `calendar-sync` chapter and
`docs/architecture.md`. Intent and open items: `docs/superpowers/specs/2026-12-14-v2-connections-from-design.md` and
`.claude/skills/planner-scheduling/features/sync-export.md`.

These rules cover showing a connection's own calendars in the planner, read-only (From the app, phase 2 of the
connections design, ruling 23 of 14 Dec): which calendars are offered, the read access they need, how and when they
are read, where they are drawn, and what they do to placement, the budget and the agents. What a connection receives
of the plan, the sign-in and the dialogs' other notes are in `calendar-sync.md`, whose terms these rules share.

## Terms

- **account calendar**: a calendar a connection's account has of its own, not a planner's calendar and not shared
  with it by someone else.
- **shown calendar**: an account calendar ticked under From in a connection that is signed in.
- **other calendar**: a shown calendar as the planner draws it, in the "Other calendars" group.
- **read**: one pass over a connection's account: list its calendars, read the events of its shown calendars in the
  read window, keep what was found.
- **read window**: from the Monday five weeks before the day of the read to 53 weeks after that day.
- **reading access**: what a connection's sign-in allows that lets it list and read account calendars; an Outlook
  sign-in always has it, a Google one only after the second sign-in.

## What is offered

- **SYNC-from-own** (holds) A connection's From list offers its account calendars, the default one first, and
  leaves out calendars others shared with the account.
  Pin: `packages/plan-service/src/testing/contracts/account-reader.ts` "lists the account’s own calendars with their names and colours, and none another person shared"
  Pin: `packages/plan-domain/src/sync/accounts.test.ts` "the account calendars offered leave out every copy the planner made there, the default first"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ShowsOwnCalendars: Story"
- **SYNC-from-no-echo** (holds) A planner's calendar the connection's sync knows is never offered under From, in any
  state of the choice.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a tick on a copy of the plan is never shown, and one for a connection that cannot read is not kept"
  Pin: `packages/plan-data/src/google/google-from.test.ts` "allowed, it lists the account’s own calendars, without the planner’s copies or what others shared"
- **SYNC-from-google-read** (holds) A Google connection without reading access lists nothing under From and offers
  "Allow reading your calendars", a sign-in that asks for `calendar.calendarlist.readonly` and
  `calendar.events.readonly`; a connection with reading access asks for them again on every later sign-in.
  Pin: `packages/plan-data/src/google/google-from.test.ts` "a connection signed in to sync only cannot read: it offers the second sign-in, not a list"
  Pin: `packages/plan-data/src/fs/calendar-accounts.test.ts` "a sign-in that reads asks for the reading scope and keeps what was granted; that connection asks again"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const GoogleCannotReadYet: Story"
- **SYNC-from-no-read** (holds) A sign-in for reading that comes back without reading access ends `no-read`, and the
  connection keeps receiving the plan as before.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a sign-in asked to read that came back without reading ends no-read, the connection kept"
  Pin: `packages/plan-data/src/google/google-from.test.ts` "the second sign-in asks to read; unticked on Google’s page, it ends no-read and syncing goes on"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ReadingRefused: Story"
- **SYNC-from-tick-reads** (holds) A saved choice keeps no shown calendar for a connection without reading access.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a tick on a copy of the plan is never shown, and one for a connection that cannot read is not kept"

## Reading

- **SYNC-from-cycle** (holds) The web server reads every signed-in connection with reading access every 10 minutes,
  skipping one read less than five minutes before; Sync now and the page's own loop read too, unless the last read is
  less than a minute old; saving the choice reads at once, and again after a read that was running; a sign-in answers
  once the account is listed and reads the events after.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "Sync now reads at most once a minute; the server cycle leaves alone a read under five minutes old"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a save that shows calendars reads them at once; the list leaves out the copies the planner made there"
  Pin: `apps/web/src/server/reading.ts` "const EVERY_MS = 10 * 60_000"
  Pin: `apps/web/src/server/cycle.test.ts` "a new owner, as after the dev server reloads the services, stops the cycle of the one before"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "reads asked for at once share one read of the account"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a save made while a read runs reads again after it, so the calendars it shows are read"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a sign-in answers once the account is listed, and reads the events of its shown calendars after"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a sign-in that reads lists the account before it answers, so the dialog it comes back to has the list"
- **SYNC-from-kept** (holds) What a read found is kept in `account-calendars.json` beside `sync.json`, one part per
  connection, and the MCP server and a restarted web server use it as it is.
  Pin: `packages/plan-data/src/google/google-from.test.ts` "a shown calendar’s events are kept in the plan’s folder and drawn as another calendar, read-only"
  Pin: `packages/plan-domain/src/sync/accounts.test.ts` "a read kept in a file comes back whole, and anything else reads as no read"
- **SYNC-from-private** (holds) `account-calendars.json` is readable by its owner only and never committed, for every
  plan, and signing a connection out drops its part.
  Pin: `packages/plan-data/src/fs/fs.test.ts` "what the account calendars held is readable by its owner only, also for another plan, and leaves no part once forgotten"
  Pin: `packages/plan-service/src/testing/contracts/sync-state.ts` "a forgotten account read reads back empty, and leaves the other connections and the sync state"
  Pin: `.gitignore` "packages/plan-data/data/account-calendars.json"
- **SYNC-from-failed-keeps** (holds) A shown calendar that cannot be read keeps the events of its last read, and the
  connection's status names the problem and the calendars that failed.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "a read that fails keeps the events read before, still shown, and says what failed"
- **SYNC-from-choice** (holds) The shown calendars are part of the connection's choice, so SYNC-choice-no-step and
  SYNC-disconnect-keeps hold for them: saving them changes neither the plan nor its history, and Disconnect keeps them.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "showing calendars and reading them is no change of the plan: its edits, history and revision stay"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "the other calendars are the owner’s alone: none where the plan is read-only, none once signed out"

## In the planner

- **SYNC-from-shown** (holds) The week, day and month views draw the events of other calendars that touch the
  stretch on screen, read-only, in their calendar's colour; they cannot be dragged, resized, picked or created over.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const OtherCalendars: Story"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const OtherCalendars: Story"
- **SYNC-from-hours** (holds) The hours of the week and day views reach a busy event of an other calendar; one that
  crosses midnight they reach only by its start on its first day and its end on its last, and a free one not at all.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const OtherCalendarsReachTheHours: Story"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const OtherCalendarsReachOnlyTheirEnds: Story"
- **SYNC-from-card** (holds) An other calendar's event opens a read-only card that names its calendar and its
  connection.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OtherCalendars: Story"
- **SYNC-from-keep-name** (holds) A busy whole day kept as time away from its card takes its kind's name; it takes its
  own only when the person ticks that, under a line that says the AI chat, MCP, the feed and connected calendars then
  see it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OtherCalendars: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const KeepingAnOtherDayByItsName: Story"
  Pin: `packages/plan-domain/src/core/away-import.test.ts` "is kept under its kind’s name, as other time away is, and is then no longer offered"
- **SYNC-from-hidden-blocks** (holds) The calendar row lists each other calendar under "Other calendars"; hiding one
  leaves it out of the grids and keeps it in placement.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AHiddenOtherCalendarStillTakesItsTime: Story"
- **SYNC-from-read-only** (holds) Where the plan is read-only, no other calendar is shown, and a connection's status
  names none of the account's calendars and says nothing of its reads.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "the other calendars are the owner’s alone: none where the plan is read-only, none once signed out"
  Pin: `packages/plan-service/src/services/others.test.ts` "a re-balance places around the shown calendars, the owner’s only; a reader’s does not learn of them"
- **SYNC-from-disconnect** (holds) A connection that is signed out shows no other calendar, blocks no time and keeps
  nothing it read.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "the other calendars are the owner’s alone: none where the plan is read-only, none once signed out"

## Placement, the budget and agents

- **SYNC-from-blocks** (holds) A busy event of a shown calendar blocks re-balance (the dialog's and the MCP tool's),
  the free slot, the unfinished row, New course and the overlap warning, and a busy whole day of one is a blocked
  day. Each placer in the browser reads them for the stretch it looks through (PL-busy-reads).
  Pin: `packages/plan-service/src/services/others.test.ts` "a re-balance places around the shown calendars, the owner’s only; a reader’s does not learn of them"
  Pin: `packages/plan-service/src/services/others.test.ts` "placement on the server gets the busy time of the shown calendars untitled; a free event takes none"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AHiddenOtherCalendarStillTakesItsTime: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheFreeSlotGoesAroundOtherCalendarsAhead: Story"
- **SYNC-from-free** (holds) An event its app marks free is shown and blocks nothing; a cancelled one, or an invitation
  the owner declined, is not shown.
  Pin: `packages/plan-service/src/testing/contracts/account-reader.ts` "a free event comes marked free, and a cancelled one does not come"
  Pin: `packages/plan-service/src/testing/contracts/account-reader.ts` "an invitation the owner declined does not come; one accepted, tentative or unanswered does"
  Pin: `packages/plan-data/src/outlook/outlook-from.test.ts` "a shown calendar blocks with its busy events; a free one is drawn and takes no time"
  Why: the owner, 15 Dec, on the v2 calls, this one named ("go ahead"): an unanswered invitation blocks study until
  it is declined.
- **SYNC-from-no-budget** (holds) Events of shown calendars never count toward a week's study hours or its budget.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const OtherCalendars: Story"
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "showing calendars and reading them is no change of the plan: its edits, history and revision stay"
- **SYNC-from-never-plan** (holds) A read changes neither the plan nor its history, and writes nothing to any
  account.
  Pin: `packages/plan-service/src/services/calendar-sync/reading.test.ts` "showing calendars and reading them is no change of the plan: its edits, history and revision stay"
  Pin: `packages/plan-data/src/google/google-from.test.ts` "a shown calendar’s events are kept in the plan’s folder and drawn as another calendar, read-only"
- **SYNC-from-no-titles** (holds) The blocks the server hands placement for shown calendars carry no title, and no
  MCP tool's answer holds one.
  Pin: `packages/plan-service/src/services/others.test.ts` "placement on the server gets the busy time of the shown calendars untitled; a free event takes none"
  Pin: `packages/plan-domain/src/sync/accounts.test.ts` "placement gets the busy events only, untitled unless asked for titles"

## What the planner says

- **SYNC-from-explained** (holds) The From section says what showing a calendar does, and each read problem
  (`offline`, a calendar gone, `scope`, any other) and the sign-in end `no-read` has a note of its own that says what
  to do.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ShowsOwnCalendars: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ReadFailed: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ReadingTakenBack: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ReadingRefused: Story"
