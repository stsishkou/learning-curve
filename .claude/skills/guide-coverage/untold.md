# Untold

Stories the guide has not told yet. An item leaves this list in the change that lands its chapter, and the chapter's id
then goes into its row of [coverage.md](coverage.md).

- An item is one line, `- **<title>** (area: <Area of the map>)`, then what it would quote and show. The script reads
  that first line.
- Ranked items are in the order to write them. The design that set this order, and the chapters' subjects, is
  `docs/superpowers/specs/2026-12-06-guide-extension-design.md`.
- A new item goes under "Not ranked yet" with its source, and is ranked when someone plans to write it.

## Ranked

- **Ports and use cases** (area: Service layer)
  Chapter 25, `service-layer`. Commits: `d36a31e`, `18eea25`, `9ea411c`, `4e78c55`.
  Visual: the map gains `plan-service` and `plan-content`; a sequence of one edit from a route through a use case to a port.
- **A contract suite per port** (area: Service layer)
  Chapter 26, `contract-suites`. Commits: `3c5c673`, `5c35247`, `b56da6e`, `e83923d`.
  Visual: a sequence of two writers and a conflict; a topology of one suite and two adapters.
- **The planner in a container** (area: Container and environment)
  Chapter 27, `container`. Commits: `31397e8`, `12fc6ad`, `db94db3`.
  Visual: a topology of proxy, planner and volume; a terminal.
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
- **An API for agents** (area: MCP server)
  Source: `docs/api-research.md` (A1–A12). Commits: `11b1eee` to `88f5beb` on `feat/api-edge`. Since `language-models`:
  apply, undo and redo are marked destructive; each tool that answers data declares an `outputSchema`; an update is
  bound to the `revision` its preview answered; three prompts, not one; routes for the history, catch-up, free time,
  re-balance, quick add, a CSV log and a stream of plan writes.
