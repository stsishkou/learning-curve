# Untold

Stories the guide has not told yet. An item leaves this list in the change that lands its chapter, and the chapter's id
then goes into its row of [coverage.md](coverage.md).

- An item is one line, `- **<title>** (area: <Area of the map>)`, then what it would quote and show. The script reads
  that first line.
- Ranked items are in the order to write them. The design that set this order, and the chapters' subjects, is
  `docs/superpowers/specs/2026-12-06-guide-extension-design.md`.
- A new item goes under "Not ranked yet" with its source, and is ranked when someone plans to write it.

## Ranked

- **One stopwatch on the server** (area: Shared stopwatch)
  Chapter 28, `shared-stopwatch`. Commits: `b64dda3`, `116499e`, `8a30eb8`.
  Visual: a sequence of a press in one screen reaching another; the stories of `Planner/Page/FocusPage`.
- **The same protocol in Swift** (area: Mac app)
  Chapter 29, `protocol-in-swift`. Commits: `a89f0a8`, `2018ac5`, `d4e2d19`.
  Visual: a topology of one protocol and two clients; the map gains `apps/apple`.
- **The Mac menu-bar app** (area: Mac app)
  Chapter 30, `mac-app`. Commits: `271e0f7`, `6256706`, `ea786e9`, `0657b92`, `2899e0c`, `31a42c3`, `0b73bf6`.
  Visual: pictures of the menu (Plan, Today, day done), the timer's faces and Settings; a sequence of launch, snapshot and event stream.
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
- **Time off** (area: Planner)
  Source: `docs/superpowers/specs/2026-11-29-time-off-design.md`.
- **A course moves whole** (area: Planner)
  Source: `docs/superpowers/plans/2026-12-01-course-moves-whole.md`, `docs/superpowers/plans/2026-12-01-course-start-and-finish.md`.
- **Choosing what leaves the trash** (area: Planner)
  Source: `docs/superpowers/plans/2026-11-29-trash-selection.md`.
- **The timeline's weekly load** (area: Planner)
  Source: `docs/superpowers/plans/2026-12-01-timeline-weekly-load.md`.
- **Continuing an unfinished session** (area: Planner)
  Source: `docs/superpowers/plans/2026-11-28-continue-unfinished-sessions.md`.
