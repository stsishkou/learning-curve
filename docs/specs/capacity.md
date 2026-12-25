# Capacity rules

Reviewed: 2026-12-24 at 373cce2e. Prefix: CAP. Why and how: `docs/product-gaps-research.md` (§1 point 5, §2 row 8, §3,
§4 row B3). Intent and open items: `.claude/skills/planner-scheduling/concepts/time-and-room.md`.

What a person can do varies: a low-energy day, a week at a fraction, the weeks after time away. This spec covers how
the plan is told so and what every placer then holds to. How a week counts toward the streak is in
[rewards.md](rewards.md); time away and its kinds in [time-away.md](time-away.md); the room a re-balance places into
in [rebalance-room.md](rebalance-room.md).

## Terms

- **light day**: today with only its first session still to come kept; **day off** here is today with none kept.
  Both are one press (`easeDay`), neither is a day set apart and neither is stored: what they leave is the moves.
- **capacity of a week**: the hours of study the week may hold, `weekBudget(plan, monday)`: the weekly budget less
  its days off, lowered by the week's own setting when it has one.

## A week at a fraction

- **CAP-week-fraction** (holds) The person may lower one week to a share of its hours (5 % to 100 %, to the 5 %) or
  to hours (0 to 80, to the half hour), by the change `week.capacity`, kept in the edits as `weekCapacity` by Monday;
  `null`, or the whole share, takes it off, and a week only ever goes down.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a week the person lowered is over its budget when it holds more, and a re-balance keeps it within, over-budget allowed or not (CAP-week-fraction, CAP-week-hard, CAP-week-one-place)"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "EXAMPLES" (every kind of change round-trips, this one too)
  Why: `docs/product-gaps-research.md` §2 row 8 and §4 B3, 2026-12-24: a week at half strength is not a failure to plan.
- **CAP-week-one-place** (holds) A week's capacity is computed in one place, `weekBudget(plan, monday)`, and every
  reader of a week's room goes through it: the over-budget marking, re-balance and its room, Reschedule and Catch-up,
  the free slot, New course, take ahead, the week's bar, Progress's answer, the charts and the week's hours.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a week the person lowered is over its budget when it holds more, and a re-balance keeps it within, over-budget allowed or not (CAP-week-fraction, CAP-week-hard, CAP-week-one-place)"
  Why: a reader that kept the flat number would show a lowered week green and place work in it.
- **CAP-week-hard** (holds) No placer takes a lowered week past its capacity, and re-balance's own «allow weeks over the
  budget» never reaches a lowered week.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a week the person lowered is over its budget when it holds more, and a re-balance keeps it within, over-budget allowed or not (CAP-week-fraction, CAP-week-hard, CAP-week-one-place)"
  Why: `docs/product-gaps-research.md` §3 (re-balance after time away), 2026-12-24: allowing a week over its hours is a
  choice about a budget the person set, not about a week they lowered because they have less to give.
- **CAP-week-bar** (holds) A lowered week's bar for the streak is half of the smaller of its plan and its lowered
  capacity, so a light week met at its own plan counts (REW-week-bar).
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "a week's bar is never more than half its budget, which a weekday off lowers by a fifth (REW-week-bar)"
- **CAP-week-moves** (holds) Lowering a week shows, before it is stored, the hours that no longer fit and the sessions
  not yet started that leave it, each to the nearest free slot of a later week that holds it within
  its capacity; moving them is a choice kept on by default, and what no slot within 120 days takes stays. The
  sessions that leave are taken from the courses that can best afford it: a course with no deadline before one with a
  deadline, a later deadline before a nearer one, then the lower priority (`queueOrder`); within one course the latest
  first, so the parts of a topic keep their order. None goes to an earlier week than the one it leaves. A course with the nearest deadline gives up sessions only when no
  other course has any left.
  Pin: `packages/plan-domain/src/insights/capacity.test.ts` "a week over its capacity gives up the sessions of a course with no deadline before one with a deadline (CAP-week-moves)"
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const AWeekAtAFractionIsSetAndCleared"
- **CAP-week-settings** (holds) Settings lists every lowered week from this one on with a way to clear it and lowers any
  of the next twelve; the week panel beside the calendar says "You lowered this week to…" next to its hours and
  carries the same editor.
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const AWeekAtAFractionIsSetAndCleared"
  Pin: `modules/planner/src/widgets/budget-panel/ui/BudgetPanel.stories.tsx` "export const ALoweredWeekSaysSo"
- **CAP-week-chat** (holds) A chat or tool may send `week.capacity`: the update schema, the guide and `parseChange`
  describe it together, and the guide says to lower a week only when the person asks and never to make it up in another.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "every example of the guide fits the update schema, parses and applies"

## A light day

- **CAP-light-rule** (holds) A light day keeps the first open session of today that has not ended; every other open
  session of today moves on, and a day off moves them all.
  Pin: `packages/plan-domain/src/focus/light.test.ts` "a light day keeps its first session to come and moves the rest on; off moves all, never past a week’s budget (CAP-light-rule, CAP-light-budget)"
  Why: `docs/product-gaps-research.md` §4 B3, 2026-12-24: one sentence the person can predict, and the first session is
  the one they can still start.
- **CAP-light-budget** (holds) What a light or off day moves goes to the nearest free slots of the next study days
  that keep each week within its capacity and each day within the day limit, so the plan ends later; a session no
  slot within 120 days takes stays where it is and the offer says so.
  Pin: `packages/plan-domain/src/focus/light.test.ts` "a light day keeps its first session to come and moves the rest on; off moves all, never past a week’s budget (CAP-light-rule, CAP-light-budget)"
  Why: it is the free-slot placer (PL-slot-own-week, PL-slot-day-limit), not a new one.
- **CAP-light-step** (holds) Today offers it as «Полегче сегодня…» under the day's list; the new places are shown
  before anything is stored, Move on stores them as one `events.move` step, and Undo takes that step back.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ALighterDayMovesItsRest"
- **CAP-light-calm** (holds) What an eased day moved is no longer on the day, so nothing of it is missed or overdue,
  and the page says so in plain words: «Сегодня не считается пропущенным».
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ALighterDayMovesItsRest"

## After sick leave

What re-balance did after time away before this section: it refilled the weeks that followed to the weekly budget (and,
with «allow weeks over the budget» ticked, past it), so a sick week's work came back on top of the first weeks back.
Now it fills a week only up to that week's capacity, and a week lowered by the person is never filled past it.

- **CAP-return-offer** (holds) The first time Plan is open within 14 days after a sick leave ended, one card offers
  the next two weeks at a lowered share, and Set shows the plan in the change preview before anything is stored: the
  two `week.capacity` changes and the sessions that no longer fit, one step. Nothing is stored by the card itself.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const BackFromSickLeaveOffersALighterStart"
  Why: `docs/product-gaps-research.md` (2026-12-24, §4 B3): a person back from illness is not asked to make the lost
  weeks up. The medical guidance behind it was read from summaries, as the note says, not from the studies.
- **CAP-return-default** (holds) The shares offered are visible and the person changes each (25, 50, 75 % or the
  usual hours), or keeps the usual hours and the offer is not made again for that leave: the first week back is
  offered at 50 %, the next at 75 %, the usual after.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "after sick leave nothing lands above a week’s capacity: the offered ramp applies, and a re-balance after it fills no lowered week (CAP-return-offer, CAP-return-hard)"
  Why: the numbers are a starting point the research does not fix; they are not a rule about a person's health.
- **CAP-return-hard** (holds) Work missed during sick leave is never added on top of a later week's budget: what a
  lowered week cannot hold goes to the nearest free slots after it, so the plan ends later, and a re-balance fills
  none of the lowered weeks past their capacity, whether it may go over the budget or not.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "after sick leave nothing lands above a week’s capacity: the offered ramp applies, and a re-balance after it fills no lowered week (CAP-return-offer, CAP-return-hard)"
  Why: `docs/product-gaps-research.md` 2026-12-24: refilling after a crash is what the research warns against.
  Only the person's own choice to go over a week that is not lowered (re-balance's «allow weeks over the budget», a
  squeeze, a shift by hand) is left outside it.
- **CAP-return-catch-up** (holds) When Start again or Catch-up's slide would load a week past its capacity, the
  sessions of that week that can best afford it (CAP-week-moves) move on to the nearest free slots of the next weeks with room, so the plan ends
  later and no session is left on the week it does not fit or still unmarked. A session no slot within 120 days
  takes stays in its slid place and the option says how many.
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "start again and the slide give a week it would overload its excess, which moves on to the next week with room, not left behind (CAP-return-catch-up)"
- **CAP-return-today** (holds) Today shows the same offer above the day; Set hands the chosen shares to Plan
  (`?returnWeeks=0.5,0.75`), which shows the plan in the change preview once on arrival, and nothing is stored on
  Today. A person who keeps the usual hours is not asked again for that leave on this device.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const BackFromSickLeaveOffersAnEasierStart"
  Why: Today is where the person lands. The answer is kept per device in the browser, not in the plan: a plan-wide
  answer needs a new edits key, change and protocol entry, which a dismissal does not earn.
