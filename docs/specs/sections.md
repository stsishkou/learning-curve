# Sections rules

Reviewed: 2026-12-23 at 05a1ce62. Prefix: SEC. Why and how: the design
`docs/superpowers/specs/2026-12-23-sections-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

Which pages the app has, in what order, and what each one is about. The bar itself is in `docs/specs/toolbar.md`, the
stopwatch in `docs/specs/session-loop.md`, the cards of Progress in `docs/specs/progress.md`.

## Terms

- **day card**: the side card of Today: the day by the clock, what is left of it, and its close.
- **cushion**: how many sessions a course can still miss and meet its deadline.
- **later days**: the sessions after today, and the ones missed before it, under the day card.

## Order

- **SEC-order** (holds) The bar's sections go from near to far: **Сегодня** (`/focus`), **План** (`/`), **Курсы**
  (`/timeline`), **Прогресс** (`/dashboard`). The addresses are older than the names and stay; the app opens on the plan.
  Pin: `apps/web/src/shell/ShellBar.tsx` "From near to far: the day, the weeks, the courses, what came of it."
  Why: the owner, 23 Dec: "Order or main chapters Plan/Timeline/Focus/Progress looks weird a bit".

## Today

- **SEC-day-clock** (holds) The day card lists everything that starts today by its hour, done, missed and personal
  included, with the free time of half an hour or more still ahead between two of them.
  Pin: `packages/plan-domain/src/insights/day-load.test.ts` "the day reads by the clock, with the free time ahead between its events and none of what has passed"
- **SEC-day-left** (holds) Its heading says how many hours of open sessions are ahead today and when the last one ends.
  Pin: `packages/plan-domain/src/insights/day-load.test.ts` "the day reads by the clock, with the free time ahead between its events and none of what has passed"
- **SEC-day-tick** (holds) An open session of the day is ticked done on its row, except the one whose time the
  stopwatch holds: Finish answers that one, or its time would be lost.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const TheDayStandsBesideTheStopwatch: Story"
- **SEC-day-lighter** (holds) With two sessions or more ahead, one press moves the last to the nearest free slot of a
  later day, at its own hour when that is free; Undo beside the answer puts it back. It is not offered when no slot comes
  before its course's deadline.
  Pin: `packages/plan-domain/src/insights/day-load.test.ts` "the last session moves to a later day clear of tomorrow, only while its deadline leaves room"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const TheDayStandsBesideTheStopwatch: Story"

- **SEC-day-late** (holds) When the session in hand ends 20 minutes or more after its plan and something now lies in its
  way, the day card says by how much the day runs late and offers to move the rest. The session on the stopwatch stays; one
  nobody started moves to now. What moves is what Shift later moves (MAC-mark-shift-chain, MAC-mark-shift-who).
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session nobody started moves to now with what it is in the way of, as Shift later moves it"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session on the stopwatch stays, and what it runs into moves to where it will end"
  Why: one rule for a late day on every screen; the owner, 2026-12-08: "appropriatelly all events in a row to avoid overflow".
- **SEC-day-late-shown** (holds) The new hours are shown before they are stored, as one step of history. Undo stands only
  while that step is the last, and goes back through the history, so a repeat returns to its series.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ALateStartMovesTheRest: Story"
- **SEC-list-scrolls** (holds) From 1024 px the list beside the stopwatch ends at the bottom of the window, or of the
  stopwatch's card where that is lower, and scrolls in its own card: a long day never makes the page scroll.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ALongDayScrollsInItsCard"
  Why: the owner, 2026-12-26: the main scroll of Today and Courses is redundant.

## Courses

- **SEC-courses-here** (holds) Under the timeline stand the cushion and the course queue, and above it New course and
  Courses and labels, whose dialogs open on this page. While a draft stands over the plan the two buttons wait.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const TheCoursesAreSetUpHere: Story"
- **SEC-courses-end** (holds) The Courses page ends at its last card; room under it is kept only while the bar of a
  draft, or of what was just applied, floats over the page. The logbook stands under the cushion, beside the queue.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const EndsAtItsLastCard"
- **SEC-cushion-counts** (holds) The cushion of a course with a deadline ahead is how many more sessions of its usual
  length fit before the deadline day: in the study time, off the days set apart, clear of the plan and the person's
  calendars, within the day limit and the week's budget.
  Pin: `packages/plan-domain/src/insights/cushion.test.ts` "the cushion is the sessions that still fit before the deadline day, not the days between"
  Why: "0 days to spare" does not say whether a missed session can still be made up.
- **SEC-cushion-budget** (holds) With no place left inside the budget, the cushion says when one is free past it.
  Pin: `packages/plan-domain/src/insights/cushion.test.ts` "a week at its budget has no place left, but says one is free past it"

## Progress

- **SEC-week-review** (holds) Every week in the card of the weeks opens its review, and the last whole week has a button.
  Pin: `modules/dashboard/src/widgets/week-outcomes/ui/WeekOutcomes.stories.tsx` "export const AWeekOpensItsReview: Story"

## Dialogs

- **SEC-dialog-page-still** (holds) While a modal dialog is open, on any page, the page under it does not scroll, by the
  wheel, a finger or the keys, and keeps its width and its place; closed, it scrolls again.
  Pin: `packages/ui/src/modal.stories.tsx` "export const ThePageStaysPut"
  Why: the owner, 2026-12-26: with a panel open the main window's scroll must not work, everywhere.

## Settings

- **SEC-settings-page** (holds) `/settings` stands behind the gear on every page and is not a section of the bar. It has
  the plan's limits, this browser's choices, the calendar connections, the addresses given to others and the plan file.
  Pin: `apps/web/src/shell/ShellBar.tsx` "{m.settings_all()}"
  Why: what is set once and left alone needs room, not a place among the daily pages.
- **SEC-settings-save** (holds) The plan's limits are stored by one Save, which then says so; this browser's choices take
  effect at once.
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const LimitsAreSavedInPlace: Story"
- **SEC-settings-switches** (holds) Quiet mode, the week streak and «Prefer my good hours» are changes, not fields: each
  is stored when ticked, says so in a bar with Undo, and needs no Save.
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const SwitchesApplyAtOnce"
  Why: the owner's review, 24 Dec 2026: a tick left unsaved was dropped silently, while text size on the same page applied.
- **SEC-settings-unsaved** (holds) A field that waits for Save marks the page unsaved while it differs from what is
  stored, and leaving the page asks first (a move to another page, a reload or a closed tab).
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const SwitchesApplyAtOnce"
