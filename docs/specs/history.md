# History rules

Reviewed: 2026-12-16 at 971d0637. Prefix: HIS. Why and how: the design
`docs/superpowers/specs/2026-12-16-history-design.md` (rulings R1–R10). Intent and open items:
`.claude/skills/planner-scheduling/concepts/changes.md`.

How the plan's history is kept and shown: what a step holds and the limit, kept points, detours and fidgeting, tidying
and the cleared steps, roads not taken, the History window and its line, findings, and an event's trail. Undo and redo
move along the steps and are not edits; a session sent back to a slot it left and a road walked again are. A move
along the history looked at on the calendar first is in [change-preview.md](change-preview.md) (PV-from-history); the
switch for character shortcuts is in [keys.md](keys.md).

## Terms

- **replay**: the Courses page's read-only walk along the applied steps, a point at a time.
- **step**: one change the history stores, with the edits right after it. Steps stand oldest first.
- **point**: a place in the history: point 0 stands before the first step, point n right after step n. The plan
  stands on one point at a time.
- **current step**: the step right before the point the plan stands on.
- **undone steps**: the steps after the point the plan stands on; they can be redone until a new change is made.
- **fold**: a step that holds earlier changes the history no longer lists as steps of their own; undoing it takes them
  back too. A fold written before 16 Dec 2026 holds changes it does not list.
- **kept point**: a step the person named (⚑), or an automatic point.
- **automatic point**: a step the planner marked by itself as the one before a re-plan, an update or a calendar app's
  edit.
- **detour**: two or more applied steps in a row that end on the edits they began with.
- **fidgeting**: two or more applied steps in a row that touch one event, each made within 5 minutes of the one before
  it, none from a calendar app.
- **road**: undone steps a new change wrote over, kept with the changes folded into them so that they can be made
  again.
- **tidy**: taking steps out of the history by recipe, after the window has struck them out, with a way back.
- **recipe**: one of the rules a tidy picks steps by: **Петли**, **Мелкие правки**, **Отменённые шаги**,
  **Прошлые недели** and **Завершённые курсы**.
- **cleared steps**: the history as it stood before the last tidy, kept so that its steps can be put back.
- **picked point**: the point picked in the History window, other than the one the plan stands on.
- **the strip**: the line at the top of the History window that says what moving the plan to the picked point takes,
  with the choices.
- **the line**: the History window's second view: the steps as dots over a line of days, with a scrubber under it.
- **finding**: what the applied steps say about how the person plans, with the steps it was read from.
- **trail**: the line in an event's card that says how often the session was moved and opens to the slots it left.

## Steps and the limit

- **HIS-step-records** (holds) A step records when it was made, the change, the title or name it touched as it was
  then, the calendar app it came from, the calendar of the one event or calendar it touched, and, for a change of an
  event's start or end, the slot the event left.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a change of time records the slot it left"
  Pin: `packages/plan-domain/src/core/history.test.ts` "a history survives JSON, and a broken one reads as empty"
- **HIS-travel** (holds) Moving to point n puts the plan on the edits right after step n, point 0 on the edits before
  the first step, and keeps every step.
  Pin: `packages/plan-service/src/services/plans.test.ts` "travel to 0 undoes every step and travel back redoes them"
- **HIS-limit-unkept** (holds) Past 100 steps the oldest step, when it is not a kept point, leaves the history and its
  edits become the start.
  Pin: `packages/plan-domain/src/core/history.test.ts` "the oldest becomes the starting point"
- **HIS-limit-kept** (holds) Past 100 steps a kept point stays, and the oldest step that is not one folds into the
  step after it.
  Pin: `packages/plan-domain/src/core/history.test.ts` "past the limit a named step stays and the next one folds"
  Why: a point the person named outlives the limit (design, R8).
- **HIS-fold-lists** (holds) A fold lists at most the 200 newest changes folded into it and still counts every one.
  Pin: `packages/plan-domain/src/core/history.test.ts` "past the limit a named step stays and the next one folds"
  Why: a full copy of each folded change would let one step grow without end (final review, Q3).
- **HIS-out-of-sync** (holds) When the edits were changed past the history, by hand or by another tool, the history
  starts again from them.
  Pin: `packages/plan-service/src/services/plans.test.ts` "edits changed outside the history start the history again"
  Yields to: HIS-purge-kept
- **HIS-purge-kept** (holds) The trash's purge of what was removed more than 30 days ago, on an undo or a rebuild,
  keeps the history: the step the plan stands on, or the start at point 0, takes the purged edits, and so does the
  step that steps put back afterwards land on.
  Pin: `packages/plan-service/src/services/plans.test.ts` "an undo and a rebuild purge what has outstayed the trash and keep the history"
- **HIS-file-reads** (holds) A history read back from its file is the one written, a file written before 16 Dec 2026
  included, whose folds keep their counts; a file with a malformed step reads as an empty history.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a history survives JSON, and a broken one reads as empty"
  Pin: `packages/plan-domain/src/core/history.test.ts` "a history written before kept points parses"

## Kept points

- **HIS-auto-points** (holds) The step before a re-plan (a move, shift or slide of events), before an update of two
  or more changes and before a calendar app's edit becomes an automatic point, unless it is a kept point already or is
  itself a re-plan before a re-plan or a calendar app's edit before another.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a re-plan keeps the point before it"
  Pin: `packages/plan-domain/src/core/history.test.ts` "an app's edit and an update keep the point before them, not one already kept"
  Pin: `packages/plan-service/src/services/plans.test.ts` "an update keeps the point before it, and a move previewed answers the plan there, stores nothing and is refused once the plan moved on"
- **HIS-kept-limit** (holds) At most 20 steps are kept points: past 20 the oldest automatic point loses its mark, and
  naming a step while all 20 are named is refused.
  Pin: `packages/plan-domain/src/core/history.test.ts` "kept points the oldest automatic one is taken off"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null"
- **HIS-name** (holds) A name is the one line the person types, trimmed and cut to 60 characters; an empty name takes
  the name off.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null; folding, forgetting a road and purging keep the plan"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"

## Detours and fidgeting

- **HIS-detour** (holds) A session moved and moved back is a detour, read back from its file too, even when the move
  froze a week's plan on the way, and undoing one of its steps ends it.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a session moved and moved back is a detour"
  Pin: `packages/plan-domain/src/core/history.test.ts` "a detour is found from edits read back from their file"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "a detour at the current step keeps that step, which holds the others and the weeks they froze"
  Why: the first change to a begun week freezes its plan (`weekPlans`), and the move back leaves it frozen.
- **HIS-fidget** (holds) Touches of one event each within 5 minutes of the one before are fidgeting however long the
  run, a touch from a calendar app breaks it, and undoing one of its steps ends it.
  Pin: `packages/plan-domain/src/core/history.test.ts` "touches of one event, each within five minutes of the one before, are fidgeting"

## Tidying

- **HIS-tidy-spares** (holds) A tidy never takes a kept point or the current step.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "tidying takes what each recipe says, keeps the kept points and leaves the plan"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "a detour at the current step keeps that step, which holds the others and the weeks they froze"
- **HIS-recipes** (holds) Each recipe takes these steps, and a step several recipes take is marked with the first of
  them:
  1. **Петли**: every step of a detour;
  2. **Мелкие правки**: every step of a run of fidgeting but its last;
  3. **Отменённые шаги**: the undone steps;
  4. **Прошлые недели**: in each week before the current one, Monday to Sunday in Minsk, every applied step but the week's last;
  5. **Завершённые курсы**: the applied steps on the calendar of a finished course (REW-finish-card).
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "tidying takes what each recipe says, keeps the kept points and leaves the plan"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"
  Yields to: HIS-tidy-spares
- **HIS-tidy-lands** (holds) A step a tidy takes lands inside the next step that stays, so that undoing that step
  takes it back too; undone steps with no step after them, and a detour taken whole, land nowhere.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "tidying takes what each recipe says, keeps the kept points and leaves the plan"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "a detour at the current step keeps that step, which holds the others and the weeks they froze"
- **HIS-tidy-shows** (holds) **Прибрать** shows each recipe with how many steps it would take alone, turns off one
  that takes none, starts with **Петли** ticked, strikes out in the list each step that goes with its recipe, and
  reads the total as from → to steps before anything goes.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"
- **HIS-history-only** (holds) Tidying, naming, folding, putting back and forgetting a road change only the history:
  the plan stays on the edits it had.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null; folding, forgetting a road and purging keep the plan"
  Pin: `packages/plan-service/src/services/plans.test.ts` "a tidy keeps the plan, and its steps come back under a change made since; a reader may not tidy"
  Why: they are history operations in `plan-service`, never a `PlanChange`, as undo itself is (design, Constraints).
- **HIS-owner-only** (holds) Only the plan's owner changes its history; a reader's tidy is refused.
  Pin: `packages/plan-service/src/services/plans.test.ts` "a tidy keeps the plan, and its steps come back under a change made since; a reader may not tidy"

## Cleared steps

- **HIS-cleared-kept** (holds) A tidy keeps the history as it stood before it as the cleared steps, one set only,
  which the next tidy replaces.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "tidying takes what each recipe says, keeps the kept points and leaves the plan"
  Why: a step keeps a full copy of the edits, so the cleared steps are kept once (design, Constraints).
- **HIS-put-back** (holds) **Вернуть их** puts the cleared steps back with the steps recorded since on top and the
  plan where it stands; the undone steps the tidy took come back only when nothing was recorded since, and otherwise
  those with no step after them are kept as a road.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "put back after new changes keeps them on top"
  Pin: `packages/plan-service/src/services/plans.test.ts` "a tidy keeps the plan, and its steps come back under a change made since; a reader may not tidy"
- **HIS-cleared-lost** (holds) The cleared steps are lost 30 days after the tidy, when a change is made from a point
  before their end, when **Свернуть до этого момента** folds from a point before their end, and when the 100-step limit
  folds the last of them into a later step; while the plan stands before their end, they cannot be put back.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "put back after new changes keeps them on top"
  Why: put back from before their end would move the plan.
- **HIS-cleared-note** (holds) While the cleared steps can be put back, the window says how many steps went and how
  many days are left, beside **Вернуть их**.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"
- **HIS-tidy-replaces** (holds) While the cleared steps can be put back, **Прибрать** says in its footer that tidying
  again makes them impossible to put back.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"
  Why: the next tidy replaces them (HIS-cleared-kept), and nothing else says so.
- **HIS-fold-forgets** (holds) When the picked point stands before the end of the cleared steps, the strip says that
  **Свернуть до этого момента** also makes them impossible to put back.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"

## Roads not taken

- **HIS-road-made** (holds) A change made while there are undone steps keeps them, with the changes folded into them,
  as a road.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a change over undone steps keeps them as a road"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null; folding, forgetting a road and purging keep the plan"
- **HIS-road-kept** (holds) At most 3 roads are kept, newest first, each for 30 days after it was written over.
  Pin: `packages/plan-domain/src/core/history.test.ts` "a change over undone steps keeps them as a road"
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null; folding, forgetting a road and purging keep the plan"
- **HIS-road-walk** (holds) **Пройти ещё раз** makes a road's changes again as one update, all or none, and asks
  first when there are more than one; a road that no longer fits the plan is refused with the reason, and **Забыть**
  lets a road go without asking.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const ARoadIsWalkedAgain"
  Why: a road walked again is new changes, each a step that can be undone (design, Constraints).

## The window

- **HIS-weeks** (holds) The History window lists the steps by week, newest first: the current week and the week of the
  current step open by day, and every other week reads as one line of what its steps did and the sentence of its
  review, with its kept points still shown.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"
  Why: a closed week is how the list is drawn; steps leave only through a tidy (design, R1).
- **HIS-fold-says** (holds) A fold says how many changes it holds and of what kinds, opens to list them, and counts
  the changes it does not list as «без подробностей», never as another kind.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"
- **HIS-strip** (holds) Picking a point more than one change away opens the strip, which says how many changes the
  move takes and of what kinds, adds that sessions marked done open again and that what went to the trash comes back
  when going back does that, never for an emptied trash, which going back fills again, and moves the plan only on
  **Перейти к этому моменту**.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TheLinePicksAPoint"
- **HIS-fold-here** (holds) **Свернуть до этого момента** folds the applied steps after the picked point into the
  current step, kept points too, so that undoing it goes back to that point, and the plan stays.
  Pin: `packages/plan-domain/src/core/history-tidy.test.ts` "naming the 21st point answers null; folding, forgetting a road and purging keep the plan"
- **HIS-window-stale** (holds) A move or a fold asked from the History window is made over the revision of the
  history it shows, and is refused, storing nothing, once the plan was written since.
  Pin: `packages/plan-service/src/services/plans.test.ts` "an update keeps the point before it, and a move previewed answers the plan there, stores nothing and is refused once the plan moved on"
  Why: a point's number names another step once the history moved on.
- **HIS-undo-asks** (holds) Undo or redo of a fold, from the toolbar or with Ctrl/⌘ Z, asks once in the undo bar,
  saying how many changes it takes back or brings, and inside the History window Ctrl/⌘ Z asks in the strip instead;
  undo and redo of any other step are made at once, a row of put-offs too (MAC-mark-put-off-step).
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const UndoOfAFoldAsks"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"
  Why: one Undo must not take back 40 changes under the name of one (design, Intent and R6).
- **HIS-keys** (holds) In the History window T opens and closes **Прибрать**, and L switches between **Список** and
  **Линия**; both are character shortcuts (KEY-switch-off).
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TidyStrikesWhatGoesAndPutsItBack"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TheLinePicksAPoint"
- **HIS-list-arrows** (planned) In the list the arrow keys move the picked point and Enter goes to the move, as they do
  on the line's scrubber.
  Open: `docs/superpowers/specs/2026-12-16-history-design.md`, "UX additions to the prototypes", Keys.

## The line

- **HIS-line** (holds) The line draws the same steps as dots over a line of days and shares the picked point and the
  strip with the list: picking on it moves nothing, and switching to the list keeps the pick.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TheLinePicksAPoint"
- **HIS-line-crowded** (holds) A day of the line with 11 steps or more, whose dots would overlap, says how many
  changes its steps hold, the ones folded into them too, and a press on it picks its last step.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const TheLinePicksAPoint"

## Findings

- **HIS-findings-from** (holds) Findings are read from the applied steps and the changes folded into them, and fewer
  than 20 such changes say nothing.
  Pin: `packages/plan-domain/src/core/history-findings.test.ts` "a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say"
- **HIS-finding-slot** (holds) Three or more sessions moved out of one weekday and part of day (morning before 12:00,
  day until 17:00, evening after) into another, each keeping its length, are a finding.
  Pin: `packages/plan-domain/src/core/history-findings.test.ts` "a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say"
- **HIS-finding-longer** (holds) Three or more sessions of one course made longer than the slot they had are a
  finding.
  Pin: `packages/plan-domain/src/core/history-findings.test.ts` "a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say"
- **HIS-finding-late** (holds) Two or more detours whose every change, the folded ones included, was made at or after
  20:00 in Minsk are a finding.
  Pin: `packages/plan-domain/src/core/history-findings.test.ts` "a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say"
- **HIS-findings-open** (holds) A finding lists the steps it was read from, and its button closes the window and
  opens the dialog where the plan is changed, Reschedule for a course whose sessions keep being made longer, with
  nothing applied; no finding changes the plan by itself.
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const FindingsOpenTheirSteps"
  Why: the history holds no planning rule (design, R3).
- **HIS-findings-empty** (holds) Below 20 changes the window says in one quiet line that the steps say nothing yet;
  at 20 or more with nothing found it shows no findings at all.
  Pin: `packages/plan-domain/src/core/history-findings.test.ts` "a slot left three times, three sessions of a course made longer and two late detours are what twenty changes say"
  Pin: `modules/planner/src/features/history/ui/HistoryDialog.stories.tsx` "export const WeeksFoldAndAMoveSaysWhatItTakes"
  Why: ruled 2026-12-16 at the final review (Q1), the recommended option «too little to say yet», as the design's
  empty states have it; listed for the owner to confirm.

## The trail

- **HIS-trail** (holds) An event's card says how many times the applied steps, the folded ones included, moved the
  session, a move being a new start at the same length, never a resize, and how many earlier slots it has when that
  differs; opened, it lists each slot the session left once, in
  date order, a slot still ahead with **Вернуть на это время**, an ordinary change of its time, and one already past as
  «уже прошло».
  Pin: `packages/plan-domain/src/core/history.test.ts` "a session's trail: the slots it left, newest first, each once, the undone moves left out"
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const ASessionGoesBackToAnEarlierSlot"

## Replay

- **HIS-replay-scrub** (holds) **Повтор** on the Courses page puts a slider over the applied steps, point 0 to the
  current point, and the courses stand on their lanes as the plan stood at the picked point, with the point's
  date and time, name and what the step changed in one line; the slider's arrow keys move it, and it starts on the
  current point.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const ReplayScrubsThePlanBack: Story"
  Why: the list says what each step changed; a replay shows how the courses moved against each other.
- **HIS-replay-reads** (holds) A replay changes nothing: it undoes and redoes no step, stores nothing, and closing it
  shows the plan as it is.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const ReplayScrubsThePlanBack: Story"
- **HIS-replay-short** (holds) With fewer than two applied steps the replay says so in one line and shows no slider.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const ReplayOfAShortHistory: Story"
- **HIS-replay-motion** (holds) Play steps through the points once a second and a bit and stops on the current
  point; where the device asks for less motion there is no Play, and the slider alone moves the replay.
  Pin: `modules/planner/src/pages/timeline/ui/ReplayPanel.tsx` "prefers-reduced-motion"
