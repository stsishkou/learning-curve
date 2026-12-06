# Reminder Mark Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A small breathing mark on the Mac desktop that reminds of a session start or a block's end, grows louder as
time runs out, answers on hover and acts on click.

**Architecture:** The server's snapshot gains each session's own `reminder`. Everything that decides (what is due,
how loud, where, the hop's arc) is pure code in `FocusKit/Reminders`, tested with Swift Testing. `Mac/ReminderMark`
only draws and moves two borderless panels: a small one for the mark, and a click-through one over the screen while
a hop draws its path.

**Tech Stack:** TypeScript (plan-domain, Vitest), Swift 6, SwiftUI, AppKit (`NSPanel`, `NSVisualEffectView`), Swift
Testing. No third-party packages.

**Spec:** `docs/superpowers/specs/2026-12-06-reminder-mark-design.md`

## Global Constraints

- MAC-no-plan-rules: the Mac sends only existing presses (`start`, `break`); no new command.
- MAC-server-clock: every time is read against `FocusModel.serverNow`.
- One type per file. Comments only for a why. Every string a person reads is in `Mac/Localizable.xcstrings` in ru, en
  and es; the key is the English text.
- The focus protocol's types, `parse.ts`, `schema.ts`, the fixtures and the Swift types change in one commit.
- After each Swift task: `pnpm exec nx run @lc/apple:swift-test && pnpm exec nx run @lc/apple:xcode-build`. After the
  TypeScript task: `pnpm run check && pnpm run test`.
- Stage by path. `packages/plan-data/data/*` is the owner's and is never staged.
- Conventional Commits, no attribution trailer.

## Review Focus

- A session with `reminder: 0`: the mark appears at the start, at full urgency, with no division by zero.
- A session whose `start` cannot be read as a moment: it gives no reminder and breaks nothing.
- A reader (`canCommand == false`): the mark shows, a click sends nothing.
- A snooze outlives its reason: an entry for a reason no longer due is dropped, the table does not grow.
- The screen changes (a display unplugged) while the mark is shown: it is put back inside a screen.

---

### Task 1: The snapshot carries a session's own reminder

**Files:**
- Modify: `packages/plan-domain/src/focus/snapshot.ts`, `parse.ts`, `schema.ts`, `protocol.test.ts`
- Modify: `apps/apple/FocusKit/Sources/FocusKit/Protocol/FocusSession.swift`
- Create: `apps/apple/FocusKit/Sources/FocusKit/Protocol/SessionReminder.swift`
- Test: `protocol.test.ts`, `apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift`

**Interfaces:**
- Produces (TS): `FocusSession.reminder?: Reminder` (absent when the event has none).
- Produces (Swift): `enum SessionReminder: Codable, Equatable, Sendable { case off, minutes(Double) }` decoding
  `"off"` or a number; `FocusSession.reminder: SessionReminder?`.

- [ ] Test (TS): a plan whose first session has `reminder: 5` gives `queue[0].reminder === 5`, one with `'off'` gives
  `'off'`, the snapshot fits the schema and survives `parseFocusSnapshot`; a session without one has no key.
- [ ] Implement in `row`, `sessionOf` (reject a value `isReminder` refuses), `SESSIONS` (optional property).
- [ ] Test (Swift): `{"reminder":"off"}` and `{"reminder":15}` decode; absent decodes to nil; both encode back.
- [ ] Implement, run both suites, commit `feat(plan-domain): the stopwatch's snapshot carries a session's own reminder`.

### Task 2: What is due

**Files:**
- Modify: `FocusKit/Sources/FocusKit/Sessions/MinskDay.swift`
- Create: `FocusKit/Sources/FocusKit/Reminders/ReminderReason.swift`, `Reminder.swift`, `ReminderRules.swift`,
  `ReminderBoard.swift`
- Test: `FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift`, `DayBoardTests.swift` (the moment)

**Interfaces:**
- `MinskDay.moment(_ local: String) -> Double?`: epoch ms of `YYYY-MM-DDTHH:mm`, nil for anything else.
- `enum ReminderReason: Equatable, Sendable { case session(FocusSession), work, rest }`
- `struct Reminder: Equatable, Sendable { var reason: ReminderReason; var id: String; var left: Double; var lead: Double }`
  (ms; `left` negative past zero; `id` is `session:<uid>:<start>` or `block:<key>`), and
  `func press(in snapshot: FocusSnapshot) -> FocusPress?` (nil for a reader).
- `struct ReminderRules: Equatable, Sendable { var usualLead: Double?; var blocks: Bool }` (minutes; nil: no session
  reminders).
- `enum ReminderBoard { static func due(_ snapshot: FocusSnapshot, serverNow: Double, rules: ReminderRules) -> [Reminder];
  static func shown(_ due: [Reminder], snoozed: [String: Double], serverNow: Double) -> Reminder?;
  static func kept(_ snoozed: [String: Double], due: [Reminder]) -> [String: Double] }`

- [ ] Tests, each named as its rule: a session is due from `start − lead` to `end`; its own reminder beats the usual
  lead; `off` and all-day never remind; a session on the stopwatch, done, or not open does not remind; lead 0 is due
  at the start; an unreadable start gives nothing; a work block's lead is a fifth of it, at most 5 min; a `session`
  rhythm's work block never reminds; a paused work block does not remind; an over block stays due with negative
  `left`; `blocks: false` and `usualLead: nil` silence their reasons; `shown` takes the least `left` and skips a
  snoozed id until its moment; `kept` drops ids not due; `press` is `start(uid)`, `takeBreak`, `start(watch.uid)`
  and nil for a reader.
- [ ] Implement, run `swift-test`, commit `feat(apple): work out which reminder is due`.

### Task 3: How loud, where, and the hop

**Files:**
- Create: `FocusKit/Sources/FocusKit/Reminders/MarkPulse.swift`, `MarkPlace.swift`, `HopPath.swift`, `HopPose.swift`
- Test: `FocusKit/Tests/FocusKitTests/MarkPulseTests.swift`, `MarkPlaceTests.swift`, `HopPathTests.swift`

**Interfaces:**
- `struct MarkPulse: Equatable, Sendable { init(left: Double, lead: Double); let urgency, overdue: Double;
  var size, density, period, swell: Double { get }; var rings: Int { get }; func breath(phase: Double) -> Double }`
  with the spec's table; `lead <= 0` is urgency 1.
- `enum MarkPlace { static let margin: CGFloat = 60; static func spot(in area: CGRect, pointer: CGPoint?,
  from: CGPoint?, using: inout some RandomNumberGenerator) -> CGPoint; static func held(_ point: CGPoint, in area: CGRect) -> CGPoint }`
  (200 pt from the pointer, 220 pt from `from`, the farthest of 12 tries when none fits).
- `struct HopPath: Equatable, Sendable { init(from: CGPoint, to: CGPoint, bendsLeft: Bool); let from, to, control: CGPoint;
  var flight: Double; var duration: Double; func pose(at elapsed: Double) -> HopPose? }` (seconds; wind 0.14,
  land 0.26, flight `clamp(0.42 + 0.00075·distance, 0.52, 1.1)`).
- `struct HopPose: Equatable, Sendable { var point: CGPoint; var squash: Double; var head: Double; var tail: Double; var flying: Bool }`

- [ ] Tests: the table's three columns; urgency is monotone as `left` falls; lead 0; breath is 0 at phase 0 and 1 at
  0.5 before zero; rings 1, 2, 3 at the thresholds; a spot is inside the margin and far from pointer and `from`
  over 200 seeded draws; a tiny area still answers inside it; `held` clamps; a pose starts at `from` squashed
  towards 0.72, ends at `to`, is nil after `duration`, the tail never passes the head, the control is off the
  straight line by 30 % of the distance.
- [ ] Implement, run, commit `feat(apple): the reminder mark's pulse, place and hop`.

### Task 4: Settings

**Files:**
- Create: `Mac/ReminderMark/MarkLook.swift`, `MarkDigits.swift`, `Mac/Settings/ReminderSettingsView.swift`
- Modify: `Mac/Settings/AppSettings.swift`, `SettingsView.swift`, `Mac/Localizable.xcstrings`

**Interfaces:**
- `enum MarkLook: String, CaseIterable, Identifiable { case bead, sonar, smudge }`,
  `enum MarkDigits: String, CaseIterable, Identifiable { case late, never, always }`, both with `name`.
- `AppSettings`: `mark: Bool` (true), `markSessions: Bool` (true), `markBlocks: Bool` (true), `markLead: Int` (10, of
  `leads = [5, 10, 15, 30, 60]`), `markLook` (.bead), `markDigits` (.late), `markMovable: Bool` (true),
  `markFidget: Bool` (true), `markSnooze: Int` (0, of `snoozes = [0, 5, 10, 15]`), and
  `var reminderRules: ReminderRules`.

- [ ] Implement the section "Reminder mark" after "Timer"; add every string in three languages; build; commit
  `feat(apple): settings of the reminder mark`.

### Task 5: The mark on the screen

**Files:**
- Create in `Mac/ReminderMark/`: `MarkState.swift` (observable: the reminder shown, hovered, pose, dragging),
  `MarkPanel.swift`, `MarkPanelController.swift`, `MarkView.swift`, `MarkBody.swift`, `BlurDisc.swift`,
  `MarkCard.swift`, `MarkTint.swift`
- Modify: `Mac/AppModel.swift` (own the controller, feed it on each beat and on a snapshot), `Mac/Debug/Snapshots.swift`

- [ ] The controller shows the panel while `ReminderBoard.shown` answers, at a `MarkPlace.spot` of the pointer's
  screen; follows the pointer to set hover and to let clicks through everywhere but on the mark; a press that did
  not move sends `reminder.press`; one that moved drags when `markMovable`; Later snoozes for `markSnooze` minutes.
- [ ] `MarkView` draws the look from `MarkPulse` in a `TimelineView`, holds the breath on hover and with Reduce
  Motion or `still`, shows the tiny countdown by `markDigits`, and opens `MarkCard`.
- [ ] Pictures `mark-<look>-<stage>.png` and `mark-card.png` in `Snapshots`. Build, run with `-snapshots`, look at
  them. Commit `feat(apple): a reminder mark on the desktop`.

### Task 6: Fidget

**Files:**
- Create: `Mac/ReminderMark/TrailPanel.swift`, `MarkTrailView.swift`
- Modify: `MarkPanelController.swift`

- [ ] Every 30–60 s, when `markFidget` and neither hovered nor dragged, a `HopPath` to a new spot: the mark's panel
  follows `pose.point`, the trail panel (click-through, over the screen) draws the dotted path and the comet from
  `pose.tail` to `pose.head`, and is ordered out on landing. Reduce Motion: the mark moves at once, no trail.
- [ ] Build, commit `feat(apple): the reminder mark hops to a new place and draws its path`.

### Task 7: Rules and the guide

**Files:**
- Modify: `docs/specs/desktop-app.md` (the mark's rules pinned to the tests of tasks 2 and 3, by the rule-specs skill),
  `apps/apple/README.md`, the guide or its untold list (by the guide-coverage skill)

- [ ] Write the rules, run the skills' checks, `pnpm run check`, commit `docs(apple): rules of the reminder mark`.
