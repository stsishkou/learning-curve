# Rewards rules

Reviewed: 2026-12-15 at edbfa67. Prefix: REW. Why and how: `docs/motivation-research.md` (M1, M3, M4) and the design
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
- **bar**: half of the smaller of the week's plan and its budget (`weekBudget`).
- **met**: a week whose done hours reach its bar with at least one of its sessions done.
- **run**: the weeks met in a row, skipping weeks with nothing planned; the current week once it is met.
- **spare week**: a past week that is not met and keeps the run without adding to it.
- **finished course**: a calendar with a session that is not a review, each such session done or skipped, and at least
  one done.
- **close strip**: the lines under **Сегодня** once the day's last session is answered.
- **answered**: done or skipped.

## Streak

- **REW-week-bar** (planned) A week counts toward the run when it is met; its bar never exceeds half its budget, which
  each weekday off lowers by a fifth.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
  Why: the owner, 14 Dec (D10): "Streak minimum is half the week's planned hours".
- **REW-week-kept** (planned) A week with a review kept measures its bar by the week's plan its review kept, so its
  missed sessions moved on later do not lower it.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-week-empty** (planned) A week whose week's plan is 0 or a budget of 0 neither adds to the run nor ends it.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-week-open** (planned) The current week adds to the run once it is met and never ends it.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-spare** (planned) A past week that is not met is a spare week when the run is above 0 and none of the 7 weeks
  before it was one; otherwise the run ends.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
  Why: the owner, 14 Dec (D10): "one spare week per 8".
- **REW-said** (planned) Progress shows the run in weeks with the best run, the rule, the current week's done hours
  against its bar, and whether the spare week is ready or when it is back.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-no-shame** (planned) No screen marks a run that ended, a week not met or a course finished late with red or a
  word of loss: a run that ended reads as 0 beside the best, and the streak's flame is never red.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-no-nudge** (planned) Outside Progress nothing says how many hours the current week lacks to count.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-week-line** (planned) Last week's result line names the run when last week is met or a spare week and the run is
  2 or more, and names the spare week when it was one.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-mac-weeks** (planned) The focus snapshot's progress carries the run (`weeks`), and the Mac menu bar shows it in
  place of the days in a row.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`

## Finish card

- **REW-finish-card** (planned) A finished course shows a card with its name, its first and last days, its done and
  skipped sessions, its done hours, the hours logged when any were, and the days between its last day and its target.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-finish-burst** (planned) The card plays one burst of at most 900 ms in the course colour only when a tick on the
  same page finished the course, and none when the person prefers reduced motion.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
  Why: the owner, 14 Dec (D10): "a course finish is a card with one short burst".
- **REW-finish-arrived** (planned) A course found finished when the page loads shows its card without the burst, and
  only when its last day is within the last 7 days.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-finish-once** (planned) A card closed in a browser never returns there for the same course and last session;
  a course that is open again loses its card.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`

## Close of the day

- **REW-close-when** (planned) The close strip shows under **Сегодня** once today's session that ends last is
  answered, never by the clock alone.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
  Why: the owner, 14 Dec (D10): "the close strip appears after the day's last session"; the owner studies at night,
  hours after the planned end.
- **REW-close-says** (planned) The close strip says how many of today's sessions are done and their hours, or how many
  are not answered, and asks nothing of its own: the rows keep their tick and menu.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-close-tomorrow** (planned) The close strip names tomorrow's sessions, their hours and the first one's time and
  title; without any tomorrow, the next session's day; with none ahead, that there is none.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
- **REW-close-week** (planned) On the day today's work makes the current week met, the close strip says the week counts
  toward the run.
  Open: `docs/superpowers/specs/2026-12-14-v2-rewards-design.md`
