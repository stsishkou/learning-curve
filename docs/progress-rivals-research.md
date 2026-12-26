# What rivals' progress screens have that Progress lacks

Researched 2026-12-26 at `706437ea`. The question: which things would an ordinary user expect on a progress or
statistics screen, see in several rivals, and be surprised to find missing on our Progress page (`/dashboard`,
`modules/dashboard`)? Ranked for one person studying about 12 h a week, for certificates, over several courses.

Legend: **(d)** = read on the linked first-party page; **(s)** = only a search result's text of it; **(m)** = a first-party
marketing or store page, not a help page; blank in the table = not checked, not "no". Our side was read in the code at the
commit above; line numbers are of that commit.

**Built 26 Dec 2026:** rows 1 to 4 of the table, as one card, **Сколько часов ушло** (`docs/specs/progress.md`, PRG-spent to
PRG-log-file). The period is that card's alone, not the page's. Row 6 followed the same day, from
that card and the table of weeks (PRG-sessions-behind).

**Changed 26 Dec 2026:** row 5 is not a filter for the whole page any more. A course's row opens that course in a dialog
(PRG-course-alone, planned for about mid-January 2027); the reasons are in `.claude/skills/progress-page/SKILL.md`, Open 1.

## 1. The answer in short

Progress today answers "am I on track, and by when" very well (`Answer.tsx`, forecast, odds, burn-up, streak, week
outcomes) and is fixed to the whole plan: no period, no course filter, no total of the hours actually logged, no
comparison, no list of sessions behind a number, and no way out to a file. Six gaps, in order of use to this learner.
A feature seen in one rival only is not here.

| #   | Feature                                                                       | Rivals (verified) | Size | Data exists?                                      |
| --- | ----------------------------------------------------------------------------- | ----------------- | ---- | ------------------------------------------------- |
| 1   | A **Download study log (CSV)** link on Progress                               | 3 of 9 (+PDF: 1)  | S    | Yes, the file is already served                   |
| 2   | A **period** for the totals: this week, 4 weeks, month, year, all             | 8 of 9            | M    | Yes, per week and per day                         |
| 3   | A **comparison with the period before**, as a difference in hours             | 4 of 9            | S–M  | Yes, once 2 exists                                |
| 4   | **Hours really logged**: a total, and per course                              | 5 of 9            | S    | Yes, `actual` on done sessions                    |
| 5   | **Show one course** across the whole page                                     | 6 of 9            | M    | Partly: the planner's hidden calendars already do |
| 6   | **A number opens the sessions behind it** (a week, a course, a day)           | 3 of 9            | M    | Yes, `sessionLog`                                 |

The numbers rank by how many rivals have it against what it costs. **Build order for this learner:** 4, then 2 with 3,
then 1, then 5 and 6. The hours really spent on a course, and a month's total, are questions a learner asks each month; a
file for a spreadsheet is asked for rarely, though it costs almost nothing.

A second, search-only look at apps closer to studying backs 2, 3 and 6 (all **(s)**, the pages were not opened): Apple
Fitness sets the last 90 days against the last 365, and a press on a date opens that day
(<https://support.apple.com/en-lamr/guide/iphone/iph4c34a8a95/16.0/ios>); Khan Academy's activity log is filtered by a
date range (<https://support.khanacademy.org/hc/en-us/articles/360031052391>); Focus To-Do shows the time of each project
and a chart by day, week and month (<https://apps.apple.com/app/id1258530160>); Focused Work reviews the past week, month
and year and exports sessions as CSV (<https://apps.apple.com/sl/app/id1523968394>).

### 1.1 A CSV link on Progress (S)

- **What:** one button, "Download the log", that saves every session with its planned and logged minutes and its status.
- **Rivals:** Toggl Track (reports export PDF, CSV, XLS (m)), Clockify (detailed report export; PDF on Free, CSV on Basic
  (d)), RescueTime (Export to CSV on a report (s)); Anki saves a PDF of its statistics (d).
- **Now:** `GET /api/plan-log.csv` exists (`apps/web/src/routes/api/plan-log[.]csv.ts:13`, `sessionLog` and
  `sessionLogCsv` in `packages/plan-domain/src/insights/session-log.ts:29,61`, built as A12 in `docs/api-research.md:28`).
  **No screen links to it**: a grep of `modules/` and `apps/web/src` finds the address only in the route and the generated
  route tree. Calendars export as ICS (`modules/calendar-export`) and the plan as a backup (`BackupPanel.tsx`), neither as
  a table.
- **A person can't:** get their study history into a spreadsheet without knowing the address.
- **Size S:** a link, one string in three languages, a story. The server side is done and tested
  (`session-log.test.ts`). Where it goes (Progress, or Settings next to the backup) is the only choice.
- **Rulings:** none. A file leaves the app on a press, which fits "your data in your files"
  (`docs/competitive-landscape-research.md` §6).

### 1.2 A period for the totals (M)

- **What:** a switch for the hours, sessions and course shares: this week, last 4 weeks, this month, this year, all of it.
- **Rivals:** Anki (History: 12 months, deck life, all; today apart (d)); Akiflow (date picker or a suggested range, at most
  one year (d)); RescueTime (Daily, Weekly, Monthly, Yearly (d)); Strava (1W, 1M, 3M, 6M, YTD, 1Y (d)); Toggl Track
  ("Pick a date range" (d, marketing)); Clockify ("change time range" (d)); Todoist (fixed: last 7 days and 4 weeks (d));
  TickTick (day, week, overview (d, 2020 blog)). Forest lists week, month and year (s, store page).
- **Now:** nothing picks a range. `planStats` returns every week from the first session to the last
  (`packages/plan-domain/src/insights/stats.ts:27`), and every chart and the table of weeks draw all of them
  (`WeeklyLoad.tsx:77`, `WeekTable.tsx`). The tiles are plan-wide (`StatTiles.tsx:94-102`: done of planned, 100%). Only the
  answer at the top is about one week. So "how much did I study in November?" has no answer except adding rows of the
  weeks table by hand.
- **A person can't:** ask for a month or a year, or see a total for the last four weeks.
- **Size M:** the calculation is a sum over `stats.weeks` (by day for a month's edges, `studyStreak(...).days` already
  has days). The cost is the design: one control for the whole page, its place under "answer first, details folded"
  (PRG-answer, PRG-detail), a URL param next to `?card=` (`search.ts`), and what the forecast cards do (they stay on
  the plan, not the period; say so).
- **Rulings:** PRG-answer: the page opens on one statement about this week, so the period applies under **Подробно**
  only.

### 1.3 Comparison with the period before (S–M, after 1.2)

- **What:** under a total, "+2 h on the 4 weeks before", in words and hours.
- **Rivals:** Akiflow (tasks completed and time spent, each with "percentage growth from the previous period" (d));
  RescueTime (the time panel "notes how this compares to the period before" (d)); TickTick (Pomo counts and focused hours
  "from one day to the next, and from one week to the next" (d, 2020 blog)); Strava ("Compare Date Range" (d)). Toggl's
  custom reports have "totals, each compared with the previous period" (m, paid).
- **Now:** none. The weeks sit side by side in charts and the table; no card says this week against last. Last week's
  result line exists on Today (`docs/specs/session-loop.md` LOOP-results-week) and the review dialog.
- **A person can't:** see on Progress whether this month was lighter or heavier than the one before.
- **Size S–M:** a subtraction once a period exists; without a period it is "this week against last", S, in the tiles.
- **Rulings:** **no shaming and quiet mode.** PRG-quiet bans ▲ ▼, red text and lateness words, so the difference is a
  signed number of hours in neutral ink, and quiet mode shows hours without a sign's colour. A drop is not "worse":
  the weekly capacity (`weekBudget`) already says why a week is lower (WF-reasons), so say it beside the number.

### 1.4 Hours really logged (S)

- **What:** a tile and a column: hours worked as logged (stopwatch or typed), in total and per course.
- **Rivals:** Toggl Track, Clockify, RescueTime, Sunsama ("each objective with the time spent on it" (d)), TickTick (focused
  hours (d)). Akiflow is the counter-case: its Stats count the **assigned duration of completed tasks**, and exclude
  Focus Timer sessions (d), which is what our tiles do too.
- **Now:** every Progress total is the planned length of done sessions (`stats.ts:57-66` sums `end - start`;
  `StatTiles.tsx:102` "Hours"). Real time shows only per week (`spent` in `WeekOutcomes.tsx:35,241,263`), as a ratio
  (`RatioStrip`, `BiasTrend`, `ModuleOverruns`), and on a finished course's card (`finishes.ts:24`). There is no "I have
  logged 180 h on ADK" anywhere on Progress.
- **A person can't:** read what a course has really cost so far, which is what a certificate's "estimated 40 h" is
  checked against.
- **Size S:** `accuracyReport` (`accuracy-report.ts:108`) already counts logged and unlogged sessions per course; a sum of
  `actual` is next to it. Show "logged on N of M done sessions" so a partial log is not read as the whole.
- **Rulings:** `docs/estimate-accuracy-research.md` §8 placed the ratio views; this is a total, not a ratio, and no
  score. MIN_LOGGED rules do not apply to a plain sum.

### 1.5 Show one course across the page (M)

- **What:** pick a course and every card, total and chart is that course alone.
- **Rivals:** Anki (deck box and a Collection tick (d)); Strava (a sport (d)); Toggl Track ("filter by client, project,
  task" (d, marketing)); Clockify ("filter data" (d)); Akiflow (Task Distribution by Projects, Tags, Sources (d));
  TickTick (shares by Lists and Tags (d, 2020 blog)).
- **Now:** the page has one switch, **by course / by label** for two cards (`DashboardPage.tsx:125-127`,
  `use-by-label.ts`); each card already breaks down by course. A course filter does exist on the **planner**
  (`modules/planner/src/features/filter-calendars`) and Progress obeys it: `shownPlan(wholePlan)`
  (`DashboardPage.tsx:118`) leaves hidden calendars out of the charts. That is **exists on the planner, not reachable from
  Progress**, and not a per-course view: it hides the others from the planner too.
- **A person can't:** look at "ADK only" from Progress without changing what the calendar shows.
- **Size M:** the plan is already filtered by `shownPlan`, so a Progress-only filter is a second set fed to the same
  call; the work is the control, remembering it per device (as `useDetail` does) and the answer card still naming the
  target course. A smaller step: a link from each course row to this view.
- **Rulings:** one app bar (page-only controls live in the page): the control goes in the page heading beside
  **By course**. PRG-quiet applies as it does to every card.

### 1.6 A number opens the sessions behind it (M)

- **What:** a week's bar, a course's row, a day's cell opens the list of its sessions, with real minutes and status.
- **Rivals:** Clockify (a Summary group opens the Detailed report with the filter applied (d)); Strava (a circle of the
  Training Log shows "key performance stats for that day" (d)); RescueTime ("drill into your day's patterns", hover for
  detail (d)).
- **Now:** only four things leave the page: a week with a review (`WeekOutcomes.tsx:62`, `onReview`), Reschedule on an
  over-budget week (`WeeklyLoad.tsx:242`), a knowledge-map topic opens its session (`DashboardPage.tsx:159`), and
  Catch up. The streak's day cells carry a text label only (`StudyStreak.tsx:35-40`, no `onClick`); the load bars, course
  rows, burn-up, ratio dots and module rows have none. The table under a card ("TableUnder") gives the numbers, not the
  sessions.
- **A person can't:** go from "this week is 3 h under" to the three sessions that were missed.
- **Size M:** `sessionLog` returns the rows; the list is one dialog (the card dialog exists, `CardDialog.tsx`), and
  `onOpenSession` already takes the planner there. Start with the day cells and the weeks table rows.
- **Rulings:** answer first, details folded: the list sits behind a press, never on the page. Status words stay plain
  ("not marked"), no red in quiet mode.

## 2. Feature × rival table

Cells are what the page above verified. `✓` = has it; `✓m` = on a marketing or store page only; `✓s` = search text only;
blank = not checked. A blank is **not** "no".

| Feature                       | Toggl | Clockify | RescueTime | Akiflow | Anki | Strava | Todoist | TickTick | Forest |
| ----------------------------- | ----- | -------- | ---------- | ------- | ---- | ------ | ------- | -------- | ------ |
| Period choice                 | ✓m    | ✓        | ✓          | ✓       | ✓    | ✓      | fixed   | ✓        | ✓s     |
| Previous-period comparison    | ✓m    |          | ✓          | ✓       |      | ✓      |         | ✓        |        |
| Filter by project/deck/sport  | ✓m    | ✓        |            | ✓       | ✓    | ✓      |         | ✓        |        |
| Drill to the entries          |       | ✓        | ✓          |         |      | ✓      |         |          |        |
| Export a file                 | ✓m    | ✓        | ✓s         |         | PDF  |        |         |          |        |
| Share by link                 | ✓m    | ✓        |            |         |      |        |         |          |        |
| Logged (real) time totals     | ✓     | ✓        | ✓          | no¹     |      |        |         | ✓        | ✓s     |
| Day, week goal with progress  |       |          | ✓          |         |      |        | ✓       |          |        |
| Activity calendar             |       |          |            |         | ✓    | ✓      |         | ✓m²      | ✓s³    |
| Streak shown                  |       |          |            |         |      |        | ✓       |          |        |

¹ Akiflow: "Stats only take into account completed tasks", time from the assigned duration, focus sessions excluded (d).
² TickTick: a heatmap of task density in the calendar's year view (v8.0 release note (s)), not a statistic of study.
³ Forest: "weekly, monthly and even yearly" views of the forest (s, store page).

Sources for each cell are in §5.

## 3. What we already have that people might think is missing

| Looks missing                       | Where it is                                                                                                                                 | Reachable from Progress?                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A day-by-day activity grid          | The streak card: a cell per day of the plan, a column per week (`StudyStreak.tsx:110-114`). The planner's Year view shades days by hours (`YearGrid.tsx:42`) | The streak yes (past and planned days only); the year grid no        |
| Goals and progress to them          | Weekly budget and its bar, a course's deadline and odds (`FinishOdds`), the week streak bar (REW-week-bar, WF-bar-own), goal ladder in the planner (`GoalLadder`) | Budget, deadline and streak yes; goal ladder no                      |
| Today's summary                     | **Today** page: the day card, close strip (`dayClose`), `DayCard.tsx`                                                                        | No. Progress opens on the week, not the day (PRG-answer)             |
| A session log (a list)              | Planner **Agenda** view (`AgendaList`, `PlannerPage.tsx:1689`), `/api/plan-log.csv` (§1.1)                                                  | No link                                                              |
| A course's own progress page        | Planner **Courses** tab (`CourseProgress.tsx`), the course card on the Timeline, the logbook of finished courses (`CourseLife.tsx:76`)    | No link from a course row on Progress                                |
| A finished course's summary         | Finish card with real hours (`finishes.ts:24`, REW-finish-card)                                                                             | Shown where the course ends, not on Progress                         |
| Weekly review                       | Week review dialog and draft (WKR-*); Progress's **Weeks** card opens it (`WeekOutcomes.tsx:62`)                                            | Yes                                                                  |
| Estimate accuracy per course        | Ratio strip, bias trend, module overruns (Темп и сроки); `accuracyReport` for a chat or tool (`plan-accuracy`)                              | Yes                                                                  |
| Weekly time by course               | Weekly load by course and its table (PRG-load-table)                                                                                        | Yes                                                                  |
| When you study                      | Good hours and Study hours cards                                                                                                            | Yes                                                                  |
| Expand a chart                      | PRG-card-large, PRG-card-every                                                                                                              | Yes                                                                  |

## 4. Considered and rejected

| Idea                                     | Verdict   | Why                                                                                                                                                                                                                     |
| ---------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A **daily** streak or daily goal         | Rejected  | Ruled out: `docs/product-gaps-research.md` §5 ("a daily streak, leagues, gems": the weekly one with a spare week is built). Todoist and RescueTime have daily goals; reopen only for a person who asks.                  |
| Leagues, friends, a shared board         | Rejected  | One person; `docs/competitive-landscape-research.md`; accountability is `product-gaps-research.md` row 8, not Progress.                                                                                                 |
| A score of productivity or knowledge     | Rejected  | RescueTime's productivity pulse and Karma are scores. Owner ruling: no score of knowledge; PRG-quiet; REW-no-shame.                                                                                                      |
| Compare with other people                | Rejected  | Same rulings, and no population to compare with.                                                                                                                                                                        |
| Share a report by link (Toggl, Clockify) | Rejected for now | Those serve a team or a client. The calendar share (`docs/specs/share.md`) is the owner's outward channel. Reopen if a mentor or exam coach asks for a read-only page.                                          |
| A PDF of the page (Anki)                 | Low       | The browser prints it; a CSV (§1.1) is the useful export. Not worth a feature.                                                                                                                                          |
| A year-in-review (Duolingo)              | Rejected  | Duolingo and Reclaim have one, from search text only; it is a once-a-year screen, and a year's period (§1.2) answers it.                                                                                                                                                     |
| Another heatmap on Progress              | Rejected  | The streak card is already one, the planner's Year view another. A third adds no answer.                                                                                                                                 |
| Time-of-day charts, app usage (RescueTime) | Rejected | We have good hours and study hours; app usage is not tracked here.                                                                                                                                                      |
| Estimated vs actual in a project (Toggl) | Have it   | Module overruns and the ratio strip (`docs/estimate-accuracy-research.md`).                                                                                                                                              |

## 5. Sources, and what could not be verified

Read as first-party help pages (d):

- Anki manual, Statistics: <https://docs.ankiweb.net/stats.html> ("History ... last 12 months", deck box and Collection tick,
  "Save PDF").
- Clockify, Summary report: <https://clockify.me/help/reports/summary-report> (range, filter, group, share, a group opens the
  Detailed report); Detailed report: <https://clockify.me/help/reports/detailed-report> (PDF on Free, CSV and Excel on
  Basic or higher).
- RescueTime, Dashboard: <https://help.rescuetime.com/article/30-dashboard> (Daily, Weekly, Monthly, Yearly; "compares to the
  period before"; "drill into your day's patterns"); Goals report: <https://help.rescuetime.com/article/462-the-goals-report>.
- Akiflow, Stats: <https://akiflow.featurebase.app/en/help/articles/9117511-stats> (date range up to 1 year; growth against
  the previous period; filters; counts completed tasks only).
- Strava, Progress Summary chart: <https://support.strava.com/hc/en-us/articles/28437860016141-Progress-Summary-Chart> (1W to
  1Y, Compare Date Range, sport filter); Training Log: <https://support.strava.com/hc/en-us/articles/206535704-Training-Log>.
- Todoist, Productivity view: <https://todoist.com/help/articles/360000410829> (daily 5 and weekly 25 goals, last 7 days,
  4 weeks, streaks, Karma).
- Sunsama, Weekly review: <https://help.sunsama.com/docs/weekly-review> (time spent per objective, daily chart, by channel).
- TickTick blog, 2020: <https://blog.ticktick.com/2020/05/06/brand-new-focus-experience-ticktick/> (day to day and week to
  week comparison; time by Lists and Tags). A blog, not a help page, and 2020.

Marketing or store pages (m): Toggl Track reporting <https://toggl.com/track/reporting/> (date range, filter by client, project,
task; PDF, CSV, XLS; share by email or link) and <https://toggl.com/product/custom-reports> ("each compared with the previous
period"); Forest on the App Store <https://apps.apple.com/app/id866450515>.

Search text only (s): RescueTime's CSV export; Toggl's export rules by plan; TickTick's v8.0 yearly heatmap
(<https://help.ticktick.com/articles/7082552170989486080>); Duolingo's year in review.

**Could not verify.** Toggl's help centre returned 404 for the report articles I tried, so its export, comparison and
filter cells rest on its marketing pages; TickTick's help centre has no Focus Statistics article I could reach, so its
cells rest on a 2020 blog; Forest has no reachable help page; Todoist's weekly view could not be shown to filter by project;
Sunsama's planned-vs-actual is not on its help page (a roadmap request asks for it). Duolingo, Coursera,
Session, Reclaim, Motion, MyStudyLife and Streaks were not read in this pass; Khan Academy, Focus To-Do and Apple Fitness
only as search text (§1); for the rest earlier docs (`competitive-landscape-research.md` C12) are the only coverage. Paid-plan limits
(Toggl, Clockify, RescueTime) change; check before quoting a price tier. "Rivals (verified)" counts in §1 are of the nine
columns above, which are not a random sample: they are products with a statistics screen and a reachable page.

One gap between docs and code: `docs/api-research.md:28` lists `plan-log.csv` as shipped, but no screen reaches it.
