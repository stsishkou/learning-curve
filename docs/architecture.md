# Architecture

One trunk-based repository, managed by [Nx](https://nx.dev) on top of pnpm workspaces. The plan's rules are written once
and reached through ports, so a different store, a different front end or a different host is another piece of wiring,
not a rewrite. This document says where things go and what may import what. Each project's own `README.md` says what it
holds. Where the work goes next: the [design for phases 2–4](superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md).

## Layers

Every project has one `type:` tag (the `nx` field of its `package.json`). A project may depend only on the layers its own
layer allows.

| Layer | Tag | May import | Never | Projects |
|---|---|---|---|---|
| app | `type:app` | every layer below | another app | `web`, `mcp`, `docs`, `docs-harness`, `stand`, `desktop` |
| module | `type:module` | domain, contract, shared | another module, service, infra, content, `node:*`, server functions | `planner`, `dashboard`, `calendar-export` |
| infra | `type:infra` | service, domain, content, contract | React, a module | `plan-data` |
| service | `type:service` | domain | React, `node:*`, infra, content | `plan-service` |
| content | `type:content` | domain | React, `node:*`, everything else | `plan-content` |
| domain | `type:domain` | nothing | React, Node, any workspace package | `plan-domain` |
| contract | `type:contract` | nothing | everything | `docs-contract` |
| shared | `type:shared` | contract | the plan, modules, apps | `ui`, `i18n`, `remote-host` |

`remote-host` is the one shared package that reads a contract: its `./docs` entry is the docs remote's hook. Only that
entry may import `@lc/docs-contract`; the generic loader at `.` imports no workspace package.

A module imports less than its tag allows: of the workspace packages, lint (the `modules/**` override in
`.oxlintrc.json`) lets it import `@lc/plan-domain`, `@lc/ui` and `@lc/i18n` only. It keeps `@lc/docs-contract` and
`@lc/remote-host` out, though the tag allows them, because only a host that loads a remote uses them.

```
apps        web ───────────┬───────────┬──────────────┐      mcp         docs      docs-harness   stand
             │             │           │              │       │            │
modules   planner      dashboard  calendar-export     │       │            │
             │             │           │              │       │            │
infra        │        plan-data ──▶ plan-content      │       │            │
             │             ╲  ╲                       │       │            │
service      │              ╲  plan-service ◀─────────┴───────┘            │
             │               ╲      │                                    │
domain       └────────────────▶ plan-domain ◀── (modules, plan-content)   │
contract                      docs-contract ◀── remote-host/docs, docs, docs-harness, web
shared                        ui, i18n, remote-host ◀── modules, apps
```

Apps import every layer they wire, so the arrows from `web`, `mcp` and `stand` to the lower layers are left out. `web` and
`mcp` are the two composition roots of the plan: each builds `PlanPorts` from `@lc/plan-data/local` and hands them to
`createPlanServices`. `docs` and `docs-harness` belong to the guide and know nothing of the plan.

### What enforces it

1. **pnpm**: a package can only import what its `package.json` lists.
2. **`scripts/check-graph.ts`** (the first step of `pnpm run check`, plain `node`): reads the tag and the `workspace:`
   dependencies of every `apps/*`, `modules/*` and `packages/*` project and fails naming each forbidden edge
   (`@lc/dashboard → @lc/plan-data (module → infra)`), or a project without exactly one `type:` tag. It stands in for the
   Nx boundary plugin, which loads typescript-eslint and does not run on TypeScript 7.
3. **Oxlint** (`overrides` in `.oxlintrc.json`): the same rule on the import statements, including the entries
   (`@lc/plan-data/*`, `@lc/plan-service/*`), which `package.json` cannot tell apart, and which `plan-domain` entry may
   import which (below). Deep imports (`@lc/x/src/...`) and reaching into another package by relative path are refused
   everywhere.
4. **Steiger** (`steiger.config.ts`): the Feature-Sliced layers inside each module.

## Projects

```
apps/
  web/                 TanStack Start shell: routes, server functions, /api/*. Composition root of the plan.
  mcp/                 the Model Context Protocol server over stdio (`pnpm run mcp`). Composition root, thin tool adapters.
  docs/                the guide: a static site and the Module Federation remote `lc_docs`
  docs-harness/        a minimal host that proves the docs remote end to end (Playwright)
  stand/               the component stand: Storybook with every UI component, widget and feature
  desktop/             the planner's desktop window: a Tauri shell (Rust) over the server's address. No workspace import
  apple/               the Mac menu-bar app over the stopwatch protocol (Swift). Not a pnpm project
modules/               microfrontends, composed at build time
  planner/             the pages Today (focus), Plan (planner), Courses (timeline) and Settings
  calendar-export/     the export dialog (.ics, zip, combined calendar)
  dashboard/           the progress page: stat tiles and charts, read-only
packages/
  plan-domain/         the rules, pure TypeScript, several entries
  plan-content/        the owner's courses and the generator built for them
  plan-service/        ports, use cases, failures as values, the access rule, `./testing`
  plan-data/           the adapters of the ports, one entry each, and `pnpm run plan`. Node only
  docs-contract/       the docs remote's public contract (versioned)
  remote-host/         what a React host needs to show a federated module; `./docs` is the docs hook
  i18n/                messages (ru, en, es), compiled Paraglide output, locale-aware formatting
  ui/                  the UI kit and the Tailwind theme tokens
scripts/               check-graph.ts, docker-smoke.sh (the planner image's smoke test)
```

### plan-domain: one package, several entries

Its `src/` is cut into areas, each with its own `index.ts` and its own entry in `package.json`. Areas depend one way:

| Entry | Area | Holds | Imports |
|---|---|---|---|
| `.` | `core` | types, Minsk dates, `PlanChange` and `applyChange`, edits, history, ids, rules, trash, occurrences | nothing |
| `./insights` | `insights` | stats, streak, forecast, lanes, reviews, re-plan, accuracy report | core |
| `./protocol` | `protocol` | the update schema, `parseChange`, the guide a model reads | core, insights |
| `./ics` | `ics` | `.ics` text and the import how-to | core |
| `./sync` | `sync` | what is written to a calendar app, what an edit there means, each app's event format | core, protocol, ics |
| `./rebalance` | `rebalance` | the room, the neutral `LpModel`, placement, the report | core |
| `./focus` | `focus` | the shared stopwatch: its state and commands, the rhythm, the Focus queue, what Finish logs, the protocol a device speaks | core |
| `./notes` | `notes` | session notes: their sections, the sessions they are connected to, the Markdown files they export and import, and the knowledge map read from sessions, reviews and notes | core |
| `./intake` | `intake` | reading a course page: the providers and their terms, robots, which addresses may be fetched, a reader per provider, the draft New course gets | core |
| `./fixtures` | `fixtures` | a frozen copy of the generated plan, and recorded course pages, for tests and stories | anything in the package |

`protocol` imports `insights` because the guide reports accuracy. The fixtures are a JSON file, not the courses, so editing
a course never changes a test.

### plan-service: the application layer

- **Ports** (`src/ports/`): the interfaces every store and outside service implements: `PlanRepository`, `PlanLibrary`,
  `SyncStateStore`, `PrivateSettings`, `BackupStore`, `BusyFeedReader`, `CoursePages`, the LP solver, `CalendarConnector`, `Clock`,
  `HostRules`. Each says
  what every implementation guarantees. `PlanPorts` is the set a composition root passes in.
- **Use cases** (`src/services/`): `createPlanServices(ports)` builds the plan, library, busy-time, re-balance,
  calendar-sync, focus, notes, intake and backup services. A use case takes the `Actor` (who the call is for; today `LOCAL_ACTOR`), resolves the plan,
  asks `accessOf` what the actor may do and writes only when the host is writable.
- **Failures are values**: a call answers `Result<T, PlanFailure>`, never throws for an expected case. `signed-out` is 401,
  `forbidden` 403, `not-found` 404, `conflict` 409, `stale` 412, `invalid` 422; `apps/web/src/server/respond.ts` is the
  one mapping to HTTP. A save that meets a moved revision is retried once on a fresh read; only a second conflict is
  reported. Changes a person saw worked out on a view are stored `over` its revision (`ApplyOptions`): once the plan
  has moved on they are `stale` and nothing is stored, retry or not, since what was shown no longer holds.
- **Parsers** (`src/parse.ts`): read each use case's input from untrusted JSON, with the messages a person sees.
- **`./testing`**: the contract suites of every port (`describePlanRepository`, …) and `createMemoryPorts`, an in-memory
  `PlanPorts`. Every adapter runs them, so a new store is correct when the suites pass.

### plan-data: the adapters

One entry per adapter, so a host takes what it needs: `./fs` (plans, library, settings and sync state as files; the **only
writer** of the data files, atomically), `./ical` (the busy calendar), `./highs` (the solver), `./google`, `./outlook` (the
calendar apps), `./course-pages` (course pages over HTTPS, refusing private addresses when the socket connects), and
`./local`, which wires all of them into one `PlanPorts` for a checkout. `scripts/build-plan.ts` is
`pnpm run plan`. The data directory is injected (`findDataDir`, or `PLAN_DATA_DIR`), never read from a global.

### plan-content

The owner's courses (`content.ts`) and the schedule generator (`schedule.ts`: `DEFAULT_CONFIG`, `buildPlan`). It is data: only
`plan-data/fs` and `pnpm run plan` read it, so editing a course touches no module.

## Clients of one server

The planner's server (`apps/web`) is the one place where the plan and the stopwatch live. Everything a person opens is a
client of it, and a client holds no planning rule:

| Client | Where | Owns | Never holds | Reached by |
|---|---|---|---|---|
| The web app | `apps/web` in a browser | the planner's whole UI | — | the server's address |
| The phone's browser | Safari on an iPhone, through Tailscale Serve ([phone.md](phone.md)) | nothing: it is the web app at a phone's width | a copy of the plan, a client check of its own | the Mac's `https://<mac>.<tailnet>.ts.net` |
| The desktop window | `apps/desktop` (Tauri, Rust) | a window, the address built into it, links in and out | a server, a copy of the plan, a UI of the planner | `learningcurve-planner://open[?event=<uid>]` |
| The menu-bar app | `apps/apple` (Swift) | the stopwatch's screens and reminders; where "open the planner" goes; a line or a browser tab's link for a note; keeping the Mac awake on power | a stopwatch of its own, a plan rule, a note's text | `learningcurve://focus[?session=<uid>]` |
| A watch app (planned) | a second target over `FocusKit` | the stopwatch on the wrist | the same | not decided |

- **The desktop window is the web app, not a second UI.** It loads the planner from the server, so a feature built for
  the browser is in the window on its next reload, and nothing in `apps/web` or `modules/*` knows the window exists.
  Its address is fixed when it is built (WIN-address): the local planner for a local build, a deployed one otherwise.
- **The phone is the web app too.** What it shows first follows the viewport's width, never the client
  (PH-width-only), so a narrow window on the Mac shows the same home as the phone.
- **One client opens another through a link, never through shared code.** The Rust crate, the Swift package and the
  TypeScript workspace share only the two link formats, each written in its spec (`docs/specs/planner-window.md`,
  `docs/specs/desktop-app.md`). A link names what to show, never a server: WIN-link.
- **The menu-bar app chooses where the planner opens** (MAC-open-planner): in the desktop window while that app runs, in
  the browser otherwise. The places are one type, `PlannerPlace`, and one opener, `PlannerOpener`, so another place is
  one more case.
- **Adding a client:** its own directory under `apps/`, its own rule spec with its own prefix in `docs/specs/`, a link
  scheme written in that spec if anything must open it, a row in this table, a row in the guide's coverage map, and no
  rule of the plan. If it needs something the server does not offer, the server grows a route over a use case; the
  client does not grow a rule.

## Ports and adapters

```
page ──▶ server function (adapter) ──▶ use case ──▶ port ◀── adapter (fs, ical, highs, google, outlook)
 ▲                                        │
 └── props: plan, url, abilities, slots   └── rules from plan-domain
```

A use case is written against the ports and holds the rules of the application: who may do what, what is stored, what is
sent to a calendar app. The adapters of the outside world implement the ports; the adapters of the front (server
functions, `/api/*` routes, the MCP tools, the AI chat tab) are thin and hold no rules. The same pure reducer,
`applyChange`, runs in three places: in the service before a change is stored, in the browser to show a change before the
server answers, and on a plan file opened from disk. Every edit is one `PlanChange` handled there; a new kind of edit is a
new member of that union, not a new server function.

## Modules are microfrontends composed at build time

A module is a workspace package with one public entry (`src/index.ts`). The app imports it like a library and Vite builds
everything into one deployable, so routes stay typed and server rendering works. Modules do not know about each other, the
router, or where data comes from. The app passes that in, in four groups:

```tsx
// apps/web/src/routes/index.tsx
<PlannerPage
  plan={{ view, change, changeAll, travel, tidyHistory, … }} // the PlanView the app loaded, and how to change it
  url={{ search, onSearchChange }}                          // URL state: the app owns the router
  abilities={{ library, rebalance, intake, busy, sync, focus }}  // what this host can do; an absent one hides its UI
  slots={{ renderExport, commands }}                        // the host's own UI: another module, palette entries
/>
```

`PlanView` (from `plan-domain`) is the one read model the app sends to a page: the plan, what the actor may do with it
(`access`), which events were edited by hand, the trash and the history. Components take the narrow data they use, not a store or a router. That keeps each module testable
on its own, and a module could be served as a runtime remote later without restructuring: its public entry is already the
federation boundary.

## Inside a module: Feature-Sliced Design

Each module's `src/` follows [Feature-Sliced Design](https://feature-sliced.design) 2.1.

```
src/
  index.ts             the module's public API
  pages/               a full screen, composed from the layers below
  widgets/             self-contained blocks of a page (week grid, month grid, plan map, course progress, timeline)
  features/            one user action each (edit an event, manage calendars, open a plan file, command palette)
  entities/            business objects with their UI (none yet: the domain lives in @lc/plan-domain)
  shared/              helpers with no business meaning
```

- A layer imports only from layers below it. Slices on the same layer do not import each other.
- Every slice has an `index.ts`; nothing outside the slice imports past it.
- Inside a slice, code is split by purpose: `ui/`, `model/` (state, hooks), `lib/`, `api/`.
- Imports inside a module are relative; imports of another package go by its name.

## When a folder becomes a package

A folder with its own public entry is the default. It becomes a package only when at least one holds:

1. It belongs to another layer, so it may import different things.
2. A deployable needs it without its current neighbours.
3. It changes on a different cadence for different consumers, so keeping it inside marks unrelated projects affected.

`plan-service` meets (1), `plan-content` (3). The Google, Outlook, HiGHS and iCal adapters meet none: they share
`plan-data`'s layer and their only consumers are the composition roots, so they are entries there. The same test answers
"should insights become a package" when it comes up.

## Adding things

- **A use case**: a method of the matching service in `plan-service/src/services/` (or a new service in `create.ts`),
  written against the ports, returning `Result<T, PlanFailure>`, taking the `Actor`, with its input read in `parse.ts`
  if it comes from outside. Test it with `createMemoryPorts`. Then add one thin server function in `apps/web/src/server/`
  and, if an assistant needs it, a tool in `apps/mcp/src/tools.ts` and `server.ts`. Put no rule in either.
- **A kind of edit**: a member of `PlanChange` and its case in `applyChange` (`plan-domain/src/core/changes.ts`), with its
  schema, its line of the guide and its case in `parseChange` (`protocol/`): they describe one protocol, and
  `pnpm run test` fails when they drift.
- **A port**: an interface in `plan-service/src/ports/` with TSDoc naming what every implementation guarantees, a member of
  `PlanPorts`, and a contract suite in `plan-service/src/testing/contracts/`. Implement it in an adapter entry of
  `plan-data` and run the suite there; `createMemoryPorts` gets an in-memory one.
- **An adapter**: a folder in `plan-data/src/` with its own `index.ts`, an entry in its `package.json` and, if it takes
  part in `localPorts`, a line in `local/index.ts`. It may import the service (to implement a port), the domain and the
  content; nothing above. A calendar app is a `CalendarConnector`: its sign-in addresses and an adapter of API calls, in
  its own entry, tested against a fake of the app. Only the app's pure rules live in `plan-domain/sync`.
- **A page**: it draws no header. The app's root route renders one bar for every route (`ShellBar`, built on `AppBar` from
  `@lc/ui`): the sections, Expand and Full screen, and the gear's panel with the language, the theme, the display switches,
  the way to `/settings` and the links about the app. Moving between pages never moves it. A page names itself with an `sr-only` `h1`; a control
  only it needs goes in its own content, its `⋮` menu or a `Hint`, never in the bar. A page laid out wide hides the bar and
  shows Collapse in its own top row. The bar and every page share one width, `PAGE_WIDTH` from `@lc/ui` (1240px, wider
  from `xl` and `2xl`): a page does not write its own `max-w`. From `lg` a page may be exactly as tall as the window
  (`calc(100dvh - var(--lc-sticky-top, 0px))`, as the Plan page is) with its blocks scrolling inside themselves; that
  height is CSS (a flex column, `min-h-0`, `overflow-y-auto`), never measured. `useFillHeight` is for a box on a page
  that itself scrolls, such as the calendar below `lg`. The page itself is a slice of a module (`pages/`), a file route
  in `apps/web/src/routes` renders it, and the route keeps no logic.
- **A module**: copy the shape of `modules/calendar-export` (`package.json` with the `type:module` tag, `tsconfig.json`,
  `src/index.ts`, a `README.md`), add it to `apps/web/package.json` and compose it in a route. Of the workspace
  packages it may import `@lc/plan-domain`, `@lc/ui` and `@lc/i18n` only, which lint already enforces ([Layers](#layers)).
- **A server function**: `apps/web/src/server/`, calling `services` (built once in `services.ts`); the result goes into the
  module as props. Failures leave through `respond.ts`.
- **Something read from outside the plan** (the person's own calendar): fetched and parsed by an adapter (`plan-data/ical`)
  behind the `BusyFeedReader` port, offered by the busy-time service, and passed to the module as a prop with a `load`
  callback. It never becomes a `PlanChange`; a local setting such as its address lives in the untracked `data/local.json`.
  The account calendars a connection shows are read the same way: `CalendarConnector.reader` answers the
  `AccountReader` port (contract `describeAccountReader`), the calendar-sync service keeps each read in
  `data/account-calendars.json`, and the `others` service offers them to the owner alone; re-balance takes their busy
  time untitled. The web server reads every ten minutes (`apps/web/src/server/reading.ts`); the MCP server never reads
  and uses what was kept. Rules: `docs/specs/calendar-sync-from.md`.
- **A page of the open web** (a course page New course fills its list from): which sites, robots and the readers are
  pure, in `plan-domain/src/intake`; `IntakeService` checks the list and robots before every page and each redirect and
  counts the pages; the fetcher (`plan-data/course-pages`, behind `CoursePages`) only fetches, with the address guard at
  connect time. The answer is a draft for the form, never a `PlanChange`; the module takes it as `abilities.intake`, and
  an agent as the read-only MCP tool `read_course`. Tests read recorded pages (`intakePages` in the fixtures), never the
  network. Rules: `docs/specs/intake.md`.
- **Work that needs a heavy library** (re-balancing with the HiGHS solver): the rules and the model are pure, in
  `plan-domain/rebalance`; the library is an injected function (`planRebalance` asks for a `solve`, so the domain imports no
  solver, and its tests pass a fake); `plan-data/highs` supplies the real one through `PlanPorts.solve`; the re-balance
  service adds the busy calendar and runs one request at a time. The server function and the MCP tool hold no rules, the
  module takes the work as an optional `abilities.rebalance` and leaves the mode out where the host passes none. The web
  build leaves `highs` out of the bundle (`ssr.external` in `vite.config.ts`) and copies the package beside the server, so
  its loader finds `highs.wasm`. How it works: [rebalancing.md](rebalancing.md).
- **State kept for the calendars that read the plan** (the version of each event in the feeds): the untracked
  `data/sync.json`, written only by `plan-data/fs`; the rules that compute it are pure, in `plan-domain/core`
  (`revisions.ts`). A calendar app's client is in `data/local.json`, and so is each **connection**: one account of an
  app, with its id (the app's name for the first, the name and a suffix for the others), its address and its token.
  `sync.json` keeps a part per connection, with the plan calendars it receives (`choices`, `plan-domain/sync`), which are
  not plan edits. An edit made in an app reaches the plan only as a `PlanChange` stored by the plan service with the
  connection as its source, a history step like any other. Rules: `docs/specs/calendar-sync.md`.
- **A screen for the stopwatch** (the Focus page, a desktop or watch app) speaks one protocol: `GET /api/focus` for the
  snapshot, `POST /api/focus` for a press, `GET /api/focus/events` for changes. Its types, parser, JSON Schema and fixtures
  are in `plan-domain/src/focus`; the rules run in `FocusService`, so a screen draws and keeps time and decides nothing. A
  new kind of press is a member of `FocusCommand` with its case in `reduceFocus`, the parser, the schema and a fixture.
  A screen that is a timer by itself opens the stream with `?as=timer`; while one listens, a planner opened in a new
  tab or window starts the stopwatch (`FocusService.arrive`, MAC-planner-opened).
  A press that changes the plan does it with a `PlanChange` the service stores first: finish logs with
  `session.finish`, and a start with `pull` takes a session of a later day to now with `session.pull`. The snapshot's
  `progress` is `studyProgress` of `plan-domain/insights`, attached by the service, so a screen counts nothing itself.
  The Mac app in `apps/apple` is such a screen, in Swift: it has a `project.json` and no `package.json`, so Nx can run
  it (`swift-test`, `xcode-build`) while pnpm and the layer check do not see it. Its `FocusKit` package decodes the
  same fixtures, so a change to the protocol goes into `plan-domain/src/focus` and `apps/apple/FocusKit` together.
- **The person's own writing about a session** (session notes): kept apart from the plan behind the `NotesStore` port,
  in the untracked `data/notes.json`, so a note is never a `PlanChange` and never a step of the history. The rules
  (sections, connected sessions, the Markdown files of an export) are pure, in `plan-domain/src/notes`, with the parsers
  and fixtures of what a client sends (`/api/notes`, `/api/notes/session`, `/api/notes/append`, `/api/notes-export`,
  `/api/notes-import`); `NotesService` decides who reads and writes. A device adds one line with `/api/notes/append`
  and never sends a whole note, so it needs no rule of the note's layout; an agent adds one the same way, with the MCP
  tool `add_to_note`, and nothing rewrites a note but the person. Each write keeps the text it replaces as a version in
  `data/note-versions.json`, a file of its own so the notes file stays small; a cleared note is its last version, and
  the rules of how often, how long and how many (`plan-domain/src/notes/versions.ts`) are pure, run by the port's
  `changeVersions`. Rules: `docs/specs/session-notes.md`.
- **A shared dependency version**: the `catalog` in `pnpm-workspace.yaml`, referenced as `catalog:`.
- **A backend** comes in as another directory under `apps/` with its own `Dockerfile`. Nx runs any project with a
  `package.json` or `project.json`, so a Python service takes part in `nx affected` like the TypeScript ones. A contract
  shared with it goes in a `type:contract` package.

## Where the files are

| File | Written by | Tracked |
|---|---|---|
| `packages/plan-data/data/plan.json` | `pnpm run plan` and `plan-data/fs` | yes; generated, never hand-edited |
| `packages/plan-data/data/edits.json` | `plan-data/fs` | yes; the owner's manual edits |
| `packages/plan-data/data/history.json` | `plan-data/fs` | no; undo and redo steps |
| `packages/plan-data/data/focus.json` | `plan-data/fs`, for the web server only | no; the shared stopwatch, its rhythm and the place in it |
| `packages/plan-data/data/notes.json` | `plan-data/fs`, for the web server and the MCP server | no; the owner's session notes |
| `packages/plan-data/data/note-versions.json` | `plan-data/fs` | no; the notes' versions and Deleted notes, 30 days |
| `packages/plan-data/data/notes.lock` | `plan-data/fs` | no; there while a write of the notes runs, in any process |
| `packages/plan-data/data/*.json.corrupt` | `plan-data/fs` | no; a notes or versions file that could not be read, kept before a write replaced it |
| `packages/plan-data/data/sync.json` | `plan-data/fs` | no; calendar sync state and choices, per connection |
| `packages/plan-data/data/account-calendars.json` | `plan-data/fs` | no; the last read of each connection's shown calendars, owner-only (0600), dropped on sign-out |
| `packages/plan-data/data/sync.lock` | `plan-data/fs` | no; there while a calendar round runs, in any process |
| `packages/plan-data/data/local.json` | `plan-data/fs` | no; secrets, calendar connections and the busy-feed address |
| `packages/plan-data/data/shares.json` | `plan-data/fs`, for the web server only | no; the addresses given to others with their secrets, owner-only (0600) |
| `packages/plan-data/data/push.json` | `plan-data/fs`, for the web server only | no; the devices that asked for reminders with the app closed and the keys a push is encrypted for, owner-only (0600); not in a backup |
| `packages/plan-data/data/conflicts.json` | `plan-data/fs`, for the web server only | no; what was told of a meeting on a session, the pairs the person kept and the offers a notification's Accept holds under one-time ids, owner-only (0600); not in a backup |
| `packages/plan-data/data/library/` | `plan-data/fs` | no; plan files with versions |

## How the principles map

- **Single responsibility**: one reason to change per project: the rules (`plan-domain`), the owner's courses
  (`plan-content`), what the application does with them (`plan-service`), where they are kept (`plan-data`), how it looks
  (`ui`), what it says (`i18n`), one user-facing area (each module).
- **Open/closed**: a new store, calendar app or front end is a new adapter or a new composition root; the use cases stay.
  The planner is extended through its `slots` and `abilities`, not edited, when the app adds something.
- **Liskov / interface segregation**: a port is the narrow thing a use case needs, and every implementation passes the same
  contract suite, so any of them can stand in for another.
- **Dependency inversion**: the service declares the ports and the modules declare callbacks; the composition root supplies
  the implementations. The domain depends on nothing: even the solver is passed in.

## Trunk-based flow

Short-lived branches into `main`. CI (`.github/workflows/ci.yml`) runs `nx affected`, so only the projects a change touches
are type-checked, linted and built; results are cached locally in `.nx/cache`.
