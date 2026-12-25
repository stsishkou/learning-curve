# Finish forecast rules

Reviewed: 2026-12-24 at 901111ac. Prefix: FO. Why and how: `docs/estimate-accuracy-research.md`. Intent and open items:
`.claude/skills/planner-scheduling/trajectory.md`.

The chance of finishing a course by its deadline, worked out from the person's own weeks, and the one cheapest change
that makes it likely. The dates, the pace and the week's share of its plan are `docs/specs/schedule.md` (SC-forecast-worked-hours);
this spec reads the same simulated futures against a deadline. Where the chance is drawn: `docs/specs/progress.md`.

## Terms

- **worked week**: a full week since the first logged session with hours asked of it, read against its own budget, so a
  week away, sick or lowered is asked less and is no failure (`workedWeeks`, SC-forecast-worked-hours).
- **future**: one simulated run of the work left, with the share of its plan each week does drawn from the worked weeks
  and each session's length drawn from the sessions logged (`finishRange`, SC-forecast-one-pool).
- **target**: the day a course's material must end before: its deadline, an exam's material-by day.
- **chance**: the share of futures in which the course is finished by the day before its target.
- **goal**: 90 %.

## What is forecast

- **FO-which** (holds) Only a course that is not finished or set aside, with sessions still open and a deadline that has
  not come gets a chance; a course with no deadline, or only a planned finish, gets none.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"
- **FO-thin** (holds) Below `MIN_WEEKS` worked weeks, or while no session has a logged time to take a length from, a
  course has no chance, no range and no advice, and the card and the tool say how many weeks are counted.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"
  Pin: `apps/mcp/src/server.test.ts` "get_forecast names no chance while the history is thin, and no course without a deadline (FO-thin)"
  Pin: `modules/dashboard/src/widgets/finish-odds/ui/FinishOdds.stories.tsx` "export const ThinHistoryShowsNoPercent"
  Why: with fewer weeks the forecast takes every week to do all its plan, the assumption this chance exists to drop.
- **FO-method** (holds) The chance is the share of 1,000 futures drawn from one fixed seed that finish by the day before
  the target; the same plan and day give the same chance, and a lowered week counts against its lowered budget.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"
- **FO-shown** (holds) A chance is shown in whole percent, rounded down to a step of 5 and kept within 5 and 95, so it
  never claims more than the futures know.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"
- **FO-range** (holds) The range is the 20th to the 80th percentile of the futures' finish days; none while one of them
  does not finish within three years.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"

## How it reads

- **FO-on-time** (holds) A tick or a margin («✓ в срок», «запас») stands on a forecast row only where the course's
  chance is at or above the goal; below it the row leads with the chance and says what the middle of the forecast
  does, and with no chance (thin history, FO-thin) the words end «по плану». The card's deadline line follows the same
  rule.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const BelowTheGoalLeadsWithTheChance"
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const OnTimeWithNoSpare"
  Why: the owner's review of 24 Dec 2026: «✓ в срок» beside a 50 % chance.
- **FO-by** (holds) «By» a day counts that day in ru, en and es alike («не позже», "by", «a más tardar»), and a chance
  «before» the target names the target itself, which is not a day the course may finish on.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const WithRange"
- **FO-range-one** (holds) A range whose two ends are the same day shows that day once.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const OnePaceForDateAndRange"
- **FO-estimate** (holds) Hours the pace makes of the hours left are an estimate and read as one: «около», to the
  half hour, to the whole hour from ten, and the plain hours where they round to the same.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const SlowerThanPlanned"

## The cheapest change

- **FO-goal** (holds) A course whose chance is at or above the goal has no advice.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "a chance comes from the weeks worked, names the cheapest change below 90, and says nothing on thin history (FO-thin, FO-levers)"
- **FO-levers** (holds) Below the goal the advice is the first of three changes that reaches it, tried in this order:
  more hours a week until the target (the smallest of 0.5 to 4, pulling the last sessions into the weeks ahead where the
  placers find room, so within the study time, the day limit and the week's budget); a later date (the day by which nine
  futures in ten finish; never for an exam, whose day is not the person's to move); another course set aside (the four
  with most work left, tried in turn). When none reaches the goal the one with the highest chance is named, and says it
  falls short.
  Pin: `packages/plan-domain/src/insights/odds.test.ts` "more hours a week is advised when they reach 90, a later date when only that does, and the best one when none does (FO-levers)"
- **FO-advice-only** (holds) The advice changes nothing: its button opens Reschedule for the course (hours), or What if
  on Courses with that lever filled in (date, aside, WIF-advice), and the person makes the change there.
  Pin: `modules/dashboard/src/widgets/finish-odds/ui/FinishOdds.stories.tsx` "export const AtRiskNamesTheCheapestChange"
  Why: Reschedule takes a `?reschedule&calendar` hand-over, and What if takes a `?whatIf=` one.

## Where it shows

- **FO-detail** (holds) The chance stands in a card under **Подробно**, first in **Темп и сроки**; the answer at the top of
  Progress has no chance in it: it names this week and the forecast's day (PRG-answer).
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const SectionsUnderHeadings"
  Why: an answer that opened on a chance of missing a date would be the page the burnout and the anxious reader lose.
- **FO-quiet** (holds) With quiet mode on the card is not drawn.
  Pin: `modules/dashboard/src/widgets/finish-odds/ui/FinishOdds.stories.tsx` "export const QuietDrawsNothing"
- **FO-chats** (holds) The MCP tool `get_forecast` answers the same list through `ForecastService.odds`, read-only, with
  the number of weeks a chance needs.
  Pin: `apps/mcp/src/server.test.ts` "get_forecast names no chance while the history is thin, and no course without a deadline (FO-thin)"
