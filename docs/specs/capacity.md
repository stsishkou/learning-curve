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
  still to come that leave it, the latest first, each to the nearest free slot of a later week that holds it within
  its capacity; moving them is a choice kept on by default, and what no slot within 120 days takes stays.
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
