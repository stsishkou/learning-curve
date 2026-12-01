# The Calendar Follows a Moved Day Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A change of period slides in the direction of time; a drag and a move from the event card can cross the edge of the period and the calendar goes with them.

**Architecture:** The planner module names the direction of every period change and hands it to the app with the URL patch; the app turns it into view-transition types and `theme.css` slides the calendar. The grids keep a dragged event in their own state, listen on the window while it is dragged, and ask the page to turn the period when the pointer is held at an edge.

**Tech Stack:** TypeScript 7 strict, React 19, TanStack Router 1.171 (`viewTransition: { types }`), CSS view transitions, Storybook stories run in `apps/stand`, Paraglide (ru, en, es).

**Spec:** `docs/superpowers/specs/2026-12-01-follow-the-moved-day-design.md`

## Global Constraints

- Slide: 260 ms ease-in-out, only on `lc-calendar`, clipped to its box. Day and Week sideways, Month up and down. Year, List and a change of view keep the 180 ms cross-fade.
- `prefers-reduced-motion: reduce`: no slide (the rule in `theme.css` already stops every view-transition animation; keep it last).
- Edge: 32 px zone, 500 ms before the first turn, 800 ms between the next ones.
- One drag stores one `PlanChange`, on drop. Nothing is stored while the period turns.
- No `any`, `as`, `!`. Dates through `@lc/plan-domain` helpers. Every string in `packages/i18n/messages/{ru,en,es}.json`, then `pnpm run check:i18n`.
- Stage by explicit source paths; nothing under `packages/plan-data/data/` is committed. Never write to the live plan in a browser check: block non-GET requests.

## Review Focus

- A drag that turns the week and is dropped: the event's button was unmounted with the old week; the drop must still arrive and store the day under the pointer, not the old column's.
- A turn while the hours are stretched or scrolled (`useEdgePull`): the time under the pointer stays the same after the turn.
- Work week: a turn moves 7 days and shows 5; an event held at the right edge on Friday lands on Monday, not Saturday.
- A repeat of a series moved by the card's date field to a weekday the series already has: refused with the note, nothing stored.
- The card open on an event that leaves the period: it re-anchors to the event in the new period and does not close or jump to a corner.

---

### Task 1: every period change has a direction, and the app slides

**Files:** Create `modules/planner/src/pages/planner/model/slide.ts`, `slide.test.ts`. Modify `use-planner-view.ts`, `pages/planner/ui/PlannerPage.tsx` (the `url` prop type), `PlannerPage.stories.tsx`, `apps/web/src/routes/index.tsx`, `packages/ui/src/theme.css`.

**Interfaces:**
- Produces:

```ts
export type Slide = 'forward' | 'back'
/** Which way the calendar goes to show `day`; null when the period on screen already holds it */
export function slideTo(shown: { start: number; days: number }, day: number): Slide | null
// url prop
onSearchChange: (patch: PlannerSearch, hint?: { slide: Slide; axis: 'x' | 'y' }) => void
```

- `shown` is `{ start: dayStart, days: 1 }` in Day, `{ start: weekStart, days: 7 }` in Week (also in a work week), the month's first day and length in Month, the year in Year. `goTo`, `step`, `today`, `showDay`, `showWeek` pass the hint; `axis` is `y` in Month, `x` otherwise; Year and List pass none.
- App: `viewTransition: hint ? { types: ['lc-slide', `lc-${hint.slide}`, `lc-axis-${hint.axis}`] } : <as now>`.
- CSS: four keyframes (`lc-slide-out` / `lc-slide-in` driven by `--lc-slide-x` / `--lc-slide-y` of ±100%), applied under `html:active-view-transition-type(lc-forward | lc-back)` to `::view-transition-old/new(lc-calendar)`; `::view-transition-group(lc-calendar) { overflow: clip }`.

- [ ] Failing unit tests `slide.test.ts`: a day before `start` is `back`; `start + days*DAY` is `forward`; the first and the last day inside are `null`.
- [ ] Failing story `PeriodChangeNamesItsDirection`: Next in Week calls `onSearchChange` with `{ slide: 'forward', axis: 'x' }`, Previous with `back`; in Month Next gives `axis: 'y'`; Today from a past week gives `forward`; Today on today's week gives no hint.
- [ ] Run red (`pnpm exec nx run @lc/planner:test`, `pnpm -C apps/stand exec vitest run PlannerPage`); implement; run green.
- [ ] Real page (read-only script, Chromium): after a click on Next, `document.getAnimations()` holds an animation named `lc-slide-in` on `::view-transition-new(lc-calendar)`; with `reducedMotion: 'reduce'` it holds none. Screenshot mid-slide in both themes.
- [ ] `pnpm run check`. Commit `feat(planner): slide the calendar the way the period goes`.

### Task 2: the calendar follows an event moved from its card

**Files:** Modify `pages/planner/ui/PlannerPage.tsx`, `PlannerPage.stories.tsx`.

**Interfaces:**
- Consumes: `nav.goTo` with the hint (Task 1).
- `EventDialog`'s `onDayChange(day)` handler in the page: sets the picked day and, when `slideTo(shown, day)` is not null, calls `nav.goTo(day)`. For a draft: an effect on `drafting.slot?.s` does the same.

- [ ] Failing stories: `CardArrowTakesTheWeekAlong` (open Sunday's event in Week, press Day forward: `onSearchChange` gets next Monday's week with `forward`; the dialog is still open); `CardArrowInsideTheWeekStays` (Tuesday to Wednesday: no period patch); `DraftDateTakesTheWeekAlong` (new event, date set to next month: the week of that date).
- [ ] Run red; implement; run green.
- [ ] Story assertion for re-anchoring: after the rerender with the new week the dialog's box overlaps no part of the event's card and is within 24 px of it (the rule the dialog already follows when it opens).
- [ ] `pnpm run check`. Commit `feat(planner): take the calendar along when the card moves an event out of it`.

### Task 3: a date and a time in the event card

**Files:** Create `features/edit-event/ui/EventMoveTo.tsx`. Modify `EventDialog.tsx` (rendered right under `EventNudge`, same `onMove`), `EventDialog.stories.tsx`, the three message files.

**Interfaces:**

```ts
interface Props {
  event: PlanEvent
  day: string | null          // the opened repeat, as EventNudge has it
  disabled: boolean
  onMove: (patch: EventPatch, day: string) => void
}
```

- A `type="date"` field and, unless all-day, a `type="time" step={900}` field, labelled with `m.field_date()` and `m.field_start()`. A `Move` button (`m.move_to()`) is shown only while the fields differ from the event; Enter in either field presses it. The patch is `movePatch(event, from, s, s + length)`.
- Refused, with `role="alert"` text and no call: a timed event whose end would pass midnight (`m.move_past_midnight()`); a series sent to a weekday in `weekdaysOf(event.rrule)` other than its own (`m.move_series_day_taken()`); a series opened without a day has the date field disabled.
- Messages: `move_to` ("Move"), `move_past_midnight` ("The event would end after midnight"), `move_series_day_taken` ("The series already repeats on that weekday").

- [ ] Failing stories: `MoveToADate` (date changed, Move pressed: one `event.patch` with the new start and the same length, `onDayChange` with that day); `MoveButtonOnlyWhenChanged`; `MoveToATime` (Enter in the time field); `MovePastMidnightRefused`; `SeriesWeekdayTakenRefused`; `AllDayHasNoTime`.
- [ ] Run red; implement; run green; both themes.
- [ ] `pnpm run check`. Commit `feat(planner): send an event to a date and time from its card`.

### Task 4: a drag in Week and Day turns the period at the edge

**Files:** Create `widgets/week-grid/model/use-edge-turn.ts`, `use-edge-turn.test.ts`. Modify `WeekGrid.tsx`, `WeekGrid.stories.tsx`, `pages/planner/ui/PlannerPage.tsx`, message files.

**Interfaces:**
- Produces (shared with Task 5, so it lives in `modules/planner/src/shared/lib/` if Steiger refuses a cross-widget import):

```ts
interface EdgeTurn {
  /** Called on every pointer move of a drag: `at` along the axis, `from`/`to` the ends of the days */
  track: (at: number, from: number, to: number) => void
  stop: () => void
  /** -1 or 1 while the pointer waits in a zone, for the strip */
  waiting: -1 | 0 | 1
}
export function useEdgeTurn(onTurn: (direction: 1 | -1) => void, opts?: { zone?: number; first?: number; next?: number }): EdgeTurn
```

- `WeekGrid` prop `onTurn?: ((direction: 1 | -1) => void) | undefined`; the page passes `nav.step` when the plan can be edited.
- The drag: `Drag` keeps the occurrence itself (`o`); pointer move, up and cancel listen on `window` from the first move to the drop instead of the event's button; the day is the `[data-day]` column under the pointer's x (clamped to the first and last column), no longer `origin + round(dx / width)`; the dragged card is rendered from `drag.o` in that column even when `items` does not hold it. Only `mode === 'move'` and `'day'` call `track`.
- Escape during a drag: `release()`, and `onTurn` back as many times as it turned.
- The strip: `[data-turn="back" | "forward"]`, `aria-hidden`, shown while `waiting`; a `role="status"` line says `m.turn_soon_back()` / `m.turn_soon_forward()` ("Hold to go earlier" / "Hold to go later").

- [ ] Failing unit tests with fake timers: no turn before 500 ms; one at 500 ms; the next at 1300 ms; leaving the zone resets; a pointer beyond the edge counts as in the zone; `stop` cancels.
- [ ] Failing stories: `DragHeldAtTheEdgeTurns` (drag a card to the right edge, hold 600 ms: `onTurn(1)` once, strip shown); `DragPastTheEdgeDoesNotTurnAtOnce` (150 ms: no call); `DropAfterATurnStoresTheDayUnderThePointer` (host story that moves `weekStart` on `onTurn`: `onMove` gets the next week's day and the original time and length); `ResizeNeverTurns`; `EscapeReturnsToTheStart`; `WorkWeekTurnLandsOnMonday`.
- [ ] Run red; implement; run green. `pnpm -C apps/stand exec vitest run WeekGrid` whole, since the drag code is shared with resize and draw.
- [ ] Real page, writes blocked: drag an event to the right edge and hold. Expected: the week slides, the card stays under the pointer, the drop sends one `POST` (aborted by the script) with the new day. If the card detaches from the pointer or the drag ends during the slide, pass no hint for turns made by a drag (cross-fade) and record the ruling.
- [ ] `pnpm run check`. Commit `feat(planner): turn the week when a dragged event is held at its edge`.

### Task 5: the same in Month, at the top and the bottom

**Files:** Modify `widgets/month-grid/ui/MonthGrid.tsx`, `MonthGrid.stories.tsx`, `PlannerPage.tsx`.

**Interfaces:**
- Consumes: `useEdgeTurn` (Task 4), tracked on the y axis between the top of the first week and the bottom of the last.
- `MonthGrid` prop `onTurn`; `Drag` keeps `o`; window listeners as in Task 4; the floating chip is already drawn from the drag. `target` is the `[data-month-day]` cell under the pointer in the month on screen; with no cell under it (the zone beyond the weeks) the last target stays.

- [ ] Failing stories: `ChipHeldAtTheBottomTurns` (`onTurn(1)`); `DropInTheNextMonthStoresThatDay` (host moves the month; `onMove` gets the cell's day with the event's own time); `ShortDragStillMovesInsideTheMonth` (existing behaviour unchanged).
- [ ] Run red; implement; run green; `pnpm run check`. Commit `feat(planner): turn the month when a dragged event is held at its edge`.

### Task 6: a missed session dragged in turns the period too

**Files:** Modify `WeekGrid.tsx` (`dragOver`), `WeekGrid.stories.tsx`.

- `dragOver` on the day columns and a `dragover` on the hour gutter and the grid's right padding call `track` with `clientX`; `drop` and `dragleave` of the grid call `stop`.
- [ ] Failing story `CarriedHeldAtTheEdgeTurns` (synthetic `dragover` events at the right edge for 600 ms: `onTurn(1)`; a `drop` in the new week calls `onDropIn` with that week's slot). Run red; implement; green.
- [ ] `pnpm run check`. Commit `feat(planner): turn the week under a session dragged in from outside`.

### Task 7: whole check

- [ ] `help_grid` and `help_event` (three languages) name the edge turn and the card's date field. `pnpm run check:i18n`.
- [ ] `pnpm run check && pnpm run test && pnpm run build`; full stand run in both themes; any failure named in the report, also ones in untouched files.
- [ ] Real page, writes blocked, 1500×900 and 390×844: toolbar arrows, Today, date picker, a drag across two weeks, a month drag, a card arrow out of the week. Screenshots of the strip and mid-slide.
- [ ] Commit `docs(planner): name the edge turn and the card's date in the help`.
