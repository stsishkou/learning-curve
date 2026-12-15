# Schedule status rules

Reviewed: 2026-12-15 at 10e142c. Prefix: SC. Why and how: `docs/growing-plan-research.md`, §3.2 and C4. Intent and
open items: `.claude/skills/planner-scheduling/trajectory.md` and `features/event-creation.md`.

How far a course, or the whole plan, is ahead of or behind where it should be, and when it will be finished. The
Plan, the Timeline and Progress all use one vocabulary: three gaps, each counted in days, one pace, and a forecast. A
deadline is a milestone event (`packages/plan-domain/src/core/deadlines.ts`). How re-balance aims at a deadline is in
[rebalance.md](rebalance.md).

## Terms

- **session**: an event the plan counts as study (`isSession`, built on `isStudy`). It does not repeat, is not all-day,
  is busy, and is not time away: neither of kind `personal` nor in «Личное».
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
- **logged session**: a done session with its real time logged; a session in sittings counts once (`paceSessions`).
- **pool**: the logged sessions of the last 183 days that a forecast takes its pace from.
- **forecast**: the day the open sessions are finished at a pace (the date), and, from a pool, the range: a 50 % and a
  90 % day.
- **full week**: a week from Monday to Sunday that is over.
- **hours asked**: of a week, the smaller of its plan as the week streak counts it (`weekBar`) and its budget.
- **hours worked**: of a week, the logged time of its done sessions by session day, and the planned hours of those
  done without one. A skipped session gives none.
- **worked week**: a full week of the last 183 days that starts on or after the session day of the first logged
  session and whose hours asked are above 0.
- **week share**: a worked week's hours worked ÷ its hours asked, at most 1.
- **forecast week**: the hours a forecast gives a week ahead. From `MIN_WEEKS` (4) worked weeks it is the week's budget
  × a week share: the mean of the shares for the date, and for each simulated future one drawn per week from a
  resample of them. Below that it is the week's budget.
- **queue order**: the courses in order of priority: the order stored for them, then every course it does not name in
  the order of the Calendars list. «Личное» is not in it.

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
- **SC-one-count** (holds) The lanes, the course panel, the Catch-up numbers and Progress all take a gap from
  `scheduleStatus` or `gapTo`.
  Pin: `packages/plan-domain/src/insights/lanes.ts` "export function laneSpare"
  Pin: `packages/plan-domain/src/insights/replan.ts` "deadlineMargin:"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const BehindThePlan:"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const ForecastAgainstTheTarget:"
- **SC-target-named** (holds) Wherever Прогноз к цели or План к цели is shown, the target is named with its kind and
  day: the deadline or the planned finish.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const ForecastAgainstTheTarget:"
  Pin: `modules/planner/src/widgets/timeline-lanes/ui/TimelineChart.stories.tsx` "export const PlannedFinish:"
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

## Forecast

- **SC-forecast-one-pool** (holds) A course's forecast date and its range take their pace from one pool: the course's
  own logged sessions once it has `MIN_LOGGED` (6) of them, otherwise every course's.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course's date and its range take one pace: its own from six logged, else every course's"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "logged times older than the horizon leave the date as they leave the range"
  Why: the owner, 14 Dec (D12, Q7): Progress showed **Прогноз 22 февр** above **50 % — к 1 мар** for one course.
- **SC-forecast-plan** (holds) While the pool of every course together holds fewer than 6 logged sessions, a
  forecast's date is the plan's at ×1, labelled **по плану**, and it has no range.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "below six logged sessions in all, the date is the plan at ×1 and there is no range"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const TooFewLogged: Story"
  Why: the owner, 14 Dec (D12): "**по плану** dates below 6 logged sessions".
- **SC-forecast-pool-named** (planned) Wherever a forecast date or range is shown, one that borrows every course's
  pool says **по записям всех курсов** and one at ×1 says **по плану**; one at the course's own pace says nothing more.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, One pace
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const OnePaceForDateAndRange: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const MeasuredForecast: Story"
  Pin: `modules/dashboard/src/widgets/burn-up/ui/BurnUp.stories.tsx` "export const ForecastAtEveryCoursesPace: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const ForecastAtEveryCoursesPace: Story"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const DeadlineLineNamesTheBorrowedPace: Story"
  Pin: `packages/plan-domain/src/insights/accuracy-report.test.ts` "says which pace each forecast took: every course borrows, then by plan while too few are logged"
- **SC-forecast-finished** (holds) A course with no open session has no forecast date, no range and no pace named.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course with nothing open has no date, no range and no pace named (SC-forecast-finished)"
  Pin: `packages/plan-domain/src/insights/accuracy-report.test.ts` "names no pace for a course with nothing left to forecast (SC-forecast-finished)"
  Pin: `apps/mcp/src/server.test.ts` "get_accuracy names no pace for a course with nothing left to forecast (SC-forecast-finished)"
  Why: review of W9: a finished course reported `forecastBasis: 'course'` with no pace of its own.
- **SC-forecast-horizon** (holds) A forecast reads only the sessions logged in the last 183 days: its pools, the pace
  shown beside it, that pace's count of logged sessions, and the help's call for more of them.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "logged times older than the horizon leave the pace and its count as they leave the date (SC-forecast-horizon)"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const OldTimesLeaveThePace: Story"
  Why: review of W9: the Pace column counted every logged session ever and showed ×2 beside a date **по плану**.
- **SC-forecast-50-90** (holds) A range gives two days: the day by which half of the simulated futures are finished
  (50 %) and the day by which nine in ten are (90 %).
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a spread puts nine in ten of the futures later than half of them"
  Why: the owner, 14 Dec (D12): "Keep 50/90"; 85 % would change Progress, the burn-up, the help and C10 at once.
- **SC-forecast-worked-hours** (planned) A forecast's date and range give each week ahead at most its forecast
  week: the courses the forecast leaves out keep the share of their booked hours that the forecast week gives all of
  that week's bookings, and the forecast's courses take the rest.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, Worked hours
  Why: the owner, 14 Dec (D12): "worked hours after four full weeks".
- **SC-forecast-worked-plan** (planned) A forecast **по плану** gives each week ahead its budget, whatever the worked
  weeks.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, Worked hours
- **SC-forecast-week-named** (planned) A forecast whose forecast week comes from worked weeks says so with its hours a
  week wherever its date or range is shown: the forecast card, the deadline line under it, the tile and the burn-up's
  legend. The forecast card names the forecast week it took and, at the budget, how many of the 4 worked weeks there
  are.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, Worked hours
- **SC-forecast-week-reported** (planned) `get_accuracy` and the progress of the focus snapshot carry the forecast
  week: its kind, its hours and the count of worked weeks.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, Worked hours

## Queue

- **SC-queue-order** (planned) The queue order is stored apart from the order of the Calendars list: a `queue.order`
  change sets it as one step, and a change of the Calendars list's order never changes it.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order
  Why: the owner, 14 Dec (D12): "a queue order apart from the Calendars list".
- **SC-queue-default** (planned) A plan that never set a queue order has the Calendars order as its queue order. The
  first change of the Calendars list's order stores the queue order as it was, in the same step.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order
- **SC-queue-change** (planned) `queue.order` puts the courses it names first, in its order, and the others after
  them in their queue order. It is refused for an id that is not a calendar of the plan, for «Личное», and for an id
  named twice.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order
- **SC-queue-reads** (planned) Where courses compete, the queue order says which goes first: re-balance's default order
  of several courses after the nearest deadline, the day-off ask's turn of courses, and two deadlines on one day in the
  countdown and the runway.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order
- **SC-queue-shown** (planned) The Calendars dialog shows the queue order under the list of calendars when two or
  more courses have open sessions, each with ↑ and ↓. A press stores one step, focus stays on the pressed button, and a
  polite status says the course's new place.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order
- **SC-queue-guide** (planned) The guide an agent reads lists the calendars in queue order and names the
  `queue.order` change.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, The queue order

## Pace

- **SC-pace-focus** (holds) Focus tells a session its course's pace as Progress shows it, the hours spent ÷ the
  planned hours of the course's sessions logged in the last 183 days, of every kind, with their count; while the course
  has fewer than 6 of its own it tells every course's, named so, as the course's forecast borrows it; below 6 in all,
  nothing. The likely length under the timer and the line after Finish take that same pace.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a session is told its course's pace as Progress shows it: every kind of its sessions, not its own kind"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course with fewer than six of its own is told every course's pace, and nothing below six in all"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const OnePaceWithProgress"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const EveryCoursesPaceWhileTooFew"
  Why: the review of 15 Dec: on the owner's plan Focus said ×1,06 · n 13 (the typical study session of the course,
  of all time) while Progress said ×0,95 · n 17 for the same course; both now say ×0,95 · n 17.
  Yields to: PL-rest-pace
- **SC-one-pace** (planned) The pace labelled **темп** (pace, ritmo) is the hours spent ÷ the planned hours of the
  done sessions with a logged time (`accuracy.pace`), of a course or of every course. Every other ratio is labelled by
  what it covers: every course's records for a forecast's pool, a length factor in New course, a typical session in
  «Лучшие часы», a rhythm in re-balance.
  Open: `docs/superpowers/specs/2026-12-15-d12-forecast-design.md`, One pace
