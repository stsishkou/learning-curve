# Shared Stopwatch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One stopwatch per person held by the server, driven and shown by the web Focus page, behind a protocol the Apple apps will speak.

**Architecture:** The stopwatch, rhythm, queue and finish rules become a pure `focus` area of `@lc/plan-domain`. A `FocusService` in `@lc/plan-service` runs them against two new ports, `FocusStore` and `FocusFeed`, with a file adapter and an in-process feed in `@lc/plan-data`. `apps/web` adds three thin routes (snapshot, command, server-sent events) and passes a source into `FocusPage`, which keeps today's browser stopwatch only where the caller may not command.

**Tech Stack:** TypeScript 7 (strict rules of the root `CLAUDE.md`), Vitest, Ajv (already a dev dependency of `plan-domain`), TanStack Start server routes on Nitro, React 19, Paraglide messages.

**Spec:** `docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md` (project 1). Read it and the root `CLAUDE.md` and `docs/architecture.md` before any task.

## Global Constraints

- The layer rule holds: `plan-domain` imports nothing; `plan-service` imports the domain only; `plan-data` implements ports; modules import no server code. `pnpm run check` must pass after every task.
- Inside `plan-domain`, `focus` may import `core` only. Add its override to `.oxlintrc.json` beside the other areas' (message: `focus may import only core: the areas of plan-domain depend one way.`), and its entry `"./focus": "./src/focus/index.ts"` to `packages/plan-domain/package.json`.
- A running timer is never a `PlanChange` and never a history step. Finish stores `session.finish` (measured) or `event.patch { done: true, actual }` (recalled) through the plan service.
- Times in the focus state are UTC epoch ms on the server's clock (`ports.clock.now()`).
- No `any`, no `as`, no `!`. Failures are `Result<T, PlanFailure>`.
- Every UI string goes into `packages/i18n/messages/ru.json`, `en.json` and `es.json`; run `pnpm run check:i18n`.
- Comments say why, never what. No comment narrates the change.
- **No commits.** The owner decides when to commit: every task ends with its checks passing and the tree left uncommitted. Do not `git add`.
- Behaviour of the Focus page does not change, except where its stopwatch and rhythm are kept.
- Final gate: `pnpm run check && pnpm run test && pnpm run build`.

## Review Focus

1. **Two devices press at the same revision.** The second gets `conflict` with the current snapshot and shows it; nothing is applied twice. (Task 5)
2. **A client clock that is wrong.** A command's `at` in the future or before the last start is kept within `[watch.startedAt, clock.now()]`; elapsed time is never negative. (Task 5)
3. **The timed session is no longer open in the plan** (removed, or marked done elsewhere). The snapshot still names it in `state.watch`; `finish` answers `invalid` and the stopwatch keeps its time. (Task 5)
4. **`focus.json` is missing, empty or hand-broken.** It reads as `EMPTY_FOCUS`; the next write replaces it. (Task 6)
5. **A stream that goes away.** A closed events request unsubscribes; with no subscriber left the plan-revision timer stops. (Tasks 5 and 7)
6. **A stopwatch left in `localStorage` by the old page while the server already holds one.** The server's wins and the old keys are removed. (Task 8)

---

## File Structure

```
packages/plan-domain/src/focus/
  index.ts          public entry of the area
  blocks.ts         GlassMode, FocusRhythm, Sitting, rhythmOf, blockOf (moved from the page)
  finish.ts         finishRecord, loggedMinutes, longRun (moved from the page)
  queue.ts          focusQueue, sessionToTime
  state.ts          FocusWatch, FocusState, EMPTY_FOCUS, elapsedAt
  commands.ts       FocusCommand, reduceFocus, finishStep
  snapshot.ts       FocusSession, FocusBlock, FocusSnapshot, focusSnapshot
  parse.ts          parseFocusCommand, parseFocusState
  schema.ts         FOCUS_SNAPSHOT_SCHEMA, FOCUS_COMMAND_SCHEMA
  fixtures/*.json   snapshots, commands, transitions
  *.test.ts
packages/plan-service/src/ports/focus.ts            FocusStore, FocusFeed
packages/plan-service/src/testing/contracts/focus.ts
packages/plan-service/src/services/focus.ts         FocusService
packages/plan-data/src/fs/focus.ts                  createFsFocus
packages/plan-data/src/local/feed.ts                createProcessFeed
apps/web/src/routes/api/focus.ts                    GET, POST
apps/web/src/routes/api/focus.events.ts             GET, server-sent events
apps/web/src/server/focus.ts                        getFocus, sendFocus
apps/web/src/lib/focus-source.ts                    the page's source over fetch and EventSource
modules/planner/src/pages/focus/model/use-shared-watch.ts
```

---

### Task 1: The `focus` area, with the rules the page already has

**Files:**
- Create: `packages/plan-domain/src/focus/{index,blocks,finish}.ts`, `blocks.test.ts`, `finish.test.ts`
- Modify: `packages/plan-domain/package.json` (entry), `.oxlintrc.json` (area override), `docs/architecture.md` (the areas line: `core ← focus`), root `CLAUDE.md` (the list of entries and the one-way line)
- Modify: `modules/planner/src/pages/focus/model/blocks.ts`, `finish.ts` and their tests; every importer of what moves

**Interfaces:**
- Produces, from `@lc/plan-domain/focus`:
  - `type GlassMode = 'session' | 'short' | 'long' | 'custom'`
  - `interface FocusRhythm { mode: GlassMode; work: number; rest: number }`
  - `const RHYTHM_DEFAULT: FocusRhythm = { mode: 'session', work: 30, rest: 5 }`, `WORK_MINUTES = { min: 1, max: 180 }`, `REST_MINUTES = { min: 1, max: 60 }`, `clampMinutes`
  - `interface Sitting { uid: string; from: number; restUntil: number | null; rest: number }`
  - `rhythmOf(rhythm: FocusRhythm): { every: number; rest: number } | null`
  - `interface Block { kind: 'work' | 'rest'; length: number; run: number; key: string }`
  - `blockOf(moment: { rhythm: FocusRhythm; sitting: Sitting | null; uid: string; planned: number; elapsed: number; now: number }): Block`
  - `finishRecord`, `loggedMinutes`, `longRun`, `type LongRun` with today's signatures

- [ ] **Step 1: Move the tests.** Move the cases of `blocks.test.ts` and `finish.test.ts` that exercise `rhythmOf`, `blockOf`, `finishRecord`, `loggedMinutes`, `longRun` to `packages/plan-domain/src/focus/`, importing from `./blocks` and `./finish`, with `settings` replaced by `rhythm` in `blockOf`'s argument. The cases of `parseSettings`, `parseSitting`, `runsOut` and `finishedIn` stay in the module.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-domain:test` — expected: FAIL, the modules do not exist.
- [ ] **Step 3: Move the code.** `GlassSettings` in the module becomes `FocusRhythm & { still: boolean; face: GlassFace }`; `GlassFace`, `FACES`, `runsOut`, `parseSettings`, `parseSitting`, `GLASS_DEFAULTS` and `finishedIn` stay in the module and import the rest from `@lc/plan-domain/focus`. Keep every TSDoc comment with its declaration.
- [ ] **Step 4: Run** `pnpm exec nx run-many -t test typecheck -p @lc/plan-domain @lc/planner` — expected: PASS.
- [ ] **Step 5: Run** `pnpm run check` — expected: PASS, including the new area override.

### Task 2: The queue and the session to time

**Files:**
- Create: `packages/plan-domain/src/focus/queue.ts`, `queue.test.ts`
- Modify: `modules/planner/src/pages/focus/ui/FocusPage.tsx` (the `open` … `listed` lines, the `QUEUE` and `MISSED` constants)

**Interfaces:**
- Produces:
  - `interface FocusQueue { open: PlanEvent[]; queue: PlanEvent[] }`
  - `focusQueue(plan: Plan, now: number | null): FocusQueue` — `now` is Minsk wall-clock ms as the page's `now`; `open` is every session not done by start; `queue` is at most 6, of which at most 3 missed on earlier days, hidden calendars left out.
  - `sessionToTime(q: FocusQueue, at: { now: number | null; picked: string | undefined; timed: string | null; running: boolean }): PlanEvent | null` — the order the page uses today: the running one, the picked, the paused, in progress, upcoming, `queue[0]`, `open[0]`.

- [ ] **Step 1: Write `queue.test.ts`** over `fixturePlan` from `../fixtures`, one test per rule: at most 6 listed; at most 3 missed, the most recent; a hidden calendar's sessions are out of `queue` and still in `open`; `now: null` lists from the start; and for `sessionToTime` one test per rung of the order, each built so the lower rungs would answer differently.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-domain:test` — expected: FAIL.
- [ ] **Step 3: Implement** by moving the page's lines; the page calls the two functions and keeps `listed`.
- [ ] **Step 4: Run** `pnpm exec nx run-many -t test typecheck -p @lc/plan-domain @lc/planner` — expected: PASS.

### Task 3: The state and its commands

**Files:**
- Create: `packages/plan-domain/src/focus/state.ts`, `commands.ts`, `commands.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface FocusWatch { uid: string; startedAt: number | null; banked: number; began: number }
  interface FocusState { revision: number; watch: FocusWatch | null; rhythm: FocusRhythm; sitting: Sitting | null }
  const EMPTY_FOCUS: FocusState // revision 0, no watch, RHYTHM_DEFAULT, no sitting
  elapsedAt(watch: FocusWatch | null, at: number): number
  type FocusCommand = { revision: number; at: number } & (
    | { type: 'start'; uid: string }
    | { type: 'pause' }
    | { type: 'reset' }
    | { type: 'finish'; as?: 'measured' | { recalled: number } }
    | { type: 'restore'; watch: FocusWatch }
    | { type: 'rhythm'; rhythm: FocusRhythm }
    | { type: 'break' }
    | { type: 'skip' })
  /** Every command but finish; the answer's revision is state.revision + 1. `at` is already within bounds. */
  reduceFocus(state: FocusState, command: Exclude<FocusCommand, { type: 'finish' }>, at: number): FocusState
  type FinishStep =
    | { kind: 'log'; change: PlanChange; minutes: number; cleared: FocusWatch; next: FocusState }
    | { kind: 'confirm'; minutes: number; run: LongRun; next: FocusState }
    | { kind: 'idle' }
  finishStep(state: FocusState, session: PlanEvent, as: 'measured' | { recalled: number } | undefined, at: number): FinishStep
  ```
- Semantics, each the page's own today:
  - `start` of the timed uid resumes (`banked = elapsedAt`, `began` kept); of another uid starts from 0 with `began = at`. Either way a break of that uid ends (`restUntil = null`).
  - `pause` banks to `at`; nothing changes when not running.
  - `reset` clears `watch` and `sitting`.
  - `restore` holds `watch` as given, stopped (`startedAt: null`).
  - `rhythm` stores the rhythm with minutes clamped to `WORK_MINUTES` and `REST_MINUTES`; when `mode` changed and something is timed, the glass turns: `sitting = { uid, from: elapsedAt, restUntil: null, rest: 0 }`.
  - `break` needs a rhythm and a timed session, else no change: pauses, and `sitting = { uid, from: elapsedAt, restUntil: at + rest, rest }`.
  - `skip`: `sitting = { uid, from: elapsedAt, restUntil: null, rest: 0 }`, the stopwatch untouched.
  - A command that changes nothing still answers `revision + 1`.
  - `finishStep`: `idle` when nothing is timed or `session.uid` is not the timed uid. Otherwise the record is `finishRecord(elapsed, began, at)` and the run `longRun(elapsed, planned, began, at)`. No long run, or `as: 'measured'` → `log` with `{ type: 'session.finish', uid, ...record }`. `as: { recalled }` → `log` with `{ type: 'event.patch', uid, patch: { done: true, actual: recalled } }` and `minutes: recalled`. A long run with no `as` → `confirm`, `next` paused at `at`. `log`'s `next` has no watch and no sitting; `cleared` is the watch stopped at `at`.

- [ ] **Step 1: Write `commands.test.ts`**: one test per bullet above with literal numbers (for example start at `1_000`, pause at `61_000` → `banked: 60_000, startedAt: null`), plus: a long run is one of 3 h against a 60 min session; `recalled: 45` logs 45; revision moves by exactly one in every case.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-domain:test` — expected: FAIL.
- [ ] **Step 3: Implement** `state.ts` and `commands.ts`; export both from `index.ts`.
- [ ] **Step 4: Run** the same — expected: PASS.

### Task 4: The snapshot, the parser, the schema and the fixtures

**Files:**
- Create: `packages/plan-domain/src/focus/snapshot.ts`, `parse.ts`, `schema.ts`, `protocol.test.ts`, `fixtures/snapshot-idle.json`, `snapshot-running.json`, `snapshot-resting.json`, `snapshot-reader.json`, `commands.json`, `transitions.json`

**Interfaces:**
- Produces:
  ```ts
  interface FocusSession { uid: string; title: string; calendar: string; color: string; start: string; end: string; planned: number }
  interface FocusBlock { kind: 'work' | 'rest'; length: number; from: number; until: number | null; key: string }
  interface FocusSnapshot {
    state: FocusState; now: number; queue: FocusSession[]; current: string | null
    block: FocusBlock | null; canCommand: boolean
  }
  focusSnapshot(plan: Plan, state: FocusState, now: number, canCommand: boolean): FocusSnapshot
  parseFocusCommand(input: unknown): FocusCommand   // throws an Error whose message names the field at fault
  parseFocusState(input: unknown): FocusState       // lenient: anything unreadable gives EMPTY_FOCUS
  FOCUS_SNAPSHOT_SCHEMA, FOCUS_COMMAND_SCHEMA       // JSON Schema 2020-12
  ```
- `planned` is minutes; `color` is the calendar's `color` from the plan; `start` and `end` are the plan's Minsk strings. `queue` is `focusQueue(plan, toMinsk(now)).queue` with the timed session first when the queue does not hold it. `current` is `sessionToTime` with no pick. `block` is null when nothing is timed; for work `from` is the stopwatch ms the block began and `until` null, for rest `until` is `restUntil`; `key` and `length` are `blockOf`'s.
- `transitions.json` is an array of `{ name, state, command, at, after }`; it covers `start`, `pause`, resume, `reset`, `break`, `skip`.

- [ ] **Step 1: Write `protocol.test.ts`**, in the manner of `protocol/schema.test.ts`: every `snapshot-*.json` fits `FOCUS_SNAPSHOT_SCHEMA`; every entry of `commands.json` fits `FOCUS_COMMAND_SCHEMA` and passes `parseFocusCommand` unchanged; every transition gives `after` from `reduceFocus`; `focusSnapshot(fixturePlan, …)` output fits the schema for an idle, a running and a resting state; `parseFocusCommand` rejects an unknown `type`, a missing `revision`, a `recalled` outside 5…1440 and a `uid` that is not a string; `parseFocusState` gives `EMPTY_FOCUS` for `null`, `'{'`-style garbage objects and a negative `banked`.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-domain:test` — expected: FAIL.
- [ ] **Step 3: Implement**, writing the fixtures by hand from `fixturePlan`'s first sessions.
- [ ] **Step 4: Run** the same — expected: PASS. Then `pnpm run check`.

### Task 5: The ports and the service

**Files:**
- Create: `packages/plan-service/src/ports/focus.ts`, `testing/contracts/focus.ts`, `services/focus.ts`, `services/focus.test.ts`
- Modify: `ports/index.ts` (`PlanPorts.focus`, `PlanPorts.focusFeed`), `testing/memory.ts`, `testing/memory.test.ts`, `testing/index.ts`, `services/create.ts`, `parse.ts` (re-export nothing new: the route parses with the domain's `parseFocusCommand`), `src/index.ts`

**Interfaces:**
- Consumes: Task 3 and 4.
- Produces:
  ```ts
  /** In every implementation one person never reads another's state, and a write whose `expected` is not the stored revision stores nothing. */
  interface FocusStore {
    read(owner: UserId): Promise<FocusState>                       // EMPTY_FOCUS when none
    write(owner: UserId, next: FocusState, expected: number): Promise<Result<void, 'conflict'>>
  }
  /** A ping per stored change, in order, to the listeners of that person only. */
  interface FocusFeed {
    publish(owner: UserId): void
    subscribe(owner: UserId, listener: () => void): () => void
  }
  interface FocusReply {
    snapshot: FocusSnapshot
    finished?: { uid: string; minutes: number; paused: number; cleared: FocusWatch }
    confirm?: { minutes: number; overnight: boolean }
  }
  interface FocusService {
    view(actor: Actor): Promise<Result<FocusSnapshot, PlanFailure>>
    command(actor: Actor, command: FocusCommand): Promise<Result<FocusReply, PlanFailure>>
    /** Calls `listener` with a fresh snapshot after every change of the state or the plan; the answer stops it. */
    watch(actor: Actor, listener: (snapshot: FocusSnapshot) => void): Promise<Result<() => void, PlanFailure>>
  }
  createFocusService(ports: PlanPorts, plans: PlanService): FocusService
  describeFocusStore(name, make), describeFocusFeed(name, make)   // contract suites
  ```
- Rules of the service:
  - `view` reads the plan through `plans` (so access is checked there). `canCommand` is true only for access `'owner'`; otherwise the snapshot carries `EMPTY_FOCUS` and the store is not read.
  - `command`: not the owner → `forbidden`. `command.revision !== stored.revision` → `conflict`. `at` is `min(clock.now(), max(command.at, watch?.startedAt ?? command.at))`.
  - `finish`: the session is looked up among the plan's open sessions; missing → `{ kind: 'invalid', index: 0, message: 'That session is no longer open' }`, nothing stored. `log` applies the change with `plans.apply` first and writes the state only when that succeeded; `paused` in `finished` is the record's, 0 for a recalled time.
  - After every stored state `focusFeed.publish(owner)`. `createPlanServices` also publishes for the owner after a plan save by this process.
  - `watch`: while at least one listener exists, a 3 s interval reads `plans.revision` and pings when it moved; the interval is cleared with the last listener.

- [ ] **Step 1: Write the contract suites and `focus.test.ts`** over `createMemoryPorts`: start then view shows the watch; two commands at one revision → the second is `conflict` and the state holds one change (Review Focus 1); `at` an hour ahead is stored as `clock.now()`, `at` before `startedAt` as `startedAt` (2); `finish` of a session marked done by another change → `invalid` and the watch unchanged (3); `finish` of an ordinary run stores `session.finish`, clears the watch and answers `finished`; a 3 h run of a 60 min session answers `confirm` and leaves the watch paused; `as: { recalled: 45 }` stores `event.patch`; a reader's `view` has `canCommand: false` and `command` is `forbidden`; `watch` calls the listener after a command and after a plan apply, and with fake timers after `ports.plans` is written directly; stopping the last listener leaves no timer (`vi.getTimerCount() === 0`) (5).
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-service:test` — expected: FAIL.
- [ ] **Step 3: Implement** the ports, the memory store and feed in `createMemoryPorts`, the service, and `focus: FocusService` in `PlanServices`.
- [ ] **Step 4: Run** the same and `pnpm exec nx run @lc/mcp:typecheck` — expected: PASS.

### Task 6: The file store and the in-process feed

**Files:**
- Create: `packages/plan-data/src/fs/focus.ts`, `packages/plan-data/src/local/feed.ts`
- Modify: `packages/plan-data/src/fs/index.ts` (`FsPorts.focus`), `fs/fs.test.ts`, `local/index.ts`, `.gitignore` (`packages/plan-data/data/focus.json`), `docs/architecture.md` ("Where the files are"), root `CLAUDE.md` (the data-files bullet)

**Interfaces:**
- Consumes: `FocusStore`, `FocusFeed`, `describeFocusStore`, `describeFocusFeed`, `parseFocusState`.
- Produces: `createFsFocus(dir: string): FocusStore` — `focus.json` in the data directory for `LOCAL_OWNER`, `people/<owner>/focus.json` otherwise, written with `writeJsonAtomic`; `createProcessFeed(): FocusFeed`.

- [ ] **Step 1: Add to `fs.test.ts`** `describeFocusStore('fs focus', …)` over a temporary directory, and: a missing file, an empty file and `{"revision":"x"}` each read as `EMPTY_FOCUS`, and a write at revision 0 then succeeds (Review Focus 4). Add `describeFocusFeed('process feed', …)`.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/plan-data:test` — expected: FAIL.
- [ ] **Step 3: Implement** and wire both into `localPorts`.
- [ ] **Step 4: Run** the same — expected: PASS.

### Task 7: The routes

**Files:**
- Create: `apps/web/src/routes/api/focus.ts`, `apps/web/src/routes/api/focus.events.ts`, `apps/web/src/server/focus.ts`
- Modify: `README.md` (the API list, if it names the `/api/plan-*` routes)

**Interfaces:**
- Consumes: `services.focus`, `parseFocusCommand`, `respond`, `failed`, `actorOf`.
- Produces:
  - `GET /api/focus` → the snapshot, `Cache-Control: no-store`.
  - `POST /api/focus` → `200 { ok: true, snapshot, finished?, confirm? }`; unreadable body → `422 { ok: false, problem: { message } }`; `conflict` → `409 { ok: false, problem, snapshot }` with the current snapshot; other failures through `failed`.
  - `GET /api/focus/events` → `text/event-stream`, `Cache-Control: no-store`: first `event: focus` with the snapshot as `data:` on one line, the same on every change, and a `: ping` comment every 25 s. The request's abort signal stops the listener and the ping.
  - `getFocus()` and `sendFocus(command)` server functions for the route loader, in the manner of `server/plan.ts`.

- [ ] **Step 1: Implement** the three files. There is no route test harness in `apps/web`; the rules are tested in Task 5.
- [ ] **Step 2: Verify by hand.** Start `pnpm run dev`, then:
  `curl -s localhost:3000/api/focus | head -c 300` — expected: JSON with `"state"` and `"queue"`.
  `curl -sN localhost:3000/api/focus/events & sleep 1; curl -s -X POST localhost:3000/api/focus -d '{"type":"start","uid":"<a uid from the queue>","revision":<state.revision>,"at":'$(($(date +%s)*1000))'}'` — expected: the POST answers `"ok":true`, and the stream prints a second `event: focus` whose state has `startedAt`. Repeat the same POST — expected: HTTP 409 with a `snapshot`. Kill the stream; send `reset` to leave the state clean.
- [ ] **Step 3: Run** `pnpm exec nx run @lc/web:typecheck` and `pnpm run check` — expected: PASS.

### Task 8: The Focus page on the shared stopwatch

**Files:**
- Create: `modules/planner/src/pages/focus/model/use-shared-watch.ts`, `use-shared-watch.test.ts`
- Modify: `model/use-stopwatch.ts`, `model/use-glass.ts`, `ui/FocusPage.tsx`, `ui/FocusPage.stories.tsx`, `modules/planner/src/pages/focus/index.ts`, `modules/planner/src/index.ts`, `packages/i18n/messages/{ru,en,es}.json`

**Interfaces:**
- Consumes: `FocusSnapshot`, `FocusCommand`, `reduceFocus`, `elapsedAt`, `FocusWatch` from `@lc/plan-domain/focus`.
- Produces, exported from `@lc/planner`:
  ```ts
  interface FocusReply { snapshot: FocusSnapshot; finished?: {…}; confirm?: {…} }   // the route's 200 body without `ok`
  interface FocusSource {
    /** The snapshot the route's loader read */
    initial: FocusSnapshot
    /** Rejects when the server cannot be reached; a conflict resolves with the server's snapshot and `conflict: true` */
    send(command: FocusCommand): Promise<FocusReply & { conflict?: true }>
    /** Calls `onSnapshot` for every event and `onOnline` as the stream opens and drops; the answer closes it */
    subscribe(onSnapshot: (snapshot: FocusSnapshot) => void, onOnline: (online: boolean) => void): () => void
  }
  ```
  `FocusPage` gains `focus?: FocusSource | undefined`. Without it, or when `focus.initial.canCommand` is false, the page uses today's `localStorage` stopwatch and glass unchanged.
- The pure core of the hook is a reducer, tested without React:
  ```ts
  interface SharedWatch { server: FocusSnapshot; offset: number; pending: FocusCommand | null; online: boolean }
  sharedOf(snapshot: FocusSnapshot, clientNow: number): SharedWatch            // offset = snapshot.now - clientNow
  shown(shared: SharedWatch): FocusState                                        // server state with `pending` applied by reduceFocus
  pressed(shared: SharedWatch, command: FocusCommand): SharedWatch              // unchanged when a press is pending
  answered(shared: SharedWatch, snapshot: FocusSnapshot, clientNow: number): SharedWatch   // clears pending
  ```
- `useSharedWatch(source)` answers the `Stopwatch` interface the page has today (`ready`, `timed`, `running`, `began`, `elapsedAt`, `start`, `pause`, `reset`, `snapshot`, `restore`) plus `waiting: boolean` and `offline: boolean`, and the glass's shared half (`rhythm`, `sitting`, `choose`, `setMinutes`, `take`, `skip`, `reset`). `useGlass` takes that half from it when shared and from `localStorage` when not; `still` and `face` stay in `localStorage` (`learning-curve:focus-breaks`) either way.
- Finish when shared: the page sends `finish`; `finished` drives the same `Logged` summary and Undo it shows now (Undo stores `event.patch { done: false }` through `onChange`, then sends `restore` with `finished.cleared`); `confirm` opens `LoggedTimeDialog`, whose two answers send `finish` with `as: 'measured'` or `as: { recalled }`.
- A press while the server is unreachable stays pending and is sent again when `onOnline(true)` arrives. While `waiting`, the stopwatch buttons are disabled.
- Once, on mount with a source that can command: a stopwatch found under `learning-curve:focus` is sent as `restore` when `initial.state.watch` is null; in every case the keys `learning-curve:focus` and `learning-curve:focus-glass` are then removed (Review Focus 6).
- Messages (key: en / ru / es):
  - `focus_waiting`: `Waiting for the planner…` / `Ждём ответа планировщика…` / `Esperando al planificador…`
  - `focus_offline`: `No connection to the planner. The timer keeps counting; your last press is sent when it is back.` / `Нет связи с планировщиком. Таймер идёт; последнее нажатие отправится, когда связь вернётся.` / `Sin conexión con el planificador. El temporizador sigue; la última pulsación se enviará al volver.`
  - `focus_changed_elsewhere`: `The timer was changed on another device.` / `Таймер изменили на другом устройстве.` / `El temporizador se cambió en otro dispositivo.`

- [ ] **Step 1: Write `use-shared-watch.test.ts`** for the reducer: `shown` after `pressed(start)` is running at once; a second `pressed` while pending changes nothing; `answered` replaces the state and clears pending; with `snapshot.now` 5 000 ms ahead of `clientNow`, the reading at `clientNow + 1 000` of a watch started at `snapshot.now` is 1 000; the migration decision as a pure function `migrated(local: StopwatchState | null, server: FocusWatch | null): FocusWatch | null` gives the local one stopped when the server has none and null when the server has one.
- [ ] **Step 2: Run** `pnpm exec nx run @lc/planner:test` — expected: FAIL.
- [ ] **Step 3: Implement** the reducer, the hook, the page changes and the three messages. Show `focus_offline` and `focus_changed_elsewhere` (after a conflict) where the page shows its `note`.
- [ ] **Step 4: Add stories** to `FocusPage.stories.tsx`: one with a `focus` source whose `send` resolves from `reduceFocus`, one whose `send` never resolves (waiting), one that reports offline. The existing stories pass no source and must stay as they are.
- [ ] **Step 5: Run** `pnpm exec nx run-many -t test typecheck lint lint:fsd -p @lc/planner`, `pnpm run check:i18n` and `pnpm run stand:test` — expected: PASS.

### Task 9: The host's source, and the whole thing together

**Files:**
- Create: `apps/web/src/lib/focus-source.ts`
- Modify: `apps/web/src/routes/focus.tsx`, `docs/architecture.md` ("Adding things": a line on the focus protocol), `README.md` if it describes the Focus page's stopwatch

**Interfaces:**
- Consumes: `FocusSource` from `@lc/planner`, `getFocus`, the routes of Task 7.
- Produces: `focusSource(initial: FocusSnapshot, onPlanMoved: () => void): FocusSource` — `send` is `fetch('/api/focus', { method: 'POST' })`, a 409 resolving with `{ snapshot, conflict: true }` and a network error rejecting; `subscribe` is an `EventSource` on `/api/focus/events` (its own reconnect is kept), reporting `open` and `error` as online and offline, and calling `onPlanMoved` when a snapshot's `queue` or a `finished` reply shows the plan changed.

- [ ] **Step 1: Wire the route.** The loader also reads `getFocus()`; the component builds the source once and passes `focus={source}`; `onPlanMoved` is `router.invalidate()`.
- [ ] **Step 2: Verify in two browser windows** on `pnpm run dev` at `/focus`: Start in one shows running in the other within a second; Pause in the other stops both; with the dev server stopped the timer keeps counting and shows the offline line, and a press made then is applied after the server is started again; Finish in one logs the session and clears both; Undo gives the time back in both; a long run (edit `focus.json`'s `began` and `banked` by hand to 3 h) asks before logging. With `PLAN_READONLY=1` the page still times, in that browser only.
- [ ] **Step 3: Run the final gate** `pnpm run check && pnpm run test && pnpm run build` — expected: PASS. Leave the tree uncommitted and report the files changed.
