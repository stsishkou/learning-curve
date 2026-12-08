# Shift Later Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The reminder mark's card gets a third button, Shift later, that moves the event and pushes every event it
would now overlap; the mark and its buttons work for any timed event that has a reminder.

**Architecture:** The `postpone` press of the focus protocol gains `push: true`. A pure function in
`@lc/plan-domain/focus` answers every move as a list of `PlanChange` values, and the focus service applies the list
as one update. The Mac app adds a button, a setting and reminds of any event; it holds no plan rule.

**Tech Stack:** TypeScript 7 (Vitest), Swift 6 (Swift Testing, SwiftUI).

**Spec:** `docs/superpowers/specs/2026-12-08-shift-later-design.md`

## Global Constraints

- No `any`, no `as`, no `!` in TypeScript; times are Minsk wall-clock, through the helpers of `plan-domain/src/core`.
- The focus types, `parseFocusCommand`, the schema and the fixtures change together; the Swift client decodes the
  same fixtures.
- An event has a reminder when it is not all-day and its `reminder` is not `'off'`.
- A shift moves the whole chain or nothing, and is one update.
- Mac strings go into `apps/apple/Mac/Localizable.xcstrings` in ru, en and es.
- Comments say why, never what. Commits are Conventional Commits, staged by path, never `git add packages`.
- After the TypeScript tasks: `pnpm run check && pnpm run test`. After the Swift tasks:
  `pnpm exec nx run @lc/apple:swift-test && pnpm exec nx run @lc/apple:xcode-build`.

## Review Focus

1. Two events that start together right after the pressed one: both are pushed and stay side by side (Task 1).
2. An event that already lay over the pressed one before the press: it stays where it is (Task 1).
3. A repeat in the chain: that day's occurrence moves, the series keeps its hours (Task 1).
4. A chain whose last event would end after midnight: nothing moves, not even the pressed event (Task 1).
5. A personal event's mark for a reader, who may not command: a click still hides it, and it has no Later (Task 3).

---

### Task 1: The chain, in the domain and the protocol

**Files:**
- Modify: `packages/plan-domain/src/focus/postpone.ts`, `postpone.test.ts`, `commands.ts`, `parse.ts`, `schema.ts`,
  `index.ts`, `fixtures/commands.json`, `protocol.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface PostponeOptions {
    /** Also move each event the move would now overlap */
    push?: boolean
    /** The event on the stopwatch, which never moves */
    timed?: string | null
  }
  export function postponeSteps(
    plan: Plan, uid: string, now: number, minutes: number, options?: PostponeOptions,
  ): PlanChange[] | null
  ```
  It replaces `postponeStep`. The press becomes `{ type: 'postpone'; uid: string; minutes: number; push?: true }`.

- [ ] **Step 1: Write the failing tests** in `postpone.test.ts`. Point the `slot` helper at `postponeSteps` (first
  change's patch) and add a second plan for the chain:

```ts
const day: Plan = {
  ...plan,
  events: [
    event('one', '2026-12-02T13:00', '2026-12-02T14:00'),
    event('two', '2026-12-02T14:00', '2026-12-02T15:00', { kind: 'personal' }),
    event('twin', '2026-12-02T14:00', '2026-12-02T14:30'),
    event('three', '2026-12-02T18:00', '2026-12-02T19:00'),
  ],
}
const moves = (source: Plan, uid: string, now: string, minutes: number, timed: string | null = null) =>
  postponeSteps(source, uid, parseLocal(now), minutes, { push: true, timed })

test('a shift pushes what the move would overlap and leaves the rest', () => {
  expect(moves(day, 'one', '2026-12-02T12:50', 10)).toEqual([
    { type: 'event.patch', uid: 'one', patch: { start: '2026-12-02T13:10', end: '2026-12-02T14:10' } },
    { type: 'event.patch', uid: 'two', patch: { start: '2026-12-02T14:10', end: '2026-12-02T15:10' } },
    { type: 'event.patch', uid: 'twin', patch: { start: '2026-12-02T14:10', end: '2026-12-02T14:40' } },
  ])
})

test('a pushed event pushes the next, and a gap ends the chain', ...)
// one 13–14, two 14–15, next 15:05–16:00, three 18–19; shift one by 10:
// two → 14:10–15:10, next → 15:10–16:05, three absent from the list

test('what lay over the event before the press stays', ...)
// over 13:30–14:30 beside one 13–14: only `one` is in the list

test('an event without a reminder, a finished session and the one on the stopwatch are not pushed', ...)
// two with reminder 'off' | done: true | timed: 'two' → only `one` moves; an all-day event that day is never listed

test('a repeat is moved for that day only', ...)
// two with rrule 'FREQ=DAILY', start 2026-12-01T14:00 → its change is
// { type: 'event.detach', uid: 'two', day: '2026-12-02', start: '2026-12-02T14:10', end: '2026-12-02T15:10' }
// and pressing the repeat itself answers a detach as the first change

test('a chain that would run past midnight moves nothing', ...)
// one 21:30–22:30, two 22:30–23:55; shift one by 10 → null

test('without push only the event itself moves, whatever its kind', ...)
// postponeSteps(day, 'two', 13:50, 10) → one event.patch for the personal event
```

  In `protocol.test.ts` add: `push: true` parses and is kept; `push: false` or `push: 1` throws; the schema takes
  the fixture. Add to `fixtures/commands.json` a second postpone with `"push": true`.

- [ ] **Step 2: Run** `pnpm exec vitest run packages/plan-domain/src/focus` — the new tests fail.

- [ ] **Step 3: Implement.** The pressed event's own move is today's rule, unchanged. The chain:

```ts
// `moved` starts with the pressed event: { was: its old end, now: its new end }.
// Candidates: occurrences of the day of `from` (hidden calendars left out), other than the pressed event,
// that may be pushed and start at or after the pressed event's old start, by start then uid.
for (const next of candidates) {
  const pushers = moved.filter((m) => next.s >= m.was && next.s < m.now)
  if (pushers.length === 0) continue
  const start = Math.max(...pushers.map((m) => m.now))
  moved.push({ was: next.e, now: start + (next.e - next.s) })
  // its change: event.detach for an occurrence of a repeat, event.patch otherwise
}
// Any `now` past the day's last minute (the same check Later uses) → null.
```

  One exported predicate says whether an event may be pushed:
  `mayBePushed(event: PlanEvent, timed: string | null): boolean` — not all-day, `reminder !== 'off'`, not `done`,
  not `timed`. The pressed event must pass it too, else null. A pressed repeat is found as its occurrence on the day
  of `now`. Parser: `push` is `true` or left out, as `pull` is. Schema: `push: { const: true }`.

- [ ] **Step 4: Run** `pnpm exec vitest run packages/plan-domain/src/focus` — all pass.
- [ ] **Step 5: Commit** `feat(plan-domain): a postponed event can push what follows it`

### Task 2: The service applies the chain

**Files:**
- Modify: `packages/plan-service/src/services/focus.ts`, `focus.test.ts`

**Interfaces:**
- Consumes: `postponeSteps` and `PostponeOptions` from Task 1.

- [ ] **Step 1: Write the failing tests** in `focus.test.ts`:
  - "a shift moves the session and the one after it as one step": add a personal event that starts where
    `hourLong` ends, send `{ type: 'postpone', uid, minutes: 10, push: true }`, expect both ten minutes later and
    one `services.plans.undo` to put both back.
  - "a personal event is put off like a session": postpone the added event, expect it moved.
  - Keep "a session on the stopwatch, or one that is not open, is not put off".
- [ ] **Step 2: Run** `pnpm exec vitest run packages/plan-service/src/services/focus.test.ts` — the new tests fail.
- [ ] **Step 3: Implement.** In the `postpone` branch: `NOT_OPEN` when no event of that uid is left undone,
  `BEING_TIMED` as today, then `postponeSteps(plan, uid, toMinsk(at), minutes, { push: command.push === true,
  timed: state.watch?.uid ?? null })`; null is `NO_ROOM`; apply the list in one `plans.apply`. Reword the three
  failures from "session" to "event".
- [ ] **Step 4: Run** `pnpm run check && pnpm run test` — pass.
- [ ] **Step 5: Commit** `feat(plan-service): put off any event with a reminder, and push what follows`

### Task 3: FocusKit reminds of any event and sends the push

**Files:**
- Modify: `apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusPress.swift`, `FocusCommand.swift`,
  `Reminders/Reminder.swift`, `Reminders/ReminderBoard.swift`
- Test: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift`, `ProtocolTests.swift`

**Interfaces:**
- Produces: `FocusPress.postpone(uid: String, minutes: Int, push: Bool)`;
  `Reminder.later(in: FocusSnapshot, minutes: Int, push: Bool = false) -> FocusPress?`;
  `Reminder.hidesOnPress: Bool` (true for a `.session` reason whose row is `.event`).

- [ ] **Step 1: Write the failing tests.**
  - `ProtocolTests`: the fixtures hold `.postpone(uid: "certs-015@learning-curve", minutes: 10, push: true)` beside
    the one without; a press without push encodes no `push` key.
  - `ReminderBoardTests`: rename `onlyAnOpenSessionOffTheStopwatchReminds` to
    `anOpenSessionOrAnEventOffTheStopwatchReminds` and expect an `.event` row to be due, a `.done` and a `.skipped`
    one not; `shiftLaterAsksForThePush` (`later(in:minutes:push: true)` → `.postpone(…, push: true)`, nil for a
    block and a reader); `anEventsMarkHidesOnAPress` (`hidesOnPress` true for `.event`, false for `.open`, `.work`,
    `.rest`; `press(in:)` nil for an `.event` row).
- [ ] **Step 2: Run** `pnpm exec nx run @lc/apple:swift-test` — fails to build or fails the new tests.
- [ ] **Step 3: Implement.** `ReminderBoard.start` takes `.open` and `.event` rows. `Reminder.press` answers nil
  for an `.event` row. The command decodes `push` as an optional `true` and encodes it only when set.
- [ ] **Step 4: Run** `pnpm exec nx run @lc/apple:swift-test` — pass.
- [ ] **Step 5: Commit** `feat(apple): remind of any event, and ask the server to push what follows`

### Task 4: The card's third button and its setting

**Files:**
- Modify: `apps/apple/Mac/ReminderMark/MarkCard.swift`, `MarkView.swift`, `MarkPanelController.swift`,
  `Mac/Settings/AppSettings.swift`, `ReminderSettingsView.swift`, `Mac/Localizable.xcstrings`,
  `Mac/Debug/Snapshots.swift` if it lists the card's poses

**Interfaces:**
- Consumes: Task 3's `later(in:minutes:push:)` and `hidesOnPress`.
- Produces: `AppSettings.markShift: Bool`, key `markShift`, default `true`.

- [ ] **Step 1:** `MarkCard` takes `shift: (() -> Void)?` and shows a third chip after Later: title "Shift later",
  symbol `arrow.right.to.line`, help "Move it about \(move) min later, and what follows out of its way". Widen
  `MarkCard.width` until the three chips and a long title fit on one line; it stays inside `MarkView.canvas`.
- [ ] **Step 2:** `MarkPanelController`: `shift()` sends `later(…, push: true)`; `pressed()` on a reminder with
  `hidesOnPress` hides it for good (its id in `snoozed` with `.infinity`, which `ReminderBoard.kept` drops with the
  reminder). `MarkView` passes `shift` when `state.movable && settings.markShift`.
- [ ] **Step 3:** Settings: a toggle under the Later picker, disabled when Later is off: "Shift later" / "A second
  button that also moves the events the move would overlap, each to the end of the one before it." Reword the
  Later and A bit later captions from "session" to "event".
- [ ] **Step 4:** Add every new string to `Localizable.xcstrings` in ru, en and es.
- [ ] **Step 5: Run** `pnpm exec nx run @lc/apple:swift-test && pnpm exec nx run @lc/apple:xcode-build` — pass.
  Take the card's picture with the debug snapshots and look at it: three chips, nothing cut.
- [ ] **Step 6: Commit** `feat(apple): shift later on the reminder mark's card`

### Task 5: The rules, the guide and the skill

**Files:**
- Modify: `docs/specs/desktop-app-mark.md`, `apps/apple/README.md`,
  `.claude/skills/planner-scheduling/features/placement/README.md`, the guide or
  `.claude/skills/guide-coverage/untold.md` as the `guide-coverage` skill says

- [ ] **Step 1:** Open the `rule-specs` and `guide-coverage` skills and follow them. In the spec: replace the
  Later rule with one for any event with a reminder and repoint its pins; add MAC-mark-shift (the seven rules of the
  design, pinned to Task 1's and Task 2's tests) and MAC-mark-event (the mark shows for any timed event with a
  reminder; a click on one that is no session hides it), each with the owner's words of 2026-12-08 as its Why.
- [ ] **Step 2:** In the placers leaf add the row for Shift later (reads none of the room rules, moves by overlap
  alone), the owner's intent with its date, and under Open: "an event that must not move (`fixed`), owner
  2026-12-08, size S"; set `Reviewed`.
- [ ] **Step 3: Run** `node .claude/skills/rule-specs/scripts/check-specs.mjs &&
  node .claude/skills/planner-scheduling/scripts/check-skill.mjs &&
  node .claude/skills/guide-coverage/scripts/check-guide.mjs && pnpm run check && pnpm run test && pnpm run build`
- [ ] **Step 4: Commit** `docs(apple): rules of shift later and of a mark for any event`
