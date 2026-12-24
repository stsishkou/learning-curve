# What-if

Reviewed: 2026-12-24 at 44a3184d. Source of truth: `docs/specs/what-if.md` (WIF);
`packages/plan-domain/src/insights/what-if.ts`, `packages/plan-service/src/services/what-if.ts`.

## Intent

- **24 Dec, from the features the owner chose ("go ahead with your selections"):** the owner asks "what if" and sees
  every course's finish move before anything is kept: 8 h a week instead of 12, two weeks off from 1 Feb, a course set
  aside, a deadline moved, a lighter January at 50 %; two or three stacked, compared with now, then kept as one step
  or walked away from with nothing changed. This is the "what-ifs compared side by side" of the Later list in
  [trajectory.md](../../trajectory.md).

## Now

- **Levers to changes** (`whatIfScenario`, WIF-levers): each lever is ordinary changes over the plan the ones before it
  left, and what a lower week or a day off pushes out goes through `fitWeeks`, the free-slot placer
  (CAP-week-hard). No LP solve, so the whole scenario is milliseconds; the price is that it does not read the busy feed (WIF-busy).
- **The report** (`whatIfReport`): `calendarLanes` of the two plans for the finish and the target, `finishOdds` of the
  two without the advice for the chance.
- **The service** (`WhatIfService`): `explore` reads, `keep` stores over a revision, folds the run into one step and
  names it (WIF-keep). No MCP tool: a chat has `preview_update` and cannot stack levers it does not know; the service
  is ready for one.

## Rules that hold

WIF-levers, WIF-left-out, WIF-hours-from, WIF-nothing-stored, WIF-dates, WIF-chance, WIF-leave, WIF-keep in
`docs/specs/what-if.md`.

## Open

1. **Busy time** (WIF-busy, a question for the owner): the scenario does not read the busy feed; a session may land
   on a meeting. Size S: pass the feed to `fitWeeks`, which already takes it.
2. **More hours** is left out: nothing pulls work ahead by itself, so "14 h" would move no date. A lever that takes a
   course's last sessions into the weeks ahead is `pulledForward` in `insights/odds.ts`, private to the forecast.
   Size S–M.
3. **Course order** after a lower week: `fitWeeks` places the sessions it takes out of a week at the nearest free slot,
   which may stand before a later session of the same course, as it does for a lowered week made by hand.

## Trajectory

The levers could open from a lowered week or a day-off form ("see what this does to the dates first").

## Lessons

- A `day.save` without an `id` takes a random one on every apply: what was shown then differed from what was kept in
  one event uid. The lever gives its entry an id made of its days.
