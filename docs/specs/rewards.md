# Rewards rules

Reviewed: 2026-12-24 at af058aad. Prefix: REW. Why and how: `docs/motivation-research.md` (M1, M3, M4) and the design
`docs/superpowers/specs/2026-12-14-v2-rewards-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/trajectory.md`.

How the plan answers what the person did: the streak of weeks with its spare week, the card of a finished course, and
the close of the day. What the day's rows draw is in `docs/specs/look.md`; last week's result line and the module's are
in `docs/specs/session-loop.md`.

## Terms

- **week's sessions**: the sessions that start between a Monday and the next.
- **week's plan**: the hours of the week's sessions; for a week with a review kept, the hours its review kept as planned.
- **done hours**: the planned hours of the week's sessions that are done and not skipped; for a week with a review kept,
  never fewer than its review's.
- **bar**: half of the smaller of the week's plan and its capacity (`weekBudget`, WF-three).
- **met**: a week whose done hours reach its bar with at least one of its sessions done.
- **run**: the weeks met in a row, skipping weeks with nothing planned and paused weeks; the current week once it is met.
- **paused week**: a week whose Monday the person put in `meta.streak.paused` (the change `streak.pause`); it is neither
  met nor short.
- **spare week**: a past week that is not met and keeps the run without adding to it.
- **finished course**: a calendar with a session that is not a review, each such session done or skipped, and at least
  one done.
- **close strip**: the lines under **Сегодня** once the day's last session is answered.
- **answered**: done or skipped.

## Streak

- **REW-week-bar** (holds) A week counts toward the run when it is met; its bar never exceeds half its budget, which
  each weekday off lowers by a fifth and a week the person lowered lowers to its capacity (CAP-week-bar).
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week counts toward the run once half of its plan is done (REW-week-bar)"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week needs a done session, however small its bar; hours a review kept stand for theirs (REW-week-bar)"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week's bar is never more than half its budget, which a weekday off lowers by a fifth (REW-week-bar)"
  Why: the owner, 14 Dec (D10): "Streak minimum is half the week's planned hours".
- **REW-week-kept** (holds) A week with a review kept measures its bar by the week's plan its review kept, so its
  missed sessions moved on later do not lower it.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a reviewed week keeps the plan its review kept, and never fewer done hours (REW-week-kept)"
- **REW-week-frozen** (holds) A begun week's plan is what it held at its Monday 00:00: the first change that alters
  the week after that keeps it (`weekPlans` in the edits, by calendar), so sessions moved out do not lower its bar and
  sessions added or moved in do not raise it, though what is done there counts; a week no change has altered since its
  Monday, or one begun before plans were kept, reads its sessions as they are.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "sessions of two missed weeks moved on end the run, as skipping them would (REW-week-frozen)"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a session added after the week's Monday raises no bar; one added before it does (REW-week-frozen)"
  Why: `docs/motivation-research.md` M1, Risk: "freeze it at Monday 00:00 for that week"; the conductor's ruling, 15
  Dec, after review: adds after Monday do not raise the bar.
- **REW-week-empty** (holds) A week whose week's plan is 0 or a budget of 0 neither adds to the run nor ends it.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week with nothing planned, or no budget, neither adds to the run nor ends it (REW-week-empty)"
- **REW-week-open** (holds) The current week adds to the run once it is met and never ends it.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "the current week adds to the run once met and never ends it (REW-week-open)"
- **REW-spare** (holds) A past week that is not met is a spare week when the run is above 0 and none of the 7 weeks
  before it was one; otherwise the run ends.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a short week is a spare week while the run is above 0, one in eight weeks (REW-spare)"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "the spare week is back eight weeks after the week it kept (REW-spare)"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a short week with no run spends no spare week (REW-spare)"
  Why: the owner, 14 Dec (D10): "one spare week per 8".
- **REW-streak-pause** (holds) A paused week neither adds to the run nor ends it and does not spend the spare week,
  whether or not it was met; Progress offers Pause this week, and Count this week again while it is paused, for the
  current week.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week of sick leave over its weekdays and a paused week neither count nor break the run; off, the count is kept but not shown (REW-away-week, REW-streak-pause, REW-streak-off)"
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const PausedWeek: Story"
  Why: `docs/product-gaps-research.md` §3 (streaks) and B10, 2026-12-24: a crash week or a shift week breaks a run for
  P4, P11 and P3; the pause is the person's own, so it costs nothing and is never asked of them.
- **REW-away-week** (holds) A week whose five weekdays are all days off, as sick leave or a vacation sets them, has a
  budget of 0 and is empty (REW-week-empty), so it neither adds to the run nor ends it, with no pause pressed; a week
  with some weekdays off keeps its bar, which the budget lowers (REW-week-bar).
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week of sick leave over its weekdays and a paused week neither count nor break the run; off, the count is kept but not shown (REW-away-week, REW-streak-pause, REW-streak-off)"
  Why: the same; time away of a kind that is a day off already lowered the budget, and this says what that means for the run.
- **REW-streak-off** (holds) With the streak turned off in Settings (`meta.streak.off`, kept by `plan.streak`) the run
  is counted as before but shown nowhere: not on Progress, not in last week's result line, not in the close strip, and
  the Mac menu bar's `weeks` is 0; turning it on shows the run as it stands.
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week of sick leave over its weekdays and a paused week neither count nor break the run; off, the count is kept but not shown (REW-away-week, REW-streak-pause, REW-streak-off)"
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const StreakOff: Story"
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const ProgressSwitchesAreSaved: Story"
  Why: the same; a person who finds a streak a pressure can have the page without it, and without losing it.
  Open: the pins cover Progress, Settings and the Mac number; last week's result line and the close strip read the same
  `streakShown` and no test holds them yet.
- **REW-said** (holds) Progress shows the run in weeks with the best run, the rule, the current week's done hours
  against its bar, and whether the spare week is ready or when it is back.
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const Default: Story"
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const SpareWeek: Story"
- **REW-no-shame** (holds) No screen marks a run that ended, a week not met, a paused week or a course finished late
  with red or a word of loss: a run that ended reads as 0 beside the best, the streak's flame is never red, and a past day not done is
  a neutral hatch on Progress, as the red of missed is kept for sessions (LOOK-red-roles).
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const RunEnded: Story"
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const PausedWeek: Story"
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const AfterTheRunEnded: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const AfterTheDeadline: Story"
- **REW-no-nudge** (holds) Outside Progress nothing says how many hours the current week lacks to count.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayClosed: Story"
- **REW-week-line** (holds) Last week's result line names the run when last week is met or a spare week and the run is
  2 or more, and names the spare week when it was one.
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const InTheStreak: Story"
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const KeptByTheSpare: Story"
- **REW-mac-shown** (holds) Every number of the focus snapshot's progress is counted without hidden calendars, as
  Progress counts it: today, the week, the forecast, the days in a row and the run.
  Pin: `packages/plan-domain/src/insights/progress.test.ts` "the forecast and the run of study days leave out hidden calendars too, as Progress shows it"
  Pin: `packages/plan-domain/src/insights/progress.test.ts` "the run of weeks leaves out hidden calendars, as Progress shows it (REW-mac-weeks)"
  Why: the forecast and the days in a row counted a hidden course while the run did not (final review of v2, 15 Dec).
- **REW-mac-weeks** (holds) The focus snapshot's progress carries the run (`weeks`), counted as REW-mac-shown says,
  and the Mac menu bar shows it in place of the days in a row.
  Pin: `packages/plan-domain/src/insights/progress.test.ts` "the progress carries the run of weeks as the streak counts it (REW-mac-weeks)"
  Pin: `packages/plan-domain/src/insights/progress.test.ts` "the run of weeks leaves out hidden calendars, as Progress shows it (REW-mac-weeks)"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift` "#expect(counted.progress?.weeks == 2)"
  Pin: `apps/apple/Mac/Today/DayStrip.swift` "Text("\(weeks) weeks in a row")"

## Finish card

- **REW-finish-card** (holds) A finished course shows a card with its name, its first and last days, its done and
  skipped sessions, its done hours, the hours logged when any were, and how its last day stands to its target
  (REW-finish-target).
  Pin: `packages/plan-domain/src/insights/finishes.test.ts` "a course is finished once each of its sessions is done or skipped, one done at least (REW-finish-card)"
  Pin: `packages/plan-domain/src/insights/finishes.test.ts` "a finish says its days, its sessions, its hours, its logged time and its target (REW-finish-card)"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const Default: Story"
- **REW-finish-target** (holds) The card names how its last day stands to its target's own day, by the calendar:
  on a deadline «В день дедлайна», a day before or after «За день до дедлайна» or «Через день после дедлайна», and
  further «За N дней до» or «Через N дней после»; a planned finish in the same way, in its own words.
  Why: a review, 2026-12-15: a course finished on 24 Dec read «В день дедлайна (25 дек)», counted to the last
  allowed day as SC-plan-vs-target counts, which for a deadline is the day before it.
  Pin: `packages/plan-domain/src/insights/finishes.test.ts` "a finish counts the calendar days to the day of its deadline: the day before is one day before (REW-finish-target)"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const TheDayBeforeTheDeadline: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const AfterTheDeadline: Story"
- **REW-finish-burst** (holds) The card plays one burst of at most 900 ms in the course colour only when the page's
  own answer (a tick, a skip, Finish) finished the course, and none when the person prefers reduced motion; a finish
  that arrives from another screen, a re-read, an undo or a library file is quiet. That card is scrolled into view
  without taking focus and told in a polite status.
  Pin: `packages/plan-domain/src/insights/finishes.test.ts` "the sessions a change answers are those it marks done or skipped, never those it reopens (REW-finish-burst)"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const Burst: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const ReducedMotion: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const TickFinishes: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const FinishedElsewhere: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` "if (!stored.file) finishes.answering(changes.flatMap(answeredBy))"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.tsx` "finishes.answering(answeredBy(change))"
  Pin: `packages/ui/src/theme.css` "animation: lc-spark 800ms cubic-bezier(0.2, 0.7, 0.3, 1);"
  Why: the owner, 14 Dec (D10): "a course finish is a card with one short burst".
- **REW-finish-where** (holds) The card shows under the close strip in the day card, in Focus under the line its
  Finish writes, and with the results (LOOP-results-apart) while the day card is off; Focus shows only a finish made
  there.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` "{ key: 'finish', title: m.attention_finish({ count: finishes.shown.length }), bar: finishCards(false, '') }"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.tsx` "const finishes = useCourseFinish(plan, now, { arrived: false })"
- **REW-finish-arrived** (holds) A course found finished when the page loads shows its card without the burst, and
  only when its last day is within the last 7 days.
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const FoundOnLoad: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const FoundTooLate: Story"
- **REW-finish-once** (holds) A card closed in a browser never returns there for the same course and last session;
  a course that is open again loses its card. Its close hands focus to the next card, else to the **Сегодня** heading.
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const ClosedBefore: Story"
  Pin: `modules/planner/src/features/results/course-finish/ui/FinishCards.stories.tsx` "export const TickFinishes: Story"

## Close of the day

- **REW-close-when** (holds) The close strip shows under **Сегодня** once the study day's session that ends last is
  answered and no session of that day without an answer is still to come, never by the clock alone; the study day runs
  past midnight inside a window that crosses it, and until 05:00 (`NIGHT_ENDS`).
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "the close waits for the answer to the day’s last session, not for the clock (REW-close-when)"
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "after midnight the close is still the evening’s: a 23:24 session ticked at 00:47 closes its day (REW-close-when)"
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "a session after midnight inside a window that crosses it is of the evening before (REW-close-when)"
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "a session ticked early closes nothing while an unanswered one of the day is still ahead (REW-close-when)"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const NoCloseBeforeTheAnswer: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const TickedEarly: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const ClosedAfterMidnight: Story"
  Why: the owner, 14 Dec (D10): "the close strip appears after the day's last session"; the owner studies at night,
  hours after the planned end and past midnight.
- **REW-close-says** (holds) The close strip states facts and asks nothing: how many of the day's sessions are done
  of all, their hours, how many were skipped, and how many are over without an answer; the rows keep their tick and
  menu. Its first line is told in a polite status there before the strip.
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "with the last session answered, the close counts the sessions left without an answer (REW-close-says)"
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "a day with every session answered is closed: done, skipped and their hours (REW-close-says)"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayCloseOneOpen: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const SkipsOnly: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayClosed: Story"
- **REW-close-tomorrow** (holds) The close strip names tomorrow's sessions, their hours and the first one's time and
  title; without any tomorrow, the next session's day; with none ahead, that there is none.
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "the close names tomorrow’s open sessions and the first of them (REW-close-tomorrow)"
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "without a session tomorrow, the close names the next one; with none ahead, nothing (REW-close-tomorrow)"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayClosed: Story"
- **REW-close-week** (holds) On the day today's work makes the current week met, the close strip says the week counts
  toward the run.
  Pin: `packages/plan-domain/src/insights/day-close.test.ts` "the close says the week counts only on the day today’s work made it count (REW-close-week)"
