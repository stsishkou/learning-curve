# Progress rules

Reviewed: 2026-12-26 at 28cdb517. Prefix: PRG. Why and how: the design
`docs/superpowers/specs/2026-12-15-v2-final-ux-design.md` (§10). Intent and open items:
`.claude/skills/progress-page/SKILL.md`.

How the Progress page lays out its cards and what its tables keep at a phone's width. What the numbers mean is
elsewhere: the gaps, the forecast and the pace in `docs/specs/schedule.md`, the streak in `docs/specs/rewards.md`,
where you study in `docs/specs/session-loop.md`, and what red means in `docs/specs/look.md`.

## Opening

- **PRG-answer** (holds) Progress opens on one statement before any chart, about this week alone: on track while the
  week is met or its open sessions still to come could meet its bar (`weekOutlook`), otherwise its done hours of its
  plan with the rest free to move; then the week's done hours of its plan, and the target course by name with the day
  its forecast ends (the date the cards below show). A forecast that misses the course's target adds the last day that
  still makes it, in plain grey and with no count of days; quiet mode leaves that out. A week with nothing planned says so. The plan-wide distance (Сделано к плану) and the gap to a target stay on their tiles
  under **Подробно**.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const OpensOnTheAnswer: Story"
  Pin: `packages/plan-domain/src/insights/streak.test.ts` "the answer's week is on track while its sessions still to come could meet its bar, whatever the plan behind it (PRG-answer)"
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const OnTrackThisWeekButLateForTheDeadline"
  Why: `docs/next-features-research.md` §3, 2026-12-25: the week read as on plan while the forecast of the same course
  said a day late.
  Why: `docs/product-gaps-research.md` §2 row 15 and B10, 2026-12-24: the page is 4,000 px of analyst charts and reads as
  one to a beginner or an anxious learner (P6, P11); `docs/experience-review.md` X2 proposed the answer first.
- **PRG-detail** (holds) Every card, the tiles and the table of weeks stand under one disclosure, **Подробно**, closed
  until opened and remembered by the browser per device; a link to a card (`#id`) opens it.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const OpensOnTheAnswer: Story"
  Why: the same; a learner who wants the charts loses none of them.

## Quiet mode

- **PRG-quiet** (holds) With quiet mode on in Settings (`meta.quiet`, a plan setting kept by `plan.quiet`), Progress
  has no lateness word (`gap_late`, `forecast_late`), no ▲ or ▼, no red text (a week over
  the budget, a course's not-done count, a late forecast, the budget line) and no Catch up; a forecast against a target
  reads as a distance in days after or before it, the answer states the week's done hours of its plan, and the numbers
  stay under **Подробно**.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const Quiet: Story"
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const SwitchesApplyAtOnce"
  Why: `docs/product-gaps-research.md` §2 row 15 and B10, 2026-12-24: "d late" and "later than planned" stand in
  Progress for P11 (burnout) and P4 (long COVID); `docs/experience-review.md` X1 proposed a quiet response. The switch
  is per plan, as the budget is: Settings keeps every plan value as a `PlanChange`, and the person's other devices read
  the same plan.

## Sections

- **PRG-sections** (holds) Under **Подробно** Progress shows its cards under four headings, in this order: **Сейчас** (the tiles and
  the hours really spent),
  **Темп и сроки** (the chance of each deadline, `docs/specs/forecast.md`, the forecast, the burn-up, the courses, the module overruns, each session against the plan and
  the typical session over time), **Что я знаю** (the topics by how solid they stand, `docs/specs/knowledge-map.md`) and
  **Привычки** (the streak, the weeks, the weekly load, where you study and the
  table of weeks); each heading is a level-2 heading that names its region, and each card's title a level-3 one.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const SectionsUnderHeadings"
  Why: the review of 15 Dec found eleven cards in one column with nothing to say what each group answers.
- **PRG-pairs** (holds) From 1500 px the forecast and the burn-up, the two cards of the time against the plan, and
  the streak and the weeks stand two to a row, each pair one height; every other card and the tiles keep the whole
  width.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const CardsPairUpOnAWideWindow"

## Charts

- **PRG-chart-keys** (holds) Every chart with a readout under the pointer takes the focus and gives the same readout to
  the arrows, Home and End, from the running week on where it is a chart of weeks; Esc puts the readout away.
  Pin: `modules/dashboard/src/widgets/weekly-load/ui/WeeklyLoad.stories.tsx` "export const ReadWithTheArrows"
- **PRG-load-table** (holds) Under the weekly load a table gives every week's hours of each course or label the bars are
  split by, with its planned, capacity and done hours.
  Pin: `modules/dashboard/src/widgets/weekly-load/ui/WeeklyLoad.stories.tsx` "export const SplitAsATable"
- **PRG-burnup-now** (holds) The burn-up's done line ends at now, where the forecast's sets out, and the forecast's date
  stands over both lines.
  Pin: `modules/dashboard/src/widgets/burn-up/ui/BurnUp.stories.tsx` "export const LinesMeetAtNow"

## Hours really spent

- **PRG-spent** (holds) **Сколько часов ушло** totals the time logged on the done sessions of a period, in all and by
  course, the course that took most first, beside what the same sessions were planned for. A done session without a
  logged time counts at its planned length, and the card says how many those are, for how many hours, with the way to
  fill them in. The tile **Часы плана** keeps the plan's own hours: a share of the plan is counted in planned length.
  Pin: `packages/plan-domain/src/insights/spent.test.ts` "the hours spent are the time logged, in all and by course, and a session without a time stands at its planned length and is counted (PRG-spent)"
  Pin: `modules/dashboard/src/widgets/spent-hours/ui/SpentHours.stories.tsx` "export const Default: Story"
  Why: the owner, 2026-12-26, on `docs/progress-rivals-research.md` §1.4: every total on Progress was the planned
  length of done sessions, so nothing said what a course had really cost.
- **PRG-spent-period** (holds) The period is the week, four weeks (this one and the three before it), the month, the year
  or all of the plan, four weeks until chosen, remembered by the browser; the arrows step it back while something was
  done earlier. It is this card's alone: the forecast and the charts stay on the whole plan.
  Pin: `modules/dashboard/src/widgets/spent-hours/ui/SpentHours.stories.tsx` "export const StepsThroughThePeriods"
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const KeepsThePeriod"
- **PRG-spent-before** (holds) Under the total stands its difference from the period before, with that period's dates and
  hours, in plain ink. A period still running stands against as many days of the one before. Nothing is said for the
  whole plan, nor where the plan began after the period before did. In quiet mode the hours before stand alone, with no difference.
  Pin: `packages/plan-domain/src/insights/spent.test.ts` "a running period stands against as many days of the one before, an ended one against the whole of it (PRG-spent-before)"
  Pin: `modules/dashboard/src/widgets/spent-hours/ui/SpentHours.stories.tsx` "export const AgainstTheWeekBefore"
  Pin: `modules/dashboard/src/widgets/spent-hours/ui/SpentHours.stories.tsx` "export const Quiet: Story"
  Why: two days of December against all of November always read as a fall; a lighter week is not a failure.
- **PRG-sessions-behind** (holds) The count beside the hours spent, in all and of a course, opens the done sessions they
  were counted from, and a week in the table of weeks opens all of its sessions, each with the time it took and what it
  was planned for, or where it stands. A session opens in the planner.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const ANumberOpensItsSessions"
  Why: the owner, 2026-12-26, on `docs/progress-rivals-research.md` §1.6: from a heavy week to what made it so.
- **PRG-course-alone** (planned) A row of **Курсы** opens that course in a dialog over the page: its hours spent, burn-up,
  weeks, forecast and sessions. The page itself has no course filter and always speaks of the whole plan.
  Open: `.claude/skills/progress-page/SKILL.md`, Open 1; about mid-January 2027, once a second course has done sessions
  Why: the owner, 2026-12-26, in place of a filter for the whole page: the streak and the budget are the person's, not a
  course's, and a filter left on makes one course's numbers read as the plan's.
- **PRG-log-file** (holds) The card links to the log of every session, whatever the period and hidden courses included, as
  a CSV file (`/api/plan-log.csv`).
  Pin: `modules/dashboard/src/widgets/spent-hours/ui/SpentHours.stories.tsx` "export const Default: Story"

## A card opened large

- **PRG-card-large** (holds) A card opens from the button in its corner in a dialog across the
  window: the same card, its drawing over half the window tall where its height is free, and its table open under it.
  Closing it puts the focus back on that button. On the page the button is named after its card, since **Развернуть**
  alone is the page's own.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const ACardOpensLarge"
  Why: the owner, 2026-12-26: to expand one particular chart or table. `docs/chart-expand-research.md`: a chart on the
  page has the width and lacks the height.
- **PRG-card-address** (holds) The open card is in the address (`?card=load`), so a link opens it and Back closes it; a
  name that is no card, or of a card that is not on the page, opens nothing.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const ACardOpensFromTheAddress"
- **PRG-card-every** (holds) Every card under **Подробно** opens large; the tiles do not, as each leads to its card. The
  chances and the good hours, which are a few sentences, open at a reading width in larger letters.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const EveryCardOpensLarge"
  Why: the owner, 2026-12-26: "better to have an expandable icon on more panels".

## On a phone

- **PRG-forecast-phone** (holds) Where the forecast table has less than 560 px, it shows Курс, По плану and Прогноз
  without a sideways scroll, and each course's pace and what is left stand, named, on a second line of its rows.
  Pin: `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.stories.tsx` "export const PhoneKeepsPlanAndForecast"
  Why: the review of 15 Dec: at 375 px the table scrolled sideways and **Прогноз**, the column it is for, was off screen.
