# Untold

Stories the guide has not told yet. An item leaves this list in the change that lands its chapter, and the chapter's id
then goes into its row of [coverage.md](coverage.md).

- An item is one line, `- **<title>** (area: <Area of the map>)`, then what it would quote and show. The script reads
  that first line.
- Ranked items are in the order to write them. The design that set this order, and the chapters' subjects, is
  `docs/superpowers/specs/2026-12-06-guide-extension-design.md`.
- A new item goes under "Not ranked yet" with its source, and is ranked when someone plans to write it.

## Ranked

- **Plans in a database** (area: Database store)
  Blocked: the migration has no design and no code yet. Written in the change that lands the store.
  Visual: a topology of the ports with two stores behind them.
- **An API in Python** (area: API in Python)
  Blocked the same way. What FastAPI may own is decided in the migration's design.
  Visual: a topology of what runs where; a sequence of one request.
- **Database, API and planner together** (area: Container and environment)
  Blocked the same way.
  Visual: a topology of the compose file; a terminal.

## Not ranked yet

Features built after the guide's pinned commit that no chapter tells.

- **The owner's courses leave the domain** (area: The owner's courses)
  Source: commit `169291a`. Chapter 25's map shows `plan-content` from that chapter on, but no chapter tells the move.
- **A posed Settings picture** (area: Mac app)
  Source: `apps/apple/Mac/Debug/Snapshots.swift`. `settings.png` shows live connection figures and a clock warning,
  so two runs differ and `apps/apple/scripts/shots.mjs` leaves it out. The snapshot mode needs a posed Settings view
  before chapter 30 can show it.
- **The stopwatch and the Mac app since their chapters** (area: Mac app)
  Chapters 28 to 30 tell them as of 7 Dec. Since then: a planner opened while a timer listens starts the stopwatch
  (`FocusService.arrive`, the stream's `?as=timer`, 17 Dec 2026); a field added on both sides of the protocol
  (`982e527`); the reminder mark (`eec879a`, `210ee42`, `fa9638f`, `5da557a`); its Later, the stopwatch's `postpone`
  command that moves a session in the plan (`382938b`); Shift later, the same press with `push`, and the mark for any
  event with a reminder (`ed7960e`, `bc076a0`, `1e3ba93`, `8d541f3`); the short card and the full one, whose head
  stays over the mark, and controls lit by a pointer the controller hands in (`7b43070`, `9fe5b79`); v2's W4: the note
  panel's link line, which reads the front browser tab through Apple Events after asking macOS without prompting, and
  falls back to the clipboard without a paste alert (`4825297`, `93b71924`, `3730a1fe`), off the main actor with a
  deadline and the app in front at launch known (`960eac02`, `2f121fb8`), the timed row's time as the timer's
  (`50ecc92`), and staying awake on mains power with an IOKit assertion (`d428c835`).
  Visual: pictures of the mark's looks, the note panel's link line and Settings.
- **A meeting on a session, healed in one tap** (area: Planning rules)
  Source: `docs/specs/conflicts.md`; `detectConflicts` and `conflictSlots` in `plan-domain/src/insights/conflicts.ts`,
  `ConflictService` and the `ConflictStore` port (`conflicts.json`), the notices' question, and the push with its one-time
  Accept in `apps/web/public/sw.js` (24 Dec 2026).
  Visual: a sequence from an account read through the tick's find and the push to Accept and its one history step.

- **Routines, counted or not** (area: Planning rules)
  Source: `docs/specs/routines.md`; kind `routine` and `counts` on an event, `countsToBudget` and `weeklyHours` as the one
  place planned hours are summed (chapters 1 to 24 still say the gym and every repeat never count), `routinesWeek` and
  `markRoutine`, the update protocol's `routine` example (24 Dec 2026).
  Visual: a sequence of one routine from the add form through `event.add` to the week's hours and a detach that marks one
  occurrence done.

- **Capacity that varies** (area: Planning rules)
  Source: `docs/specs/capacity.md`; a `week.capacity` change stored as `weekCapacity` in the edits beside the budget,
  read through the one `weekBudget`; `placeOnward` and `fitWeeks` that hold a lowered week; a light day on Today;
  the offer after sick leave (24 Dec 2026).
  Visual: a sequence of a lowered week from the preview through `applyChange` to a re-balance that stops at it.

- **A reminder with the app closed** (area: The phone)
  Source: `docs/specs/phone.md` (PH-push-keys to PH-push-worker), `docs/phone.md`; the `PushStore` and `PushSender` ports with contract suites,
  `reminderAt` shared by the tab and the server, the server's thirty-second tick, `web-push` over VAPID and the one
  worker `apps/web/public/sw.js` (24 Dec 2026).
  Visual: a sequence of a due session from the clock through the use case and the push service to the worker.

- **An honest finish forecast** (area: Planning rules)
  Source: `docs/specs/forecast.md`; `finishOdds` in `packages/plan-domain/src/insights/odds.ts` reads the seeded futures
  of `forecast.ts` (`simulatedFinishes`) against each deadline, names the cheapest of three levers (more hours a week,
  a later date, another course aside), and the `ForecastService` and MCP `get_forecast` expose it (24 Dec 2026).
  Visual: a sequence of one course from the logged weeks through the futures and the levers to the card's line.

- **A what-if before anything is kept** (area: Planning rules)
  Source: `docs/specs/what-if.md`; `whatIfScenario` and `whatIfReport` in `packages/plan-domain/src/insights/what-if.ts`
  turn levers into the changes the plan already has and read each course's finish and chance twice, `WhatIfService`
  (`explore` stores nothing, `keep` stores over a revision, folds the run into one step and names it), and the panel on
  Courses (24 Dec 2026).
  Visual: a sequence of two levers from the panel through `explore` and the placers to Keep and its folded step.

- **A backup that fails whole** (area: Service layer)
  Source: `docs/specs/backup.md`; a `BackupStore` port with a contract suite, an fs adapter that stages and rolls back,
  and the round-trip test in `packages/plan-data/src/fs/backup.test.ts` (24 Dec 2026).

- **A course filled in from its web page** (area: Course intake)
  Source: `docs/superpowers/specs/2026-12-14-v2-intake-design.md`, `docs/specs/intake.md`; v2's W12, branch
  `feat/v2-intake`, commits `60c2226`, `a6c01ad`, `3de0e0b`, `b03d22d`, `5983182`, `7f63a05`, `8c52f04`. A port to
  the open web (`CoursePages`) whose adapter refuses private addresses when the socket connects; robots and a list of
  sites whose terms were read before any page; readers as pure step functions over recorded pages; short lessons
  packed into hours and lengths at the learned pace, marked `paced` so the forecast does not count it twice; an MCP
  tool that only reads; a syllabus pasted as text read by a pure reader with no model, offered where a site is refused, and a photo or a PDF handed to the person's own chat (24 Dec 2026, IN-paste-reader and IN-paste-chat). Visual: a sequence of one press through the use case, robots and the fetcher; the stories of
  `Planner/Features/NewCourseDialog`.
- **A window over the planner** (area: Desktop window)
  Source: `docs/superpowers/specs/2026-12-07-desktop-app-design.md`, `docs/specs/planner-window.md`; commits `ac7564a`, `fa903c6`, `f01b32a`, `eb43bc4`, `26bd009`. A Tauri shell with the server's address built in, its own page while the server does not answer, a link scheme that carries no address, and the menu-bar app choosing the window or the browser. Belongs after chapter 30, `mac-app`. Visual: a topology of one server and three clients with the two link schemes; the stories of `Desktop window/Own page`.
- **A thread through a topic, and a forecast that keeps a small overrun on its day** (area: Planner)
  Source: `docs/reschedule-research.md`; commits `054c4f4`, `ad9538c`, `f17e1fc`. The chapter on the pace forecast still describes the overflow going to the weekly budget.
- **Time off** (area: Planner)
  Source: `docs/superpowers/specs/2026-11-29-time-off-design.md`. Since 6 Dec the days are a list beside the calendars with three changes in the update protocol (`day.save`, `day.remove`, `events.slide`): commits `e6f7c17`, `95eb8ae`, `39e6b00`. A week with days off holds less of the budget (`35d75ec`); the chapters on the budget describe one number for every week. Busy time away never counts as study (`7ccda90`): one rule, `isStudy`, behind `isSession`, `weeklyHours` and `countsToBudget`, and `kind: 'personal'` in `event.add` and `event.patch`; the chapters describe `weeklyHours` and `countsToBudget` as two filters. Since 9 Dec «Личное» is the system calendar of time away (design `docs/superpowers/specs/2026-12-09-time-away-calendar-design.md`, rules `docs/specs/time-away.md`): it is locked (`e63af32`, `e727820`), drawn as a layer in every view (`0e20e90`, `667e36b`), holds the days set apart as events (`63bf6a8`, `511ded1`), has two switches per kind and item (`d9ce5a1`, `23badb3`), goes out busy or free with a category and private properties (`f11bd3a`), comes in from a connected calendar or a file (`715613e`), reaches the Focus snapshot and the Mac strip (`c1bfc5d`), and a course is paused in its own row with `calendar.pause` (`7eb2f40`). v2's W1 (design `docs/superpowers/specs/2026-12-14-v2-time-away-design.md`, branch `feat/v2-time-away`): time away goes out busy and a label free by its kind (`11a4e4c`); 31 Dec is a named working day and 8 Mar 2027 a holiday (`e40d12a`); `day.save` and `event.add` carry `slide` or a re-balance's `moves` in one change (`b4065ba`), and `event.patch`, `event.detach`, `event.following` and `plan.away` too when they newly keep study off a day (`99ab96e`), and the re-balance's `splits` with its moves (branch `feat/v2-final-correctness`, TA-ask-sittings); every place that sets days apart asks, re-balancing from that day first (`c5fec53`, `4e97e83`, `66ee349`, `a720729`, `15180cf`).
- **Re-balancing several courses in one room** (area: Planner)
  Source: `docs/superpowers/specs/2026-12-14-v2-rebalance-design.md`, `docs/rebalancing.md` (Several courses,
  Sittings), `docs/specs/rebalance.md`; commits `1c6153a`, `7291769`, `e366e37`, `c931fc9`, `de6a4bd`. A day's
  sessions take one study window each first; a session no free run before its deadline holds goes in sittings, as a
  last resort, inside the same `events.move`; several courses are one program with a level per course inside each
  aim, a level at its floor bound without a solve, and the dialog's priority list with a card per course. The chapter
  on the Reschedule dialog asks how one calendar is re-balanced and records `events.move` with one `calendar`. Visual:
  the stories `Several Courses In Order` and `A Card Per Course`; the table of levels.
- **A re-plan seen on the calendar before it is kept** (area: Planner, UI kit)
  Source: `docs/superpowers/specs/2026-12-14-v2-edge-design.md`, `docs/specs/change-preview.md` (PV),
  `docs/rebalance-preview-research.md`; commits `d01df7c`, `a5e8326`, `392631c`, `08dd8f9`, `9f32bbb`, `8ae5cc9`,
  `262cf42`, `382ac26`, `1e1f102`. The report gives each week's room (`RebalanceReport.weeks`); `changeWeeks` and
  `weekBindings` say what a change does to each week and what binds it; the preview stands in the side column or a
  phone's sheet, its rows and the grid's pairs light each other, the form waits parked behind it, and a stored
  re-plan lands with the motion tokens of `theme.css`. After review (`d2b26d9`, `7630faf`, `31d7e2e`, `d8c2af0`): Apply
  stores what was shown over the revision it was worked out on, a plan written since answers `stale` (412) and the
  panel offers to work it out again, and the calendar never moves under it. No chapter tells the preview yet; the chapter on the
  Reschedule dialog ends at its Apply. Visual: the stories `A Shown Change Stands Beside The Grid`,
  `A Lit Move Is Joined To Its Ghost` and `UI kit/Motion`; a sequence of Show, a row chosen, Apply landing.
- **A history that reads, tidies and remembers** (area: Planner, Plan rules)
  Source: `docs/superpowers/specs/2026-12-16-history-design.md`, `docs/specs/history.md` (HIS); branch
  `feat/_history`, commits `d617bd18`, `a1fac461`, `56670972`, `90d15ca0`, `6595f99a`, `12337d7f`, `3a77e01b`,
  `6c82df55`, `263ee247`, `6fa7e83c`, `c4eadd78`, and the final review's `e99afe59` to `4d022c1f`. Chapter 14,
  `history`, keeps 100 steps by dropping the oldest into the origin and lists every step flat; now a step records its
  calendar and the slot it left, a named or automatic point outlives the limit while the oldest unkept step folds into
  the next, detours and fidgeting are read from equal snapshots and the changes themselves, a tidy by recipe strikes
  out what goes and keeps the cleared steps for 30 days, undone steps written over stay as roads, the window reads by
  week with a strip that says what a move takes, findings and a line of days, the card offers a session's earlier
  slots, and a move can be seen on the calendar first through the shown-change preview. `travelPlanHistory`, which the
  chapter shows taking a cursor, now takes the revision the window shows too and answers `stale`, storing nothing,
  once the plan moved on, as tidying, naming and folding do. The checkpoint's struck-through undone step still holds
  in the list; while tidying, the strike marks what goes instead, and the line draws an undone step hollow. Visual:
  the stories of `Planner/Features/HistoryDialog` (`Weeks Fold And A Move Says What It Takes`, `Tidy Strikes What
  Goes And Puts It Back`, `The Line Picks A Point`) and `A Move Along The History Is Shown First` of
  `Planner/Page/PlannerPage`.
- **An event's own reminder** (area: Planner)
  Source: `.claude/skills/planner-scheduling/features/event-creation.md`. A `reminder` field on an event, in `event.add`, `event.patch` and the update schema; the chapter on reminders describes one lead for every event, switched on in the ⋮ menu.
- **A course moves whole** (area: Planner)
  Source: `docs/superpowers/plans/2026-12-01-course-moves-whole.md`, `docs/superpowers/plans/2026-12-01-course-start-and-finish.md`.
- **Choosing what leaves the trash** (area: Planner)
  Source: `docs/superpowers/plans/2026-11-29-trash-selection.md`.
- **The timeline's weekly load** (area: Planner)
  Source: `docs/superpowers/plans/2026-12-01-timeline-weekly-load.md`.
- **Notes on a session, apart from the plan** (area: Session notes)
  Source: `docs/superpowers/specs/2026-12-09-session-notes-design.md`, `docs/specs/session-notes.md`; commits
  `d6bc557`, `d9af564`, `dd7e5e9`, `c7fa6a5`, `255fbfe`, `a059840`, `ba710d1`. A second store beside the plan behind
  the `NotesStore` port and its contract suite, revisions instead of history, lines the server places so the Mac app
  and the page add the same way, the fixtures both sides decode, Markdown in the card with a lazily loaded editor, and
  export to Markdown files an Obsidian vault reads. Belongs after chapter 30, `mac-app`. Visual: the stories of
  `Planner/Widgets/SessionNotes` and `Planner/Widgets/NotesDialog`; a sequence of a line from ⌃⌥N to the note.
  Its second part (`docs/superpowers/specs/2026-12-14-v2-notes-design.md`, branch `feat/v2-notes`): versions in a
  file of their own with pure caps the port runs under a lock, the bin as a cleared version, an import that replaces
  only an unchanged note, and an agent's tool that may only add a line.
  Its third part (`docs/specs/session-notes-questions.md`, `docs/specs/session-loop.md` LOOP-recall-review,
  branch `feat/b-features`): a question written in a note returns in the module's own reviews, its mark kept with
  the note and no scheduler of its own, under the ruling that reviews are calendar sessions and never a queue.
  Its fourth part (`docs/specs/session-loop.md` (LOOP-prep-parts) and `docs/specs/session-notes.md` (NOTE-debrief-one), branch
  `feat/forecast-heal-brief`): a prep before a session (`prepFor`: links, goal, the course's last note, at most three
  questions) and one question after it chosen by rule (`debriefFor`), both pure in `plan-domain/src/notes`, shown
  in Focus, Today's card and the session card, and handed to a chat by `get_brief`; the memory of an answered or
  skipped question is the browser's.
- **What I know: a map of topics by how solid they stand** (area: Dashboard)
  Source: `docs/specs/knowledge-map.md`; `knowledgeMap` in `plan-domain/src/notes/knowledge.ts` (a pure function over the
  plan and the notes, six named states and two windows of 14 and 30 days, no score), `NotesService.knowledge`, the MCP
  `get_knowledge`, the `KnowledgeMap` widget on Progress (branch `feat/knowledge-map`, 25 Dec 2026). Tells how a state
  is chosen from what the data can back, and why a topic not revisited is said so rather than forgotten. Visual: the
  stories of `Dashboard/Widgets/KnowledgeMap`.
- **A deadline that is an exam** (area: Planning rules)
  Source: `docs/specs/exam.md`; `calendar.exam`, `examOf`, `aimOf` and `keepRecall` in `plan-domain/src/core`, the post-step
  that places recall sessions beside `keepWeekPlans` (24 Dec 2026, branch `feat/b-features`).
  Visual: a sequence of one deadline made an exam, from the panel's kind select through `calendar.exam` to the margin and the
  three reviews spaced back from the date.
- **Several events picked and moved as one** (area: Planner)
  Source: `docs/multi-select-research.md`, `docs/superpowers/specs/2026-12-09-event-multi-select-design.md`,
  `docs/specs/event-selection.md`; commits `81c9bb7` (one `events.move` for a group), `aaf293a`, `96a6cff`,
  `1a887e1`, `2993ade`, `6cbb88d`. Chapter 8, `direct-manipulation`, tells one event at a time; the selection
  adds modifier clicks and a `Shift` box that live beside drag-to-create, a group drag clamped to the drawn hours,
  a bar that lays over the calendars line without changing its height, and an always-present live region. Visual:
  the stories of `Planner/Page/SelectionBar` and the group stories of `Planner/Widgets/WeekGrid`.
- **One chart across the window** (area: Dashboard)
  Source: `docs/chart-expand-research.md`, `docs/specs/progress.md` (PRG-card-large to PRG-card-every); 26 Dec 2026.
  Chapter `dashboard-module` tells `useWidth` and charts of a fixed height; now `useSize` measures both, one context
  (`CardViewProvider`) makes the same widget large in a dialog, the address names it, and `useStops` gives every chart
  the arrows. Visual: the stories `ACardOpensLarge` of `Dashboard/Page/DashboardPage` and `ReadWithTheArrows` of
  `Dashboard/Widgets/WeeklyLoad`.
- **The hours really spent, by period** (area: Dashboard)
  Source: `docs/progress-rivals-research.md` §1.1 to §1.4, `docs/specs/progress.md` (PRG-spent to PRG-log-file); 26 Dec
  2026. Chapter `dashboard-module` totals planned lengths only; now `spentReport` totals the logged time of a period and
  sets a running one against as many days of the one before. Visual: the stories of `Dashboard/Widgets/SpentHours`.
- **A streak of weeks, a course's finish and the day's close** (area: Dashboard)
  Source: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`, `docs/specs/rewards.md`; commits `8af4b98`
  (`weekStreak` and `weeks` in the focus progress), `9b766f5` (`dayClose`, `courseFinishes`), `03cfa39` (the Progress
  card), `3ecdd03` (the close strip and the run in last week's result), `1a6cb4d` (the finish card and its burst),
  `f5f97c3` (the Mac strip). Chapter `dashboard-module` tells `studyStreak` as days in a row with a missed day in
  red; now the headline is weeks that met half their plan with a spare week in 8, days not done are a neutral hatch,
  and the planner and Focus show a finished course's card from the same domain. Visual: the stories of
  `Dashboard/Widgets/StudyStreak`, `Planner/Features/CourseFinishCard` (`Burst`) and `Planner/Widgets/NowNext`
  (`DayClosed`).
- **Integrations that say what went wrong** (area: Planner)
  Source: `docs/superpowers/specs/2026-12-10-integration-errors-design.md`, `docs/specs/calendar-sync.md`; commits
  `874d38b`, `8ad42b9`, `1844ab0`, `cb4c60d`. Chapter 18, `calendar-sync`, has the callback turn `access_denied` into
  `denied`; now the callback passes everything the sign-in page sent back, `signInFailureOf` in the service decides,
  Microsoft's AADSTS codes get instructions of their own, and the app's words stay on the server instead of the link.
  A calendar name Outlook already has stops a round as `name-taken`. Visual: the stories `NameTaken`,
  `OutlookOneDirectory` and `SignInFailedWithReason` of `Planner/Features/CalendarSyncDialog`.
- **Several calendar connections** (area: Planner)
  Source: `docs/superpowers/specs/2026-12-10-calendar-connections-design.md` (rulings at its end),
  `docs/superpowers/plans/2026-12-10-calendar-connections-phase-1.md`, `docs/specs/calendar-sync.md` (Connections, What
  a connection receives); commits `bf121d1`, `157ad12`, `218d8bd`, `5059466`. Chapter 18, `calendar-sync`, tells one
  account per app keyed by the app's name; now a connection id runs through the ports (`CalendarSignIn.connections`,
  `CalendarTokens.token(owner, connection, renew)`, `SyncStateStore` by connection, `CalendarConnector.accountOf`), the
  first connection keeps the app's name so today's files load unchanged, `local.json` keeps `connections`, each
  connection has a choice (Two-way, One-way, Send new plan calendars here) that is no `PlanChange`, and a history step
  names its connection. Visual: the stories `SeveralAccounts` of `Planner/Features/IntegrationsDialog` and
  `ChoosingCalendars`, `ConnectedWithChoices`, `UntickAsksFirst` of `Planner/Features/CalendarSyncDialog`.
- **The person's own calendars beside the plan** (area: Planner)
  Source: `docs/superpowers/specs/2026-12-14-v2-connections-from-design.md`,
  `docs/superpowers/plans/2026-12-14-v2-connections-from.md`, `docs/specs/calendar-sync-from.md`; commits `54eb1bbd`,
  `6c64e932`, `0fd43401`, `9a0ade1e`, `62644ea6`, `215be8c8`, `51f7c950`, `227bd703`. A new port, `AccountReader`
  (`CalendarConnector.reader`), with a contract suite run by memory, Google and Outlook against their fakes; a new
  store, `account-calendars.json` beside `sync.json`, written only by `plan-data/fs`; Google's second sign-in for the
  read scopes (`no-read` when refused); a 10-minute read on the web server (`apps/web/src/server/reading.ts`) that the
  MCP server, which never reads, relies on; `others.shown` for the owner only, and `otherBlocks`, untitled, for
  re-balance. After review (15 Dec): `SyncStateStore.forgetAccountRead` on sign-out, the file owner-only and ignored,
  declined invitations left out with the fields asked for narrowed (the fakes now answer only those), a read cycle held
  with its services (`apps/web/src/server/cycle.ts`, tested with `node --test`), a sign-in that answers once listed,
  and a kept whole day named «Занято» unless its own name is ticked. Chapter 18, `calendar-sync`, tells a connection
  that only receives the plan. Visual: the stories `ShowsOwnCalendars`, `GoogleCannotReadYet`, `ReadFailed`,
  `LongCalendarNames` of `Planner/Features/CalendarSyncDialog`, `OtherCalendars` of `Planner/Widgets/WeekGrid` and
  `Planner/Page/PlannerPage`, `KeepingAnOtherDayByItsName` and `TheFreeSlotGoesAroundOtherCalendarsAhead` of
  `Planner/Page/PlannerPage`.
- **Continuing an unfinished session** (area: Planner)
  Source: `docs/superpowers/plans/2026-11-28-continue-unfinished-sessions.md`.
- **Colour that holds in both themes, one meaning for red, and a switch for the letter keys** (area: UI kit)
  Source: `docs/superpowers/specs/2026-12-14-v2-look-design.md`, `docs/specs/look.md`, `docs/specs/keys.md`; commits
  `4641dd3`, `9f66395`, `e4b9a55`, `3c26b5e`, `44f21d5`. Course colours derived per theme with relative colour syntax
  (the chapter `tokens-and-themes` shows them as stored); done, skipped and missed drawn apart; today in ink; the red
  tokens at 4.5:1; «Клавиши-буквы» in `useShortcuts`. Stories `EveryMarkKeepsThreeToOne` of `UI kit/calendarColor`,
  `KeptSkippedAndMissed` of `Planner/Widgets/WeekGrid`, `LetterKeysOff` of `UI kit/Shortcuts`.
- **Before and after a session: its brief, goals an agent drafts, and the hours really studied** (area: Planner)
  Source: `docs/superpowers/specs/2026-12-14-v2-session-loop-design.md`, `docs/specs/session-loop.md`; v2's W7,
  branch `feat/v2-session-loop`. One parser reads a session's text into a brief shown in Focus, the card and Now/Next
  (`7ba2dd8`, `f11e5a5`); New course asks each module's goal and link (`ed4d760`); `goal.draft` and `goal.decide`
  keep an agent's goal a proposal, and `parseUpdate` refuses `goal.decide` from an update through `PERSON_ONLY_CHANGES`
  (`970cf21`, `736d2ee`, `847475a`), an `event.patch` with `patch: null` and, given the plan, any change whose effect
  touches a session's `Done:` line; the chapter `language-models` says an update holds any change the person agrees
  to, and this is the first change only the planner may send. The measured sittings propose study windows in
  Settings and show «Лучшие часы» on Progress, which no placer reads (`d91e931`, `2aa15c0`, `65700df`); last week
  and a finished module read as results apart from Ждут ответа (`048d6ba`). Visual: the stories
  `Planner/Shared/SessionBrief`, `Dashboard/Widgets/StudyHours` and `Planner/Features/ModuleResult`.
- **The planner on the phone** (area: The phone)
  Source: `docs/superpowers/specs/2026-12-14-v2-phone-design.md`, `docs/phone.md`, `docs/specs/phone.md`,
  `docs/phone-reach-research.md` §5; commits `9f75f1c`, `ef4ff61`, `d68fc87`, `e4ee7fb`, `31c0f2b`, `f8c87d7`. A new way to run
  the app: Tailscale Serve gives the Mac's planner an `https://…ts.net` name only the owner's devices open, the built
  server only, started on loopback (`HOST=127.0.0.1`), because the dev server hands out raw files through `/@fs/`
  (PH-built-only), and `pnpm run phone:check` reads Tailscale and `lsof` without changing them, its verdicts a pure
  function. In the app, one `NowNext` in two
  layouts chosen by the width alone (PH-width-only): the home a phone opens on, with 44 px controls, a tick per open
  session and **Начать в фокусе** that starts the stopwatch; the tick's ring a mark in the course's derived colour. Belongs after chapter 27, `container`, as the other way to reach the planner. Visual: a topology of phone,
  tailnet, Serve and server; the stories `HomeSessionNow`, `HomeAllDone` of `Planner/Widgets/NowNext` and
  `PhoneOpensOnNowAndToday` of `Planner/Page/PlannerPage`; a terminal of `phone:check`.
- **One pace for a course's date and its range** (area: Plan rules)
  Source: `docs/superpowers/specs/2026-12-14-v2-phone-design.md` (Q7), `docs/specs/schedule.md` (Forecast); commits
  `bdd168c`, `4ab32a7`, `6e3e352`, `9761c65`. `forecastPools` gives the date and the Monte Carlo range one pool per
  course, its own from six logged sessions, else every course's, and **по плану** at ×1 below six in all; every
  forecast says which pace it took (`PaceBasis`), none once nothing is left, and the pace shown beside it reads the
  same 183 days (`forecastAccuracy`). The chapter on the dashboard shows a date and a range that could disagree. Visual: the stories
  `TooFewLogged` and `OnePaceForDateAndRange` of `Dashboard/Widgets/PaceForecast`.
- **A forecast at the share of its plan a week gets done** (area: Plan rules)
  Source: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md` (calls 16 to 20, 25, 27, 29, 30, 32),
  `docs/specs/schedule.md` (SC-forecast-worked-hours to SC-forecast-week-reported, SC-forecast-no-range); commits
  `abe39117`, `8aea3070`, `bed5ba87`, `243cf40c`, `e25b8a3c`, `0761a8ab`, `ba890d5f`, `2bf6963c`, `d5ef4d23`,
  `1596b6d2`. Chapter
  `dashboard-module` pours the work into the budget's slots; from four worked weeks (`workedWeeks`, `forecastShare` in
  `insights/weeks.ts`) each week ahead does the mean share of its plan they got done, by planned hours, and the hours
  a share leaves undone up to the budget's date are paid by the days after it, each at the share of its room, and a
  share of 1 leaves it; every course is followed in one pass, catching up in the room past the sessions in the
  queue order, so the plan ends with its last course; a share of 0 gives no date, said once above the card's
  rows with the next step, the range draws a share per week from a resample and is dropped, saying why, when one
  future in ten does not end, **по плану** keeps 1, and `get_accuracy`, the focus snapshot's `weekShare` and the Mac's
  day-done line carry the share. Visual: the stories `TheWeekIsTheShareItsPlanGotDone`,
  `NoDateWhenTheWeeksGotNothingDone` and `NoRangeSaysWhy` of `Dashboard/Widgets/PaceForecast`.
- **A queue order apart from the Calendars list** (area: Plan rules)
  Source: the same design, `docs/specs/schedule.md` (Queue); commits `28e03348`, `5d4d6fec`, `b71fece9`. A
  `queue.order` change and `meta.queue`, frozen from the Calendars order on the list's first move; chapter
  `rebalancing`'s several courses take their first order from it after the nearest deadline, as do the day-off ask and
  a tie of deadlines, and the guide an agent reads lists the calendars in it; Reschedule's own order can be kept as
  it once a row is moved, until then following the priority as it stands, and its hint opens Calendars at it
  (commits `60f31978`, `5850d994`, `42914e21`). Visual: the stories `TheQueueIsSetApartFromTheList` and
  `MovingTheListLeavesTheQueue` of `Planner/Features/CalendarsDialog`, `KeepTheOrderAsTheCoursePriority` of
  `Planner/Features/RescheduleDialog`.
- **One word for the pace** (area: Languages)
  Source: `docs/specs/schedule.md` (SC-one-pace); commit `8ab90907`. **Темп** names only the hours spent ÷ the
  planned hours; New course's ratio became **Поправка длин**, re-balance's **ритм**, «Лучшие часы» **Обычное
  занятие**, the Mac's break rhythm **Cadencia** in es, and tests in `packages/i18n` and the protocol list the
  messages, the Mac's strings and the schema's sentences that may say темп, pace or ritmo (commit `f2826f65`). Chapters `rebalancing`
  and `dashboard-module` say "pace" for these as written at their commit.
- **A date that reads the same in every browser** (area: Languages)
  Source: branch `fix/after-v2`, `packages/i18n/src/format.ts`. Safari and the desktop window format with Apple's
  ICU, which writes «10 марта» and «Вт» where the server's Node writes «10 мар.» and «вт», so React threw #418 on
  every Russian page and rendered it again. The short weekday and month names became messages that select on a
  number (`date_weekday_short`, `date_month_short`) and `fmtDay`, `fmtShort`, `dowShort` stopped asking `Intl` for
  them, so the chapter `three-languages`, whose `Intl` needs "no month tables", now holds for the long names only. A
  unit test stubs `Intl.DateTimeFormat` with Apple's names. Visual: a terminal of the WebKit console before and after.
- **A calendar somebody else may read** (area: Service layer)
  Source: 23 Dec 2026, `docs/specs/share.md`. An address with a secret serves the plan without its words: the domain
  builds each hidden event anew from a list of fields, so a field added later stays home, and the uids are signed
  because the plan's own say which calendar an event is in. Visual: a sequence of an app asking by secret; the story
  `Calendar export/ShareDialog`.
- **Today, Plan, Courses, Progress** (area: Planner)
  Source: 23 Dec 2026, `docs/specs/sections.md`. The pages were renamed and put from near to far, their addresses kept;
  Today got the day by the clock and, on a late start, the Mac's Shift later (`lateDay` shares its chain; Undo knows the
  step by its moment, since a history at its limit keeps its length), Courses the cushion before each deadline (`courseCushion` puts sessions into the plan
  one by one until the placer finds no room) and the queue, and what is set once moved to `/settings`. Chapters that say
  the Focus or the Timeline tab hold as written at their commit. Reschedule can put one answer aside and show it beside
  the next (`Compare.tsx`). On Plan a held session can land outside the grid, in the
  week's free windows (`openWindows`; the grid asks its page where, by `onAim`). Visual: the stories
  `ASessionIsDroppedOnAFreeWindow`, `TheDayStandsBesideTheStopwatch`,
  `TheCoursesAreSetUpHere` and `LimitsAreSavedInPlace`.
- **Fonts come from the app** (area: Web app)
  Source: 24 Dec 2026, `apps/web/src/styles.css`. Golos Text and Unbounded are `@fontsource` packages from the
  catalog, imported by weight and subset (cyrillic, cyrillic-ext, latin) with `font-display: swap`; the page asks no
  third-party host. Part 1's chapters on `__root.tsx` and the theme still say Google Fonts and a `preconnect`, as
  written at their commit; the component stand's `preview-head.html` and the guide app still load them from Google.
- **The language of a first visit** (area: Web app)
  Source: 24 Dec 2026, `packages/i18n/README.md`. The strategy is `url`, `cookie`, `preferredLanguage`, `baseLocale`, set
  in `apps/web/vite.config.ts` and the `i18n` script alike; a page on a language's address writes the cookie
  (`remember-locale.ts`). Part 1's chapters on Paraglide still say `['url', 'baseLocale']`, as written at their commit.
- **A course has a life** (area: Planner, protocol)
  Source: 24 Dec 2026, `docs/specs/course-life.md`. `calendar.aside` joins the update protocol, `edits.aside` the stored
  edits, and `queueOrder` is the one list of the courses that count. The chapters on the update protocol and the edits
  file list the changes and keys as written at their commit.
- **A week has one vocabulary** (area: Plan rules)
  Source: 24 Dec 2026, `docs/specs/week-figures.md`. `weekFigures` in `plan-domain/src/core` is the one place that says
  a week's done, planned, capacity and Monday plan, with why capacity is lower; the streak's bar, the week review, Progress
  and the charts read it. Switches on Settings apply at once with Undo (`docs/specs/sections.md`), a tick on Today goes
  through the tick dialog (`LOOP-tick-today`), and a session finished under ten minutes leaves the pace alone
  (`SC-pace-floor`). The chapters on the dashboard and Settings say what they said at their commit.
- **An API for agents** (area: MCP server)
  Source: `docs/api-research.md` (A1–A12). Commits: `11b1eee` to `88f5beb` on `feat/api-edge`. Since `language-models`:
  apply, undo and redo are marked destructive; each tool that answers data declares an `outputSchema`; an update is
  bound to the `revision` its preview answered; three prompts, not one; routes for the history, catch-up, free time,
  re-balance, quick add, a CSV log and a stream of plan writes.
