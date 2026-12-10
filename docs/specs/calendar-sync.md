# Calendar sync rules

Reviewed: 2026-12-10 at 1844ab0. Prefix: SYNC. Why and how: the guide's `calendar-sync` chapter and
`docs/architecture.md`. Intent and open items: `docs/superpowers/specs/2026-12-10-integration-errors-design.md`.

These rules cover what keeping the plan in Google Calendar or Outlook does to calendars on either side, how a sign-in
ends, and what the planner tells the person about either. How a round reads, takes in and writes events, and which
edits wait for review, is told in the guide's `calendar-sync` chapter and is not a spec yet.

## Terms

- **app**: a calendar app the plan is kept in, Google Calendar or Outlook.
- **round**: one pass of the sync with one app: read what changed there, take it in, write what the plan has.
- **planner's calendar**: a calendar the planner made in the app for one plan calendar, known by its id in
  `sync.json`.
- **problem**: what stopped the last round, kept in the app's status as `error`.
- **sign-in end**: the code the sign-in callback sends the page in `signin=`.

## Calendars in the app

- **SYNC-own-calendars** (holds) The planner writes events only into the planner's calendars, never into a calendar it
  did not make.
  Pin: `packages/plan-data/src/outlook/outlook-calendars.test.ts` "The planner never writes into a calendar it did not make."
- **SYNC-name-taken** (holds) When the app refuses a name because it already has a calendar with it, on making or
  renaming a planner's calendar, the round stops with the problem `name-taken` and that name, and the planner's
  calendars made before it stay known.
  Pin: `packages/plan-data/src/outlook/outlook-calendars.test.ts` "a calendar name Outlook already has stops the round with that name; the calendars made before stay"
  Pin: `packages/plan-data/src/outlook/outlook-calendars.test.ts` "renaming a plan calendar to a name Outlook already has stops the round with the new name"
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a round stopped by a calendar name the app already has names it, until a round goes through"
  Why: the person decides about a calendar of their own; the owner picked this over renaming or taking it over,
  2026-12-10.
- **SYNC-remade** (holds) A planner's calendar deleted in the app is made again by the next round, with its events,
  and the plan does not change.
  Pin: `packages/plan-data/src/outlook/outlook-calendars.test.ts` "a calendar the planner made, deleted in Outlook, is made again by the next round with its events"
- **SYNC-event-deleted** (holds) A session deleted in the app goes to the planner's trash, and Undo brings it back.
  Pin: `packages/plan-data/src/outlook/outlook.test.ts` "a session deleted in Outlook goes to the trash; Undo writes it again"
  Pin: `packages/plan-data/src/google/google.test.ts` "a session deleted in Google goes to the trash, and Undo brings it back there too"
- **SYNC-disconnect** (holds) Disconnecting leaves the plan and the planner's calendars in the app as they are, and
  connecting the same account again picks them up without writing them again.
  Pin: `packages/plan-data/src/outlook/outlook-calendars.test.ts` "disconnecting leaves the plan and the calendars in Outlook as they are; connecting again picks them up"
- **SYNC-dropped** (holds) A calendar deleted in the planner has its planner's calendar deleted in the app.
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "a calendar gone from the plan is dropped"

## Sign-in

- **SYNC-sign-in-cancelled** (holds) A sign-in cancelled on the app's page (`access_denied`) ends `denied`.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a sign-in the app refused names the reasons the planner knows and keeps the app's words for the rest"
- **SYNC-sign-in-known** (holds) Microsoft's AADSTS50194, AADSTS7000215 and AADSTS7000222 end a sign-in
  `one-directory`, `secret-id` and `secret-expired`, whether the sign-in page or the code exchange refused it.
  Pin: `packages/plan-data/src/outlook/outlook-sign-in.test.ts` "Microsoft's sign-in refusals the planner can explain are named by their AADSTS code"
  Pin: `packages/plan-data/src/outlook/outlook-sign-in.test.ts` "a single-directory app registration, refused on the sign-in page, ends one-directory"
  Pin: `packages/plan-data/src/outlook/outlook-sign-in.test.ts` "the secret's ID pasted for the secret is refused at the exchange and ends secret-id"
- **SYNC-sign-in-words** (holds) Any other refusal ends `failed`, and the app's status keeps the app's own words, cut
  before `Trace ID:` and to 400 characters, until another sign-in starts or one goes through.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a sign-in the app refused names the reasons the planner knows and keeps the app's words for the rest"
  Pin: `packages/plan-service/src/services/calendar-sync/sign-in.test.ts` "the app's own words keep its sentence and drop the ids that only its support can read"
- **SYNC-sign-in-address** (holds) The address the callback sends the page to carries only a sign-in end from a closed
  list, and the page drops any other value.
  Pin: `modules/planner/src/pages/planner/model/search.test.ts` "a sign-in comes back with a code the planner knows, never with words of the link"
  Why: words read from a link would be anyone's.

## What the planner says

- **SYNC-explained** (holds) Each problem and sign-in end the server gives has a note of its own in the app's dialog
  that says what to do: `name-taken` names the calendar, and `failed` shows the app's words when the status has them.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const NameTaken: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const OutlookOneDirectory: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const OutlookSecretId: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const SignInFailedWithReason: Story"
- **SYNC-what-is-safe** (holds) A connected app's dialog lists what deleting and disconnecting do, as SYNC-own-calendars,
  SYNC-remade, SYNC-event-deleted, SYNC-disconnect and SYNC-dropped say.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "await userEvent.click(body.getByText(m.sync_safe_title()))"
- **SYNC-two-ways** (holds) The Integrations dialog says under each heading what its integrations do: two-way sync
  keeps a copy of each calendar in the app and follows edits on either side; one way writes nothing to the person's
  calendars and changes nothing in the plan.
  Pin: `modules/planner/src/features/calendar-sync/ui/IntegrationsDialog.stories.tsx` "await expect(body.getByText(m.integrations_sync_hint())).toBeVisible()"
