# Schedule status rules

Reviewed: 2026-12-04 at fc9a3e7. Prefix: SC. Why and how: `docs/growing-plan-research.md`, §3.2 and C4. Intent and
open items: `.claude/skills/planner-scheduling/trajectory.md` and `features/event-creation.md`.

How far a course, or the whole plan, is ahead of or behind where it should be. The Plan, the Timeline and Progress all
use one vocabulary: three gaps, each counted in days, and one pace. A deadline is a milestone event
(`packages/plan-domain/src/core/deadlines.ts`). How re-balance aims at a deadline is in [rebalance.md](rebalance.md).

## Terms

- **session**: an event the plan counts as study (`isSession`). It does not repeat, is not all-day, takes time and is
  not personal.
- **session day**: the date a session starts on.
- **planned hours**: the length of a session.
- **earned hours**: the planned hours of the sessions that are done and not skipped.
- **hours due**: the planned hours of the sessions that end by now. Skipped sessions count here too.
- **plan finish**: the session day of the course's last session that is not skipped.
- **planned finish**: the day the course is meant to be done by. It is stored with the course and is not a deadline.
- **target**: the course's deadline when it has one, otherwise its planned finish.
- **last allowed day**: for a deadline, the day before it; for a planned finish, that day itself.
- **gap**: a whole number of days. It is positive when there is time to spare, negative when late, and 0 when on time.
- **Сделано к плану**: the gap between the work done and the plan.
- **План к цели**: the gap between the plan finish and the target.
- **Прогноз к цели**: the gap between the forecast finish and the target.

## Gaps

- **SC-you-vs-plan-hours** (holds) Сделано к плану in hours is the earned hours minus the hours due.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "сделано к плану in hours is the earned hours less the hours due, a skipped session as owed"
- **SC-you-vs-plan-behind** (holds) When the earned hours are below the hours due, Сделано к плану is the gap from today to
  the session day of the first session, in planned order, that the earned hours do not cover.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "behind, сделано к плану counts back to the first session the earned hours do not cover"
- **SC-you-vs-plan-ahead** (holds) When the earned hours are above the hours due, Сделано к плану is the gap from today to
  the session day of the last session, in planned order, that the earned hours cover, and never below 0.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "ahead, сделано к плану counts on to the last session the earned hours cover"
- **SC-you-vs-plan-even** (holds) When the earned hours equal the hours due, Сделано к плану is 0.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "on plan between two sessions, сделано к плану is 0"
  Why: between two sessions the plan expects nothing more, so being even is on time, not a day behind.
- **SC-plan-vs-target** (holds) План к цели is the last allowed day minus the plan finish, in days. A course without
  a target or without a session has none.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "план к цели counts from the plan finish to the last allowed day of the target"
- **SC-deadline-day** (holds) A course whose last session falls on its deadline day is one day late.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "a session on the deadline day is a day late, one on the planned finish is on time"
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "the deadline margin is план к цели of its course"
  Pin: `modules/planner/src/widgets/runway/ui/Runway.stories.tsx` "export const SessionsOnTheDeadlineDay:"
  Why: sessions must end before the deadline day starts. The lanes and Catch-up used to count the same gap a day apart.
- **SC-forecast-vs-target** (holds) Прогноз к цели is the last allowed day minus the day of the forecast finish that
  the screen shows next to it. A course without a target measures against its plan finish instead.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "прогноз к цели measures the forecast against the target, else against the plan finish"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const Default:"
  Why: the deadline tile showed the whole plan's forecast under one course's deadline.
- **SC-one-count** (holds) The lanes, the course panel, the Catch-up numbers, Progress and the accuracy report that
  assistants read all take a gap from `scheduleStatus` or `gapTo`.
  Pin: `packages/plan-domain/src/insights/lanes.ts` "export function laneSpare"
  Pin: `packages/plan-domain/src/insights/replan.ts` "deadlineMargin:"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const BehindThePlan:"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const ForecastAgainstTheTarget:"
  Pin: `packages/plan-domain/src/insights/accuracy-report.test.ts` "each course carries the gaps in days the planner shows, from the schedule status, with its target"
- **SC-target-named** (holds) Wherever Прогноз к цели or План к цели is shown, the target is named with its kind and
  day: the deadline or the planned finish.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const ForecastAgainstTheTarget:"
  Pin: `modules/planner/src/widgets/timeline-lanes/ui/TimelineChart.stories.tsx` "export const PlannedFinish:"
  Pin: `packages/plan-domain/src/insights/accuracy-report.test.ts` "each course carries the gaps in days the planner shows, from the schedule status, with its target"
  Why: a gap means nothing without what it is counted to.

- **SC-catchup-late** (holds) When nothing is missed but План к цели of the course with the nearest deadline is below
  0, Catch-up says by how many days its plan ends after the deadline and offers to re-balance that course to it.
  Pin: `modules/planner/src/features/catch-up/ui/CatchUpDialog.stories.tsx` "export const PlanEndsAfterTheDeadline:"
  Why: "nothing to change" next to a plan that misses its deadline reads as all clear.

## Planned finish

- **SC-finish-target** (holds) A course without a deadline measures План к цели and Прогноз к цели against its planned
  finish. A course with a deadline measures against the deadline.
  Pin: `packages/plan-domain/src/insights/schedule.test.ts` "the target is the deadline, else the planned finish"
  Why: the owner, 4 Dec: "course should have some finish deate, probably, not deadline, but ~planned date to be finished".
- **SC-finish-on-add** (holds) A course added with its sessions gets the session day of its last session as its
  planned finish, unless the change names a different day.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a course added with its sessions gets the session day of its last session as its planned finish, unless the change names a day"
- **SC-finish-kept** (holds) Moving, re-balancing or shifting sessions never changes a planned finish. Only the
  person, or an update that names the planned finish, changes it.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "moving, re-balancing or shifting sessions never changes a planned finish"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "calendar.finish sets and changes the planned finish, and null clears it without leaving an edit"
  Why: a planned finish that follows the plan would hide every slip that a re-plan absorbs.
- **SC-finish-soft** (holds) A planned finish is not a deadline. No rule check fails because of it, and no milestone
  is added for it.
  Pin: `packages/plan-domain/src/core/rules.test.ts` "a planned finish is not a deadline: no rule check fails because of it, and no milestone is added for it"

- **SC-finish-edit** (holds) The course panel of the Timeline sets, changes or clears a course's planned finish as
  part of the draft, and Apply stores it as one `calendar.finish` step that moves no session.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const PlannedFinishFromThePanel:"
  Pin: `modules/planner/src/pages/timeline/model/course-steps.test.ts` "a planned finish picked in the draft is one calendar.finish step, before the shift"
  Pin: `packages/plan-domain/src/insights/lanes.test.ts` "a course given a planned finish is changed, though no session moves"

## Pace

- **SC-one-pace** (planned) The pace labelled **темп** is the hours spent ÷ the planned hours of the done sessions with
  a logged time (`accuracy.pace`). Every other ratio is labelled by what it covers.
  Open: `docs/growing-plan-research.md`, C4
