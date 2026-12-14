# Calendar sync rules: from the app

Reviewed: 2026-12-14 at f78898f. Prefix: SYNC. Why and how: the guide's `calendar-sync` chapter and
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

- **SYNC-from-own** (planned) A connection's From list offers its account calendars, the default one first, and
  leaves out calendars others shared with the account.
  Open: the design's Goals 1
- **SYNC-from-no-echo** (planned) A planner's calendar the connection's sync knows is never offered under From, in any
  state of the choice.
  Open: the design's Goals 1
- **SYNC-from-google-read** (planned) A Google connection without reading access lists nothing under From and offers
  "Allow reading your calendars", a sign-in that asks for `calendar.calendarlist.readonly` and
  `calendar.events.readonly`; a connection with reading access asks for them again on every later sign-in.
  Open: the design's Goals 2
- **SYNC-from-no-read** (planned) A sign-in for reading that comes back without reading access ends `no-read`, and the
  connection keeps receiving the plan as before.
  Open: the design's Goals 2
- **SYNC-from-tick-reads** (planned) A saved choice keeps no shown calendar for a connection without reading access.
  Open: the design's Goals 2

## Reading

- **SYNC-from-cycle** (planned) The web server reads every signed-in connection with reading access every 10 minutes,
  skipping one read less than five minutes before; Sync now and the page's own loop read too, unless the last read is
  less than a minute old; saving the choice reads at once.
  Open: the design's Goals 3
- **SYNC-from-kept** (planned) What a read found is kept in `account-calendars.json` beside `sync.json`, one part per
  connection, and the MCP server and a restarted web server use it as it is.
  Open: the design's Goals 3
- **SYNC-from-failed-keeps** (planned) A shown calendar that cannot be read keeps the events of its last read, and the
  connection's status names the problem and the calendars that failed.
  Open: the design's Goals 7
- **SYNC-from-choice** (planned) The shown calendars are part of the connection's choice: saving them is no
  `PlanChange` and no step of the plan's history, and Disconnect keeps them for a reconnect.
  Open: the design's Goals 1

## In the planner

- **SYNC-from-shown** (planned) The week, day and month views draw the events of other calendars that touch the
  stretch on screen, read-only, in their calendar's colour; they cannot be dragged, resized, picked or created over.
  Open: the design's Goals 4
- **SYNC-from-card** (planned) An other calendar's event opens a read-only card that names its calendar and its
  connection.
  Open: the design's Goals 4
- **SYNC-from-hidden-blocks** (planned) The calendar row lists each other calendar under "Other calendars"; hiding one
  leaves it out of the grids and keeps it in placement.
  Open: the design's Goals 4
- **SYNC-from-read-only** (planned) Where the plan is read-only, no other calendar is shown.
  Open: the design's Goals 4
- **SYNC-from-disconnect** (planned) A connection that is signed out shows no other calendar and blocks no time.
  Open: the design's Goals 4

## Placement, the budget and agents

- **SYNC-from-blocks** (planned) A busy event of a shown calendar blocks re-balance (the dialog's and the MCP tool's),
  the free slot, the unfinished row and the overlap warning, and a busy whole day of one is a blocked day.
  Open: the design's Goals 5
- **SYNC-from-free** (planned) An event its app marks free is shown and blocks nothing; a cancelled one is not shown.
  Open: the design's Goals 5
- **SYNC-from-no-budget** (planned) Events of shown calendars never count toward a week's study hours or its budget.
  Open: the design's Goals 5
- **SYNC-from-never-plan** (planned) A read changes neither the plan nor its history, and writes nothing to any
  account.
  Open: the design's Goals 5
- **SYNC-from-no-titles** (planned) The blocks the server hands placement for shown calendars carry no title, and no
  MCP tool's answer holds one.
  Open: the design's Goals 6

## What the planner says

- **SYNC-from-explained** (planned) The From section says what showing a calendar does, and each read problem
  (`offline`, a calendar gone, `scope`, any other) and the sign-in end `no-read` has a note of its own that says what
  to do.
  Open: the design's Goals 7
