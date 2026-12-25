# Placement rules

Reviewed: 2026-12-24 at a4e3c16d. Prefix: PL. Why and how: the design
`docs/superpowers/specs/2026-12-14-v2-placement-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/free-slot.md` and `README.md` beside it.

The placers other than re-balance: the free slot (the event card's offers, the one-click move of the Today card and
the week review, the next sitting of a session) what follows a take ahead, what a session done early offers and the way back after a missed stretch (Catch-up's other scenarios are not yet
ruled here). Re-balance and its room are in
`docs/specs/rebalance.md` and `docs/specs/rebalance-room.md`; the take ahead itself is MAC-take-ahead in
`docs/specs/desktop-app.md`.

## Terms

- **slot**: a run of free slots (the term of `docs/specs/rebalance-room.md`) as long as the session it is for.
- **one-click move**: «Перенести в ближайшее свободное время» in the menu of a session in the Today card or the week
  review.
- **free window**: a stretch of a study window, half an hour at least, that nothing takes.
- **take ahead**: a `session.pull`, which moves a session of a later day to now and its course up behind it.

## The free slot

- **PL-slot-windows** (holds) A slot never spans the gap between two study windows of a day.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a day with several windows offers each of them, and no slot spans the gap between two"
- **PL-slot-midnight** (holds) A window past midnight offers slots up to its end, clear of what is busy after midnight.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a window past midnight offers a slot that runs past it, clear of what is busy after midnight"
- **PL-slot-own-week** (holds) A session moved inside its own week adds nothing to it, so a week over the budget
  still takes it.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a session moved inside its own week adds nothing to it, so a week over the budget still takes it"
- **PL-slot-hour** (holds) Each day is tried at the session's own hour first, then at the times nearest to it.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the preferred hour wins when it is free, and the own calendar blocks a slot"
- **PL-slot-day-limit** (holds) A slot for a study session never takes its study day past the day limit, whether it
  is the sooner slot or the one inside the budget; a session moved inside its own study day adds nothing to it, and an
  event that is not study is not held to the limit.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a study day at the day limit is skipped, by the sooner slot and the one inside the budget alike"
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a session moved inside its own study day adds nothing to it, so a day at the limit still takes it"
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "an event that is not study is not held to the day limit"
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a session longer than the day limit fits no day within it, so the free slot offers none"
  Why: the owner, 14 Dec (ruling 17): the one click takes "the nearest slot within the day limit".
- **PL-course-windows** (holds) New course puts sessions inside the study windows of each picked day, from the start time
  on, past midnight where a window runs past it. A day picked that has no window, and a start time after the last
  window closes, take the hours from the start time to 22:00: the person chose them. The form opens with the plan's
  study days picked and the start of its earliest window.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "sessions keep to the study windows of their day, one past midnight included (PL-course-windows)"
- **PL-course-late** (holds) A new course that would end after its deadline, or that finds no room for a session, says why
  under its dates. It is laid out once more without the other courses' sessions to come: ending at least a week sooner,
  it is they that hold it, and the note names up to three with the hours they take until then and the day it would end
  without them; else the note says the picked days and sessions a day are too few. Without a deadline nothing is said.
  Pin: `packages/plan-domain/src/insights/course-room.test.ts` "a course that ends after its deadline says what holds it back, and put first it moves only courses due later (PL-course-late, PL-course-first)"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const EndsLateAndGoesFirst"
  Why: `docs/next-features-research.md`, 2026-12-25: a course due 12 January ended 35 days late with no cause named.
- **PL-course-first** (holds) Held by other courses, it can be put first, a choice off by default: it takes the hours of
  the courses with no deadline or a later one, and their sessions move on within each week's capacity, each course in
  its order (WIF-order). A course due sooner or the same day, a hidden one, reviews and repeats keep their places. The
  choice says before Add when the course would end, how many sessions move and each other course whose end changes,
  past its own deadline or not; it is not offered when it ends the course no sooner or a session finds no slot.
  Pin: `packages/plan-domain/src/insights/course-room.test.ts` "a course that ends after its deadline says what holds it back, and put first it moves only courses due later (PL-course-late, PL-course-first)"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const EndsLateAndGoesFirst"
- **PL-later-only** (holds) A session that has not started is offered later times only, never its own or an earlier
  one; a take ahead is how a session comes earlier.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a session that has not started is offered a later time, never its own or an earlier one"
  Why: the owner, 14 Dec (ruling 18): "The free-slot button stays later-only; Take ahead pulls earlier."

- **PL-busy-reads** (holds) Every placer in the browser goes around the busy time of the person's own calendar and
  the busy events of the other calendars, hidden ones included, over the whole stretch it looks through, whatever is
  on screen: the one-click move and the unfinished row four weeks from today, the event card's search four weeks from
  its session, New course from its first day as far as its sessions reach, and the rest booked after Finish over the
  four weeks it looks through.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheFreeSlotOfASessionAheadGoesAroundEveryCalendar: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheFreeSlotGoesAroundOtherCalendarsAhead: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const GoesAroundTheBusyTime: Story"
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "sessions go around the busy time they are given (PL-busy-reads)"
  Pin: `modules/planner/src/shared/lib/placing/place-busy.test.ts` "a long stretch is read in parts the host takes, from every calendar, a block across two parts once"
  Pin: `modules/planner/src/pages/focus/model/rest-busy.test.ts` "reads the busy events of the other calendars over that window too, a free one aside"
  Why: the own calendar reached the placers only for the stretch on screen, the other calendars for four weeks from
  today, and New course went around neither (final review of v2, 15 Dec).
- **PL-rest-pace** (holds) The rest of a session, booked or carried from the unfinished row, the event card or Focus,
  is as long as its course's forecast takes it: the pace of the course's pool (SC-forecast-one-pool; ×1 below 6
  logged in all, SC-forecast-plan) on the stated length the session keeps, else on its plan, and its plan as it is when a catch-up paced it.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "is booked at the pace of its course's pool, the one its forecast takes (PL-rest-pace)"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "takes that pace on the stated length a session keeps, and none on one a catch-up paced (PL-rest-pace)"
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "is booked as planned while too few sessions are logged"
  Why: the rest took the typical ratio of the course's sessions of its kind, of all time, a pace no other placer and no
  forecast used (re-check of v2, 15 Dec).

## The offers

- **PL-card-two-offers** (holds) The event card's «Найти свободное время» offers the first slot inside the budget
  and, when one comes in an earlier week, the sooner slot over it with the hours the week then holds.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a new session goes past the full weeks to the time nearest its hour, and the sooner slot is named too"
- **PL-next-nearest** (holds) A one-click move takes the nearest slot, the sooner one over the budget when there
  is one, and knows the hours this move adds past that week's budget, never more than its own length; with no slot
  in four weeks nothing moves.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the nearest slot is the sooner one over the budget, with the hours this move adds over it"
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "a move that takes a week from within its budget past it adds only the hours past the budget"
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the nearest slot inside the budget is over by nothing, and none is offered when no day has room"
  Why: the owner, 14 Dec (ruling 17): the nearest slot "even when the week goes over budget".
- **PL-next-says-over** (holds) After a one-click move, the line under the list it was pressed in names the slot
  and, when it takes its week over the budget, the hours it adds past it («+1 ч сверх недели»); with no slot it says
  so.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const MovedOverTheBudget: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const MovedInsideTheBudgetThenNowhere: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const MovedFromTheHome: Story"
  Pin: `modules/planner/src/features/week-review/ui/WeekReviewDialog.stories.tsx` "export const MissedMovedOverTheBudget: Story"
  Why: the owner, 14 Dec (ruling 17): "and says so where the person acts".
- **PL-next-longer** (holds) A study session longer than the day limit fits no day within it: the one-click move
  takes the nearest day with no other study, and its line says why and the hours past the day's limit («Занятие
  длиннее дневного лимита (2 ч): +1 ч сверх дня»); the event card's search says why instead of «no free time».
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the nearest slot of a session longer than the day limit is the nearest day with no other study, past the limit"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const MovedPastTheDayLimit: Story"
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const FreeSlotLongerThanTheDayLimit: Story"
  Why: the review of W6, 15 Dec: with a 2 h limit a 3 h session got no slot and the line said there was no free time.

## The free windows

- **PL-window-open** (holds) The Week tab lists the free windows still ahead in the week on screen: off the days set
  apart, clear of busy events and of the calendars PL-busy-reads names; a day at its limit has none.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the open windows are what is left of the study time, and a session lands in one at its own hour when it can"
- **PL-window-day** (holds) A window that starts after midnight is listed under the day of the calendar it starts on.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASessionIsDroppedOnAFreeWindow: Story"
- **PL-window-lands** (holds) A session lands in a window at its own hour, else at the nearest time that fits.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the open windows are what is left of the study time, and a session lands in one at its own hour when it can"
- **PL-window-unfit** (holds) A window takes no session longer than it, none that passes the day limit, and none whose
  calendar is paused that day; while such a session is held, the window is dimmed.
  Pin: `packages/plan-domain/src/core/free-slot.test.ts` "the open windows are what is left of the study time, and a session lands in one at its own hour when it can"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASessionIsDroppedOnAFreeWindow: Story"
- **PL-window-drop** (holds) From 1024 px the free windows lie over the side column while one session of the week or the
  day is held with a mouse or a pen; over a window it is drawn in its slot, and let go it moves there as a drag in the grid does.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASessionIsDroppedOnAFreeWindow: Story"
  Why: on a laptop the Week tab shows about 150 px, and the windows under its hours were below the fold (23 Dec).
- **PL-window-miss** (holds) A session let go over that list, but on no window that takes it, stays where it was.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASessionIsDroppedOnAFreeWindow: Story"
  Why: the drag took a pointer right of the grid for its last day, so a near miss would have moved it to Sunday.
- **PL-window-carried** (holds) A missed session or the rest of one, carried from its chip, drops on the windows of the
  Week tab.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheRestIsDroppedOnAFreeWindow: Story"
- **PL-window-new** (holds) A press on a window opens the form of a new event at its start, an hour long at most.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ASessionIsDroppedOnAFreeWindow: Story"

## After a take ahead

- **PL-pull-offer** (holds) For the latest take ahead stored today and not undone, until a re-balance of its course
  follows it, the planner offers to re-balance the course from today; steps elsewhere or on the session taken ahead
  (finished, done, noted) leave the offer standing. It never re-balances by itself: the offer opens the re-balance
  preview of that course, the session taken ahead stays (RB-under-way-stays), its count is what the re-balance takes,
  and Apply stores one step.
  Pin: `modules/planner/src/features/reschedule/model/pull-offer.test.ts` "a take ahead at the cursor, stored today, offers its course with the open sessions after now"
  Pin: `modules/planner/src/features/reschedule/model/pull-offer.test.ts` "its count is what the re-balance from today takes: a session missed this morning, not the one under way"
  Pin: `modules/planner/src/features/reschedule/model/pull-offer.test.ts` "it outlives later steps: the session taken ahead finished and noted, and a change elsewhere"
  Pin: `modules/planner/src/features/reschedule/model/pull-offer.test.ts` "the latest take ahead of today is the one offered"
  Pin: `modules/planner/src/features/reschedule/model/pull-offer.test.ts` "no offer once its course is re-balanced, after it is undone, or on another day"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OfferAfterTakeAhead: Story"
  Why: the owner, 14 Dec (ruling 19): "offer a re-balance of the rest of that course, never automatic". How long it
  stands: the review of W6, 15 Dec.

## When a session ends early

- **PL-early-end** (holds) A done session whose logged time ends 15 minutes or more before its planned end is drawn in
  the week to its real end, its start plus the time logged, with the slot it left outlined and not filled. Its stored
  start and end do not change, so the planned length the pace compares with is whole and nothing needs an undo step.
  Pin: `packages/plan-domain/src/focus/early.test.ts` "its block ends where the time logged does, only when 15 minutes or more are left; the offer follows the day"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const RealTime: Story"
  Why: `docs/product-gaps-research.md` (24 Dec 2026), §4 B5 and §9 row 2: the most voted request at Structured is
  "update end time when completed early". A stored end would lose the planned length that `hoursOf` in the accuracy
  report reads; the owner's calendar feeds and synced calendars still show the plan.
- **PL-early-offer** (holds) After Finish on Focus of such a session, one line says how many minutes are free and
  offers what they can take, in this order: the next open session of today, to start now; else the next open session
  of a later day, taken ahead as one `session.pull`; else that the day is done. A take ahead is offered only when it
  fits before what stands in the calendar, inside a study window of the day, within the day limit and the week's
  budget (the freed hours taken out of both), and on a day its course studies on; failing one, the line only says that
  the day is done. The take ahead then leaves the offer of a re-balance of its course (PL-pull-offer) as any other.
  Pin: `packages/plan-domain/src/focus/early.test.ts` "its block ends where the time logged does, only when 15 minutes or more are left; the offer follows the day"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const FinishedEarlyOffersTheTime: Story"
  Why: same research, J2 and J7: a person who finishes early is left with a gap and no word on it.
- **PL-early-quiet** (holds) Nothing moves, starts or is stored before the press; the line has no dismissal and no
  count, is gone once it is pressed, when something is timed, or when Focus is left, is not read out as it appears, and
  is not shown to a read-only host.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const FinishedEarlyOffersTheTime: Story"
  Why: REW-no-nudge's spirit: an offer that nags is a debt (`docs/specs/rewards.md`).

## Into the study hours

- **PL-hours-who** (holds) A session stands outside the study hours when it is open, still to start, no repeat, and
  its study day has study windows none of which holds it whole. One on a weekday with no window is left out, as is every
  session of a plan that names no study time.
  Pin: `packages/plan-domain/src/insights/into-hours.test.ts` "the sessions outside new study hours move into them, on their own day where it has room, in their course’s order, clear of other calendars (PL-hours-who, PL-hours-into)"
  Why: study on a day without study hours can only have been put there by hand.
- **PL-hours-into** (holds) Moved in, each takes the free slot of its own study day nearest to its hour, else the first
  day after with room, by the free slot's rules; a week that held the hours already may go on holding them over its
  budget. No session passes the open one before it or after it in its course, and one no slot fits stays. It is one
  `events.move`.
  Pin: `packages/plan-domain/src/insights/into-hours.test.ts` "the sessions outside new study hours move into them, on their own day where it has room, in their course’s order, clear of other calendars (PL-hours-who, PL-hours-into)"
- **PL-hours-card** (holds) With three or more outside, the Plan page's notices offer to show them moved in, through the
  change preview, going around the other calendars; **Edit** there opens the settings. Told to leave them, the card is
  not shown again on this device until the study hours change.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SessionsOutsideTheStudyHours: Story"
  Why: `docs/next-features-research.md` §2.1 (25 Dec 2026): RB-keep-slot and PL-catch-up-windows both leave such a
  session alone, so nothing moved 72 of them after the hours were set.
- **PL-hours-settings** (holds) Under the study time in Settings one line counts the sessions outside the hours as they
  are edited; kept hours offer to show them moved in (`?intoHours`), hours not saved yet say to save first.
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const TheHoursSayWhatStandsOutside: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SessionsIntoTheHoursFromSettingsOnAPhone: Story"

## Starting again

- **PL-back-which** (holds) Sessions missed, by the look's one test (LOOK-one-missed), get one recommended way out of
  Catch-up's slide and squeeze, the same in the notices, on Today and as the option Catch-up opens on. It is the way
  that ends the course of the nearest deadline least past it, then leaves fewest sessions unplaced, then takes fewest
  weeks past their capacity, then moves fewest sessions.
  Yields to: PL-back-gentle
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "a missed stretch gets one move to the next study days that keeps the weeks; one miss, the way that keeps the deadline and moves least (PL-back-which, PL-back-gentle)"
  Pin: `modules/planner/src/features/catch-up/ui/CatchUpDialog.stories.tsx` "export const OpensOnTheWayThatKeepsTheDeadline: Story"
  Why: `docs/next-features-research.md` §3 (25 Dec 2026): Catch-up opened on 102 moves and a lost deadline beside an
  option with 2 moves that kept it.
- **PL-back-gentle** (holds) After a missed stretch, three or more sessions on two or more days, no way that takes a week
  past its capacity goes before one that does not, whatever the deadline; between two that do not, the deadline
  decides, then the slide goes before the squeeze. The change is one `events.move`, shown in the change preview first.
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "a missed stretch gets one move to the next study days that keeps the weeks; one miss, the way that keeps the deadline and moves least (PL-back-which, PL-back-gentle)"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const StartAgainShowsTheNewPlanFirst: Story"
  Why: `docs/product-gaps-research.md` (24 Dec 2026), §4 B4: someone back after a missed week is not to be loaded with
  it. The threshold is a ruling to review with real use.
- **PL-catch-up-windows** (holds) Catch-up's slide, and the way back with it, moves a session whose hour the windows of its
  new day do not hold to the nearest free slot from that day on; one that stood outside the windows keeps its hour. The
  extra hour after a day's sessions is offered only inside a study window and within the day limit.
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "catch-up keeps to the study windows of the day it lands on, and an extra hour to the day limit (PL-catch-up-windows)"
- **PL-back-cost** (holds) The card says, before the press, when the plan would end and whether the course of the nearest
  deadline makes it or by how many days it ends after it; so does the offer after sick leave, for the shares chosen.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const OneMissedSessionStandsApart: Story"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const BackFromSickLeaveOffersAnEasierStart: Story"
- **PL-back-where** (holds) The card stands in the Plan page's notices, and on Today: after a stretch above the day,
  else under **Not marked**, the list of the sessions of days gone by, which are not in **Next**. Above the day Today
  shows one card at a time, the one after sick leave first. Today stores nothing but opens the planner on the new plan,
  shown (`?startAgain`), once.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const StartAgainOpensFromTodayOnAPhone: Story"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const StartAgainAfterAMissedStretch: Story"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const OneMissedSessionStandsApart: Story"
- **PL-back-calm** (holds) The card draws nothing red and has no word of blame (REW-no-shame), counts the missed only
  below a stretch, and has one primary press; **Mark what I did** and **Other ways** stand beside it, and **Edit** in
  the shown change opens Catch-up.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const StartAgainShowsTheNewPlanFirst: Story"
  Why: `docs/product-gaps-research.md` §8 P6 and P9 ("a lot of red and options for someone already overwhelmed").
