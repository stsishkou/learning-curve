# Calendar sync rules

Reviewed: 2026-12-10 at 5059466. Prefix: SYNC. Why and how: the guide's `calendar-sync` chapter and
`docs/architecture.md`. Intent and open items: `docs/superpowers/specs/2026-12-10-integration-errors-design.md` and
`docs/superpowers/specs/2026-12-10-calendar-connections-design.md`.

These rules cover what keeping the plan in Google Calendar or Outlook does to calendars on either side, the accounts
the plan is kept in and the plan calendars each receives, how a sign-in ends, and what the planner tells the person
about all of it. How a round reads, takes in and writes events, and which edits wait for review, is told in the
guide's `calendar-sync` chapter and is not a spec yet. Showing an account's own calendars in the planner (From the
app) is in `calendar-sync-from.md`.

## Terms

- **app**: a calendar app the plan is kept in, Google Calendar or Outlook.
- **connection**: one account of an app the plan is kept in, with its own sign-in, sync state and choice. Its id is
  the app's name for the app's first connection and the name with a suffix for the others (`outlook-3f9a0c1b`).
- **account address**: the address that names a connection, read from the app at sign-in.
- **round**: one pass of the sync with one connection: read what changed in its account, take it in, write what the
  plan has.
- **planner's calendar**: a calendar the planner made in a connection's account for one plan calendar, known by its
  id in `sync.json`; a copy of that plan calendar.
- **choice**: the plan calendars a connection receives, each **Two-way** or **One-way**, whether it receives
  plan calendars the choice does not name ("Send new plan calendars here"), and the account calendars it shows in the
  planner (`calendar-sync-from.md`).
- **Two-way**: edits made in either the planner or the account reach the other side, as one app's sync always did.
- **One-way**: the plan's version is written to the account and edits made there are written back over.
- **problem**: what stopped the last round, kept in the connection's status as `error`.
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
- **SYNC-every-connection** (holds) A plan calendar renamed or deleted in the planner is renamed or deleted in every
  connection that receives it.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a plan calendar renamed or removed in the planner is renamed or removed in every connection that receives it"

## Repeating events in the app

- **SYNC-series-whole** (holds) A repeating event is written to an app whole or not at all: a series whose skipped
  days could not be cancelled is deleted again, and a series changed in the plan is written anew before the old one
  is deleted. A failed round leaves no series in the account that the sync does not know, so the next round never
  writes one twice.
  Pin: `packages/plan-data/src/outlook/outlook.test.ts` "a repeat whose skipped days Outlook refused is not left there, so it is never written twice"
- **SYNC-series-one-change** (holds) The repeats of one series are changed one after another (skipped days cancelled,
  moved repeats detached, repeats put back): Outlook refuses a second change to a series while one is under way, with
  412 `ErrorIrresolvableConflict`.
  Pin: `packages/plan-data/src/outlook/outlook.test.ts` "a repeat that skips several days is written in one round, each of those days cancelled"
  Pin: `packages/plan-data/src/outlook/outlook.test.ts` "two repeats of one series moved in Outlook become two events of their own in one round"
- **SYNC-whole-day-length** (holds) A whole-day event resized in the app takes the new length in the plan; a deadline
  moved there keeps none.
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "a whole-day event resized in the app takes the new length; a deadline moved there stays a deadline"
- **SYNC-repeat-resized** (holds) One repeat made longer or shorter in the app becomes an event of its own in the plan,
  its start kept or not.
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "a title edited in the app renames the session; a cleared one is written back; deletions are read"
- **SYNC-whole-day-repeat** (holds) One day of a whole-day series moved in the app becomes an event of its own in the
  plan, and one put back in the app stays a whole day.
  Pin: `packages/plan-data/src/google/google.test.ts` "a day of a whole-day series moved in Google moves in the plan; one put back there stays a whole day"
- **SYNC-repeat-stopped** (holds) A series that stops repeating in the plan stops in the app too: the event there loses
  its rule.
  Pin: `packages/plan-data/src/google/google.test.ts` "a day of a whole-day series moved in Google moves in the plan; one put back there stays a whole day"

## Connections

- **SYNC-first-connection** (holds) The state kept for an app before connections existed loads as that app's first
  connection, which keeps receiving every plan calendar Two-way and new plan calendars too, until its choice is saved.
  Pin: `packages/plan-data/src/fs/calendar-accounts.test.ts` "today's files load as the connection `outlook`, which keeps syncing everything and learns its address"
  Pin: `packages/plan-domain/src/sync/choices.test.ts` "a part written before choices sends everything Two-way, and a new connection waits for its choice"
  Why: nothing changes for the owner until they change it (the connections design, rule 9).
- **SYNC-one-account** (holds) Signing in an account that is already a connection of the app signs that connection
  in again, matched by its account address; any other account becomes a connection of its own.
  Pin: `packages/plan-data/src/fs/calendar-accounts.test.ts` "a second account of one app is a connection of its own; the same account signed in again is the same one"
  Pin: `packages/plan-data/src/fs/calendar-accounts.test.ts` "a sign-in started for a connection comes back to it, unless another known account signs in there"
- **SYNC-account-address** (holds) A connection's account address is the owner of the default calendar for Outlook
  and the `email` of the sign-in for Google; until it is known, the connection is named by its app alone.
  Pin: `packages/plan-data/src/outlook/outlook.test.ts` "connecting asks Microsoft for the calendars and a refresh token, and keeps the one it hands out"
  Pin: `packages/plan-data/src/google/google.test.ts` "connecting keeps a refresh token that only the owner can read"
- **SYNC-choice-first** (holds) A connection signed in for the first time writes nothing to its account, a save of
  the plan included, until its choice is saved.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a new connection creates nothing until its choice is saved, a save of the plan included"
- **SYNC-own-round** (holds) Each connection has its own round, sync state and problem, and a connection's choice,
  problem or disconnect never changes what another connection of the same app does.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "saving the choice sends only the ticked calendars, and two connections of one app sync on their own"
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "disconnecting one connection leaves the other syncing, and its choice waits for it"
- **SYNC-hub** (holds) An edit taken in from one connection reaches every other connection that receives its
  calendar, through the plan.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "an edit taken in from one connection reaches the other through the plan"
- **SYNC-step-names-connection** (holds) An edit taken in from a connection is a step of the plan's history that
  names that connection.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "an edit taken in from a connection names that connection in the history"
- **SYNC-disconnect-keeps** (holds) A disconnected connection keeps its account address and its choice, and signing
  the same account in again brings both back.
  Pin: `packages/plan-data/src/fs/calendar-accounts.test.ts` "disconnecting keeps the connection and its address, and signing that account in brings it back"
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "disconnecting one connection leaves the other syncing, and its choice waits for it"
- **SYNC-unknown-connection** (holds) A call that names a connection the host does not know answers not found.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a connection the host does not know is not found"
  Pin: `packages/plan-service/src/parse.test.ts` "reads a connection by its id"
- **SYNC-host** (holds) Connections belong to the host, as one account per app did, and every port that reads a
  connection's account takes the owner as well.
  Pin: `packages/plan-service/src/ports/calendar.ts` "readonly token: (owner: UserId, connection: string, renew: boolean) => Promise<string>"
  Why: the sign-in design of 2026-11-27, phase 3, can then key connections by person without another reshape.

## What a connection receives

- **SYNC-choice** (holds) A connection receives each plan calendar its choice ticks, Two-way or One-way; a plan
  calendar its choice does not name is received Two-way when "Send new plan calendars here" is on, and not at all
  when it is off.
  Pin: `packages/plan-domain/src/sync/choices.test.ts` "a calendar never chosen follows Send new plan calendars"
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "a new plan calendar is made only where new calendars are sent"
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "new plan calendars go only where new calendars are sent"
- **SYNC-choice-whole** (holds) A saved choice names every plan calendar there is, so "Send new plan calendars here"
  decides only for the plan calendars made after it.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ChoosingCalendars: Story"
- **SYNC-choice-no-step** (holds) Saving a choice is no `PlanChange` and no step of the plan's history.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "choices are no step of the plan’s history"
- **SYNC-unticked** (holds) A plan calendar unticked in a connection has its planner's calendar deleted from that
  connection's account at the next round, and from no other.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "unticking a calendar deletes its copy in that connection only"
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "an unticked calendar is dropped and its events are neither written nor removed one by one"
- **SYNC-moved-out** (holds) An event moved in the plan from a calendar a connection receives to one it does not is
  deleted from that connection's account at the next round; while an edit made to it there waits for an answer it stays.
  Pin: `packages/plan-domain/src/sync/calendar-sync.test.ts` "an event moved into a calendar that is not sent leaves the app, unless its edit there waits for an answer"
  Why: the owner's own Outlook, 26 Dec 2026: an entry moved to «Личное», which is unticked, stayed in the course's
  calendar there.
- **SYNC-one-way** (holds) In a One-way planner's calendar, an event of the planner's edited or deleted in the
  account is written back as the plan has it, nothing is taken into the plan or held for review, and an event the
  planner did not make is left as it is.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a One-way copy gets the plan back, and nothing reaches the plan or Review; a colleague’s event stays"
  Pin: `packages/plan-domain/src/sync/choices.test.ts` "only the proposals of One-way calendars are set aside"
  Why: the copy never drifts from the plan, and a colleague's event in a shared calendar is theirs (the owner,
  2026-12-10).
- **SYNC-one-way-switch** (holds) Switching a plan calendar from Two-way to One-way writes its edits that wait for
  review back as the plan has them and takes them out of review.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "switching a calendar to One-way puts its waiting edits back"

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
- **SYNC-sign-in-started** (holds) A sign-in callback whose `state` matches no sign-in the planner started, or one
  started more than 10 minutes before, ends `failed` and keeps none of its words.
  Pin: `packages/plan-service/src/services/calendar-sync/service.test.ts` "a sign-in callback for a sign-in never started keeps none of its words"
  Why: anyone can open the callback with words of their own; the planner shows only an app's answer to its own sign-in.
- **SYNC-sign-in-link** (holds) The callback sends the page to the dialog of the connection it signed in, and a
  failed sign-in of a new account to the dialog of the app's first connection; the page drops a `link=` that is not a
  connection id.
  Pin: `modules/planner/src/pages/planner/model/search.test.ts` "a sign-in comes back to a connection, the first of an app or another"
- **SYNC-sign-in-address** (holds) The address the callback sends the page to carries only a sign-in end from a closed
  list, and the page drops any other value.
  Pin: `modules/planner/src/pages/planner/model/search.test.ts` "a sign-in comes back with a code the planner knows, never with words of the link"
  Why: words read from a link would be anyone's.

## What the planner says

- **SYNC-explained** (holds) Each problem and sign-in end the server gives has a note of its own in the connection's
  dialog that says what to do: `name-taken` names the calendar, and `failed` shows the app's words when the status has them.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const NameTaken: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const OutlookOneDirectory: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const OutlookSecretId: Story"
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const SignInFailedWithReason: Story"
- **SYNC-what-is-safe** (holds) A signed-in connection's dialog lists what deleting and disconnecting do, as SYNC-own-calendars,
  SYNC-remade, SYNC-event-deleted, SYNC-disconnect and SYNC-dropped say.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "await userEvent.click(body.getByText(m.sync_safe_title()))"
- **SYNC-connections-listed** (holds) The Integrations dialog has one row per connection, named by its app and
  account address, says which connection waits for its choice, and offers another account of each app that has one
  connected.
  Pin: `modules/planner/src/features/calendar-sync/ui/IntegrationsDialog.stories.tsx` "export const SeveralAccounts: Story"
- **SYNC-choice-step** (holds) A connection's dialog opens on its choice while the choice was never saved, with every
  plan calendar ticked Two-way and no Sync now.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const ChoosingCalendars: Story"
- **SYNC-untick-asks** (holds) Saving a choice that stops a plan calendar the connection receives first names the
  planner's calendars it deletes from that account, and Back keeps them; a first choice asks nothing.
  Pin: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.stories.tsx` "export const UntickAsksFirst: Story"
- **SYNC-two-ways** (holds) The Integrations dialog says under each heading what its integrations do: two-way sync
  keeps a copy of each calendar in the app and follows edits on either side; one way writes nothing to the person's
  calendars and changes nothing in the plan.
  Pin: `modules/planner/src/features/calendar-sync/ui/IntegrationsDialog.stories.tsx` "await expect(body.getByText(m.integrations_sync_hint())).toBeVisible()"
