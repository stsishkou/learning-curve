# What-if

Reviewed: 2026-12-25 at 44a3184d. Source of truth: `docs/specs/what-if.md` (WIF);
`packages/plan-domain/src/insights/what-if.ts`, `packages/plan-service/src/services/what-if.ts`, the panel
`modules/planner/src/pages/timeline/ui/WhatIfPanel.tsx`.

## Intent

- **24 Dec, from the features the owner chose ("go ahead with your selections"):** the owner asks "what if" and sees
  every course's finish move before anything is kept: 8 h a week instead of 12, two weeks off from 1 Feb, a course set
  aside, a deadline moved, a lighter January at 50 %; two or three stacked, compared with now, then kept as one step
  or walked away from with nothing changed. This is the "what-ifs compared side by side" of the Later list in
  [trajectory.md](../../trajectory.md).

## Now

- **Levers to changes** (`whatIfScenario`, WIF-levers): each lever is ordinary changes over the plan the ones before it
  left, and what a lower week or a day off pushes out goes through `fitWeeks`, the free-slot placer
  (CAP-week-hard), always into a later week; the sessions it takes are the ones of the courses that can best afford it, a course with the nearest
  deadline last (CAP-week-moves). No LP solve, so the whole scenario is milliseconds; the wait is the read of the busy feed (WIF-busy).
- **The report** (`whatIfReport`): `calendarLanes` of the two plans for the finish and the target, `finishOdds` of the
  two without the advice for the chance.
- **The service** (`WhatIfService`): `explore` reads, `keep` stores over a revision, folds the run into one step and
  names it (WIF-keep). No MCP tool: a chat has `preview_update` and cannot stack levers it does not know; the service
  is ready for one.

- **The panel** (`WhatIfPanel`, on Courses beside Replay): one line per lever with its own controls, **Показать** to
  work it out, the table of finishes, the chart flipped between now and if-this, **Оставить** and **Отказаться**.
  Quiet mode leaves out the date and chance columns (WIF-quiet). The forecast's date and aside advice open it filled in
  (`?whatIf=`, WIF-advice).

- **One after another** (`oneByOne`, WIF-one-by-one): the sessions still to start trade places, so the weeks keep their
  hours and the days their rhythm; the lever changes order alone, never the end of the plan by much.
- **The check before courses start** (`startCheck`, `StartCheckCard`, WIF-start-check): Plan compares the first four
  weeks with the hours really done and opens this panel with one lever (`?whatIf=hours:…`, `?whatIf=queue`).

- **Two options side by side** (`WhatIfCompare`, WIF-compare): one put by, one edited; the start check's card opens both
  (`?whatIf=…&whatIfAgainst=…`).

## Rules that hold

WIF-levers, WIF-left-out, WIF-hours-from, WIF-one-by-one, WIF-order, WIF-busy, WIF-start-check, WIF-nothing-stored, WIF-dates, WIF-chance, WIF-cost, WIF-chart, WIF-quiet,
WIF-leave, WIF-keep, WIF-session, WIF-advice in `docs/specs/what-if.md`.

## Open

1. **More hours** is left out: nothing pulls work ahead by itself, so "14 h" would move no date. A lever that takes a
   course's last sessions into the weeks ahead is `pulledForward` in `insights/odds.ts`, private to the forecast.
   Size S–M.
2. **Course order** after a week lowered by hand: a lever keeps it (WIF-order), `easeWeeks` in Settings does not yet.

## Trajectory

The levers could open from a lowered week or a day-off form ("see what this does to the dates first").

## Lessons

- A `day.save` without an `id` takes a random one on every apply: what was shown then differed from what was kept in
  one event uid. The lever gives its entry an id made of its days.
- Fewer hours pulled January's sessions into the last week of December: `fitWeeks` searched from now, not from the week
  after the lowered one. Found by running the lever on the owner's plan in memory, not by a test.
