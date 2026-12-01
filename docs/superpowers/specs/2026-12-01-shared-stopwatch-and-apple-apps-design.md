# One shared stopwatch, and Apple apps that show it

Date: 2026-12-01. Status: agreed in conversation with the owner; the items under "Calls made for the owner" were not
discussed one by one and are open to correction.

## Why

The Focus page times one session and logs what it took. Its stopwatch lives in the browser's `localStorage`
(`modules/planner/src/pages/focus/model/use-stopwatch.ts`), so it exists in one tab of one browser. The owner wants the
timer out of the browser: a small always-visible face on the Mac with the list of today's sessions, a presence in the menu
bar, and later the same on a watch. Every place that shows the timer must show the same one.

## Goals

- One stopwatch per person, held by the server. The web Focus page, the Mac app and later the watch app show it and drive
  it, and stay in step within about a second of a button press.
- A Mac app: the short list of today's sessions the Focus page has, start, pause and finish, a small floating window with a
  timer face, and a menu-bar item that shows a face and whether the timer runs.
- The planning rules stay in TypeScript, in one place. An app draws and keeps time; it does not decide what is in the list
  or what Finish logs.
- The apps and the page depend on a small protocol and on ports, never on the server's framework, so the server behind
  them can be replaced later.

## Non-goals

- Accounts and sign-in. They are phase 2 of `2026-11-27-parts-interfaces-and-sign-in-design.md` and are not rebuilt or
  redesigned here. This design only leaves the slot a device token will fill.
- A separate API server, NestJS, Rust, a database, Redis. Phase 4 of that spec splits out `apps/api`; the choice of its
  framework is made then.
- An iOS app. A watch app can stand alone; an iOS app is added only if the owner wants one for itself.
- A local HTTP API in the Mac app. Sync goes through the server only.
- Changing what the Focus page does, beyond where its stopwatch and rhythm are kept.

## Anti-goals

- Two stopwatches that can disagree: a device that keeps its own count, or a second sync path beside the server.
- Session or finish rules written a second time in Swift.
- A timer that stops being readable when the server is unreachable.
- A protocol that only one server framework or one client library can speak (socket.io, a framework's RPC format).

## Constraints

- `docs/architecture.md` and the root `CLAUDE.md`: the layer rule, one implementation of each operation in
  `@lc/plan-service` against ports, failures as `Result<T, PlanFailure>`, thin adapters, modules that import no server
  code, three locales for every UI string, the strict TypeScript rules, `pnpm run check` before finishing.
- A running timer is not an edit of the plan: it never becomes a `PlanChange` and never enters the undo history. Finish
  still logs through the existing `session.finish` change.
- The host has no accounts today: every call is made by `LOCAL_ACTOR`. Nothing here may assume more than the `Actor` seam.
- The Mac this is built on has Xcode 27.2, Swift 6.4.2, the macOS, iOS and watchOS 27.2 SDKs, and no code-signing identity.
- CI runs on `ubuntu-latest`, which cannot build Swift.

## Approaches

**The app's stack.** Tauri 2, Electron, Flutter and SwiftUI were compared. Tauri and Electron reuse the React faces and
the TypeScript rules as they are; Flutter and SwiftUI redraw the faces. SwiftUI gives the best menu-bar and floating-window
behaviour, and is the only one that also gives a watch app. **The owner chose SwiftUI.** The cost it brings, rules written
twice, is removed by the next choice.

**Who owns the stopwatch and the rules.**

1. The server owns everything and an app only displays. Always in sync; nothing works while the server is down.
2. Each app owns its stopwatch and pushes its status; the server owns the rules. Reliable timing; devices can disagree.
3. Each app is independent and re-implements the rules against `GET /api/plan`. No server work; rules exist twice.

**Chosen: 1, with an offline fallback.** The owner requires one stopwatch in sync everywhere. Because the record holds the
moment the timer started and not a count, a device that loses the server keeps showing the right time and only its next
button press has to wait.

**The server.** Staying on the Nitro host in `apps/web`, a separate NestJS app, and a Rust (axum) server or socket gateway
were compared. What limits scaling out is the file storage and the fan-out between instances, the same for all three.
**Chosen: the Nitro host**, with the stopwatch behind two ports, as the earlier spec already decided for every other
operation. The owner's condition: the choice of server stays hidden behind that seam so it can be made later.

**How a device hears of a change.** Server-sent events, WebSocket and polling were compared. **Chosen: server-sent events**
for changes and plain HTTP for commands, with a fetch whenever an app or page comes to the front. Apple's `URLSession` and
every browser speak both with no library, and a watch app is suspended off-wrist under any option.

**Where the sources live.** `apps/apple` in this repository, or a repository of its own. **Chosen: `apps/apple`**, so a
change to the protocol and to its Swift client is one change (a call made for the owner, see below).

## The order of work

Each is a project with its own plan. Later ones may need a short design pass of their own when they are reached.

1. **The shared stopwatch on the server, and the web Focus page on it.** Everything else depends on it.
2. **The Mac app.**
3. **Running on the home network for testing**: the same server reachable from other devices. What guards it (a shared
   secret, or the accounts of phase 2) is decided when this is reached.
4. **The watch app**, after accounts exist, since a watch needs a server it can reach and a server others can reach needs
   sign-in.

## Project 1: the shared stopwatch

### What is shared and what is not

| Shared, in the record | Per device |
| --- | --- |
| Which session is timed, when it was last started, the time banked, the first start | The face (`glass`, `grid`, `strip`, `ring`, `none`) |
| The rhythm: `mode`, `work`, `rest` of `GlassSettings` | `still` (no animation) |
| The place in the rhythm: `Sitting` (`from`, `restUntil`, `rest`) | Sound, window position, which session is merely selected |

The rhythm and the sitting are shared because they change what the timer reads; the face is how one screen draws it.

### The record

Per person, replacing the three `localStorage` keys `learning-curve:focus`, `learning-curve:focus-breaks` (its rhythm
part) and `learning-curve:focus-glass`:

```ts
interface FocusState {
  /** Moves by one on every stored change; a command names the one it saw */
  readonly revision: number
  /** What is timed; null when the stopwatch holds nothing */
  readonly watch: { uid: string; startedAt: number | null; banked: number; began: number } | null
  readonly rhythm: { mode: GlassMode; work: number; rest: number }
  readonly sitting: Sitting | null
}
```

Times are UTC epoch ms on the server's clock (`ports.clock`). The meaning of `startedAt`, `banked` and `began` is the one
`StopwatchState` has today.

### Rules move into the domain

Today's list and the pick of the current session are computed inside `FocusPage.tsx` (the `QUEUE`, `MISSED`, `queue` and
`session` lines), and the rhythm and finish rules sit in the page's `model/` (`blocks.ts`, `finish.ts`). The parts a
server must run move to a new area of `@lc/plan-domain`, entry `./focus`, depending on core only:

- the queue of a plan at a moment and the session to time, as the page computes them now;
- `rhythmOf`, `blockOf`, `Sitting` and the settings' shared part;
- `finishRecord`, `loggedMinutes`, `longRun`;
- the stopwatch itself as pure functions over `FocusState`: start, pause, reset, restore, take a break, end a break, each
  taking the moment it happens.

The page imports them from there; behaviour does not change. Parsing of the per-device settings stays in the page.

### Ports and use cases

Two new ports in `plan-service/src/ports/`, members of `PlanPorts`, each with a contract suite:

- **`FocusStore`**: reads a person's `FocusState` and writes it only if the stored revision is the one given, so two
  writers cannot both win. Adapter: `plan-data/src/fs`, an untracked `data/focus.json` (for another person,
  `people/<owner>/focus.json`), written atomically like the other files.
- **`FocusFeed`**: `publish(owner, …)` and `subscribe(owner, listener)`, at most once per change, in order. Adapter: an
  in-process one for a host that is one process. A host of several instances swaps in a shared channel here and nowhere
  else.

A new `FocusService` in `plan-service/src/services/`, built in `create.ts`:

- `view(actor)`: the snapshot below, for anyone who may read the plan. Only the plan's owner on a writable host has a
  shared stopwatch: for a reader, for the owner of a read-only host (`PLAN_READONLY=1`) and for an anonymous caller of a
  public plan the state is empty and `canCommand` is false.
- `command(actor, command)`: applies one command to the state at the revision the command names. A stale revision is the
  existing `conflict` failure, answered with the current snapshot so the caller can show it. Checked through `accessOf`
  and `mustOwn` like every write: a caller who may not command gets `forbidden`.
- `finish`: a command, with the two outcomes the page has today. An ordinary run, or a long one sent with
  `as: 'measured'` ("Log all"), stores `session.finish` with the record `finishRecord` gives. A long run sent with
  `as: { recalled: minutes }` stores `event.patch { done: true, actual }`, a recalled time, since only `session.finish`
  may write the measured fields (`plan-domain/src/core/edits.ts`). A long run (`longRun`) sent with neither is not
  logged: the server pauses the stopwatch at the command's moment, as the page does while its dialog is open, and
  answers that a confirmation is needed and what the run looks like. Either way the change goes through the plan service
  as one history step and the stopwatch is then cleared. Undo of a finish gives the time back with a `restore` command
  carrying what the finish cleared.
- Every stored change is published on the feed. So that lists refresh, "the plan moved" is published too: at once for a
  change stored by this process, and within a few seconds for one stored by another (`apps/mcp`, `pnpm run plan`), which
  the service notices by reading `plans.revision` on a timer that runs only while someone is subscribed. A composition
  root with no subscribers (the MCP server, a script) gets the same in-process feed and nobody listens to it.

### The protocol

Thin routes in `apps/web/src/routes/api/`, beside `plan-*`, answering failures through `respond.ts`:

| Route | Does |
| --- | --- |
| `GET /api/focus` | The snapshot |
| `POST /api/focus` | One command; answers the new snapshot, or `409` with the current one |
| `GET /api/focus/events` | Server-sent events: a `focus` event with the snapshot on every change, a comment line as a heartbeat |

The snapshot is everything a client needs to draw, so a client holds no rules:

```ts
interface FocusSnapshot {
  readonly state: FocusState
  /** The server's clock when this was made: a client measures against it, not against its own */
  readonly now: number
  /** Today's list as the Focus page shows it, and the uid the page would time */
  readonly queue: readonly FocusSession[]
  readonly current: string | null
  /** The block under way, when something is timed: its kind, length and where it began on the stopwatch */
  readonly block: FocusBlock | null
  /** false on a read-only host or for a reader */
  readonly canCommand: boolean
}
```

`FocusSession` carries what a row shows: uid, title, calendar and its colour, start, end, planned minutes. A command is
`{ type, revision, at, … }`, with `at` the moment of the press on the server's clock as the client reckons it; the server
keeps it within the last start and its own present. Commands: `start` (uid; it also ends a break, as on the page),
`pause`, `reset`, `finish` (optional `as`), `restore`, `rhythm`, `break` (take the break: pause and a rest block) and
`skip` ("Later": a new work block, the stopwatch still running).

The protocol is described once, in the new `focus` area of `@lc/plan-domain`, the way the update protocol is described in
`protocol/`: the types, their guards, the JSON Schema and a test that fails when they drift. The service, the routes and
the page can all import it there; a separate contract package could be imported by none of the three under the layer
rule, so none is added. Beside them sit fixture files, plain JSON: snapshots, commands, and transitions (a state, a
command, the state after). The TypeScript tests check every fixture against the guards, the schema and the reducer, and
the Swift tests decode the same files and replay the transitions, so a drift fails on one side or the other.

The request carries no person: the route asks `actorOf()` as every route does. A device token, when accounts exist, is an
`Authorization: Bearer` header that `auth-server.actorOf` resolves like an API key.

### The web Focus page

- `useStopwatch` and the shared half of `useGlass` are replaced by one hook over the server's state with the interface
  the page uses now, so `FocusPage.tsx` changes little.
- A module may not import server functions, so the host passes the source in as a prop, as it passes `busy`: the first
  snapshot from the route's loader, a `send(command)` and a `subscribe(listener)`.
- The page ticks locally from `startedAt` and the server's `now`; it re-reads on focus and when the stream reconnects.
- A press shows at once, as it does today: the page applies the command to its copy of the state with the domain's own
  reducer, then takes the server's answer; on a conflict the server's state replaces it.
- While the server cannot be reached the page keeps showing the timer and keeps one pending press, which it sends when
  the stream is back. Until that press is answered the controls show that they wait and take no second one.
- A caller who may not command (see `view`) keeps today's stopwatch in `localStorage`, timing without logging, behind
  the same hook: what a read-only host's Focus page does now does not change.
- A stopwatch found in `localStorage` when the server holds none is sent once as `restore` and the keys are removed, so
  a timer running during the upgrade is not lost.
- The face and `still` stay in `localStorage`.

## Project 2: the Mac app

### Layout

```
apps/apple/
  project.json                 Nx targets that call xcodebuild / swift (build, test); no package.json
  README.md
  FocusKit/                    a local Swift package, shared by every Apple app
    Sources/FocusKit/
      Protocol/                Codable types of the contract
      Client/                  commands over HTTP, the event stream, reconnect, the pending press
      Stopwatch/               the observable model: the snapshot, the clock offset, the reading at a moment
      Faces/                   the faces, each a Canvas drawn from the block and the reading
      Design/                  shared constants
    Tests/FocusKitTests/       Swift Testing; decodes and replays the fixtures of plan-domain's focus area
  LearningCurve.xcodeproj
  Mac/                         the macOS app target, by feature: MenuBar/, FloatingTimer/, Sessions/, Settings/
```

A folder with only `project.json` is invisible to `scripts/check-graph.ts` and to pnpm, so the layer check and the
lockfile are unaffected. Xcode's build products and user data are added to `.gitignore`.

### What it shows

```
menu bar:  [◔ 24:10]            face + time; dimmed when paused, plain icon when nothing is timed
              │ click
              ▼
   ┌──────────────────────────┐      floating window
   │ Today                    │         ┌─────────┐
   │ ▶ Course — Module 3  45m │         │   ◔     │
   │   Course — Module 4  30m │         │  24:10  │
   │ ──────────────────────── │         │  ⏸  ✓   │
   │ Face ▸   Settings…  Quit │         └─────────┘
   └──────────────────────────┘
```

- **Menu bar**: a `MenuBarExtra` whose label is the current face drawn small beside the time. Its window lists the
  snapshot's `queue`; a row starts that session. A row is disabled while another session's stopwatch runs, as on the page.
- **Floating window**: frameless, small, above other windows and on every Space, draggable, remembering its place. It
  shows the face, the time, pause or resume, and finish. It can be hidden, leaving the menu bar.
- **Finish**: sends `finish`; when the server asks for a confirmation of a long run, a small sheet offers the page's two
  answers, log all of it or type the minutes.
- **Breaks**: with a rhythm on, the app follows it like the page. When a work block runs out it posts a notification and,
  unless sound is off, chimes; the floating window then offers the break or "Later", and during a break shows the rest
  counting down with a way to end it.
- **A press shows at once** for start and pause only: that much of the reducer, a few lines of arithmetic on the record,
  is written in Swift and held to the TypeScript one by the transition fixtures. Every other press waits for the server's
  answer. One press may wait while the server is unreachable; the controls take no second one until it is answered.
- **Against a host where the caller may not command**, the app lists today's sessions and says timing is off there.
- **Settings** scene: the server's address (default `http://localhost:3000`), the face, still mode, float above
  full-screen apps, open at login, and the shared rhythm.
- **A link scheme**, `learningcurve://focus?session=<uid>`: brings the app forward on that session. The web page may
  offer it. This is the only way anything talks to the app directly.
- **Offline**: the last snapshot keeps ticking; a mark shows the server is unreachable; one press waits.

### How it is built

- SwiftUI, Swift 6 concurrency, `@Observable @MainActor` models, no third-party packages. One small AppKit bridge makes
  the floating window a non-activating panel that may sit above full-screen apps; SwiftUI alone cannot.
- Deployment target macOS 27, the owner's system.
- Networking is `URLSession` only: JSON requests, and the event stream read as lines.
- A device token is read from the Keychain and sent as a bearer header when present. In local mode none exists.
- Text is a String Catalog in ru (base), en and es, the locales of `@lc/i18n`.
- The app is built and run locally; it is not signed for distribution.

## Later projects, as agreed

- **Home network**: the same server started on the network address or from the existing Docker setup, the Mac app pointed
  at it in Settings.
- **Watch**: a watchOS target in the same Xcode project over `FocusKit`, standalone. The watch gets its token by showing
  a short code that the owner approves in the signed-in planner; the Mac signs in through the system sign-in sheet or,
  first, a pasted API key. Whether Better Auth's plugins cover these is checked in phase 2's spike.

## Calls made for the owner

Not discussed one by one; each is a default that can be overturned.

1. `apps/apple` in this repository rather than a repository of its own.
2. The rhythm and the place in it are shared; the face and still mode are per device.
3. The Mac app has no local HTTP API; a link scheme covers commands about that Mac's screen. The owner asked for an API
   as a sync point for the web; with the server as the one sync point it would be a second path, and the owner then asked
   to proceed on the recommended course.
4. The first Mac release draws the ring, the minute grid and plain digits. The pixel hourglass and the sand strip follow
   as their own step: their sand model (`widgets/hourglass/model`) is a simulation worth porting with care.
5. The floating window may sit above full-screen apps, as a setting that is on by default.
6. The Swift code is built locally only; a macOS CI job is added when there are Swift tests worth the minutes.
7. The work is done on a branch in its own worktree and is left uncommitted until the owner says to commit, as their
   standing rule asks.
8. Settled after a builder's read of this document, without going back to the owner: who has a shared stopwatch and
   that others keep the browser's own; the two outcomes of a long run's Finish; the protocol described in
   `plan-domain`'s `focus` area and no contract package; presses shown at once; lists that follow edits made by another
   process within a few seconds; the `skip` command and no `resume`; breaks, a notification and a chime in the first Mac
   release.

## Left to the builder

- The exact shapes of `FocusBlock`, `FocusSession` and each command's fields, within what is described above.
- File and function names inside the new domain area, the service and the Swift package.
- How the in-process feed is wired into `localPorts`, and the heartbeat interval of the stream.
- How the web hook splits between the module and the host's prop.
- Whether the Xcode project is written by hand with synchronized folders or produced another way, as long as
  `xcodebuild` builds it from a clean checkout with no tool beyond Xcode.
- The Nx target names in `apps/apple/project.json`.
