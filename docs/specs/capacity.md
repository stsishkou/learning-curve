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
