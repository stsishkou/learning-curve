# Select Several Events and Move Them Together: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the week, work week, day and month grids, pick several events (Cmd/Ctrl/Shift-click, Shift-drag box,
Shift+Enter) and move them as one group (drag, Alt+arrows, a bar's −1/+1/+7 days), one undo step per move, with the
how-to written where the person meets it.

**Architecture:** The selection lives in the page (`features/select-events`): a pure model of picks plus a hook that
resolves them against the plan. The grids get the resolved members and report picks and group shifts; one domain
helper turns members and a shift into the existing `events.move` change. The bar takes the place of the calendars
line in `PlannerToolbar`.

**Tech Stack:** React 19, TypeScript (strict, no `as`/`!`/`any`), Tailwind, Paraglide (ru/en/es), Vitest, Storybook
stories run as browser tests in `apps/stand`.

**Spec:** `docs/superpowers/specs/2026-12-09-event-multi-select-design.md`; rules `docs/specs/event-selection.md`
(SEL-*); research `docs/multi-select-research.md`.

## Global Constraints

- Work in `/Users/Stanislau_Tsishkou/Study/AIJourney/learning-curve__worktrees/multi-select` on `feat/multi-select`.
- Repository rules in `CLAUDE.md`: no `any`, `as`, `!`; `noUncheckedIndexedAccess`; `exactOptionalPropertyTypes`
  (optional props callers may pass `undefined` to are `name?: T | undefined`); a deliberate promise is `void work()`.
- Times are Minsk wall-clock ms; use `@lc/plan-domain` date helpers (`startOfDay`, `toLocalString`, `parseLocal`,
  `ymd`, `DAY`, `HOUR`), never `new Date(localString)`.
- Every UI string goes into `packages/i18n/messages/{ru,en,es}.json` and is called as `m.key()`; run
  `pnpm run check:i18n`.
- Comments only for *why*; no narrating comments.
- Modules never import `@lc/plan-data/*`, `@lc/plan-service`, `@lc/plan-content`, `node:*`. Inside `modules/planner`
  imports are relative; `shared/lib` holds at most 15 modules (Steiger `shared-lib-grouping`).
- Snap is 30 minutes (`HOUR / 2`), as the grid's `SNAP`.
- No new `PlanChange` kind; the group move is `events.move`.
- Commits: Conventional Commits, body lines ≤ 100 chars, no Claude attribution; stage explicit paths only, never
  anything under `packages/plan-data/data/`.
- Before each commit: `pnpm run fmt`, then the task's tests, then `pnpm exec nx run @lc/planner:typecheck` (or
  `@lc/plan-domain:typecheck` for domain-only tasks).

## Review Focus

1. A group with a repeat and an ordinary event dragged together lands both, in one `events.move`, the repeat with its
   `day` (Task 1 test "a repeat moves alone, by its day"; Task 5 story `DraggingAMemberMovesTheGroup` uses one).
2. A group with an overnight event and one-day events: only the one-day members limit the time (Task 2 test "a member
   that spans days does not limit").
3. Esc while dragging a group gives up the drag and keeps the selection (Task 5 story `EscInAGroupDragKeepsThePicks`).
4. Hide done (X) or a hidden calendar after picking: hidden events drop out, so nothing moves unseen (Task 3 test
   "resolve drops what is hidden or filtered").
5. Alt+→ pressed three times moves the group three days: the selection follows each move (Task 7 story
   `AltRightThreeTimes`).

---

### Task 1: `moveGroup` in the domain

**Files:**
- Modify: `packages/plan-domain/src/core/occurrence-changes.ts`, `packages/plan-domain/src/core/index.ts` (export next
  to `moveOccurrence`; check the package root entry re-exports it too)
- Create: `packages/plan-domain/src/core/occurrence-changes.test.ts`

**Interfaces:**
- Produces: `export interface GroupShift { days: number; time: number }` (whole days, and ms of time of day, may be
  negative); `export function moveGroup(members: readonly Occurrence[], shift: GroupShift): PlanChange | null`.

- [ ] **Step 1: Write the failing tests** (vitest, `describe('moveGroup')`), with occurrences built from a small plan
  via `occurrences()`:
  - "keeps every member's offset": two timed events Mon 10:00–11:00 and Tue 14:00–15:30, shift `{ days: 1, time:
    HOUR }` → `{ type: 'events.move', moves: [{ uid: a, start: 'Tue 11:00', end: 'Tue 12:00' }, { uid: b, start:
    'Wed 15:00', end: 'Wed 16:30' }] }` (real `YYYY-MM-DDTHH:MM` strings).
  - "a repeat moves alone, by its day": a weekly repeat's Wed occurrence, `{ days: -1, time: 0 }` → its move has
    `day: <Wed ymd>` and Tue times.
  - "an all-day member moves by days only": all-day event, `{ days: 2, time: 3 * HOUR }` → start and end move by two
    days, still at 00:00.
  - "nothing to move is no change": `{ days: 0, time: 0 }` → `null`; `[]` with any shift → `null`.
  - "the change applies": `applyChange` of the result on the plan moves both events (one call, one change).
- [ ] **Step 2: Run** `cd packages/plan-domain && pnpm exec vitest run src/core/occurrence-changes.test.ts` → FAIL
  (`moveGroup` is not exported).
- [ ] **Step 3: Implement** `moveGroup`. A non-repeat moves `start`/`end` strings by its delta (as `movePatch` does
  for all-day); a repeat gives `{ uid, day: ymd(o.s), start, end }` from `o.s`/`o.e` (all-day repeat: start at
  `startOfDay`, length from its own `start`/`end`, as `moveOccurrence`). Delta: `days * DAY` for all-day members,
  `days * DAY + time` otherwise.
- [ ] **Step 4: Run** the test file → PASS; `pnpm exec nx run @lc/plan-domain:typecheck` → ok.
- [ ] **Step 5: Commit** `feat(plan-domain): move several occurrences by one shift as one change`.

### Task 2: Group geometry for the week grid

**Files:**
- Create: `modules/planner/src/widgets/week-grid/model/group.ts`, `.../model/group.test.ts`

**Interfaces:**
- Consumes: `GroupShift` (Task 1).
- Produces:
  - `groupTimeRange(members: readonly { s: number; e: number }[], hours: { first: number; last: number }): { min:
    number; max: number }`: the time shifts (ms) the single drag's clamp allows every one-day member at once. Per
    member, with `day = startOfDay(s)` and `length = e - s`: earliest start `first === 0 ? day - length + SNAP : day +
    first * HOUR`, latest `last === 24 ? day + DAY - SNAP : day + last * HOUR - length`; the range is
    `[max(earliest - s), min(latest - s)]` over one-day members. Members that span days (`startOfDay(e - 1) >
    startOfDay(s)`) are skipped; no one-day member → `{ min: -Infinity, max: Infinity }`.
  - `shiftBetween(from: number, to: number): GroupShift`: `days` between the two days, `time` the change of time of
    day, so `from + days * DAY + time === to`.
  - `groupReach(members: readonly { s: number; e: number }[]): { top: number; bottom: number } | null`: time of day
    (ms past midnight) of the earliest-starting and latest-ending one-day member; null when none.
- Export `SNAP` from `group.ts` and use it in `WeekGrid.tsx` instead of its local constant.

- [ ] **Step 1: Failing tests:** "every member stays inside the hours" (members 09:00–10:00 and 14:00–17:00, hours
  8–18 → `{ min: -HOUR, max: HOUR }`); "a drawn midnight lets them pass" (`last: 24`: max lets the later member start
  at 23:30); "a member that spans days does not limit"; "shiftBetween splits days and time" (Mon 10:00 → Wed 09:30 →
  `{ days: 2, time: -HOUR / 2 }`); "groupReach finds the leading members".
- [ ] **Step 2: Run** `cd modules/planner && pnpm exec vitest run src/widgets/week-grid/model/group.test.ts` → FAIL.
- [ ] **Step 3: Implement** the three functions.
- [ ] **Step 4: Run** → PASS; planner typecheck → ok.
- [ ] **Step 5: Commit** `feat(planner): the limits of a group of events dragged in the week`.

### Task 3: The selection model, its hook and its bar

**Files:**
- Create: `modules/planner/src/features/select-events/index.ts`, `model/selection.ts`, `model/selection.test.ts`,
  `model/use-event-selection.ts`, `ui/SelectionBar.tsx`, `ui/SelectionBar.stories.tsx`
- Modify: `packages/i18n/messages/{ru,en,es}.json`

**Interfaces:**
- Consumes: `GroupShift` (Task 1), `eventKey` (`shared/lib/event-key.ts`), `occurrences` from `@lc/plan-domain`.
- Produces:
  - `interface Pick { key: string; slot: string; s: number }` where `slot = \`${title}@${s}\`` (the grid's
    `data-slot` form).
  - Pure: `pickOf(o: Occurrence): Pick`; `toggle(picks: readonly Pick[], o: Occurrence): Pick[]`; `addAll(picks,
    os: readonly Occurrence[]): Pick[]` (no duplicates); `resolve(picks, items: readonly Occurrence[]): Occurrence[]`
    (by key, else by slot; unresolved picks are dropped; order by `s`); `follow(members: readonly Occurrence[], shift:
    GroupShift): Pick[]` (each member's new key and slot: all-day by days only).
  - Hook `useEventSelection(args: { plan: Plan; hidden: ReadonlySet<string>; kept: (o: Occurrence) => boolean;
    period: string; history: { cursor: number; steps: number } }): EventSelection` with `EventSelection = { members:
    Occurrence[]; keys: ReadonlySet<string>; pick: (os: Occurrence[], how: 'toggle' | 'add') => void; clear: () =>
    void; moved: (members: readonly Occurrence[], shift: GroupShift) => void; keepTurn: () => void; announce: string
    }`. It resolves picks against `occurrences(plan, minS - DAY, maxS + 2 * DAY, hidden).filter(kept)`; clears when
    `period` (the page passes `${view}/${grid start or month}`) changes unless `keepTurn()` was called first (one
    turn per call); clears when the history travels (cursor changed and `steps !== cursor` or the cursor did not
    step up by one); `announce` is `m.list_selected({ count })` after a pick or clear with members, `''` when empty,
    and `m.history_moved_many({ count })` after `moved`.
  - `SelectionBar({ count, onShift, onClear }: { count: number; onShift: (days: number) => void; onClear: () => void
    })`: a `role="group"` named `m.bulk_actions()`; `m.list_selected({ count })`; buttons −1 day / +1 day / +7 days
    (`m.bulk_day_back()`, `m.bulk_day_forward()`, `m.bulk_week_forward()`); the how-to line `m.select_how()` (hidden
    below the width where it fits, `max-lg:hidden` or a container query); a `Hint` with `m.select_help_title()` /
    `m.select_help()`; ✕ (`m.bulk_clear()`, as the List's). Same min-height as the calendars line (measure it in
    `PlannerToolbar` / the page; the List's bar is `min-h-[49px]` for its own header, do not copy blindly).
- New messages (ru base, then en, es; wording may be polished, meaning may not change):
  - `select_how`: ru "Перетащите одно — сдвинутся все · Alt + стрелки · Esc снимает выбор", en "Drag one to move them
    all · Alt + arrows · Esc clears", es "Arrastra uno y se moverán todos · Alt + flechas · Esc deselecciona".
  - `select_help_title`: ru "Несколько событий", en "Several events", es "Varios eventos".
  - `select_help`: how to add and take out (⌘/Ctrl or Shift + click, Shift + Enter), the box (Shift + drag on empty
    time), moving (drag one, Alt + arrows, the buttons), that a repeat moves only that day, Esc or ✕ to clear.
  - `history_moved_many`: ru "Перенесено событий: {count}", en "Events moved: {count}", es "Eventos movidos: {count}".
  - `event_selected`: ru "выбрано", en "selected", es "seleccionado".

- [ ] **Step 1: Failing tests** in `selection.test.ts`: "toggle adds and takes out"; "addAll keeps one of each";
  "resolve finds a moved-out repeat by its slot"; "resolve drops what is hidden or filtered" (via the hook's
  occurrence filter: test `resolve` with items already filtered, and a member absent from them is dropped); "follow
  gives the new keys" (timed by days and time, all-day by days).
- [ ] **Step 2: Run** `cd modules/planner && pnpm exec vitest run src/features/select-events/model/selection.test.ts`
  → FAIL.
- [ ] **Step 3: Implement** the model, the hook and the bar; add the messages.
- [ ] **Step 4: Stories** in `SelectionBar.stories.tsx`: `ThreeSelected` (`play`: the count reads "Selected: 3"
  in the active locale's words, +1 day calls `onShift(1)`, ✕ calls `onClear`). Run `cd apps/stand && pnpm exec vitest
  run ../../modules/planner/src/features/select-events/ui/SelectionBar.stories.tsx` → PASS; the model tests PASS;
  `pnpm run check:i18n` → ok; planner typecheck → ok.
- [ ] **Step 5: Commit** `feat(planner): a selection of events and its bar`.

### Task 4: Picking in the week grid

**Files:**
- Modify: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx`, `.../ui/WeekGrid.stories.tsx`

**Interfaces:**
- Consumes: `Occurrence`; the selection's `keys` arrive as members.
- Produces: new `WeekGrid` props: `picked?: readonly Occurrence[] | undefined`; `onPick?: ((events: Occurrence[],
  how: 'toggle' | 'add') => void) | undefined`; `onClearPicks?: (() => void) | undefined`. Picking is on only when
  `onPick` and `onMove` are both given.

- [ ] **Step 1: Failing stories** (`play` with `fireEvent`/`userEvent`, `fn()` args):
  - `ModifierClickPicks`: Ctrl-click (and Meta-click) a card → `onPick([that], 'toggle')`, `onSelect` not called;
    Shift-click → same.
  - `ShiftEnterPicks`: focus a card, Shift+Enter → `onPick([that], 'toggle')`, `onSelect` not called; Shift+Space →
    same.
  - `ShiftDragBoxPicks`: Shift + pointer down on empty time of Monday, move to Wednesday lower, up → `onPick(events
    the box touches, 'add')`; a box drawn while held (`[data-box]`); `onCreate` not called.
  - `APlainDragOnEmptyTimeStillCreates`: same drag without Shift → `onCreate` called, `onPick` not.
  - `AClickOnEmptyTimeClears`: a single click on empty time → `onClearPicks` called.
  - `PickedLooksUnlikeFocus`: with `picked: [a]`, card a has `[data-picked]`, an `aria-description` equal to
    `m.event_selected()`, and its outline differs from the `selectedKey` ring (compare computed `outline-color`/
    `box-shadow` with a card given as `selectedKey`).
- [ ] **Step 2: Run** `cd apps/stand && pnpm exec vitest run ../../modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx`
  → the new stories FAIL.
- [ ] **Step 3: Implement.** A modifier click (`metaKey || ctrlKey || shiftKey`) in the card's `onClick` calls
  `onPick` instead of `onSelect`; a `pointerDown` with a modifier does not start a drag. Shift+Enter / Shift+Space in
  `keyDown`: `preventDefault()` on keydown, and on keyup for Space, so the button's click does not fire. The box
  starts in `drawStart` when `e.shiftKey` and `onPick` is set; hit test: timed events (and each part of an event that
  spans days) whose column is between the box's columns and whose time overlaps the box's time range. The selected
  mark: `data-picked`, a 2 px ink outline with offset and a small ✓ badge at the top-left (not the top-right, where
  the counter is), legible on done, free and checkpoint cards in both themes. Busy blocks never pick. A click on empty
  time without movement calls `onClearPicks`.
- [ ] **Step 4: Run** the stories → PASS (all of `WeekGrid.stories.tsx`, light and dark, axe); typecheck → ok.
- [ ] **Step 5: Commit** `feat(planner): pick several events in the week with clicks, keys and a box`.

### Task 5: Moving the group in the week grid

**Files:**
- Modify: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx`, `.../ui/WeekGrid.stories.tsx`,
  `modules/planner/src/shared/lib/layout/window-drag.ts`, `modules/planner/src/widgets/month-grid/ui/MonthGrid.tsx`
  (only its `heard.key`, see Step 3)

**Interfaces:**
- Consumes: `groupTimeRange`, `shiftBetween`, `groupReach`, `SNAP` (Task 2); `GroupShift` (Task 1); `picked` (Task 4).
- Produces: `WeekGrid` prop `onMoveGroup?: ((shift: GroupShift) => void) | undefined`. A press on a member, when
  `picked.length > 1` and `onMoveGroup` is given, drags the group; otherwise the single drag as today.

- [ ] **Step 1: Failing stories:**
  - `DraggingAMemberMovesTheGroup`: `picked` = a timed event, a repeat occurrence, and an event on another day; drag
    the first one day right and one hour down → each member is drawn at its landing (`[data-carried]` count = members
    on screen), a count badge reads 3 while held, drop → `onMoveGroup({ days: 1, time: HOUR })` once, `onMove` not
    called.
  - `TheGroupStopsAtTheLastHour`: two members, the later one ending at the last drawn hour; drag down past it →
    drop sends a `time` no larger than allowed by `groupTimeRange` (the later member ends at the last hour).
  - `ANonMemberDragsAlone`: `picked` = two others; drag a third → `onMove` once, `onClearPicks` called,
    `onMoveGroup` not.
  - `AltArrowsMoveTheGroup`: focus a member, Alt+→ → `onMoveGroup({ days: 1, time: 0 })`; Alt+↓ → `{ days: 0, time:
    SNAP }`; Alt+Shift+↓ → `onMove` for that member alone (length).
  - `EscInAGroupDragKeepsThePicks`: start a group drag, Esc → nothing moves, `onClearPicks` not called, and the
    `keydown` reaching `document` is `defaultPrevented`.
  - `AGroupHeldAtTheEdgeTurns`: as `DragHeldAtTheEdgeTurns`, with a group of two: `onTurn` called with the next
    week, the members drawn there, drop sends one `onMoveGroup` whose `days` put the grabbed member on the day of
    the next week it is held over (as that story checks `startOfDay(slot.s)`).
- [ ] **Step 2: Run** the week stories → new ones FAIL.
- [ ] **Step 3: Implement.** In `placeDrag`, for a group press compute the grabbed member's landing as today, then
  clamp its time shift into `groupTimeRange(members on screen, { first: minH, last: maxH })`; every member's landing
  is its `s/e` + the shift (`shiftBetween(o.s, landed.s)`), all-day members by days only. Draw every member's landing
  like `lifted` (one `data-carried` part per day it covers) and hide its card where it was. `pullOfDrag` for a group
  uses `groupReach` so the edge that leads is the earliest member's top going up and the latest member's bottom going
  down. `pointerUp` sends `onMoveGroup(shift)` when the shift is not zero. `keyDown` on a member with `picked.length >
  1`: Alt+←/→/↑/↓ send `onMoveGroup` (no clamp, as for one event); Alt+Shift and Delete stay single. A press on a
  non-member calls `onClearPicks` when its drag starts moving. `listen()` adds the `keydown` listener with `capture:
  true` (and removes it the same way); both grids' `heard.key` call `e.preventDefault()` and `e.stopPropagation()` on
  Escape before giving up, so a page-level Esc does not also clear the selection.
- [ ] **Step 4: Run** the week and month stories → PASS; typecheck → ok.
- [ ] **Step 5: Commit** `feat(planner): drag and nudge the picked events as one group in the week`.

### Task 6: Picking and moving in the month grid

**Files:**
- Modify: `modules/planner/src/widgets/month-grid/ui/MonthGrid.tsx`, `.../ui/MonthGrid.stories.tsx`

**Interfaces:**
- Produces: `MonthGrid` props `picked`, `onPick`, `onClearPicks`, `onMoveGroup` with the week's types (no `'add'`
  from a box here).

- [ ] **Step 1: Failing stories:** `MonthModifierClickPicks` (Ctrl/Meta/Shift-click → `onPick([o], 'toggle')`, no
  `onSelect`; Shift+Enter the same); `MonthDragsTheGroupByDays` (two picked chips on different days, drag one two
  days on → a `[data-preview]` chip in each landing day, drop → `onMoveGroup({ days: 2, time: 0 })`); `MonthPicked`
  (the picked chip has `data-picked` and the description).
- [ ] **Step 2: Run** `cd apps/stand && pnpm exec vitest run ../../modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx`
  → FAIL.
- [ ] **Step 3: Implement:** modifier click and Shift+Enter/Space as in the week; a press on a member of a picked
  group drags the group (`rowsOf` shows a preview for every member landing on that day); a chip of an event that spans
  days is a member by any chip but only the first-day chip starts a drag, as today; `pointerUp` sends
  `onMoveGroup({ days, time: 0 })` when `days !== 0`; a non-member drag clears.
- [ ] **Step 4: Run** → PASS; typecheck → ok.
- [ ] **Step 5: Commit** `feat(planner): pick events in the month and move them by days together`.

### Task 7: The page: wiring, the bar in place, help

**Files:**
- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx`, `.../ui/PlannerPage.stories.tsx`,
  `modules/planner/src/features/history/model/describe-step.ts`, `packages/i18n/messages/{ru,en,es}.json`
  (`help_grid`, shortcut labels)

**Interfaces:**
- Consumes: `useEventSelection`, `SelectionBar` (Task 3); `moveGroup` (Task 1); grid props (Tasks 4–6).

- [ ] **Step 1: Failing stories** on `PlannerPage` (writes stubbed as the existing stories do):
  - `PickingShowsTheBarInPlace`: Ctrl-click two events → the bar replaces the calendars line (the filters are gone,
    `m.list_selected({ count: 2 })` shown), and the grid's top `getBoundingClientRect().top` is the same before and
    after.
  - `BarMovesTheGroupADay`: +1 day → one `events.move` with two moves, the undo bar names `m.history_moved_many({
    count: 2 })`, the bar still shows 2.
  - `AltRightThreeTimes`: Alt+→ three times on a member → three `events.move`, the group three days on.
  - `PlusSevenFollowsTheGroup`: +7 days → the calendar shows the next week, the bar still shows the count.
  - `EscClearsTheSelection`: Esc → the bar is gone; with the event card open, Esc closes the card only.
  - `TurningByHandClears`: next-week arrow → the bar is gone.
  - `UndoClearsTheSelection`: +1 day, then Undo → the bar is gone.
  - `APlainClickClearsAndOpens`: a plain click on another event → the bar is gone, its card opens.
  - `TheSelectionIsAnnounced`: the page's always-present `role="status"` region reads the count after picking and
    "Events moved: N" after a move.
  - `ShortcutsListTheSelection`: the shortcuts dialog has rows for picking, the box, Shift+Enter, moving the group,
    Esc.
- [ ] **Step 2: Run** `cd apps/stand && pnpm exec vitest run ../../modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx`
  → FAIL.
- [ ] **Step 3: Implement.**
  - `useEventSelection({ plan, hidden, kept, period: \`${view}/${view === 'month' ? nav.monthStart : nav.grid.start}\`,
    history: { cursor: session.history.cursor, steps: session.history.steps.length } })`; selection is off (no
    `onPick`) when `!canEdit`.
  - Grids: `picked={selection.members}`, `onPick={selection.pick}`, `onClearPicks={selection.clear}`,
    `onMoveGroup={moveGroupBy}`; `onTurn` calls `selection.keepTurn()` before `nav.goTo(day, true)`.
  - `moveGroupBy(shift)`: `moveGroup(selection.members, shift)` → `quiet.change(change)`, `selection.moved(members,
    shift)`; when no member lands inside the shown period, `selection.keepTurn()` and `nav.goTo(earliest landing)`.
    The bar's buttons call `moveGroupBy({ days, time: 0 })`.
  - `select` (plain click) and `moveInGrid` for a non-member call `selection.clear()` first.
  - Esc: a `document` `keydown` listener while there are members: ignore when `e.defaultPrevented`, when a
    `dialog[open]` or `[popover]:popover-open` exists; else `selection.clear()`.
  - The bar replaces the `LabelFilter`/`Hint`/`CalendarFilter` children of `PlannerToolbar` while
    `selection.members.length > 0` (week, day and month only).
  - An always-present `<p role="status" className="sr-only">{selection.announce}</p>`.
  - `describe-step.ts`: `events.move` → re-balance as today; `paced` → `history_replanned`; otherwise
    `history_moved_many({ count })`.
  - Help: `help_grid` gets a paragraph on picking several (how to start: ⌘/Ctrl or Shift + click, Shift + drag on
    empty time, Shift + Enter; then drag one, Alt + arrows or the bar; Esc clears), and its line "One repeat of a
    repeating event moves alone, the others stay" becomes: one repeat asks whether this one, the following or all
    move; in a group a repeat moves alone. Shortcut rows (when `canEdit`): `${mod}/Shift click` →
    `m.shortcut_pick()`, `Shift drag` → `m.shortcut_pick_box()`, `Shift Enter` → `m.shortcut_pick_key()`, `Alt ← ↑ ↓
    →` on a picked event → `m.shortcut_move_group()`, `Esc` → `m.shortcut_clear_picks()`; all three locales.
- [ ] **Step 4: Run** the page stories and every story file touched → PASS; `pnpm run check` → ok;
  `pnpm run test` → ok.
- [ ] **Step 5: Commit** `feat(planner): the selection bar in place of the calendars line, with its help`.

### Task 8: Rules, skill, guide and the real app

**Files:**
- Modify: `docs/specs/event-selection.md` (each rule `holds` with its pin, or stays `planned` with why),
  `.claude/skills/planner-scheduling/features/calendar-views.md` (Intent: the owner's 9 Dec words; Now: one line for
  the selection; Rules that hold: cite SEL; Open: touch Select mode, month box, Delete for the group, Select all;
  Lessons: what cost a retry; `Reviewed`), and fix one defect seen in the leaf.

- [ ] **Step 1:** Pin every SEL rule to the test or story that holds it; run `node
  .claude/skills/rule-specs/scripts/check-specs.mjs` → `ok:`.
- [ ] **Step 2:** Run `node .claude/skills/planner-scheduling/scripts/check-skill.mjs` and `node
  .claude/skills/guide-coverage/scripts/check-guide.mjs` → both end `ok:`; record the guide test answer ("nothing to
  do": no new store, port, protocol or deployable; no chapter story removed).
- [ ] **Step 3:** `pnpm run check && pnpm run test && pnpm run build` → all ok.
- [ ] **Step 4:** Real app: build in this worktree, serve on `HOST=127.0.0.1 PORT=3217` with `PLAN_DATA_DIR` set to a
  scratch copy of the live `edits.json`, `plan.json`, `history.json`; with Playwright, block every non-GET request,
  Cmd-click two events, drag one, Shift-drag a box, check the bar and screenshots in light and dark. Report what was
  blocked.
- [ ] **Step 5: Commit** `docs: the selection rules hold, and the calendar views leaf knows them`.
