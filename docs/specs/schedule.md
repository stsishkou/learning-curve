# Schedule status rules

Reviewed: 2026-12-15 at 8b7c0fee. Prefix: SC. Why and how: `docs/growing-plan-research.md`, §3.2 and C4. Intent and
open items: `.claude/skills/planner-scheduling/trajectory.md` and `features/event-creation.md`.

How far a course, or the whole plan, is ahead of or behind where it should be, and when it will be finished. The
Plan, the Timeline and Progress all use one vocabulary: three gaps, each counted in days, one pace, and a forecast. A
deadline is a milestone event (`packages/plan-domain/src/core/deadlines.ts`). The queue order says which course goes
first where courses compete. How re-balance aims at a deadline is in [rebalance.md](rebalance.md).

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
- **pace**: the hours spent ÷ the planned hours of the logged sessions (`accuracy.pace`), of a course or of every
  course.
- **pool**: the logged sessions of the last 183 days that a forecast takes its pace from.
- **forecast**: the day the open sessions are finished at a pace (the date), and, from a pool, the range: a 50 % and a
  90 % day.
- **full week**: a week from Monday to Sunday that is over.
- **hours asked**: of a week, the smaller of its plan as the week streak counts it (`weekBar`) and its budget.
- **hours done**: of a week, the planned hours of its done sessions by session day, however long they took: the pace
  already holds that. A skipped session gives none.
- **worked week**: a full week of the last 183 days that starts on or after the session day of the first logged
  session and whose hours asked are above 0.
- **week share**: a worked week's hours done ÷ its hours asked, at most 1.
- **forecast share**: the share of its plan a forecast takes a week ahead to get done. From `MIN_WEEKS` (4) worked weeks
  it is the mean of the week shares for the date, and for each simulated future one drawn per week from a resample of
  them. Below that it is 1.
- **budget day**: the day a forecast's open work at its pace would finish if each week ahead held it up to its
  budget, as every forecast did before D12.
- **shortfall**: the hours of a forecast's work its weeks up to the budget day leave undone, (1 − the forecast share
  of the week) of the hours poured into each.
- **room** of a day after a course's budget day: its own sessions on the day, and the hours the day's study windows
  hold within the day limit that no session holds and no course before it in the queue order took that day; within
  what the week's budget leaves after the other courses' sessions, the course's own work poured into the week and
  what every course took past its sessions. A day off has none but the sessions left on it.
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
- **SC-no-spare** (holds) Where Progress puts a gap of 0 to a deadline in words, it says «в срок, без запаса»; to a
  planned finish it says «в срок».
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const OnTimeWithNoSpare: Story"
  Why: a course with 14 sessions left and no day to spare read as calmly on time (23 Dec).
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

## Forecast

- **SC-forecast-one-pool** (holds) A course's forecast date and its range take their pace from one pool: the course's
  own logged sessions once it has `MIN_LOGGED` (6) of them, otherwise every course's.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course's date and its range take one pace: its own from six logged, else every course's"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "logged times older than the horizon leave the date as they leave the range"
  Why: the owner, 14 Dec (D12, Q7): Progress showed **Прогноз 22 февр** above **50 % — к 1 мар** for one course.
- **SC-pace-floor** (holds) A done session whose logged time is under 10 minutes stays done with its time, and no pace,
  typical session, range or forecast counts it: a press of Finish after a minute is not a session that went at ×0.05.
  Pin: `packages/plan-domain/src/core/accuracy.test.ts` "a session finished within a minute or two is done and keeps its time, but the pace leaves it out"
  Why: the audit of 24 Dec 2026 (finding 12): one test press moved a course from ×0,98 to ×0,95 among 25.
- **SC-forecast-plan** (holds) While the pool of every course together holds fewer than 6 logged sessions, a
  forecast's date is the plan's at ×1, labelled **по плану**, and it has no range.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "below six logged sessions in all, the date is the plan at ×1 and there is no range"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const TooFewLogged: Story"
  Why: the owner, 14 Dec (D12): "**по плану** dates below 6 logged sessions"; 15 Dec, told this counts all courses
  together, not per course: "go ahead".
- **SC-forecast-pool-named** (holds) Wherever a forecast date or range is shown, one that borrows every course's
  pool says **по записям всех курсов** and one at ×1 says **по плану**; one at the course's own pace says nothing more.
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
- **SC-forecast-worked-hours** (holds) The share stretches the work, not the days: a forecast's date is the day by
  which the days after its budget day, each paying the forecast share of its room, have paid its shortfall; each
  future of its range takes its own shares the same way. At a share of 1 the date and the range are the budget
  day's. A day off with nothing booked before every course's budget day leaves the date where it was, and so does a
  pause that keeps its sessions; a break whose sessions moved past it moves the date by its length, once; a day off
  while the shortfall is paid puts it off. No day off brings a date earlier. Since the courses share the room past their
  sessions, a day off on which one course catches up puts off that course and those after it in the queue order.
  Pin: `packages/plan-domain/src/insights/weeks.test.ts` "a worked week is a full week: its hours done over its hours asked, however long the sessions took"
  Pin: `packages/plan-domain/src/insights/weeks.test.ts` "the weeks start on the first Monday on or after the first logged session, and the current week waits"
  Pin: `packages/plan-domain/src/insights/weeks.test.ts` "a skipped session gives no hours, and a done one its planned hours, whatever time it logged"
  Pin: `packages/plan-domain/src/insights/weeks.test.ts` "a week that asked nothing is no sample"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "below four worked weeks a week ahead does all its work, and the forecast says how many weeks there are"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "from four, a week ahead does the mean share of its work the worked weeks did, so less finishes later"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a week that did all it asked does it all ahead, however long its sessions took: the budget's dates and range"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "each future draws its weeks from the worked ones: a spread of them spreads the range past the date"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "the share leaves (1 − share) of the budget's hours undone, which each later day pays at the share of its room"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "two weeks off for the whole plan with its sessions left on them move no date: the plan studies on them"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a day off with nothing booked before every course's budget's date leaves every date where it was"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "taking every study day with nothing booked off, at a share of 0.2, brings no date earlier"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course's pause that keeps its sessions on it moves none of its dates, at 0.2 or at 0.5"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a break whose sessions moved past it moves every date by its length, once"
  Why: the owner, 14 Dec (D12): "worked hours after four full weeks". The review of 15 Dec found the first build
  capping each week at share × budget: with every session done at ×1,5 the fourth worked week moved the plan from
  9 to 24 Mar at a share of 1. Hours done count planned hours, since the pace already stretches each session to
  the time it takes. The second review of 15 Dec: two weeks off in January with their sessions left moved the plan
  from 21 May to 10 May at a share of 0,5. The third: stretching study days, a free day off brought a date in by
  (1 ÷ share − 1) days; at 0,2 the eight free study days taken off moved 30 Dec to 8 Dec. The fourth: the
  certificates catch up on the free December days, so those days are no longer free of work.
- **SC-forecast-plan-last** (holds) The whole plan's date equals its last course's: every course is followed in one
  pass over the days, its sessions hold their day, and the work carried past them and the shortfalls take the room
  left in the queue order, the course higher in it first. The plan ends when the last shortfall is paid, and each
  future of a range the same way.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "the plan ends with its last course, at any share and any pace: the courses pay their shortfalls in one pass (SC-forecast-plan-last)"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "where courses catch up in the same days, the one higher in the queue catches up first"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a course never finishes after the plan, at any share and any pace (SC-forecast-plan-last)"
  Why: the review of 15 Dec: at a pace of ×0,5 HF Agents ended 9 Mar, after the whole plan's 8 Mar, and at a share
  of 0,8 it slipped two weeks while the plan slipped one day. The fourth review of 15 Dec: each course counted only
  the other courses' sessions, not their shortfalls, so at a share of 0,5 the plan ended 4 May and its last course
  24 Mar.
- **SC-forecast-no-date** (holds) A forecast with open work whose forecast share is 0, or that would not finish
  within three years, has no date and no range. The forecast card says why once, above its rows, with the next step
  while the share is the worked weeks' (mark the sessions done); each such row has a dash, and the deadline line
  stays with its verdict unknown. The deadline tile says why in its note. Never a day.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "weeks that did none of their work give no date and no range, never the day the forecast gives up (SC-forecast-no-date)"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const NoDateWhenTheWeeksGotNothingDone: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const NoDateSaysWhy: Story"
  Why: the review of 15 Dec: four weeks with nothing marked showed 11 Mar 2030, the day the forecast gives up, as
  the date, the range and the progress' finish. The second review: the reason filled each of four rows, four lines
  each at 390 px, the deadline's verdict went away, and nothing said what to do.
- **SC-forecast-no-range** (holds) A forecast with a date has no range while one simulated future in ten does not
  finish within three years. The card says why once, above its rows, and each row keeps its date without a range;
  the deadline tile keeps its date and verdict and adds «без диапазона». The burn-up draws no band and
  `get_accuracy` gives no range.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a date with one future in ten unfinished within three years has no range, and says so (SC-forecast-no-range)"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const NoRangeSaysWhy: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const NoRangeSaysWhy: Story"
  Why: the second review of 15 Dec: at a share of 0,075 the plan showed 3 Jul 2029 with no range and no word why.
  The third: the reason repeated under each of four rows, and the tile's note ran to seven lines at 390 px.
- **SC-forecast-worked-plan** (holds) A forecast **по плану** takes a forecast share of 1, whatever the worked weeks.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "a forecast by plan does all of each week ahead, whatever the worked weeks"
  Pin: `packages/plan-domain/src/insights/weeks.test.ts` "a forecast by plan takes all of it, whatever the worked weeks"
- **SC-forecast-week-named** (holds) A forecast whose share comes from worked weeks names it as a share of a week's
  plan, never as hours: once under the forecast card's table, after the verdict on the deadline tile, and in the
  burn-up's legend («при 60 % плана недели»). At a share of 1 the card says how many of the 4 worked weeks
  have passed. The tile's note wraps, its verdict first.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const TheWeekIsAllOfItsPlanUntilFourWeeks: Story"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const TheWeekIsTheShareItsPlanGotDone: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const ForecastAtTheShareOfTheWeek: Story"
  Pin: `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.stories.tsx` "export const TheVerdictLeadsOnAPhone: Story"
  Pin: `modules/dashboard/src/widgets/burn-up/ui/BurnUp.stories.tsx` "export const ForecastAtTheShareOfTheWeek: Story"
  Why: the review of 15 Dec: «при 7,2 ч в неделю» was the budget × the share, hours no week worked, said under each
  of six rows, and the tile cut its verdict at 375 px.
- **SC-forecast-week-reported** (holds) `get_accuracy` carries the forecast share with its kind and the count of worked
  weeks; the progress of the focus snapshot carries the share once it is the worked weeks', and the Mac's day-done line
  names it as a percent.
  Pin: `packages/plan-domain/src/insights/accuracy-report.test.ts` "says what share of its work a week ahead does: all of it below four worked weeks, then theirs (SC-forecast-week-reported)"
  Pin: `packages/plan-domain/src/insights/progress.test.ts` "the progress carries the share of its work a week ahead does, once it is the worked weeks' (SC-forecast-week-reported)"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayHintTests.swift` "theWeekShareIsNamedOnceItIsTheWorkedWeeks"

## Queue

- **SC-queue-order** (holds) The queue order is stored apart from the order of the Calendars list: a `queue.order`
  change sets it as one step, and a change of the Calendars list's order never changes it.
  Pin: `packages/plan-domain/src/core/queue.test.ts` "moving the Calendars list never reorders the queue: the first move keeps it as it was (SC-queue-order)"
  Pin: `packages/plan-domain/src/core/queue.test.ts` "a move of the queue is one step of the history, and the queue survives the edits file (SC-queue-order)"
  Why: the owner, 14 Dec (D12): "a queue order apart from the Calendars list".
- **SC-queue-default** (holds) A plan that never set a queue order has the Calendars order as its queue order. The
  first change of the Calendars list's order stores the queue order as it was, in the same step. A finished course and a
  course set aside are not in it (LIFE-counts).
  Pin: `packages/plan-domain/src/core/queue.test.ts` "a plan that never set one has the Calendars order, without «Личное» (SC-queue-default)"
  Pin: `packages/plan-domain/src/core/queue.test.ts` "moving the Calendars list never reorders the queue: the first move keeps it as it was (SC-queue-order)"
- **SC-queue-change** (holds) `queue.order` puts the courses it names first, in its order, and the others after
  them in their queue order. It is refused for an id that is not a calendar of the plan, for «Личное», and for an id
  named twice.
  Pin: `packages/plan-domain/src/core/queue.test.ts` "queue.order puts the courses named first, the others after them in their queue order (SC-queue-change)"
  Pin: `packages/plan-domain/src/core/queue.test.ts` "queue.order refuses a calendar not in the plan, «Личное», and a course named twice (SC-queue-change)"
- **SC-queue-reads** (holds) Where courses compete, the queue order says which goes first: re-balance's default order
  of several courses after the nearest deadline, the day-off ask's turn of courses, two deadlines on one day in the
  countdown and the runway, and the room a forecast's courses catch up in (SC-forecast-plan-last).
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "the nearest deadline first, then the courses without one in the queue order"
  Pin: `modules/planner/src/shared/ui/day-off/asked.test.ts` "the courses under the new days are re-balanced in the queue order, not the order of the list (SC-queue-reads)"
  Pin: `packages/plan-domain/src/core/deadlines.test.ts` "two deadlines on one day: the course higher in the queue counts first (SC-queue-reads)"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "where courses catch up in the same days, the one higher in the queue catches up first"
- **SC-queue-shown** (holds) The Calendars dialog shows the queue order under the list of calendars when two or
  more courses have open sessions, each with ↑ and ↓ and its whole name, wrapped where it is long, its number and
  dot on the name's first line. A press stores one step, focus stays on the pressed button, and a polite status says
  the course's new place.
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const TheQueueIsSetApartFromTheList: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const TheQueueByKeyboard: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const MovingTheListLeavesTheQueue: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const TheQueueOnAPhone: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const NoQueueForOneCourse: Story"
- **SC-queue-from-reschedule** (holds) Re-balance's order of several courses is that request's own, named apart
  from the course priority. Until the person moves a row it follows the deadlines and the course priority as they
  stand, a priority changed in Calendars too, and its hint says which leads; once a row is moved it keeps the
  person's order and the hint says so. While that order differs from the one the dialog shows by default, a row
  moved and moved back being none, and from the queue order, a tick stores it as the queue order with the
  re-balance, its courses in the places of the queue they held, and the summary says so. Where the page can open
  Calendars, the hint's words for the course priority open it there, its title focused.
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "puts the courses of a request in its order, each in a place of the queue they held, the others staying"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const KeepTheOrderAsTheCoursePriority: Story"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TheHintLinksToTheCoursePriority: Story"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const DeadlinesLeadWithoutATick: Story"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TheOrderFollowsThePriorityUntilARowMoves: Story"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const MovingARowBackLeavesNoTick: Story"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ALongNameKeepsItsNumberOnItsFirstLine: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const OpensAtTheCoursePriority: Story"
  Why: the review of 15 Dec: Reschedule's list and the kept one were both «Очерёдность», and on the owner's plan the
  kept one sat below seven calendars, out of view. The second review: the list was set at open, so a priority changed
  through the link did not show on return and the tick would have stored the old one back; and the deadlines leading
  showed the tick before anything was moved. The third: a row moved down and back up offered the deadline-led order
  as the course priority.
- **SC-queue-guide** (holds) The guide an agent reads lists the calendars in queue order and names the
  `queue.order` change.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the guide lists the courses in their queue order, each with its place, and «Личное» after them (SC-queue-guide)"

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
- **SC-one-pace** (holds) Only the pace is labelled **темп** (pace, ritmo), in the app's messages, the protocol's
  schema and guide, and the Mac app's strings. Every other ratio is labelled by what it covers: every course's records
  for a forecast's pool, a length factor in New course, a typical session in «Лучшие часы» and the ratio strip, a
  rhythm in re-balance, a cadence of the Mac's breaks.
  Pin: `packages/i18n/src/words.test.ts` "темп, pace and ritmo name only the pace; every other ratio says what it covers (SC-one-pace)"
  Pin: `packages/i18n/src/words.test.ts` "the Mac app says темп, pace and ritmo only of the pace too (SC-one-pace)"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the protocol says pace only of the pace: the factor read_course offers is the length factor (SC-one-pace)"
  Why: the owner, 14 Dec (D12): one pace; the review of 15 Dec found **темп** on four different ratios.
