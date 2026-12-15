# Progress rules

Reviewed: 2026-12-15 at 35ed640. Prefix: PRG. Why and how: the design
`docs/superpowers/specs/2026-12-15-v2-final-ux-design.md` (§10). Intent and open items:
`.claude/skills/planner-scheduling/trajectory.md`.

How the Progress page lays out its cards and what its tables keep at a phone's width. What the numbers mean is
elsewhere: the gaps, the forecast and the pace in `docs/specs/schedule.md`, the streak in `docs/specs/rewards.md`,
where you study in `docs/specs/session-loop.md`, and what red means in `docs/specs/look.md`.

## Sections

- **PRG-sections** (holds) Progress shows its cards under three headings, in this order: **Сейчас** (the tiles),
  **Темп и сроки** (the forecast, the burn-up, the courses, the module overruns, each session against the plan and
  the typical session over time) and **Привычки** (the streak, the weeks, the weekly load, where you study and the
  table of weeks); each heading is a level-2 heading that names its region, and each card's title a level-3 one.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const ThreeSectionsUnderHeadings"
  Why: the review of 15 Dec found eleven cards in one column with nothing to say what each group answers.
- **PRG-pairs** (holds) From 1500 px the forecast and the burn-up, the two cards of the time against the plan, and
  the streak and the weeks stand two to a row, each pair one height; every other card and the tiles keep the whole
  width.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const CardsPairUpOnAWideWindow"

## On a phone

- **PRG-forecast-phone** (holds) Where the forecast table has less than 560 px, it shows Курс, По плану and Прогноз
  without a sideways scroll, and each course's pace and what is left stand, named, on a second line of its rows.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const PhoneKeepsPlanAndForecast"
  Why: the review of 15 Dec: at 375 px the table scrolled sideways and **Прогноз**, the column it is for, was off screen.
