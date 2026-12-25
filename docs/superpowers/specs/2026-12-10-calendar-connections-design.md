# Calendar connections: several accounts, chosen calendars, both directions

Status: approved; phase 1 built on `develop` (rules in `docs/specs/calendar-sync.md`), phase 2 built on `v2` by ruling 23
of 2026-12-14 (`2026-12-14-v2-connections-from-design.md`, rules in `docs/specs/calendar-sync-from.md`). Size: a
project, built in two phases. Follows
[2026-12-10-integration-errors-design.md](2026-12-10-integration-errors-design.md), whose messages and explanations
it keeps.

## Intent

Today the planner holds one account per calendar app and copies every plan calendar into it, both ways. The owner,
2026-12-10:

- "support several possible connections to the different Outlook calendars/apps, currently I see the only one
  connection"
- "control which calendars are available in syncing on the Outlook side (select several calendars that I would like
  to share only)"
- One way in both directions: "share events TO outlook/google and sync them" and "share events FROM outlook/google
  and sync them so Planner able to see all updates from provider (for selected calendars if possible)"

Asked whether one-way TO is the same as two-way, the owner kept both, as sketched on 2026-12-10. The same morning's
research ([external-calendars-research.md](../../external-calendars-research.md)) asked for outside calendars shown
read-only in the planner; FROM is that ask, reached through a connection.

What success looks like: the owner connects a work and a personal Microsoft account (and Google, when wanted), picks
per account which plan calendars it receives and whether edits there come back, picks which of the account's own
calendars show in the planner, and can tell from the screens alone what each choice does and what is safe.

## Words

The screens and this document use these words and no others.

- **Connection**: one signed-in account of one calendar app ("Outlook · work account"). An app can have several.
- **Plan calendar**: a calendar of the plan («Practical Python», «Личное»). The plan is where it lives.
- **Copy**: the calendar the planner makes in a connection's account for one plan calendar, with its events.
- **Account calendar**: a calendar the account has of its own, not made by the planner ("Calendar", "Birthdays").
- **Two-way**: a plan calendar's copy whose edits come back into the plan (today's behaviour).
- **One-way to the app** (shown as "One-way →"): a copy the planner keeps equal to the plan; edits made in it are
  undone.
- **From the app** (shown as "Shown in the planner"): an account calendar whose events the planner shows read-only.

## Use cases

Each names the person's situation, what they do, and what they see. UI sketches are in the next section.

1. **A second account.** The owner has Outlook connected with a personal account and adds the work one. Integrations
   → Add a connection → Outlook. The app registration is already saved, so it goes straight to Microsoft's sign-in,
   where the owner picks the work account. Back in the planner, the new connection opens on its calendar choice
   (5). Both connections now sync on their own.
2. **Only some calendars to an account.** The work account should receive the study calendars but not «Личное».
   In that connection, «Личное» is unticked. The personal account keeps receiving everything.
3. **A copy that must not change the plan.** «AI Journey» is shared from the work Outlook with colleagues who can
   edit it, and a stray drag there must not move a session. The owner sets it to One-way →. A session dragged in
   Outlook goes back to its plan time at the next sync, and the plan never sees the drag. A meeting a colleague adds
   to that calendar stays there untouched: the planner keeps only its own events equal to the plan.
4. **Editing in Outlook, two-way.** The owner drags a «Practical Python» session in Outlook. At the next sync it
   moves in the plan, a toast says "From Outlook · work account: …", and Undo takes it back. Every other connection
   that receives «Practical Python» is updated from the plan.
5. **Choosing right after connecting.** The calendar choice of a new connection lists the plan calendars (all ticked,
   Two-way) and the account calendars (none ticked). The owner adjusts and presses Save; the first sync starts then,
   not before, so nothing is created in the account that the owner did not choose.
6. **Work meetings in the planner.** In the work connection, under From Outlook, the owner ticks "Calendar". Its
   meetings appear in week, day and month as read-only blocks in that calendar's colour, under "Other calendars" in
   the calendar list, and keep study sessions away from their times. Cancelling a meeting in Outlook removes it from
   the planner within minutes.
7. **Stopping a calendar.** The owner unticks «Testable Quizzy» in the personal connection. A confirmation says its
   copy in that account will be deleted and the plan keeps everything. After the next sync the copy is gone from
   that account only.
8. **Disconnecting one account.** The work connection is disconnected. Its copies stay in the work Outlook, its
   account calendars leave the planner, and the personal connection carries on. Connecting the same account again
   restores the same choices and picks the copies up.
9. **One plan calendar in two accounts.** «Practical Python» goes two-way to both accounts. An edit in the personal
   account comes into the plan and is written to the work account at its next sync. If both accounts edited the same
   session before either was read, the second waits in Review, as an edit made in the planner meanwhile does today.
10. **A taken name** (from the errors design). Creating a copy in one account meets a calendar of the same name there:
    that connection stops with the message naming it; other connections are not affected.
11. **Google needs more access for From.** The owner ticks a Google account calendar under From Google. The
    connection says it can read only the calendars the planner made and offers "Allow reading your calendars", which
    signs in again with the wider access. Until then the tick is not kept.
12. **A work account that needs an administrator.** Microsoft shows "Need admin approval" and the owner returns
    without it. The planner says the organisation must approve the app first and that a personal account works
    without that (part 1's messages).

## The screens

### Integrations

The one place to see every connection. Rows are connections, not apps; an app without one keeps a "Set up" row.

```
Calendar integrations
───────────────────────────────────────────────────────────
TWO-WAY SYNC
The plan lives here; each connected account gets its own copy of the
calendars you choose. Edit in either place, the other follows.
  ⟳ Outlook · work account        3 calendars · In step 12:10   Open ›
  ⟳ Outlook · personal account    7 calendars · In step 12:08   Open ›
  ⟳ Google                        Not connected                 Set up ›
  + Add a connection

ONE WAY
Nothing here writes to your calendars or changes the plan.
  ▦ My calendar behind the plan   busy time from an iCal address
  ⤓ Export to calendar            planner → .ics files, a snapshot
```

A row's detail adds "· 1 shown in the planner" when the connection lends account calendars. "Add a connection" asks
which app, then goes to its setup (no registration saved yet) or straight to sign-in.

### A connection

```
Outlook · work account                                   ✕
someone@work.example · connected 10 Dec · in step 12:10
───────────────────────────────────────────────────────────
TO OUTLOOK                     plan calendars this account receives
  ☑ Practical Python                         ⇄ Two-way      ▾
  ☑ AI Journey                               → One-way      ▾
  ☑ Hugging Face: LLM Course                 ⇄ Two-way      ▾
  ☐ Личное
  ☑ Send new plan calendars here
FROM OUTLOOK                   shown in the planner, read-only
  ☑ Calendar
  ☐ Birthdays
  ☐ Holidays in Belarus
───────────────────────────────────────────────────────────
ⓘ What is safe   (the table from the errors design, folded)
[Sync now]                          [Disconnect]   [Save]
```

- The direction menu has two entries: "⇄ Two-way: edits in Outlook come into the plan" and "→ One-way: Outlook shows
  the plan; edits there are undone".
- Changes apply on Save, then a sync runs. Unticking a TO calendar asks first: "Its copy in Outlook · work account
  will be deleted. The plan keeps everything."
- The FROM list shows the account's own calendars and leaves out every copy the planner made. Calendars other people
  shared with the account are not offered: reading them takes `Calendars.Read.Shared`, which a work organisation
  would have to approve again.
- The account address names the connection and is known at sign-in. Outlook: the owner of the default calendar, which
  `Calendars.ReadWrite` already reads. Google: the `email` of the sign-in, for which Google's sign-in asks `openid
  email` beside its calendar scope; both are non-sensitive, so Google's review is not involved, and its setup step
  lists them.

### The planner

- Account calendars ticked under From draw in week, day and month as read-only blocks in their own colour, with a
  card that names the connection ("From Outlook · work account") and opens nothing else. They are not draggable and
  not selectable for actions.
- The calendar list gets an "Other calendars" group, one row per shown account calendar, with show/hide as plan
  calendars have. Hiding one hides it from the grids and keeps it blocking, as hiding a plan calendar does.
- Review lists edits from every connection, each labelled with its connection.

## Rules

Each becomes a rule with an ID in a spec under `docs/specs/` (the rule-specs skill), pinned to a test.

1. **The plan is the hub.** Every plan calendar lives in the plan; a connection holds copies. An edit taken from one
   connection reaches every other connection through the plan.
2. **From never feeds the plan.** An account calendar's events are shown and block study time; they are never
   written into the plan (except by the owner's own "Keep as time away" on a day, as busy time can be today), never
   sent to another connection, and never counted toward the week's study hours. They block placement wherever it runs,
   the MCP server's re-balancing included, as the busy layer does today; the AI chat and the MCP tools never get their
   titles. They are kept on disk beside the sync state, so the MCP process and a restarted server have them, and they
   are not shown where the plan is read-only.
3. **No echo.** A copy made by the planner never appears as an account calendar to show, in any connection.
4. **One account, one connection.** Connecting an account that is already connected signs it in again instead of
   adding a second connection.
5. **Choices are not plan edits.** What a connection receives and shows is kept on the server with the connection:
   it is not a `PlanChange`, not a step of Undo, and survives Disconnect.
6. **Two-way** is today's sync, per connection.
7. **One-way →.** An edit made in the app to one of the planner's events in a copy is written back to the plan's
   version at the next sync; one of its events deleted there is written again; a deleted copy is made again. Events
   the planner did not make are left alone, never changed or deleted. Nothing is taken into the plan and nothing goes
   to Review. Switching a calendar from Two-way to One-way drops its waiting Review items in favour of the plan.
8. **Unticked.** The copy is deleted from that account at the next sync, and only from that account.
9. **New plan calendars** go to each connection whose "Send new plan calendars here" is on, Two-way. Today's single
   connection starts with it on and every plan calendar ticked Two-way, so nothing changes until the owner changes
   it.
10. **A plan calendar deleted or renamed in the planner** is deleted or renamed in every connection that receives it.
11. **From freshness.** Account calendars are read every 10 minutes while the server runs, and on Sync now. A
    calendar that cannot be read keeps its last events and the connection shows the problem.
12. **Disconnect** stops that connection only: copies stay in the account, account calendars leave the planner, and
    the choices are kept for a reconnect of the same account.
13. **Connections belong to the host**, as today's one account per app does. The ports take the owner, as
    `CalendarTokens` already does, so the sign-in design's phase 3
    ([2026-11-27](2026-11-27-parts-interfaces-and-sign-in-design.md): accounts, tokens kept by the sign-in, one app
    registration from the environment) can key connections by person later. This design builds none of phase 3 and
    does not replace it.

## Approaches

The owner described the outcome and left the how; approach 1 is my call.

1. **A connection as the unit (picked).** A connection has an id, its app, its account, its refresh token, its sync
   state and its choices. Each app keeps one app registration, shared by all its connections. Routes, status, the
   sync service and the dialogs take a connection id where they take an app today. Today's Outlook and Google state is
   read as the first connection of each app.
2. **Accounts nested under each app.** Keeps the app as the top key; every rule, route and dialog still needs an
   account id, so the work is the same in a messier shape.
3. **Choices first on one account per app, several accounts later.** Quickest to something usable, but the choices
   would be keyed by app and then moved, doing the groundwork twice.

## Phases

1. **Connections and what each receives.** Several accounts per app; the connection id through ports, services,
   routes, the MCP server's sync calls and the dialogs; the migration of today's state; the account address; TO
   ticks, Two-way / One-way →, "Send new plan calendars here", the choice step after connecting, the confirmation on
   unticking. It may be built in steps, but "Add a connection" appears only together with the choice step, so a new
   account is never sent a calendar the owner did not choose (use case 5), «Личное» into a work mailbox least of all.
2. **From the app.** Account calendar lists from Graph and Google; Google's wider access as a second sign-in; the
   reader on a 10-minute cycle behind a port with a contract suite, its events kept on disk; the grids, "Other
   calendars", placement blocking (MCP included). This is the research's rank 2 (Outlook) and rank 4 (Google) on the
   5.1 design, without its iCal-address list.

Each phase ships on its own and leaves the planner working.

## Constraints

- Layers as `docs/architecture.md` says: rules in `plan-domain/sync`, use cases in `plan-service` against ports,
  Graph and Google calls in `plan-data`, the planner fed by props. Failures are values.
- The server runs on `localhost`: reading is polling, no webhooks.
- Google's current access is `calendar.app.created`; From needs a read scope over the account's calendars, asked
  only when From is first used for that connection.
- A work Microsoft account may need an administrator's approval for `Calendars.ReadWrite`; the planner explains it
  and goes no further.
- `sync.json` and `local.json` written before this change are read without loss; only `packages/plan-data/src/fs`
  writes them.
- UI text in ru, en and es; the guide is kept in step through the guide-coverage skill.

## Decided by the owner

- Several connections per app (2026-12-10).
- Choosing which plan calendars each connection receives (2026-12-10).
- Both one-way directions, and One-way → kept as a choice beside Two-way (2026-12-10).
- A taken name stops the sync with the name (option A, 2026-12-10).

## My calls, for the owner to check

- Unticking deletes the copy from that account, after a confirmation.
- A new connection's first sync waits for the calendar choice (use case 5).
- "Send new plan calendars here", on for today's connection.
- One-way → undoes edits made in the app rather than ignoring them, so the copy never drifts.
- From events: week, day and month; read every 10 minutes; they block placement (MCP re-balancing included) and never
  count toward the budget; the AI chat and MCP tools never get their titles; not shown where the plan is read-only
  (the research's open questions 7–10, answered with its proposals).
- The account's address names a connection; there is no nickname field. Google's sign-in asks `openid email` to know
  it.
- One-way → never touches events the planner did not make, even in a calendar colleagues share.
- From lists the account's own calendars only; calendars shared with it by others wait for a later, separate consent.
- Adding a connection waits for the choice step, so the first phase ships connections and choices together.
- Connections belong to the host; the 2026-11-27 sign-in design's phase 3 stays as planned, unbuilt.

## Left to the builder

- Where each connection's choices are stored, within the files `plan-data/fs` owns, and the shape of the migration.
- How the connection id appears in routes (`/api/connections/:id/...` or similar) and in the OAuth `state`.
- The read cycle's home (the server process, alongside today's sync rounds) and how the grids receive From events.
- Exact wording in ru, en and es within the meanings above.

## Rulings while building phase 1 (2026-12-10)

The builder's calls inside what the owner approved, each with what it costs if it is wrong.

- **The first connection keeps the app's name as its id** (`google`, `outlook`); the next ones are the name and eight
  hex characters (`outlook-3f9a0c1b`). Today's `sync.json` and history steps need no rewrite. If wrong: the id does not
  say which account it is, and renaming ids later means rewriting `sync.json` keys and history sources.
- **Choices live in the connection's part of `sync.json`** (`choices`). A part without them reads as Two-way for
  everything plus new calendars when it ever synced (a last round or calendars), and as a new connection waiting for
  its choice when it never did, so sign-in writes nothing and the MCP process never races the server. If wrong: a
  connection signed in before this change that never finished a round, or a plan id seen for the first time, asks for
  its choice once.
- **`local.json` keeps `connections: {<id>: {provider, account, refreshToken, connectedAt}}`**; the app's client and
  its pending sign-in stay under the app. Today's `<app>.refreshToken` reads as the connection `<app>` and moves on the
  next write. If wrong: a build from before this change, run on the moved file, sees the app as not connected.
- **Matching a sign-in to a connection:** the same address (any case) is that connection; otherwise the connection the
  sign-in was started for, when either address is unknown; otherwise a new connection. Addresses not known yet are
  learnt before matching (Outlook asks Graph with the stored token). If wrong: a Google connection from before this
  change has no address (its token was granted without `openid email`) until it is signed in again from its own
  dialog; adding that same Google account from "Add another account" meanwhile makes a second connection, which waits
  for its choice and would write a second set of copies if saved.
- **An address that cannot be read never fails a sign-in;** the connection is named by its app alone. If wrong: rule 4
  cannot match it, as above.
- **"Add another {app} account"** is a row under the connections for each app that has one connected, and goes straight
  to the app's sign-in; an app with none is set up from its own row. No app picker. If wrong: one more click to find
  where to add an account of an app with none.
- **A failed sign-in of a new account comes back to the app's first connection's dialog** (`link=<app>`), which now
  shows a sign-in end even when it is connected. The app's own words are kept per app, not per connection, since a
  failed new account has no connection. If wrong: one account's dialog shows another account's failed sign-in until a
  sign-in goes through.
- **The callback keeps the app's words only for a sign-in the planner started,** matched by `state` and at most 10
  minutes old. If wrong: a sign-in left open longer than 10 minutes ends `failed` with no words; signing in again works.
- **The OAuth callback address stays `/api/<app>/callback`**; the connection travels in the pending sign-in kept on the
  server, found by `state`. App registrations need no change. If wrong: nothing visible.
- **Google's setup step lists `openid email`** beside the calendar scope. If wrong: a client that refuses them makes
  the sign-in fail with Google's words, shown in the dialog.
- **A saved choice names every plan calendar,** so "Send new plan calendars here" decides only for calendars made
  after the save. If wrong: none; the toggle reads as its words say.
- **An unticked calendar's edits made in the account before the round are still taken in by that round,** then its
  copy is deleted. If wrong: an edit made there just before unticking reaches the plan.
- **A disconnected connection stays listed,** named by its address, with Connect; phase 1 has no Forget. If wrong: the
  list keeps accounts no longer used.
- **History and the "taken from" notice name the connection's account;** the history dialog's icon names the app only,
  and steps recorded before this change name the app (the same id as its first connection). If wrong: in the history
  dialog two accounts of one app look alike.
- **Integrations marks a connection that waits for its choice** like one with edits waiting, so the `⋮` menu shows it
  needs the owner. If wrong: one more dot to clear.
