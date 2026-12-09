# Event selection rules

Reviewed: 2026-12-09 at 6cbb88d. Prefix: SEL. Why and how: `docs/multi-select-research.md` and the design
`docs/superpowers/specs/2026-12-09-event-multi-select-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

Selecting several events in the week, work week, day and month grids, and moving them together. How one event is
dragged, resized and moved with the keys is in the calendar views leaf, Rules that hold; the List view keeps its own
checkboxes. Touch has no way to pick yet.

## Terms

- **selection**: the events picked in a grid, as occurrences; empty when nothing is picked.
- **member**: an event in the selection.
- **modifier click**: a click with Cmd (Mac), Ctrl or Shift held.
- **box**: a rectangle drawn with Shift held, from a press on empty time in the week grid to the pointer.
- **group move**: moving every member by one shift of whole days and, for timed members, a time of day.

## Picking

- **SEL-modifier-toggles** (holds) A modifier click on an event adds it to the selection, or takes it out when it is a member, and opens no event card.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ModifierClickPicks"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthModifierClickPicks"
  Pin: `modules/planner/src/pages/planner/model/selection.test.ts` "toggle adds and takes out"
- **SEL-box-adds** (holds) Releasing a box adds every timed event it touches to the selection, whatever day columns it crosses; a drag on empty time without Shift still draws a new event.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ShiftDragBoxPicks"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const APlainDragOnEmptyTimeStillCreates"
  Pin: `modules/planner/src/widgets/week-grid/model/box.test.ts` "takes the events whose column and time the box touches"
- **SEL-key-toggles** (holds) Shift+Enter or Shift+Space on a focused event toggles it, as a Shift-click does.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ShiftEnterPicks"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AHeldPickKeyTogglesOnce"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthHeldPickKeyTogglesOnce"
- **SEL-busy-not-picked** (holds) Busy blocks of connected calendars are never members.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const BusyBlocksAreNeverPicked"
- **SEL-read-only** (holds) Nothing can be picked while the plan cannot be edited.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ReadOnlyPicksNothing"
- **SEL-preview-not-picked** (planned) Nothing can be picked while a re-balance preview is shown.
  Open: built (the page's `canEdit` is false while a proposal is shown), with no story that ctrl-clicks over a preview.

## Ending

- **SEL-esc-clears** (holds) Esc clears the selection, unless a drag is in progress, which Esc gives up instead, or a dialog is open, which Esc closes instead.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const EscClearsTheSelection"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const EscInAGroupDragKeepsThePicks"
  Yields to: SEL-esc-drops-box
- **SEL-esc-drops-box** (holds) Esc while a box is drawn gives the box up before the page hears the key: the box goes, its release adds nothing, and the selection stays.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const EscGivesTheBoxUp"
- **SEL-plain-click-clears** (holds) In the grids a plain click on an event clears the selection and opens its card, and in the week grid a plain click on empty time clears it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const APlainClickClearsAndOpens"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AClickOnEmptyTimeClears"
- **SEL-turn-clears** (holds) Turning the period by hand clears the selection; a turn made by a dragged group or the bar keeps it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TurningByHandClears"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SwitchingViewClears"
  Pin: `modules/planner/src/pages/planner/model/selection.test.ts` "keepTurn lapses after a second"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PlusSevenFollowsTheGroup"
  Why: a selection kept out of sight looks stuck (Thunderbird bug 1737569).
- **SEL-work-week-clears** (holds) Turning work week on or off clears the selection.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const WorkWeekClears"
  Why: a weekend member kept out of sight would still move with the group (final review, 9 Dec).
- **SEL-follows-group** (holds) After a group move the selection holds the same events in their new slots; a member whose event is gone or was moved by another change drops out.
  Pin: `modules/planner/src/pages/planner/model/selection.test.ts` "follow gives the new keys"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const BarMovesTheGroupADay"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ANonMemberDragsAlone"
- **SEL-travel-clears** (holds) Undo, redo, back and a jump along the history clear the selection.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const UndoClearsTheSelection"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const RedoClearsTheSelection"
  Why: a selection kept through a travel points at slots its events have left, or keeps part of the group; `(cursor, steps)` cannot tell a redo of the last step from a new change, so the page clears by an explicit call.

## Moving

- **SEL-drag-moves-all** (holds) Dragging a member moves every member by the same shift, each drawn at its landing slot while the pointer is down.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const DraggingAMemberMovesTheGroup"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthDragsTheGroupByDays"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "moves a timed member by the days and the time"
- **SEL-one-is-a-group** (holds) A selection of one event is a group of one: its drag, Alt+arrows and the bar move it as a group move, so it stays picked and a repeat moves without asking which repeats; its edges and Alt+Shift+↑/↓ still change its length alone.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const OnePickedRepeatMovesAsAGroup"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthOnePickDragsAsAGroup"
  Why: the bar says "Drag one to move them all", for one too (final review's ruling, 9 Dec, reversing an earlier one).
- **SEL-other-drag-alone** (holds) Dragging an event that is not a member moves it alone and clears the selection once it moves, not when it is pressed.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ANonMemberDragsAlone"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthDragOutsideTheGroupClears"
- **SEL-stops-whole** (holds) A group drag's time of day stops where the first one-day timed member would leave the hours drawn, or cross a midnight the grid does not draw; members that span days do not limit it.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const TheGroupStopsAtTheLastHour"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "every member stays inside the hours"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "a drawn midnight lets them pass"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "a member that spans days does not limit"
  Yields to: SEL-outside-stays
- **SEL-outside-stays** (holds) A member already outside the hours drawn, in another week or in hours that shrank, never pushes a group drag to another time of day: dragged sideways, the group keeps its time.
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "always holds the place it starts from"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "a member already outside the hours does not push the group"
- **SEL-pull-leads** (holds) A group held at the top or the bottom of the hours scrolls and grows them as one event does, led by its earliest-starting member going up and its latest-ending member going down.
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "finds the leading members"
  Pin: `modules/planner/src/widgets/week-grid/model/group.test.ts` "measures the leading members from the part held"
- **SEL-all-day-days** (holds) An all-day member moves by the whole days of the shift only, and while the group is held it slides by whole columns.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AnAllDayMemberTakesTheDaysOnly"
  Pin: `packages/plan-domain/src/core/occurrence-changes.test.ts` "an all-day member moves by days only"
- **SEL-repeat-alone** (holds) A repeat in a group move moves only that day's occurrence, without asking which repeats.
  Pin: `packages/plan-domain/src/core/occurrence-changes.test.ts` "a repeat moves alone, by its day"
  Pin: `packages/plan-domain/src/core/occurrence-changes.test.ts` "a group with repeats lands whole when applied"
- **SEL-one-step** (holds) A group move is one `events.move` change with a move per member, one undo step; a shift of zero sends nothing.
  Pin: `packages/plan-domain/src/core/occurrence-changes.test.ts` "nothing to move is no change"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const BarMovesTheGroupADay"
  Pin: `modules/planner/src/features/history/model/describe-step.test.ts` "a group moved reads as events moved"
- **SEL-waits-for-save** (holds) A group move is skipped while a member is only on screen, made by a change the host has not stored yet, such as a repeat the last move took out of its series; the selection stays, and a move after the save goes through.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASecondMoveWaitsForTheSave"
  Why: the host stores that repeat under another uid, so a move naming the one on screen fails and loses the selection.
- **SEL-keys-move-group** (holds) Alt+←/→ on a focused member move the group a day and Alt+↑/↓ thirty minutes, with no limit beyond one event's, and Alt+↑/↓ on an all-day member does nothing; Alt+Shift+↑/↓ and Delete still act on the focused event alone.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AltArrowsMoveTheGroup"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AltUpDownOnAnAllDayMemberDoesNothing"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AltRightThreeTimes"
- **SEL-view-follows** (holds) A move by the bar or the keys that leaves no member in the period on screen turns the calendar to the period of the earliest member, and keeps the selection.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PlusSevenFollowsTheGroup"
  Pin: `modules/planner/src/pages/planner/model/selection.test.ts` "followDay names the earliest landing once no member is left in the days shown"
- **SEL-bar-moves** (holds) The selection bar's −1 day, +1 day and +7 days move the group without a drag.
  Pin: `modules/planner/src/pages/planner/ui/SelectionBar.stories.tsx` "export const ThreeSelected"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const BarMovesTheGroupADay"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PlusSevenFollowsTheGroup"
- **SEL-month-days** (holds) In the month grid a member dragged to another day moves the group by those whole days.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthDragsTheGroupByDays"
- **SEL-touch-drags-group** (planned) A long press on a member on a touch screen picks the group up, and it is dragged as with a mouse.
  Open: built in the week grid's press handler; no story drives a long press, and the month does not drag by touch.

## Seeing it

- **SEL-mark-distinct** (holds) A member has a selected mark unlike the focus ring and unlike the ring of an open card.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const PickedLooksUnlikeFocus"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthPicked"
- **SEL-bar-over-filters** (holds) While there is a selection, the selection bar lies over the calendar filters of the calendars line, which keeps its height with its labels and holds the filters unseen and inert, so the grid does not move.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PickingShowsTheBarInPlace"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PickingShowsTheBarInPlaceWithLabels"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SelectionBarFitsAPhone"
- **SEL-budget-in-sight** (holds) While the selection bar shows in the expanded week, the week's budget summary stays in sight at the end of the calendars line, beside the bar and not under it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheBudgetStaysBesideTheBar"
  Why: the owner moves sessions to keep the 12 h week, and the summary is that feedback (final review's ruling, 9 Dec).
- **SEL-bar-tells-how** (holds) The selection bar says how to move the group and how to clear it, and the list of keys has the rows of the selection.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ShortcutsListTheSelection"
  Pin: `modules/planner/src/pages/planner/ui/SelectionBar.stories.tsx` "export const ThreeSelected"
  Why: the owner, 9 Dec: "need to keep somewhere helper for clear understanding how to use".
- **SEL-announced** (holds) A live region present on the page at all times says the count when it changes and how many events moved after a group move.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheSelectionIsAnnounced"
