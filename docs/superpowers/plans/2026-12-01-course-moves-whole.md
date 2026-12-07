# A Course Moves Whole Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A course moved on the Timeline takes its deadline and its missed sessions along, shows its pause, and can be given a start day or lose its deadline.

**Architecture:** The rule lives in `plan-domain`: `events.shift` gains `deadlines`, the lane model gains `pause` and bounds that count from the resume day. The Timeline's draft turns a course's edit into changes in one pure function; the widget and the panel only draw and ask.

**Tech Stack:** TypeScript 7 (strict, no `any`/`as`/`!`), React 19, Vitest, Paraglide (ru, en, es), Tailwind 4, Storybook stories as the visual check.

**Spec:** `docs/superpowers/specs/2026-12-01-whole-course-editing-design.md`, Phase 1 only.

## Global Constraints

- A done session (`e.done`, a skipped one included) never moves and never loses its logged time.
- Nothing is stored before Apply.
- `schema.ts`, `guide.ts` and `parseChange` describe one protocol: they change in the same commit; `pnpm run test` fails when they drift.
- Every UI string goes into all three `packages/i18n/messages/{ru,en,es}.json` and is called as `m.key()`; `pnpm run check:i18n` after.
- Dates are `YYYY-MM-DD` strings handled with the helpers of `@lc/plan-domain`, never `new Date(localString)`.
- Every `computed`-like derived value in React stays a `useMemo` as the file already does; comments say why, never what.
- A pause is drawn from 14 days. A move is in whole weeks. One shift moves at most 364 days.
- Before each commit: `pnpm run check` and the tests of the project touched. Commits are Conventional Commits.

## Review Focus

- A course with only missed sessions left: a small drag must not put it between 0 and its least move, and it must not stay unmovable.
- A calendar with two milestones: both move with the course.
- A shift by hours only with `deadlines`: refused when parsed; by days and hours, the deadline moves by the days and stays at 00:00.
- A stored change from before this plan (no `deadlines` key) replays exactly as it did: deadlines stay.
- A deadline picked in the same draft on the day it already has, with a move: the sessions move and the deadline stays.

---

### Task 1: `events.shift` moves deadlines

**Files:**
- Modify: `packages/plan-domain/src/core/changes.ts` (the `events.shift` member of `PlanChange`, its `parseChange` case, its `applyChange` case)
- Modify: `packages/plan-domain/src/protocol/schema.ts` (the `events.shift` change), `packages/plan-domain/src/protocol/guide.ts` (table row and the "Time off or a late start" recipe)
- Test: `packages/plan-domain/src/core/changes.test.ts`, `packages/plan-domain/src/protocol/schema.test.ts`

**Interfaces:**
- Produces: `{ type: 'events.shift'; calendars?: string[]; from: string; days?: number; hours?: number; deadlines?: true | undefined }`. With `deadlines`, every `kind === 'milestone'` event of the named calendars (all calendars when none named) moves by `days`, whatever its date, as an `event.patch` of `start` and `end`.

- [ ] **Step 1: Failing tests** in `changes.test.ts`, beside the other `events.shift` tests, using the file's `shift`, `apply`, `planOf`, `parseShift` helpers and `deadlineOf`:

```ts
test('events.shift with deadlines moves the deadline of each calendar named by the same days', () => {
  const before = deadlineOf(fixturePlan, 'certs')
  const plan = planOf(apply([{ ...shift({ days: 14 }), calendars: ['certs'], deadlines: true }]))
  expect(deadlineOf(plan, 'certs')).toBe(addDays(before ?? '', 14))
})
test('events.shift without deadlines leaves them', () => { /* same shift, no flag: deadlineOf unchanged */ })
test('a deadline already passed moves too', () => { /* from later than the milestone's day: it still moves */ })
test('every milestone of the calendar moves', () => { /* add a second milestone with event.add first; both +14 */ })
test('with days and hours the deadline moves by the days and stays at midnight', () => { /* start ends with T00:00 */ })
test('deadlines needs days', () => {
  expect(parseShift({ hours: 1, deadlines: true })).toThrow('deadlines needs days')
  expect(parseShift({ days: 1, deadlines: 'yes' })).toThrow('deadlines must be true or left out')
})
test('deadlines false or absent is left out of the change', () => {
  expect(parseChange({ type: 'events.shift', from: '2026-11-23', days: 1, deadlines: false })).not.toHaveProperty('deadlines')
})
```

Add `{ changes: [{ type: 'events.shift', from: '2026-11-25', hours: 1, deadlines: true }] }` to the invalid cases of `schema.test.ts`, and a valid case with `days: 7, deadlines: true`.

- [ ] **Step 2:** `pnpm exec nx run @lc/plan-domain:test` — the new tests fail.
- [ ] **Step 3: Implement.** Type: add `deadlines?: true | undefined` with a doc line. Parse: reject as the tests say; emit the key only when true. Apply: after the session patches are worked out, add a patch per milestone of the calendars (`start`/`end` + `days * DAY`); the "No sessions to move" refusal stays as it is. Schema: `deadlines: { const: true, description }` and a rule that it requires `days` (the file's own helpers; if none fits, state it in the description and let `parseChange` refuse, with the schema test moved to a `parseUpdate` test). Guide: the row says "…; with `deadlines: true` the deadlines of those calendars move by the same days", the recipe says to pass it when the whole course moves.
- [ ] **Step 4:** `pnpm exec nx run @lc/plan-domain:test` passes; `pnpm run check` passes.
- [ ] **Step 5:** Commit `feat(plan-domain): move deadlines with a shift`.

### Task 2: the lane knows its pause, its bounds and a start day

**Files:**
- Modify: `packages/plan-domain/src/insights/lanes.ts`
- Test: `packages/plan-domain/src/insights/lanes.test.ts`

**Interfaces:**
- Produces:
  - `CalendarLane.pause: { from: string; to: string } | null` — `from` the day after the last done session before `openFrom`, `to` the day before `openFrom`; null without a done session before it or when `openFrom` is less than 14 days after that session.
  - `laneMoveBounds(lane: CalendarLane, today: string): { min: number; max: number } | null` — counted from `lane.openFrom` (the resume day, missed sessions included). `min`: the smallest multiple of 7 with `openFrom + min >= today` (negative or 0 for a course ahead, positive for one behind). `max`: 364. Null only when `openFrom` is null. A move is valid when it is 0 or within them.
  - `laneStartMove(lane: CalendarLane, day: string, today: string): number | null` — the move that puts `openFrom` into the Monday week of `day`, raised to `min` when below it, capped at `max`; null when the lane cannot move.
  - `clampLaneMove(bounds: { min: number; max: number }, move: number): number` — `move` when 0 or inside; `bounds.min` when between 0 and a positive `min`; 0 when negative under a positive `min`; else the nearer bound.

- [ ] **Step 1: Failing tests.** Replace the three `laneMoveBounds` tests' expectations where the rule changed and add:

```ts
test('a course behind moves forward at least to today', () => {
  // certs resumes 2026-12-02 in the fixture
  expect(lane && laneMoveBounds(lane, '2026-12-24')).toEqual({ min: 28, max: 364 })
  expect(lane && laneMoveBounds(lane, '2026-12-03')?.min).toBe(7)
})
test('a course with nothing left to do cannot move', () => { /* every session done → null */ })
test('clampLaneMove keeps 0 and jumps the gap under a positive least move', () => {
  const b = { min: 28, max: 364 }
  expect([0, 7, 21, 28, 35, -7, 400].map((n) => clampLaneMove(b, n))).toEqual([0, 28, 28, 28, 35, 0, 364])
  expect(clampLaneMove({ min: -14, max: 364 }, -21)).toBe(-14)
})
test('laneStartMove puts the resume day into the picked week', () => {
  expect(lane && laneStartMove(lane, '2027-01-07', '2026-11-25')).toBe(35) // Thu → the week of Mon 4 Jan
  expect(lane && laneStartMove(lane, '2026-11-01', '2026-11-25')).toBe(-7) // not before today
})
describe('pause', () => {
  test('none while the next session follows the last done one within two weeks', …)
  test('from the day after the last done session to the day before the resume day, from 14 days on', …)
  test('none for a course with nothing done', …)
})
```

Build the pause fixtures by marking sessions done with `applyChange`/the test file's own helpers and shifting the rest with `events.shift`.

- [ ] **Step 2:** run the project's tests: fail.
- [ ] **Step 3:** implement the four; `laneMoveBounds` normalises `-0` to `0`.
- [ ] **Step 4:** tests and `pnpm run check` pass (the widget still compiles: it reads only fields that remain).
- [ ] **Step 5:** Commit `feat(plan-domain): count a lane's move from its resume day and name its pause`.

### Task 3: the draft's changes as one pure function

**Files:**
- Create: `modules/planner/src/pages/timeline/model/course-steps.ts`, `…/course-steps.test.ts`
- Modify: `modules/planner/src/pages/timeline/model/use-timeline-draft.ts` (imports `CourseEdit`, `mergeEdit`, `courseSteps`; re-exports `CourseEdit`)

**Interfaces:**
- Produces:

```ts
export interface CourseEdit {
  move?: number | undefined
  finishBy?: string | undefined
  /** The course's new deadline; null removes it */
  deadline?: string | null | undefined
  /** The deadline does not move with the course */
  deadlineStays?: true | undefined
}
/** A patch over an edit: a key present replaces the old value, `undefined` clears it. Null when nothing is left to ask. */
export function mergeEdit(old: CourseEdit | undefined, patch: CourseEdit): CourseEdit | null
/** The deadline step and the shift of one course, in that order; the re-balance is the hook's. */
export function courseSteps(plan: Plan, calendar: string, edit: CourseEdit, today: string): PlanChange[]
/** The calendars whose deadline does not follow their move in this draft. */
export function fixedDeadlines(courses: ReadonlyMap<string, CourseEdit>): Set<string>
```

- `mergeEdit` keeps today's rule (a move clears finish-by and the reverse) and drops an entry that has no move, no finish-by and no `deadline` key; `deadlineStays` survives only beside a move.
- `courseSteps`: `deadline` present (a day or null) → `deadlineChange(plan, calendar, deadline)` when not null. A move → `events.shift` {calendars: [calendar], from: the earlier of today and the day of the calendar's first session with `!e.done` (`isSession`), days: move}, with `deadlines: true` unless `deadlineStays` or a `deadline` key is present.

- [ ] **Step 1: Failing tests** with `fixturePlan` from `@lc/plan-domain/fixtures`:

```ts
test('a move shifts the course from its resume day and takes the deadline along', () => {
  expect(courseSteps(plan, 'certs', { move: 14 }, '2026-12-10')).toEqual([
    { type: 'events.shift', calendars: ['certs'], from: '2026-12-02', days: 14, deadlines: true },
  ])
})
test('from today when the course resumes later', …)                       // today '2026-11-25' → from '2026-11-25'
test('a deadline that stays', …)                                           // deadlineStays → no `deadlines` key
test('a deadline picked in the draft wins over the move', …)               // [event.patch of the milestone, shift without deadlines]
test('the day the deadline already has, with a move, keeps it there', …)   // [shift without deadlines]
test('null removes the deadline', …)                                       // [{ type: 'event.remove', uid: <milestone uid> }]
test('mergeEdit keeps a removed deadline and drops an entry that asks nothing', () => {
  expect(mergeEdit(undefined, { deadline: null })).toEqual({ deadline: null })
  expect(mergeEdit({ move: 7, deadlineStays: true }, { move: undefined })).toBeNull()
  expect(mergeEdit({ finishBy: '2027-02-01' }, { move: 7 })).toEqual({ move: 7 })
})
```

- [ ] **Step 2:** `pnpm exec nx run @lc/planner:test` fails.
- [ ] **Step 3:** implement; the hook's `changesOf` becomes `courseSteps` plus its re-balance branch, unchanged otherwise.
- [ ] **Step 4:** tests and `pnpm run check` pass.
- [ ] **Step 5:** Commit `feat(planner): take the deadline and the missed sessions along when a course moves`.

### Task 4: the lane draws the pause and drags by the new bounds

**Files:**
- Modify: `modules/planner/src/widgets/timeline-lanes/model/use-nudge.ts` (option `clamp?: (offset: number) => number`, used in place of the min/max clamp when given), `ui/LaneHandles.tsx` (`LaneBody`), `ui/LaneRow.tsx`, `ui/TimelineChart.tsx` (prop `fixedDeadlines?: ReadonlySet<string>` passed down), `ui/TimelineLegend.tsx`, `ui/TimelineChart.stories.tsx`
- Modify: `packages/i18n/messages/{ru,en,es}.json`
- Modify: `modules/planner/src/pages/timeline/ui/TimelinePage.tsx` (passes `fixedDeadlines(draft.courses)`)

**Interfaces:**
- Consumes: `laneMoveBounds`, `clampLaneMove`, `CalendarLane.pause` (Task 2); `fixedDeadlines` (Task 3).
- Produces: messages `timeline_legend_pause` ("pause" / «пауза» / "pausa").

- [ ] **Step 1:** `LaneRow`: `moving` is every session with state other than `done` (no "from today" filter). With `lane.pause`, the bar is two `data-bar` segments (`first`…`pause.from`, `openFrom`…`last + 1 day`) joined by a `data-pause` dotted line (`border-t-2 border-dotted border-cal opacity-60`, at the bar's middle); without it, one bar as now.
- [ ] **Step 2:** `LaneBody`: bounds from `laneMoveBounds(lane, ymd(today))`, the nudge's `clamp` is `clampLaneMove` on them; the local `MAX_MOVE` and the min formula go. The ghost starts at `openFrom`. Tooltip: weeks · sessions · dates, then `m.deadline_on` with the moved day when the lane has a deadline and it is not in `fixedDeadlines`, else the "late" text as now.
- [ ] **Step 3:** Legend item for the pause, shown when any lane has one (`TimelineLegend` gets `paused: boolean`). Stories: `PausedCourse` (three sessions done in November, the rest from January) and `CourseBehind` (only missed sessions left), in `TimelineChart.stories.tsx` after the existing ones, built the way the file builds its plans.
- [ ] **Step 4:** `pnpm run check`, `pnpm exec nx run @lc/planner:test`, `pnpm run check:i18n` pass.
- [ ] **Step 5:** Commit `feat(planner): draw a course's pause and drag it whole`.

### Task 5: Start on, the deadline that stays, Remove deadline

**Files:**
- Modify: `modules/planner/src/pages/timeline/ui/CoursePanel.tsx`, `…/ui/TimelinePage.tsx`, `…/ui/TimelinePage.stories.tsx`
- Modify: `packages/i18n/messages/{ru,en,es}.json`

**Interfaces:**
- Consumes: `laneStartMove`, `clampLaneMove`, `laneMoveBounds` (Task 2); `CourseEdit` (Task 3).
- Produces: messages `timeline_start_on` ("Start on"), `timeline_deadline_moves` ("The deadline moves too"), `timeline_remove_deadline` ("Remove deadline"), `timeline_row_paused` ("Paused"), `timeline_paused_days` ("{days} d").

- [ ] **Step 1:** `TimelinePage`: `moveBy` clamps with `clampLaneMove`; `onDeadline` and the panel set `{ deadline: day }` unless the course has no move and `day` is the stored deadline (then `undefined`). `CoursePanel` gets `onStartOn: (day: string) => void` wired to `laneStartMove(before lane, day, today)`.
- [ ] **Step 2:** `CoursePanel`:
  - **Start on**: a date field under the week buttons, `min` today, value the draft lane's `openFrom`; hidden when `bounds` is null. The week buttons disable by "0 or within bounds" (`clampLaneMove(bounds, next) !== next`).
  - **Deadline** field shows `edit.deadline` when a day, empty when null, else the draft lane's deadline. Under it the checkbox (shown when the course has a stored deadline, a move, and no `deadline` key; checked unless `deadlineStays`) and **Remove deadline** (shown when the shown deadline is not empty; sets `{ deadline: null }`).
  - Fact row "Paused": `pause` in days, now → draft, "—" without one; shown when either side has one.
- [ ] **Step 3:** Stories in `TimelinePage.stories.tsx`: `MoveTakesDeadline` (a play that presses "A week later" and expects the Deadline fact to change by 7 days), `DeadlineStays` (unticks the checkbox, expects the fact unchanged and "late" days), `RemoveDeadline`. Follow the file's existing play style.
- [ ] **Step 4:** `pnpm run check`, the planner's tests (stories run there if the project's test target includes them; otherwise run the stand's test target the README names), `pnpm run check:i18n`.
- [ ] **Step 5:** Commit `feat(planner): start a course on a day and keep or remove its deadline`.

### Task 6: Reschedule moves the deadline too

**Files:**
- Modify: `modules/planner/src/features/reschedule/ui/RescheduleDialog.tsx`, `…/RescheduleDialog.stories.tsx`
- Modify: `packages/i18n/messages/{ru,en,es}.json` (`reschedule_deadline_moves`: "The deadline moves too")

**Interfaces:**
- Consumes: `events.shift.deadlines` (Task 1).

- [ ] **Step 1:** In Move mode, a checkbox under the day and hour fields, shown when `days !== 0` and a calendar the shift names has a milestone; state `moveDeadline`, true at first. While on: the shift carries `deadlines: true`, the Deadline field (one calendar picked) shows the stored day plus `days` and no deadline step is sent. Typing in the Deadline field turns it off and the step is sent as now.
- [ ] **Step 2:** A story `MoveWithDeadline` whose play expects the diff list to name the deadline.
- [ ] **Step 3:** `pnpm run check`, tests, `check:i18n`.
- [ ] **Step 4:** Commit `feat(planner): offer to move the deadline with the sessions in Reschedule`.

### Task 7: whole check and the docs

- [ ] **Step 1:** `pnpm run check && pnpm run test && pnpm run build`: all pass.
- [ ] **Step 2:** In the running app (`/timeline`): drag a course two weeks later — its diamond moves with it and Review lists the deadline; untick the checkbox — the diamond returns; Remove deadline; Start on a day in March; Apply, then Undo restores all of it.
- [ ] **Step 3:** `modules/planner/README.md` and the Timeline help text (`help_timeline`, three languages) say that a move takes the deadline and the missed sessions along. Commit `docs(planner): say what a move takes along`.
