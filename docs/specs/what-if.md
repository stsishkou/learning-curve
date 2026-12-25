# What-if rules

Reviewed: 2026-12-25 at 6cbe2086. Prefix: WIF. Why and how: the placers are `.claude/skills/planner-scheduling/features/placement/README.md`;
the chance is `docs/estimate-accuracy-research.md`. Intent and open items: `.claude/skills/planner-scheduling/features/placement/what-if.md`.

Asking "what if" before changing anything: a few levers stacked on the plan, every course's finish date and chance now
and then, and either keeping the lot as one step or leaving with nothing changed. The dates are
[schedule.md](schedule.md), the chance [forecast.md](forecast.md), how a kept step is named and undone
[history.md](history.md), the room the placers use [capacity.md](capacity.md) and [rebalance-room.md](rebalance-room.md).

## Terms

- **lever**: one thing asked about: weekly hours from a day, days off from–to, a lighter stretch at a share, a course
  set aside, a deadline moved, the courses one after another. At most four stack.
- **scenario**: the changes that would make the levers real, and the plan they give, worked out in memory.
- **now / then**: a course's finish and chance in the plan as it is, and in the scenario.

## Making the scenario

- **WIF-levers** (holds) Each lever becomes ordinary changes of the plan (`plan.budget`, `week.capacity`, `day.save`,
  `calendar.aside`, a deadline's event) in order, each over the plan the levers before it left, and a session a lower
  week or a day off pushes out goes to the nearest free slot as the free-slot placer finds it, within each week's
  capacity (CAP-week-hard); no new kind of change.
  Pin: `packages/plan-domain/src/insights/what-if.test.ts` "levers become ordinary changes, finishes and chances move with them, and a lever the plan cannot make is left out (WIF-levers, WIF-chance, WIF-left-out)"
- **WIF-left-out** (holds) A lever the plan has nothing to make of is left out and named with its reason, and the
  others go on: more hours than the budget (nothing pulls work ahead by itself), days already past, a course that is
  unknown or has nothing open, an exam's day (FO-levers), a deadline already on that day.
  Pin: `packages/plan-domain/src/insights/what-if.test.ts` "levers become ordinary changes, finishes and chances move with them, and a lever the plan cannot make is left out (WIF-levers, WIF-chance, WIF-left-out)"
- **WIF-hours-from** (holds) Weekly hours from a day in this week or before it set the weekly budget; from a later
  day they lower each week from that day's week to twelve weeks past the last open session, at most 52, and never
  raise one.
  Pin: `packages/plan-domain/src/insights/what-if.test.ts` "levers become ordinary changes, finishes and chances move with them, and a lever the plan cannot make is left out (WIF-levers, WIF-chance, WIF-left-out)"
- **WIF-one-by-one** (holds) The lever "one after another" hands the sessions still to start the places they stand in
  now, the course with the nearest deadline first, then the order of the queue (SC-queue-default), so no course starts
  before the one ahead of it has ended and each week keeps its hours. A session with no place of its length left takes
  the next free slot; reviews and repeats stay where they are; with fewer than two courses to order the lever is left
  out.
  Pin: `packages/plan-domain/src/insights/start-check.test.ts` "courses about to start are held against the weeks really done, and each way out keeps the order of a course (WIF-start-check, WIF-one-by-one, WIF-order)"
- **WIF-order** (holds) What a lever moves out of a week keeps the order of its course: the course's own places are
  handed out again in order, so no part of a topic stands before the one it follows.
  Pin: `packages/plan-domain/src/insights/start-check.test.ts` "courses about to start are held against the weeks really done, and each way out keeps the order of a course (WIF-start-check, WIF-one-by-one, WIF-order)"
- **WIF-busy** (holds) A session a lever moves stands clear of the timed meetings of the person's other calendars, read
  as a re-balance reads them; one the lever leaves where it was stays, meeting or not. A calendar that does not answer
  is left out. Keep reads them again, so a meeting that came in between moves its session on.
  Pin: `packages/plan-service/src/services/what-if.test.ts` "a session the levers move stands clear of a meeting in another calendar (WIF-busy)"
- **WIF-nothing-stored** (holds) Working a scenario out stores no edit and no step; the same levers over the same
  plan give the same changes, and a day set off carries an id made of its days, so what is shown is what is kept.
  Pin: `packages/plan-service/src/services/what-if.test.ts` "a what-if moves the finishes and stores nothing; kept, it is one named step that undo takes back (WIF-dates, WIF-leave, WIF-keep)"

## What is shown

- **WIF-dates** (holds) Each course with work left shows its finish now and then, the days between, and whether the
  finish is before its deadline or planned finish; a course set aside shows no finish then.
  Pin: `packages/plan-service/src/services/what-if.test.ts` "a what-if moves the finishes and stores nothing; kept, it is one named step that undo takes back (WIF-dates, WIF-leave, WIF-keep)"
- **WIF-chance** (holds) The chance now and then is `finishOdds` of the two plans, with its rounding (FO-shown) and
  without the advice, and is shown only when a course has one: with thin history (FO-thin) the table shows dates only.
  Pin: `packages/plan-domain/src/insights/what-if.test.ts` "levers become ordinary changes, finishes and chances move with them, and a lever the plan cannot make is left out (WIF-levers, WIF-chance, WIF-left-out)"
- **WIF-cost** (holds) A scenario is worked out on a press of **Показать**, never as a lever is typed; changing a lever
  marks the table as old and holds **Применить** until the next press.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfShowsDatesThenKeepsOneStep"
  Why: a recompute is the placers and a thousand futures per course; on the owner's copied plan it is measured in
  `.claude/skills/planner-scheduling/features/placement/what-if.md`.
- **WIF-compare** (holds) A scenario worked out can be put by as option 1 while the levers are changed into option 2:
  one table then shows each course's finish now and in both, with the days between, its date and its chance as the
  single table has them, and the sessions each moves. Apply stores option 2 alone; one press swaps the two, another
  drops option 1. Both are worked out on one revision of the plan. Option 1 is not kept across a reload.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfComparesTwoOptions"
- **WIF-chart** (holds) The timeline's chart in the panel draws the scenario's plan, over the plan as it is, and a
  switch flips it between now and then on one scale.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfShowsDatesThenKeepsOneStep"
- **WIF-quiet** (holds) With quiet mode on the panel shows finish dates and the days between, and no chance and no
  column about a deadline.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfInQuietModeShowsDatesOnly"
  Why: the forecast card is not drawn in quiet mode (FO-quiet); a chance of missing a date is what it leaves out.

## The check before courses start

- **WIF-start-check** (holds) When a course not yet begun has its first session within the next 14 days, and the four
  weeks from it ask on average for at least a quarter and an hour more than the last three or four worked weeks got
  done, Plan says so once for that start: the courses, the day, the hours asked and the least and most done. It offers
  What if with one lever filled in: the hours really done, from that day, or one course after another; or with the two
  side by side (WIF-compare). «Оставить как
  есть» is remembered on the device for that start. In quiet mode nothing is said (FO-quiet).
  Pin: `packages/plan-domain/src/insights/start-check.test.ts` "courses about to start are held against the weeks really done, and each way out keeps the order of a course (WIF-start-check, WIF-one-by-one, WIF-order)"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const CoursesAboutToStartAskForMore"
  Why: `docs/next-features-research.md`, 2026-12-25: three courses start on 4 January at about 12 h a week after weeks
  that held 4 to 10. Fewer than three worked weeks say too little about the person.

## Keeping and leaving

- **WIF-leave** (holds) Leaving a scenario stores nothing and leaves the plan, its edits and its history as they were.
  Pin: `packages/plan-service/src/services/what-if.test.ts` "a what-if moves the finishes and stores nothing; kept, it is one named step that undo takes back (WIF-dates, WIF-leave, WIF-keep)"
- **WIF-keep** (holds) **Применить** stores the scenario's changes as one step of the history named by the person's
  words ("What if: …", cut to 60 characters), over the revision the scenario was worked out on, and one undo takes the
  whole scenario back; a plan written since is refused as stale, storing nothing.
  Pin: `packages/plan-service/src/services/what-if.test.ts` "a what-if moves the finishes and stores nothing; kept, it is one named step that undo takes back (WIF-dates, WIF-leave, WIF-keep)"
  Why: each change is a step of the history (HIS-road-walk), so the run is folded into one (HIS-fold-here).
- **WIF-count** (holds) The bar after Apply counts the changes the one step holds, the number Undo in the toolbar asks
  about, and its Undo takes back that one step; a course set aside names the course and where it went.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfShowsDatesThenKeepsOneStep"
  Why: the audit of 24 Dec 2026 (finding 20): the bar said one change, the toolbar two.
- **WIF-hours-lever** (holds) An hours lever starts two hours under the plan's weekly hours, says what they are now, and is
  offered once: a figure at or over them moves no session (WIF-left-out), so the lever never starts there.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfShowsDatesThenKeepsOneStep"
  Why: it started at two thirds without saying so (finding 20).
- **WIF-session** (holds) The levers stand in the browser tab's session storage, so a reload brings them back but not
  the table; «Не применять» and Apply forget them, and nothing of a scenario goes to the server until Apply.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfShowsDatesThenKeepsOneStep"
- **WIF-advice** (holds) The forecast card's advice for a later date or another course set aside opens Courses with
  What if open, that lever filled in and worked out once (`?whatIf=`, dropped from the address when taken); its advice
  of more hours opens Reschedule as before.
  Pin: `modules/dashboard/src/widgets/finish-odds/ui/FinishOdds.stories.tsx` "export const AtRiskNamesTheCheapestChange"
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const WhatIfOpensFromAHandOver"
