# Runway rules

Reviewed: 2026-12-15 at c59a33e0. Prefix: RWY. Why and how: the design
`docs/superpowers/specs/2026-12-14-v2-placement-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

The runway is the strip above the calendar from a course's first session to its deadline (`widgets/runway`): its
open card and its closed line. How its colours and today's ink are drawn is in `docs/specs/look.md`.

## Terms

- **stage**: a run of a course's sessions under one name before « — » in their titles, drawn as one segment of the
  strip with its name over it.
- **other deadlines**: the list «Другие дедлайны» under the open card, every course's deadline from today on except
  the one the line follows.

## Clicks

- **RWY-layers-pass** (holds) Nothing drawn over the strip takes a click or a hover: a stage's name layer, the
  today mark and the dates row let them through to what lies under them.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const LabelsUnderLayersTakeClicks: Story"
  Why: the owner, 14 Dec (ruling 21): "runway labels are clickable".
- **RWY-stage-opens** (holds) A stage's name is a button that opens the stage's next session: its first open one by
  start, or its first when all are done. Its tip says «Следующее занятие этапа».
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const StageNameOpensItsNextSession: Story"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const StageNameOfADoneStageOpensItsFirst: Story"
  Why: the owner, 14 Dec (ruling 21): "runway labels are clickable"; the next open session, not a done one: the
  review of W6, 15 Dec.
- **RWY-deadline-follows** (holds) Where the plan can be changed, an entry of the other deadlines is a button that
  makes the line follow that course, stored as `plan.countdown`; read-only, it stays text.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const AnotherDeadlineSwitchesTheLine: Story"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const OtherDeadlinesReadOnly: Story"
  Why: the owner, 14 Dec (ruling 21): "runway labels are clickable".

## Narrow

- **RWY-line-narrow** (holds) Beside the page title the closed line may be narrow: under 34rem the bar steps aside,
  a long course name is cut with an ellipsis, and the count, its words and the deadline's day stay whole inside the
  line, never under the bar or past its edge.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const TheLineKeepsItsDayWhenNarrow"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const ALongNameGivesWayOnTheLine"
  Why: at 1024 px the day ran under the bar once the runway stood inline with the title (final review, 15 Dec).
- **RWY-late-below** (holds) A course behind its deadline says how late on a row of its own inside the closed line,
  under the toggle, with «Перепланировать» after it: at 1024 and 1440 px the page never scrolls sideways and the
  button and the toggle stay on screen.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ALateLineFitsAt1024"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ALateLineFitsAt1440"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const LineBehindOnAPhone: Story"
  Why: on one row the words ran out of the card and the page scrolled to 1374 px at 1024 (UX re-check, 15 Dec).
- **RWY-today-clear** (holds) The dates sit one row under «сегодня» at every width, so the two never overlap.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const TodayClearOfTheStartOnAPhone: Story"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const TodayClearOfTheDeadline: Story"
  Why: the owner, 14 Dec (ruling 21): "«сегодня» moves clear of the start date on a phone"; at 1440 px and below it
  lay on the deadline (23 Dec).
- **RWY-stage-cut** (holds) A stage's name is cut with an ellipsis at the end of the strip, at every width.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const ALongStageIsCutAtTheEnd: Story"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const ALongStageIsCutBesideTheCount: Story"

## Spare days

- **RWY-spare-line** (holds) The open card says the days to spare after the deadline's date, in the line under the
  strip, and nowhere over it: «запас 3 д», «без запаса» at 0, and nothing when the plan is late.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const SpareInTheDeadlineLine: Story"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const SpareInTheDeadlineLineOnAPhone: Story"
  Why: the owner, 23 Dec: the "Spare days" label "broke the boundaries".
- **RWY-spare-true** (holds) The hatching covers the days to spare and never the deadline's own day (SC-deadline-day):
  at 0 there is none.
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const NoSpareDays: Story"
