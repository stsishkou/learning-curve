# Runway rules

Reviewed: 2026-12-14 at f78898f. Prefix: RWY. Why and how: the design
`docs/superpowers/specs/2026-12-14-v2-placement-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

The runway is the strip above the calendar from a course's first session to its deadline (`widgets/runway`): its
open card and its closed line. How its colours and today's ink are drawn is in `docs/specs/look.md`.

## Terms

- **stage**: a run of a course's sessions under one name before « — » in their titles, drawn as one segment of the
  strip with its name over it.
- **other deadlines**: the list «Другие дедлайны» under the open card, every course's deadline from today on except
  the one the line follows.

## Clicks

- **RWY-layers-pass** (planned) Nothing drawn over the strip takes a click or a hover: a stage's name layer, the
  today mark and the dates row let them through to what lies under them.
  Open: the design, ruling 21
- **RWY-stage-opens** (planned) A stage's name is a button that opens the stage's first session, the earliest by its
  start.
  Open: the design, ruling 21
- **RWY-deadline-follows** (planned) Where the plan can be changed, an entry of the other deadlines is a button that
  makes the line follow that course, stored as `plan.countdown`.
  Open: the design, ruling 21

## Phone

- **RWY-today-clear** (planned) Below 768 px the dates sit one row under «сегодня», so the two never overlap.
  Open: the design, ruling 21
