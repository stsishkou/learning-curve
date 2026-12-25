# Week figures rules

Reviewed: 2026-12-24 at 190dc4bb. Prefix: WF. Why and how: the owner's review of 24 Dec 2026 ("a number or a word on a
screen is right, says what it is, and agrees with the same fact on every other screen"). Intent and open items:
`.claude/skills/planner-scheduling/concepts/time-and-room.md`.

What a week's hours are called wherever a screen shows them. How a week counts toward the streak is in
[rewards.md](rewards.md); what lowers a week's capacity in [capacity.md](capacity.md).

## Terms

- **done**: the planned hours of the week's sessions that are done.
- **planned**: the planned hours of the sessions now in the week.
- Capacity (week-review.md) is what the week may hold, and the bar (rewards.md) is the streak's own
  target, never a figure of the week itself.
- **Monday's plan**: the hours the week held at its Monday 00:00 (`weekPlans`), when a change has altered it since.

## One vocabulary

- **WF-three** (holds) A week has three quantities, done, planned and capacity, and a fourth, Monday's plan, which only
  the streak's bar reads; no screen presents one of them as another.
  Pin: `packages/plan-domain/src/core/week-figures.test.ts` "a week's figures keep done, planned, capacity and its Monday's plan apart, and name why capacity is lower (WF-three, WF-reasons)"
- **WF-one-place** (holds) The figures of a week are computed in one place, `weekFigures(plan, monday)`, and the week
  result line, the review dialog and its draft, the weeks table, the Progress answer, the streak's bar, the Plan side
  panel and the charts read them there.
  Pin: `packages/plan-domain/src/core/week-figures.test.ts` "a week's figures keep done, planned, capacity and its Monday's plan apart, and name why capacity is lower (WF-three, WF-reasons)"
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const Default"
- **WF-reviewed** (holds) A week with a review kept has the done and planned numbers its review kept, so a missed
  session moved on later does not take its miss out of the week.
  Pin: `packages/plan-domain/src/core/week-figures.test.ts` "a reviewed week's figures are the ones its review kept (WF-reviewed)"
- **WF-reasons** (holds) Where capacity is below the weekly budget the figures name why: the weekdays off, by date, and
  the person's own lowering.
  Pin: `packages/plan-domain/src/core/week-figures.test.ts` "a week's figures keep done, planned, capacity and its Monday's plan apart, and name why capacity is lower (WF-three, WF-reasons)"

## On screen

- **WF-of** (holds) «X of Y» for a week means done of capacity unless the label says otherwise: the result line and
  the Today answer say «в плане» beside planned, and the streak says «для серии» beside its bar.
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const Default"
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const KeptByTheSpare"
- **WF-over** (holds) «Over» compares planned with capacity, states the capacity it used and, where capacity is below
  the standing budget, says why in a few words (`fmtCapacity`): «9,5 ч (выходной 7 янв)».
  Pin: `modules/planner/src/widgets/budget-panel/ui/BudgetPanel.stories.tsx` "export const ALoweredWeekSaysSo"
- **WF-line** (holds) The chart's line is the capacity of each week and is labelled as such, with the standing budget as
  «обычно».
  Pin: `modules/dashboard/src/widgets/weekly-load/ui/WeeklyLoad.stories.tsx` "export const Default"
- **WF-bar-own** (holds) The streak's card says its bar is its own target and how it is made: half of the smaller of
  Monday's plan and the week's capacity; it never sits beside a «100 %» of the same week without that label.
  Pin: `modules/dashboard/src/widgets/study-streak/ui/StudyStreak.stories.tsx` "export const Default: Story"
