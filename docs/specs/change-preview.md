# Change preview rules

Reviewed: 2026-12-15 at 07b6c11. Prefix: PV. Why and how: `docs/rebalance-preview-research.md` (V1, V2, V3, V5, V7)
and the design `docs/superpowers/specs/2026-12-14-v2-edge-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/rebalance.md` and
`.claude/skills/planner-scheduling/features/calendar-views.md`.

How a re-plan is looked at on the calendar before it is stored: where the preview stands, the list and the grid linked
to each other, the weeks with their room, the reasons on the grid, and how Apply is seen. What a re-balance computes is
in [rebalance.md](rebalance.md); the look of outcomes and red is in [look.md](look.md).

## Terms

- **shown change**: the changes a form would store, drawn on the calendar and not stored.
- **form**: the dialog a shown change comes from: Reschedule, the Days off form, the ask after a change made without
  a form, or the History window for a move along the history.
- **preview**: the panel or the sheet that stands beside the grid while a change is shown.
- **ghost**: the dashed outline at a moved session's old slot. **block**: the session at its new slot.
- **lit**: the session whose ghost, block and row are emphasised together.
- **week of the change**: a week an event of the change leaves or lands in, or a week between the first and the last
  of them that the solver found full.
- **room**: the hours a week can still take after the change: the budget left, or the free hours of its study windows
  when the solver says fewer.
- **binding**: what used a week's room up: the budget, the day limit, days off or the study hours.
- **week on screen**: the days the Week, Work week or Day grid shows.

## Where it stands

- **PV-beside** (holds) While a change is shown, the preview stands in the side column from 1024 px wide and in a
  sheet at the bottom of the window below that; no part of it covers the grid, and the calendar takes no edit. Beside
  it the whole week stays in sight: its columns narrow instead of scrolling sideways. On a phone the sheet, its list
  open, takes at most 60 % of the screen, and the calendar is brought into sight above it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AShownChangeStandsBesideTheGrid"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const OnAPhone"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AShownChangeKeepsTheWholeWeek"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AShownChangeOnAPhone"
- **PV-opens-at-start** (holds) Shown, the change turns the calendar to the week of its first slot, old or new: a push
  opens on the week it empties, a pull on the week it fills.
  Pin: `modules/planner/src/shared/ui/change-preview/rows.test.ts` "a change starts where its first session leaves, before any lands: a push opens on the week it leaves"
  Why: a re-balance opened on the week it first landed in, past the week the reason for it was in (review, 15 Dec).
- **PV-focus** (holds) Shown, the change takes the focus on the panel's heading once its form has stepped aside;
  **Отбросить** gives it back to where the person was before the form opened (a move along the history goes back to
  its window instead, PV-from-history), and **Применить** to the first block that moved in the week on screen, else to
  that same place. A polite status says the change is shown, with its count, dropped or applied.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const FocusFollowsAShownChange"
- **PV-back-keeps** (holds) **Изменить** reopens the form the change came from with every field as it was left.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ParkedItKeepsWhatWasSet"
  Pin: `modules/planner/src/shared/ui/day-off/DayOffAskDialog.stories.tsx` "export const ShowsTheReBalanceOnTheCalendar"
- **PV-shows-storable** (holds) A form offers **Показать в календаре** only while its own **Применить** is open, and
  the preview's **Применить** stores the same changes.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ShowsTheChangeOnTheCalendarFirst"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ARebalanceIsShownWithItsPrice"
  Yields to: PV-from-history
- **PV-from-history** (holds) The History window offers **Показать в календаре** for a move of more than one change;
  shown, the move stands beside the grid with the window stepped aside and no **Изменить**, **Отбросить** gives it back
  to the window with its point still picked, and **Применить** moves the plan to that point and stores no change. A
  move that changes no event's time offers no preview and says so in the window, keeping only the move itself. A
  move made over a plan written since its preview was worked out is refused as stale, storing nothing.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AMoveAlongTheHistoryIsShownFirst"
  Pin: `packages/plan-service/src/services/plans.test.ts` "an update keeps the point before it, and a move previewed answers the plan there, stores nothing and is refused once the plan moved on"
  Why: the window is where a point is picked; dropped, the move leaves the person there to pick another (16 Dec).

## The list and the grid

- **PV-complete** (holds) The list holds every event the change adds, removes or moves, grouped by week in order of
  the new slot (a removed event by its old), with no cap.
  Pin: `modules/planner/src/shared/ui/change-preview/rows.test.ts` "every event of a change is a row, grouped by the week of its new slot, a removed one by its old"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const EveryMoveUnderItsWeek"
- **PV-old-new** (holds) A moved row reads its old slot quiet and its new one in ink, the day said once when it stays;
  a screen reader hears it as one sentence.
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const OldAndNewReadApart"
- **PV-row-to-grid** (holds) Choosing a row turns the calendar to the week of its new slot and lights its block and
  ghost; pointing at or focusing a row lights them. A chosen row stays lit when the pointer leaves it; what is pointed
  at lights over it until it is left. The lit ghost is drawn above a moved block that stands on its old slot.
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const ARowLightsAndTurnsTheCalendar"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALitGhostStandsOverTheBlockOnItsSlot"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AShownChangeStandsBesideTheGrid"
- **PV-from-tab** (holds) Each moved block carries a tab on its top edge that says where it came from: an arrow the
  way its old slot lies, and the hour on its own day, the weekday in the week on screen, or the date; it stands over
  the lit ghost. The lit pair's line runs above the blocks from the ghost's edge to the block's, cased in the surface
  colour, and is left out when the two touch; scrolled sideways, both pass under the pinned hours.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AMovedBlockSaysWhereItCameFrom"
  Why: in a chain shift each block stands on the old slot of the one before and hides its ghost; drawn from the
  middles, the line struck through the lit ghost's words, and the ghost hid the tab under it (review, 15 Dec).
- **PV-added-ringed** (holds) An event the change adds, as a sitting of a split, is ringed on the grid like a moved
  block and linked to its row both ways, with no ghost.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AnAddedSittingIsRingedWithoutAGhost"
- **PV-grid-to-row** (holds) Pointing at or focusing a moved block or its ghost lights its row and scrolls the list to
  it.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALitMoveIsJoinedToItsGhost"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const LitFromTheGrid"
- **PV-still-pointer** (holds) A block that comes under a pointer that has not moved since the change was shown lights
  nothing: the list opens at its top. The first real move lights what the pointer is over.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const APreviewKeepsItsPriceInSight"
  Why: the block under the resting pointer lit at once and scrolled the list, price and all, out of sight (final
  review, 15 Dec).
- **PV-ghost-cause** (holds) A ghost names where its session goes and why it left, unless the cause is the rhythm or
  the order of its course, which most moves share; the rhythm is said once in the price.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALitMoveIsJoinedToItsGhost"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const NothingLitNoLine"

## Weeks and reasons

- **PV-weeks** (holds) The preview has one row per week of the change that says in words what leaves it, arrives and
  moves inside it, a count of none left out («ушло 1 · пришло 1 · внутри 4»); its hours before against its budget
  before and after against its budget after; and the room left. On a phone the week on screen says the same.
  Pin: `modules/planner/src/shared/ui/change-preview/rows.test.ts` "the weeks of a change, with the full week between them the change skipped, their room and what binds them"
  Pin: `packages/plan-domain/src/core/change-weeks.test.ts` "each week a change touches: what leaves it, arrives and moves inside it, and its hours against its budget"
  Pin: `packages/plan-domain/src/core/change-weeks.test.ts` "the hours before are against the budget before: a day off the change adds lowers only the one after"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const EachWeekInWords"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const OnAPhone"
  Why: «11 → 9 из 9,5» read as over before the change when the day off it adds had lowered only the budget after
  (review, 15 Dec).
- **PV-binding** (holds) A week whose room the change used up names one binding in words («упёрлось в бюджет»), the
  first of: the budget, the day limit, days off, the study hours; a full week the change skipped is listed with the
  budget.
  Pin: `packages/plan-domain/src/rebalance/binding.test.ts` "a week whose room is used up names the budget first, then the day limit, then days off, then the hours"
  Pin: `modules/planner/src/shared/ui/change-preview/rows.test.ts` "the weeks of a change, with the full week between them the change skipped, their room and what binds them"
- **PV-day-marks** (holds) In the week on screen, a day's header names the day limit, a day off or a deadline that
  binds the shown change, each once: a day off the header already names is not marked again, and a long mark wraps
  whole in its column.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALitMoveIsJoinedToItsGhost"
  Pin: `modules/planner/src/pages/planner/model/day-marks.test.ts` "a day off the header already names is not marked again; one it does not name is"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALongDayMarkWraps"
- **PV-price** (holds) The price names each course the change moves, with its finish before and after and its moves;
  a course it moves nothing of is left out, and on a phone the course that moves most leads. A re-balance that gains
  nothing says so in its form's words instead of the line about pace; when every move is for pace the price says that
  once. A change without a price counts its moves alone: an event it adds, as a day off, is a row and no move, and an
  all-day row reads «весь день».
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const AReBalanceThatGainsNothing"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const EveryMoveForPace"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const ADayOffIsNoMove"
  Why: the panel counted the day off it added as a move (18 against the form's 17) and dropped the form's verdict
  (review, 15 Dec).
- **PV-price-in-sight** (holds) In the side column the price and the week stepper stand above the list and the three
  answers below it; only the list scrolls, and at 1024×768 all of them are on screen. What the panel means is a Hint
  beside its title in help mode.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const APreviewKeepsItsPriceInSight"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const EveryMoveUnderItsWeek"

## Apply

- **PV-stored-as-shown** (holds) **Применить** stores the change exactly as it was shown, worked out once on the plan
  it was shown over; until the stored plan is on screen the calendar keeps drawing it as shown, never worked out
  again on the plan it made.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AStoredChangeIsNotWorkedOutAgain"
  Why: a day off saved twice read «Выходной Выходной» and an hour later became two (review, 15 Dec).
- **PV-stale** (holds) A change shown over a plan written since, by the page noticing it or the server refusing it,
  is not stored: the panel says the plan changed and offers **Пересчитать**, which brings back its form worked out on
  the plan as it is now, and **Отбросить**. A move along the history offers **Отбросить** alone: its window works the
  move out again.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AChangeOverAnOlderPlanIsWorkedOutAgain"
  Pin: `packages/plan-service/src/services/plans.test.ts` "changes worked out on a view are stored over its revision, and refused as stale once the plan moved on"
  Why: a session marked done from the Mac while the preview stood was moved by Apply (review, 15 Dec).
- **PV-apply-follow** (holds) After **Применить**, the ghosts of the week on screen fade out under any block that now
  stands on their slot, and its moved blocks land with a ring that fades; nothing outside the week on screen animates.
  The bars that wait for an answer above the calendar, a course's finish among them, stay where they are from the
  change shown to its landing, out of reach while it is shown, so the calendar never moves under it. So does a phone's
  day at the top, which reads the plan as stored: a shown change neither moves what is next nor closes the day.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALandingFadesTheOldSlot"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AnOldSlotFadesUnderTheBlockOnIt"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheCalendarStaysPutFromShowToLanded"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AShownChangeOnAPhone"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheHomeKeepsTheStoredDayWhileAChangeIsShown"
- **PV-travel** (holds) A change stored from its form without being shown moves the blocks of the week on screen from
  their old slots to their new ones, staggered in course order, once the stored plan is on screen; with reduced motion
  nothing travels. A landed block does not rise in again when its ring ends.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALandingFromTheFormTravels"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALandingWaitsForTheStoredPlan"
