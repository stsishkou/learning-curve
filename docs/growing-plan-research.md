# Growing plan research: lifecycle, flow, progress, review and course identity

Researched 2026-12-04 at `ee0c57b`; brought up to date with the fixes through `4696d68`. This answers the problems in `docs/usability-review.md` §1 and §4: a plan that gains a
course a month, runs two or three at once and finishes most of them. Every claim from outside this repository carries a
link. Sources I could reach only through a search-engine excerpt or a secondary page are marked **(excerpt)** or
**(secondary)** and listed in §7. Paths are relative to the repository root.

## 1. Short answer

1. **Treat the plan as a pipeline, not a project.** Give a course five states: **Queued** (in the intake queue, no
   dates), **Planned**, **Active**, **Done**, plus **Paused** and **Dropped**. Done and Dropped courses leave the chips,
   the lanes and the per-course tables. They stay in totals, in search and in a **Пройдено** logbook. Every tool checked
   does some version of this: Linear's five status categories, OmniFocus's On Hold and Dropped, the Things Logbook,
   GitHub's archive and Todoist's archive.
2. **Stop leading with "% of everything".** A growing denominator turns a new course into a visible setback, and
   setbacks weigh two to three times more than progress ([Amabile & Kramer][amabile]). Effort tracks the *share of
   distance left* to a goal ([Kivetz et al. 2006][kivetz]). Lead with bounded goals and flow instead: hours this week
   against 12 h, a ring for each active course, courses finished, courses active at once, and weeks per course.
3. **Use one lateness vocabulary, taken from earned value management.** Keep three gaps, each counted in days with one
   sign convention: **you vs the plan** (schedule variance in time, [Lipke 2003][lipke]), **the plan vs the target**,
   and **the forecast vs the target**. Show one pace: hours spent ÷ hours earned, which is 1/CPI ([GAO-09-3SP][gao09]).
   Six disagreeing numbers become three, and each names what it is measured against.
4. **Three different courses an hour each per day has weak support in the research.** Interleaving helps a learner tell
   apart *similar* categories inside one subject (g = 0.42 overall, but −0.39 for words; [Brunmair & Richter
   2019][brunmair]). What helps across courses is spacing. At a fixed 12 h a week, Little's Law says fewer courses at
   once means each finishes sooner ([Vacanti][vacanti-ll]). The recommendation was two active courses, one course per
   study day. **The owner chose** a day of 1 to 3 courses, as a setting, on 4 Dec (§6).
5. **Bring finished courses back on a longer clock.** Today's module reviews (1, 3 and 7 days, offered for 14 days) suit
   recall over weeks. For recall a year later, the best single review gap measured was about 21–23 days ([Cepeda et al.
   2008][cepeda08]). Add course-level reviews about 3 weeks and about 3 months after a finish, and make them retrieval
   practice, which rates "high utility" ([Dunlosky][dunlosky]).
6. **Tell courses apart by showing fewer at once.** Reliable colour identification stops at about ten codes ([Ware,
   G4.15][ware]). With the lifecycle in place, five to eight courses are on screen at a time. Pick their colours far
   apart, show the course's `short` as a small text tag where blocks are ambiguous, and grey out done courses. Titles stay
   as the module alone.
7. **Give the past, the present and the future each a place.** The Timeline should open on a window around today, with
   done courses folded into one row and the queue as an undated "Later" column ([Now/Next/Later][prodpad]; focus+context,
   [Shneiderman][shneiderman]). Hold reviews at landmarks: a course finished, a new month, the year's end ([fresh start,
   Dai et al.][dai]). The Map panel no longer breaks: it scrolls since `49dee4e`. A rolling window with the far
   weeks folded into months would be better still, at size S.

## 2. Summary

Rows Q1–Q6 are the research questions (§3). Rows I1–I5 are the insights of `usability-review.md` §1 (§4). C-numbers
point to the concepts in §5.

| Row | Insight or question | Recommended answer | Why (one line) | How (surface, size) |
|---|---|---|---|---|
| Q1 | Course lifecycle at scale | States Queued → Planned → Active → Done, plus Paused and Dropped. Done leaves the present and stays in a logbook and in totals. | Every tool checked hides done and abandoned items from the active views but keeps them and lets them be restored. | `PlanCalendar.status` and a `calendar.status` change. Chips, lanes and Progress filter by state. Queue in New course. **L** (C1) |
| Q2 | Flow metrics, EVM, one vocabulary | Three gaps in days (you vs plan, plan vs target, forecast vs target) and one pace (spent ÷ earned). Flow tiles: hours a week, active courses, finishes, weeks per course. | EVM's SV, SPI and CPI. Schedule variance in hours fades to zero at the end (GAO), so use time (Lipke). The Kanban Guide's four flow measures. | One `scheduleStatus()` in plan-domain, read by Runway, lanes, PaceForecast, StatTiles and Catch-up. **M** (C4, C3) |
| Q3 | Progress psychology | The hero shows bounded goals: this week's hours vs budget, rings for the active courses, courses finished. Whole-plan % moves to detail. | Goal gradient: effort follows the share of distance left. A bigger denominator reads as a setback. | Replace `StatTiles` and reorder `DashboardPage`. **M** (C3) |
| Q4 | Past, present, future | A default "now" window on the Timeline (2 weeks back, about 3 months ahead), done lanes folded, the queue as "Later". Reviews at landmarks: course finished, month, year. | Overview first, then detail; the degree of interest falls with distance from focus. Now/Next/Later horizons carry falling certainty. The fresh-start effect. | `use-zoom.ts`, `lanesRange`, `LaneGroupHeader`; the week review grows into month and course reviews. **M** (C2, C5) |
| Q5 | Parallel courses, reviews of finished courses | Two active courses, one course per study day on alternating days, each course on 2–3 days a week. Course-level retrieval reviews about 3 weeks and about 3 months after a finish. | Interleaving gains need similar categories. Spacing helps. Lower WIP means shorter weeks per course (Little). Switching leaves attention residue. | A plan setting plus a re-balance constraint; course gaps in `reviews.ts`. **S** reviews, **M** setting, **L** several-course re-balance (C6, C7) |
| Q6 | Telling 12+ courses apart | Colour only the visible set (five to eight courses), with colours picked far apart. Show `short` as a tag where ambiguous. Done courses grey. `short` becomes required. | Reliable colour coding stops near ten codes (Ware). Google offers 11 event colours today and is moving to 24 plus custom. | A `CourseTag` in lanes, chips, Today and legends; `palette.ts`; New course suggests a short name. **S–M** (C8) |
| I1 | A project model on a pipeline | Model and measure a pipeline: a queue, a limit on courses at once, finishes. | Lifecycle patterns (Q1) and Little's Law (Q2). | C1, C3, C7 together. **L** |
| I2 | Courses blur at 12 | As Q6. | As Q6. | C8. **S–M** |
| I3 | Six answers to "am I late?" | As Q2. Catch-up names the plan gap and offers re-balance to the deadline instead of "менять нечего". | One computation per number removes the 3-day vs 4-day mismatch. | `CatchUpDialog` and `planOutlook` read `scheduleStatus()`. **M** (C4) |
| I4 | The Map broke past ~36 weeks (fixed by scrolling, `49dee4e`) | Next: a rolling window of 16 weeks with a minimum cell size, and the rest of the plan as one cell per month. | Focus+context: the scroll keeps the detail but hides the overview. | `PlanMap.tsx`. **S** (C13) |
| I5 | Keep what works | Make the re-balance preview the template: outcome first, then priced alternatives, for Catch-up, New course and the WIP choice. Make the List row the template for Today. Put the hours-per-week strip on Progress. | The strongest parts already say what to do next, which most self-tracking tools fail to do (Li et al. 2010). | `CatchUpDialog`, `NewCourseDialog`, `NowNext`, `TimelineLoad` reused on Progress. **S–M** |

## 3. The six questions

### 3.1 Course lifecycle at scale

**What the tools do.**

- **Linear** projects carry a status in one of five categories: Backlog, Planned, Started, Completed and Canceled.
  Linear's own workspace files "paused projects" as a *Paused* status under Planned, and keeps a *Maintenance* status
  "to capture evergreen projects" ([changelog 2024-03-19][linear-status]). Admins "can customize the names,
  descriptions, and colors" of statuses ([docs][linear-status-doc]). The changelog describes custom statuses as sitting
  under the five categories.
  - Health is a separate field: "On track, At risk, or Off track" ([updates][linear-updates]).
  - Update reminders go only to projects "with statuses in the _In Progress_ category". A project gets "Update Missing"
    when its last update was On Track and it is overdue by one reminder cycle plus three days. A completed project
    shows "No Update expected".
- **Linear cycles** roll unfinished work forward on their own: "Open issues generally roll over automatically". A
  team's capacity "is calculated from the velocity of the previous three completed cycles" ([cycles][linear-cycles]).
- **GitHub Projects** archiving keeps "the context about the item in the project" but removes it "from the project
  views". Archived items can be restored ([archive][gh-archive]).
  - Workflows can auto-archive by `is`, `reason` and `updated` ([auto-archive][gh-autoarchive]).
  - A project holds 50,000 items, "across both active views and the archive page".
- **Things 3** ([lists][things]):
  - **Someday** is for items with "no plan for it yet", with the advice "Review this list every couple of months".
  - **Logbook** is where "all your completed or cancelled to-dos and projects end up". "Every logged item stays in the
    Logbook indefinitely."
- **OmniFocus** has four project statuses: Active, On Hold, Completed and Dropped ([perspectives][omnifocus]).
  - On Hold projects drop out of the sidebar when the view shows only available items. A Dropped project "will be hidden
    from the Projects list, along with its actions".
  - Separate perspectives find completed and changed items.
  - Each project has a **Review every** interval and a **Next review date**. **Mark Reviewed** moves the date on.
  - The review asks: "If you're not currently working on it, should it be put On Hold, or does it need to be Dropped?"
- **Todoist** archiving "removes it from your projects list, and you can view or restore it at any time". Unarchiving
  restores "all of its data" ([projects][todoist]). Active projects are capped by plan (5, 300 or 500), with the advice
  "To make room, archive or delete old projects".
- **Udemy** moves an archived course "from All Courses to the Archived page" without blocking access, and it can be
  unarchived ([help, excerpt][udemy]).
- **Coursera, edX, Notion and Jira:** no primary page found or checked (§7).

**Patterns.**

1. **A short, fixed set of state categories.** Linear has five and OmniFocus four. Names may vary, categories don't.
2. **Done is out of the present, never deleted.** The Logbook, the archive page and the Completed perspective keep
   history searchable and restorable.
3. **Undecided items live in their own list,** reviewed on a slow cadence (Someday, Backlog).
4. **Paused and abandoned are states, not deletions.** Linear has Paused and Canceled; OmniFocus has On Hold and Dropped.
5. **A review clock attaches to active items only.** OmniFocus sets review intervals per project; Linear reminds only In
   Progress projects.

**In learning-curve today:** a course is a `PlanCalendar` (`packages/plan-domain/src/core/types.ts`). Its fields are
`id`, `name`, `short?`, `color`, `isNew`, `note?`, `custom?`, `hidden?` and `labels?`. It has no status. `hidden`
removes a course from every view and also from the stats (`usability-review.md` §4.1).

#### Conclusion

**What.** Model the lifecycle explicitly. Ranked options:

1. **Recommended: a stored status with derived defaults.**
   - **Planned → Active → Done** are derived from the sessions: Active from the first session done, Done when every
     session is done.
   - **Queued, Paused and Dropped** are the owner's choices and are stored.
   - The owner can still override Done, for example when the exam is the last step.
   - Done and Dropped leave the chips, lanes, forecast table, legends and the Курсы tab. They stay in totals, history,
     search and a **Пройдено** logbook.
2. **Derived states only, nothing stored.** This is cheaper, but it has no queue, no pause and no drop, so it fixes the
   clutter and not the intake.
3. **A "done" label on the calendar.** This works with the label filter today, but it changes no stats and no lanes.

**Why.** Every tool checked separates the present from the finished and the undecided, and keeps both restorable
(Things, OmniFocus, GitHub, Todoist, Udemy). Without states, every surface grows linearly with the courses ever taken
(`usability-review.md` §4.1).

**How.**

- **Domain.**
  - Add `status?: 'queued' | 'paused' | 'dropped' | 'done'` to `PlanCalendar` (`core/types.ts`), plus a derived
    `courseState()` in `core/progress.ts`.
  - Add a `calendar.status` change in `core/changes.ts`. Change `protocol/update.ts`, `schema.ts` and `guide.ts`
    together and run `pnpm run test`.
- **Queue.** New course (`features/manage-calendars/ui/NewCourseDialog.tsx`) gets **В очередь**. It saves the parsed
  modules, URL and target month without placing sessions: `course.add` with no events, status `queued`. A queued
  course is placed later by New course's placer or by re-balance.
- **Surfaces.**
  - `CalendarFilter.tsx` shows Active and Planned, with the rest behind **Ещё…**.
  - `TimelineChart.tsx` groups lanes by state through the existing `LaneGroupHeader.tsx`.
  - `PaceForecast.tsx` and `CourseProgress.tsx` list active courses only.
  - `CalendarsDialog.tsx` gets a state column.
  - A **Пройдено** section lists done courses: dates, hours, pace and a certificate link.
- **Size:** M for the states, M for the queue, L in total.
- **Owner decision:** *When a course is done, should it leave the chips, the lanes and the per-course tables, and live
  only in Пройдено and the totals?* Recommended: yes.

### 3.2 Flow metrics instead of "% of an ever-growing total"

**Flow vocabulary.**

- **The Kanban Guide (v2025.5, 1 May 2025)** defines four measures ([Kanban Guide][kanban-guide]):
  - **WIP**: "The number of work items started but not finished."
  - **Throughput**: "The number of work items finished per unit of time."
  - **Work Item Age**: "The elapsed time between when a work item started and the current date."
  - **Cycle Time**: "The elapsed time between when a work item started and when a work item finished."
  - It also requires that members "explicitly control the number of work items in a workflow". Its example of a service
    level expectation is "85% of work items will be finished in eight days or less".
  - The same four definitions appear in Vacanti's Pocket Guide chapter ([ProKanban][vacanti-pocket]).
- **Little's Law, L = λW** ([Little 1961][little61]): the average number in the system equals the arrival rate times
  the average time in the system. Fifty years on, Little stressed that the exactness is after the fact: "we are in the
  measurement business, not the forecasting business" ([Little 2011, p. 538][little11]).
- **Vacanti** states it in flow terms ([2018][vacanti-ll]):
  - The law: "Average Cycle Time = Average Work In Progress / Average Throughput".
  - The practical rule: "if Cycle Times are too long then the first thing you should consider is lowering WIP".
  - Caveats: the law is "not meant to be used to make deterministic predictions". Forecasts should use "Monte Carlo
    simulation on our historical data". It also does not require equal-sized items.
- **Personal Kanban** has exactly two rules: "Visualize your work" and "Limit your work-in-progress". It names no number
  ([Personal Kanban 101][pk]).
- **Evidence-Based Scheduling** divides estimate by actual to get a velocity. It then runs "100 possible scenarios for
  the future" and reports "a confidence distribution curve" ([Spolsky 2007][ebs]). The app already does this:
  `finishRange` in `insights/forecast.ts` runs 1000 seeded runs over logged per-session ratios and returns p50 and p90.

**Earned value management.**

- **NASA's EVM tutorial** ([NASA][nasa-evm]): "Earned Value – Planned Costs = Schedule Variance (SV)" and "Earned Value –
  Actual Costs = Cost Variance (CV)". Its worked example: $100k planned by now, $60k earned and $110k spent, so SV is
  −$40k and the task is "in an overrun condition by $50k".
- **GAO-09-3SP**, the Cost Estimating and Assessment Guide ([GAO][gao09]):
  - Indexes: "SPI = BCWP/BCWS" and "CPI = BCWP/ACWP". "an SPI less than 1 indicates that work is not being completed as
    planned"; "a CPI less than 1 is unfavorable".
  - Its key caveat: "SPI loses its predictive value as a program progresses and eventually returns to 1.0 when the
    program is complete", and "a negative schedule variance eventually disappears when the full scope of work is
    ultimately completed".
  - EAC: "EAC = ACWP (cumulative) + (BAC − BCWP (cumulative)) / efficiency index".
  - From studies of 700 contracts: "performance trends indicate final outcome once they are about 15% to 20% complete".
- **Earned Schedule** fixes the time problem ([Lipke 2003, "Schedule is Different"][lipke]). ES is the time at which
  the plan expected today's earned value. Then SV(t) = ES − AT and SPI(t) = ES / AT, where AT is the actual time
  elapsed.

**The mapping onto this app.** `planStats` in `insights/stats.ts` already computes the first two rows.

| EVM term | In learning-curve | Code today |
|---|---|---|
| PV, planned value (BCWS) | Planned hours of sessions that end by now | `stats.plannedByNow` |
| EV, earned value (BCWP) | Planned (estimated) hours of sessions marked done | `stats.done` |
| AC, actual cost (ACWP) | Logged real hours of done sessions | `accuracyOf` in `core/accuracy.ts` |
| BAC, budget at completion | Planned hours of the whole course | sum of a course's sessions |
| SV = EV − PV (hours) | **▲ +1,5 ч впереди плана** | `StatTiles.tsx`, `lead` |
| SV(t) = ES − AT (days) | Not shown. **▼ на 4 дн. позже плана** is a forecast-vs-plan date, not this | — |
| CPI = EV / AC | The inverse of the pace ×1,04 (spent ÷ planned, hours-weighted) | `accuracy.pace` |
| EAC = AC + (BAC − EV) / CPI | The forecast pours the open hours × pace into the free weekly room | `paceForecast` |
| Target | The deadline (a milestone event), else the plan's own finish | `deadlineOf` in `core/deadlines.ts` |

**The six "am I late?" numbers today**, located in code:

| UI text | Compares | Code |
|---|---|---|
| **5 занятий после дедлайна** | Plan vs deadline, in sessions | `Runway.tsx`, inline |
| **опоздание 4 д** | Plan's last session vs deadline, minus 1 | `laneSpare()` in `insights/lanes.ts` |
| **▼ на 4 дн. позже плана** | Forecast finish vs plan finish | `Slip` in `PaceForecast.tsx` |
| **прогноз позже на 7 дн.** | Forecast finish vs deadline | `PaceForecast.tsx`, about line 83 |
| **До дедлайна: позже на 3 дн.** | Plan vs the *nearest* deadline | `planOutlook().deadlineMargin` in `insights/replan.ts` |
| **▲ +1,5 ч впереди плана** | EV − PV, in hours, whole plan | `StatTiles.tsx` |

The 4 vs 3 day split for one course is two functions counting the same plan gap differently.

#### Conclusion

**What.** One vocabulary, from EVM with Earned Schedule, in days, with one sign convention: positive is spare,
negative is late. Every number names its reference. Ranked options:

1. **Recommended: three gaps and one pace.**
   - **Ты к плану** (you vs plan): SV(t) in days. The hours SV goes in the detail line.
   - **План к цели** (plan vs target): the plan's finish vs the deadline. It exists only when there is a deadline.
   - **Прогноз к цели** (forecast vs target): the p50 finish vs the deadline, else vs the plan's finish, with p90 in
     the detail line.
   - **One pace**, the hours-weighted spent ÷ planned (= 1/CPI), because it is the factor the EAC formula and
     `paceForecast` use. The per-session typical ratio is labelled **типичное занятие**. Focus's reference class is
     labelled **такие занятия (n)**.
   - Flow tiles carry the stream: hours per week (4-week rolling), active courses (WIP), courses finished this quarter,
     typical weeks per course (cycle time), and the age of each active course.
2. **Flow only.** Drop every plan-relative number. This is simpler, but it loses the deadline, and one real deadline
   exists.
3. **Keep the six numbers and add tooltips.** This is cheap, but it leaves two computations of one gap.

**Why.**

- EVM separates *schedule* (SV, SPI) from *efficiency* (CPI) and gives a forecast formula ([GAO][gao09]). That is
  exactly the you-vs-plan and pace split the review found.
- Hours-based SV "eventually disappears" at completion ([GAO][gao09]), so a late course reads "on plan" near its end.
  Days via Earned Schedule ([Lipke][lipke]) do not have that flaw.
- Flow measures answer the pipeline questions (how much lands per month, how many at once) that a share of a total
  cannot ([Kanban Guide][kanban-guide]).

**How.**

- **Domain.** Add `scheduleStatus(plan, calendar | 'all', now)` in a new `packages/plan-domain/src/insights/schedule.ts`.
  It returns `{ pv, ev, ac, bac, svHours, svDays, planGapDays, forecast: { p50, p90 }, forecastGapDays, pace }`. Add
  `flowStats(plan, now)` next to it (WIP, throughput, cycle times, ages).
- **Readers.** `Runway.tsx`, `laneSpare()` in `lanes.ts` (with `lane-parts.ts` while dragging), `Slip` and the margin in
  `PaceForecast.tsx`, `StatTiles.tsx` and `CatchUpDialog.tsx` (via `planOutlook`) all read it.
- **Copy.** Three message families in `packages/i18n/messages/{ru,en,es}.json`.
- **Catch-up.** When nothing was missed but the plan gap is negative, Catch-up says **План кончается после дедлайна на N
  дн.** and offers **Перепланировать к дедлайну**: `RescheduleDialog` in deadline mode.
- **Size:** M.

### 3.3 Progress psychology for a growing plan

**Evidence.**

- **Goal gradient** ([Kivetz, Urminsky & Zheng 2006][kivetz]).
  - In a real café reward programme, inter-purchase times fell by 20% (0.7 days) as customers neared the free coffee.
  - "Illusionary" progress also sped people up. A 12-stamp card with 2 bonus stamps was completed in 12.7 days against
    15.6 days for a plain 10-stamp card, "nearly three days or 20% faster" (medians 10 vs 15 days).
  - Their model: "effort investment is a function of the proportion of original distance remaining to the goal".
  - **Post-reward resetting:** after a reward, purchase rates fell back to the starting level. The first two gaps on the
    second card were 3.1 and 2.7 days, against 2.2 and 2.1 at the end of the first.
- **Endowed progress** ([Nunes & Drèze 2006, abstract][nunes]): "people provided with artificial advancement toward a
  goal exhibit greater persistence toward reaching the goal". The effect rests on the perceived share completed, and
  the reason given for the head start moderates it. I could not read the results section, so no effect size is quoted
  here.
- **Progress principle** ([Amabile & Kramer, via HBS Working Knowledge][amabile]).
  - About 12,000 daily diaries from 238 employees at seven companies.
  - Setbacks had an effect "two to three times stronger" than progress.
  - Only 35 of 669 managers (5%) ranked progress as the top motivator.
- **Fresh start** ([Dai, Milkman & Riis 2014][dai]).
  - Gym visits rose at the start of a week (33.4%), month (14.4%), year (11.6%) and semester (47.1%), after school
    breaks (24.3%) and after birthdays (7.5%).
  - Goal commitments on stickK rose at the start of a week (62.9%), month (23.6%) and year (145.3%).
  - Caveats from the authors: the elevated motivation "spikes on the first workday after a federal holiday and declines
    rapidly thereafter". Most landmarks studied are social calendars. People may "strategically delay" until a landmark.
- **Streaks.**
  - Across seven studies, "intact streaks highlighted via behavioral logs increase consumers' subsequent engagement in
    that behavior" compared with broken ones ([Silverman & Barasch 2023][silverman]). Per the excerpt, the effect is
    weaker when a broken streak can be repaired.
  - Duolingo split the streak from the daily goal because "Establishing a goal appeared to be a barrier to forming a
    daily habit". Learners on a 7+ day streak rose by over 40%, but fewer reached their daily goals ([Duolingo
    2020][duo-improve]).
  - Duolingo's Streak Freeze allows a missed day, and up to two can be held ([Duolingo 2022][duo-habit]).
  - This app's streak already skips days with no session planned (`insights/streak.ts`).

**Why 8 % → 3 % hurts.** Adding courses grows the *original distance*. Under the goal-distance model, the learner is now
farther from the goal with no change in effort. That is the opposite of endowed progress, and it reads as a setback,
the strongest negative event in the diary study. It also never ends: the post-reward reset says motivation restarts
per goal, so one goal that never completes wastes the gradient.

#### Conclusion

**What.** Bounded goals in the hero, flow next to them, and the whole-plan share demoted to a detail. Ranked options:

1. **Recommended: a hero with three bounded goals and two flow facts.**
   - **Эта неделя**: hours done vs the planned hours this week, out of 12 h.
   - A ring per **active** course, nearest finish first. Each course is a closed goal, so the gradient works inside it.
   - **Пройдено**: courses finished, all time and this quarter. It only grows.
   - Beside them: hours a week over 4 weeks, and active courses at once.
   - The whole-plan share moves to a line under the burn-up: "известный план: 11 ч из 319 ч".
2. **Keep % but count only active courses.** It still drops each time a course starts, so it repeats the problem on a
   smaller scale.
3. **Remove % entirely.** Honest, but it loses a number the owner may still want once a month.

**Why.** Effort tracks the share of distance left within a goal ([Kivetz][kivetz]). Setbacks outweigh progress
([Amabile][amabile]). Finishes and weekly goals are bounded, so each one ends in a reward and a reset instead of a
receding total.

**How.**

- Replace `modules/dashboard/src/widgets/stat-tiles/ui/StatTiles.tsx` with a hero built from `planStats` weeks,
  `courseProgress()` (`core/progress.ts`) and C1's states.
- Reorder `DashboardPage.tsx` to the review's question order: this week, which course needs me, trend, what I
  finished.
- Keep `StudyStreak.tsx`, but count **weeks with the weekly minimum met** as the headline. Days off never break it, and
  a week can be repaired by catching up within it.
- **Size:** M.
- **Owner decision:** *Should the streak count study weeks that met a minimum, rather than days?* Recommended: weeks,
  with the daily heatmap kept as history.

### 3.4 Reviewing the past, clarity of the present, vision of the future

**(a) The past.**

- **Li, Dey & Forlizzi 2010** model personal informatics in five stages: preparation, collection, integration,
  reflection and action ([CHI 2010][li10]).
  - Reflection barriers among 68 participants: lack of time (10), visualization (6), self-criticism (5),
    interpretation (5), search (4), no context (3), sparse data (3), data not useful (3).
  - One participant: "the time filters are at most one month and I'd like to look at several months at once".
  - Short-term reflection makes users "aware of their current status". Long-term reflection "reveals trends and
    patterns".
  - "Most systems do not have specific suggestions on what to do next".
- **Li, Dey & Forlizzi 2011** found six kinds of questions: Status, History, Goals, Discrepancies, Context and Factors
  ([UbiComp 2011][li11]).
  - People in a **Maintenance** phase ask mostly Status and Discrepancy questions. People in a **Discovery** phase ask
    History, Goals, Context and Factors.
  - The paper recommends alerting users "when they are not meeting their goal".
- **The GTD Weekly Review** is Get Clear, Get Current and Get Creative ([GTD][gtd]).
  - Get Current includes "Review past calendar data", "Review upcoming calendar" and "Review Project (and larger outcome)
    lists".
  - Get Creative includes "Review Someday/Maybe".
  - Allen: "Any time, any frequency, is better than not at all."
- **OmniFocus** runs reviews per project, each on its own interval ([perspectives][omnifocus]).
- **Year in review.** Spotify Wrapped shows total minutes, a top five, and "how your top five artists shifted in your
  personal rankings month by month" ([newsroom, excerpt][wrapped]). GitHub shows "a graph of your repository
  contributions over the past year" ([docs][gh-contrib]).

**What makes a retrospective worth opening**, from these sources:

- it answers status and discrepancy first;
- it spans more than a month;
- it ends in a suggested action;
- it arrives at a landmark (§3.3);
- it is about the person's own items, ranked and compared over time.

**(b) The present.**

- **Shneiderman's mantra:** "Overview first, zoom and filter, then details-on-demand". His seven tasks also include
  *history* ([Shneiderman 1996][shneiderman]).
- **Furnas's fisheye** gives each point a degree of interest: its a priori importance minus its distance from the focus
  (DOI = API − D) ([Furnas 1986, secondary][furnas]).
- For a plan, the focus is today. Detail near now, compression far from it.

**(c) The future.**

- **Now/Next/Later.** "As work moves toward Now, confidence increases, uncertainty decreases". The columns are not Q1,
  Q2 and Q3. Moving an item from Later to Now should be "a deliberate decision" ([ProdPad glossary][prodpad]). Bastow
  built it to stop arguments over slipping dates, with certainty "portioned out over time horizons" ([Bastow][bastow]).
- **Rolling-wave planning:** "work to be accomplished in the near term is planned in detail, while work further in the
  future is planned at a higher level" (PMBOK 6th ed. §6.2.2.3, [secondary][pmbok]).
- **GitHub's roadmap** offers Month, Quarter and Year zoom and markers. Its docs mention no "today" line
  ([roadmap][gh-roadmap]).

**In learning-curve today:**

- The Timeline zoom defaults to `'fit'` (**Весь план**) in `widgets/timeline-lanes/model/use-zoom.ts`. The range comes
  from `lanesRange()` in `insights/lanes.ts`.
- The weekly review exists: `WeekReviewDialog.tsx`, `LastWeekBar.tsx` and `weekReview()` in `core/goals.ts`.
- There is no month, course or year review.

#### Conclusion

**What.**

- **Present and future: focus+context on the Timeline.** Ranked options:
  1. **Recommended: a default window around today.**
     - 2 weeks back to about 12 weeks ahead, at the week zoom.
     - **Весь план** stays one click away.
     - Done lanes fold into one summary row: count, hours, finish dates.
     - The queue sits at the right edge as an undated **Позже** column of cards.
     - This is Now (active lanes), Next (planned lanes in the window) and Later (queue), on the surface that already
       owns time.
  2. **A new Обзор page with three columns,** Past, Now and Next. It is clear, but it is a fifth tab in an app bar that
     must stay identical everywhere, and it duplicates Timeline and Progress.
  3. **A mode toggle on Plan.** The plan page is already chrome-heavy (§4.3 of the review).
- **Past: reviews at landmarks.** Ranked options:
  1. **Recommended: three reviews in one dialog shape.**
     - **Course finished** (C5): start to finish, planned vs spent hours, pace, missed sessions, note, reviews
       scheduled.
     - **Month**: offered on the first study day of the month. Status, discrepancies, history over 3–6 months, one
       suggested action.
     - **Year**, in December: courses finished, hours, the year's heatmap, month-by-month load.
  2. Only the course-finished card.
  3. Nothing new; extend the weekly review's range picker.

**Why.**

- Detail where interest is high, overview elsewhere ([Shneiderman][shneiderman], [Furnas][furnas]).
- Certainty falls with the horizon, so undated is honest for the queue ([ProdPad][prodpad]).
- Reflection fails on time, visualization and missing next steps, and people want more than a month at once ([Li
  2010][li10]).
- Landmarks raise goal-directed behaviour, but briefly ([Dai][dai]), so a review belongs on the landmark itself.

**How.**

- **Window.** In `use-zoom.ts`, add a `'now'` zoom as the default. Keep the localStorage choice. In `insights/lanes.ts`,
  `lanesRange()` takes a window.
- **Grouping.** `TimelineChart.tsx` and `LaneGroupHeader.tsx` group lanes by C1's states and fold Done into one row.
- **Queue.** A `QueueColumn` in `widgets/timeline-lanes/ui/` shows the queue. Dragging a card onto the window promotes
  it: it goes through New course's placer, or re-balance once several courses can be re-balanced together.
- **Reviews.** Generalize `weekReview()` in `core/goals.ts` to `periodReview(plan, from, to, now)`.
  `WeekReviewDialog.tsx` becomes a period review with a course variant. `LastWeekBar.tsx` also triggers on month and
  course landmarks. Notes go in a `period.review` change.
- **Size:** M for the window, M for the reviews.

### 3.5 Learning science for parallel courses

**Interleaving vs blocking.**

- **Rohrer & Taylor 2007** ([Instructional Science][rohrer07]).
  - Experiment 1, spacing the same kind of problem: 74% correct a week later, against 49% for massed practice.
  - Experiment 2, mixing problem types: 63% vs 20% a week later (d = 1.34). During practice, though, the blocked group
    scored higher (89% vs 60%).
  - The sample was small (t(14)).
- **Kornell & Bjork 2008** ([Psychological Science][kornell08]).
  - Spacing artists' paintings beat massing them for inducing each style: .61 vs .35 (d = 0.99) and .59 vs .36
    (d = 1.28).
  - "78% of the participants did better with spaced presentations", but "78% of the participants said that massing was
    as good as or better than spacing".
- **Brunmair & Richter 2019**, a meta-analysis of 59 studies and 238 effect sizes ([Psych. Bulletin][brunmair]).
  - Overall g = 0.42. Paintings g = 0.67. Mathematical tasks g = 0.34.
  - Expository texts: "ambiguous". Words: blocking was better (g = −0.39).
  - The effect is stronger for categories "more similar between categories", "less similar within categories" and more
    complex.
  - Use "with caution … especially for expository texts and words".
- **Rohrer 2012** frames interleaving as a way to help students "distinguish among similar concepts" ([abstract,
  excerpt][rohrer12]).

**Spacing and retrieval.**

- **Dunlosky et al. 2013** rate practice testing and distributed practice "high utility" and interleaved practice
  "moderate" ([American Educator summary by Dunlosky][dunlosky]). For a class, "two short study blocks per week may be
  enough". Interleaving showed no advantage for French vocabulary by category or for comma rules.
- **Cepeda et al. 2006**, 839 assessments in 317 experiments: the gap that maximizes retention grows as the retention
  interval grows ([abstract, excerpt][cepeda06]).
- **Cepeda et al. 2008**, over 1,350 learners ([preprint][cepeda08]).
  - The optimal gap was "about 20% of the test delay for delays of a few weeks, falling to about 5% when delay was one
    year".
  - Measured optimal gaps for recall at test delays of 7, 35, 70 and 350 days: 1, 11, 21 and 21 days. The fitted
    optimum at 350 days is 23 days.
  - The optimal gap gave "a 64% increase, d = 1.1, in final recall" over a zero-day gap.

**Switching.** "People need to stop thinking about one task in order to fully transition their attention". Leaving a
task unfinished makes this harder, and performance on the next task suffers ([Leroy 2009][leroy]). A 1-hour session of
part (1/4) of a module is unfinished by design.

**What this means for the owner's three choices.** The research never tested hour-long blocks of different courses.
The reading below is an extrapolation.

- **Three courses an hour each, every weekday.** This is not interleaving in the research sense: the gains come from
  discriminating similar categories *inside one subject*, item by item. LLM fine-tuning, agents and Python are not
  categories to tell apart. The schedule does give each course a daily gap, which is spacing. It costs two switches a
  day, each leaving an unfinished part.
- **A day per course.** Each course gets one block a week: a 7-day gap and a long massed day. Dunlosky's "two short
  study blocks per week" per subject argues for at least two days a week per course.
- **Blocks: one course at a time.** This gives the shortest weeks per course. It is still spaced across days, but every
  course competes with the previous ones' reviews.
- **Little's Law.** At 12 h a week, throughput is fixed. Halving the number of courses at once halves the average
  weeks per course ([Vacanti][vacanti-ll]). Each course then finishes sooner, which brings forward its goal-gradient
  end and the next fresh start.

#### Conclusion

**What (schedule).** Ranked options:

1. **Recommended: two active courses, one course per study day, on alternating days.**
   - Course A on Mon, Wed and Fri; course B on Tue, Thu and Sat.
   - Each course gets about 6 h a week over 3 days: spaced, at most one switch a day.
   - It finishes in about two-thirds of the time it takes with three at once.
   - Short reviews of finished courses may share a day, since they are small and retrieval-based.
2. **Three active courses, one course per day, rotating.** Each course gets about 4 h over 2 days a week: still two
   blocks a week, no daily switch, longer weeks per course.
3. **Three courses a day, as now.** The most spacing and the most switches; the longest weeks per course.
4. **One course at a time.** The fastest finishes, but the least variety, and every review falls on the course's own
   days.

**What (finished courses).** Keep the module reviews at 1, 3 and 7 days (`REVIEW_GAPS`). Add two course-level reviews
after a course is Done: about **3 weeks** later (Cepeda's optimum for recall a year out) and about **3 months** later.
The second is my extrapolation from "optimal gap rises with the retention interval", not a measured value. Each is 30–45
min of retrieval: redo a lab without notes, or answer the course quiz. Rereading has low utility.

**Why.** Interleaving needs similar categories ([Brunmair & Richter][brunmair], [Rohrer 2012][rohrer12]). Spacing and
retrieval are the high-utility techniques ([Dunlosky][dunlosky], [Cepeda 2008][cepeda08]). Lower WIP means shorter
weeks per course at the same throughput ([Vacanti][vacanti-ll]). Unfinished switches leave residue ([Leroy][leroy]).
Learners judge massing better than it is ([Kornell & Bjork][kornell08]), so the plan should make the choice visible.

**How.**

- **Settings.** Add `maxActive` and `coursesPerDay` to `PlanMeta` (`core/types.ts`) through a `plan.wip` change in
  `core/changes.ts` and the protocol files.
- **Visible WIP.** `BudgetPanel.tsx` shows **N курсов параллельно (лимит M)**.
- **Placers.** `planCourse()` in `core/course-plan.ts` avoids days that already hold a course when `coursesPerDay` is 1.
  `RebalanceRequest` (`rebalance/types.ts`) gets `coursesPerDay`, as a row in `rebalance/model.ts`. The full answer is
  the open RB-several-calendars item (`.claude/skills/planner-scheduling/features/placement/rebalance.md`, size L).
- **Reviews.** In `insights/reviews.ts`, add `COURSE_REVIEW_GAPS = [21, 90]`. `reviewOffers()` offers them when a course
  turns Done. `ReviewBar.tsx` shows them, and `reviews.plan` places them.
- **Size:** S for the reviews and the visible WIP, M for the settings and placers, L for the several-course re-balance.
- **Owner decisions:**
  - *How many courses should be active at once (1, 2 or 3), and may one study day hold more than one course?*
    Recommended: 2 courses, 1 per day.
  - *Do review sessions count against the 12 h budget?* Recommended: yes. They are study, and they are small.

### 3.6 Telling 12+ courses apart

**Evidence.**

- **Ware**, *Information Visualization* 3rd ed., ch. 4 ([chapter PDF][ware]).
  - "only a small number of codes can be rapidly perceived. Estimates vary between about five and ten codes".
  - [G4.15]: "Do not use more than ten colors for coding symbols if reliable identification is required, especially if
    the symbols are to be used against a variety of backgrounds".
  - He lists 12 nameable colours: red, green, yellow, blue, black, white, pink, cyan, gray, orange, brown and purple.
- **ColorBrewer's** largest qualitative schemes have 12 classes (Paired, Set3), and most have 8 or 9 ([RColorBrewer
  docs, secondary][colorbrewer]).
- **Tableau 20** is built as light–dark pairs of the 10 base hues of Tableau 10 ([Tableau blog, excerpt][tableau]).
- **Google Calendar** has had "11 predefined colors for events". It is moving to "24 default colors" plus an RGB
  picker, with "up to 200 custom colors", rolling out from 17 June 2026 ([Workspace Updates][gcal]). The API's
  `colors.get` returns separate calendar and event palettes keyed by ID, without a stated count ([API ref][gcal-api]).
- **The app** seeds new courses from an 8-colour `PALETTE` (`features/manage-calendars/model/palette.ts`, `freeColor()`
  takes the first unused one). The owner can pick any colour after that.
- **Small multiples** are "graphical depictions of variable information that share context, but not content" (Tufte,
  *Envisioning Information*, [quoted secondary][tufte]).

**Alternatives to colour alone:**

- a short **text tag** (redundant coding);
- **initials** in a glyph;
- **shape or pattern** (weak on 1-hour blocks);
- **grouping by label** (lanes already group);
- **small multiples** (one mini chart per course instead of a 12-colour stack).

#### Conclusion

**What.** Ranked options:

1. **Recommended: shrink the coloured set, then add a text tag.**
   - Only Active and Planned courses take full colour, which is five to eight at a time once C1 exists. That is inside
     Ware's limit.
   - Their colours are picked to sit far apart from each other.
   - Done courses render grey.
   - The course's `short` appears as a small tag wherever the course is ambiguous: lanes, chips, Today rows, the Курсы
     tab, legends, and week blocks on a day that holds more than one course.
   - `short` becomes required, and New course suggests one.
2. **Initials glyph** (2 letters) on every block. Compact, but cryptic at 12, and two Hugging Face courses would share
   "HF".
3. **Patterns or shapes per course.** They don't read on 1-hour blocks or on a phone.

Use **small multiples** in Progress for per-course trends, instead of one 12-series chart. **Нагрузка по неделям** keeps
its stack but colours only the active courses and folds the rest into "прочие".

**Why.** Reliable colour identification stops near ten codes ([Ware][ware]). Even Google's palette was 11 for events.
Redundant text keeps courses apart at any count, without breaking the owner's ruling that titles are the module alone.
The tag is presentation; `titleOutside` stays the only place that prefixes the course.

**How.**

- **Tag.** Add a `CourseTag` in `packages/ui/src` (shared). Render it in `LaneRow.tsx`, `CalendarFilter.tsx`,
  `NowNext.tsx`, `CourseProgress.tsx`, the `WeeklyLoad.tsx` legend and the week-grid event block.
- **Truncation.** Done in `2144665`: Today cuts the topic and keeps the `(1/2)` counter (`splitCounter` in
  `core/course-title.ts`). The same split can serve the other one-line rows.
- **Short names.** `NewCourseDialog.tsx` proposes `short` from the name. `CalendarsDialog.tsx` flags courses without one.
- **Colour.** `freeColor()` in `palette.ts` picks the colour farthest from the colours of the Active and Planned courses.
  CIELAB distance is one way to measure it.
- **Size:** S–M.

## 4. The five insights of the usability review

### 4.1 The app is built for one project; the owner runs a pipeline

The countdown, Catch-up, single-calendar re-balance and the "% of the whole plan" hero all assume one finite plan.
§3.1–§3.3 and §3.5 give the parts.

#### Conclusion

- **What.** Make the pipeline a first-class model:
  - a queue to take courses in;
  - a limit on courses at once;
  - Done courses that leave the present;
  - measures of flow: hours a week, active courses, finishes, weeks per course.

  Ranked options: (1) all three of C1 states, C7 limit and C3 flow, in that order (recommended); (2) states only,
  without a limit; (3) flow numbers only, without states, which keeps every surface growing.
- **Why.** Tools that hold many long-running items separate states and archive the finished ([§3.1](#31-course-lifecycle-at-scale)).
  WIP governs weeks per item at fixed throughput ([Vacanti][vacanti-ll]). A growing denominator demotivates
  ([§3.3](#33-progress-psychology-for-a-growing-plan)).
- **How.** C1 (`PlanCalendar.status`, a queue in `NewCourseDialog.tsx`, chips, lanes and Progress filtered by state),
  then C7 (`PlanMeta.maxActive` and `coursesPerDay`, `BudgetPanel.tsx`, the placers), then C3 (the `StatTiles.tsx`
  hero). Size L in total, shipped as three M steps.

### 4.2 At about 12 courses, telling them apart becomes the main problem

#### Conclusion

- **What.** As §3.6: colour only the visible set, add a `short` tag where ambiguous, and make `short` required. Ranked
  options: (1) tag plus visible-set colour (recommended); (2) initials glyph; (3) patterns.
- **Why.** Ware's limit of about ten codes ([Ware][ware]); the owner's title ruling forbids putting the course in the
  title.
- **How.** A `CourseTag` in the files listed in §3.6, `palette.ts`, `NewCourseDialog.tsx`, `CalendarsDialog.tsx`.
  Size S–M.

### 4.3 Progress gives several answers to "am I late?" that disagree

#### Conclusion

- **What.** As §3.2: three gaps in days (**Ты к плану**, **План к цели**, **Прогноз к цели**) and one pace. Catch-up
  acknowledges a plan gap. Ranked options: (1) the EVM vocabulary with one shared computation (recommended);
  (2) flow only; (3) tooltips.
- **Why.** EVM separates schedule from efficiency. Hours-based schedule variance vanishes at the end ([GAO][gao09]),
  and time-based Earned Schedule does not ([Lipke][lipke]). Two functions now count one gap as 3 and 4 days.
- **How.** `insights/schedule.ts` (`scheduleStatus`), read by `Runway.tsx`, `lanes.ts`, `PaceForecast.tsx`,
  `StatTiles.tsx` and `CatchUpDialog.tsx`, plus i18n keys in ru, en and es. Size M.

### 4.4 The Map panel drew nothing once the plan spanned about 36 weeks

#### Conclusion

- **State.** Option 3 shipped first, as the smallest fix (`49dee4e`): each week has a 12 px minimum, the strip
  scrolls, and the week on screen is scrolled into view. The map no longer vanishes.
- **What.** Ranked options for the next step:
  1. **Recommended: a rolling window of 16 weeks** (4 back, 12 ahead) at a minimum cell width, with the weeks outside
     it compressed into one cell per month on each side.
  2. Group into months past a threshold. This loses this week's detail exactly when the plan is long.
  3. Scroll with a minimum cell (shipped). This hides the overview.
- **Why.** Focus+context keeps detail near the focus and an overview elsewhere ([Furnas][furnas],
  [Shneiderman][shneiderman]). A per-week `flex-1` row has no floor, so it must fail as the plan grows
  (`usability-review.md` §4.4).
- **How.** `modules/planner/src/widgets/plan-map/ui/PlanMap.tsx`: compute the window around the current week. Give week
  cells a fixed minimum (`min-w-[10px]` or similar). Render month cells for the rest, and let a click on a month jump
  the planner. Size S.

### 4.5 What works is strong; keep it as the model

#### Conclusion

- **What.** Spread the patterns that work:
  - **The re-balance preview's shape** (outcome first, then **Что даст больше** with priced alternatives) becomes the
    template for Catch-up, for New course ("при 2 курсах одновременно: старт 12 янв, конец ~20 мар"), and for the WIP
    choice.
  - **The List row** (dot, full title, checkbox) becomes the template for Today.
  - **The hours-per-week strip and Нагрузка по неделям** move up into the Progress hero.
  - **Focus stays single-purpose.**

  Ranked options: (1) adopt the patterns where named (recommended); (2) leave them as they are and fix only the gaps.
- **Why.** Reflection tools fail when they give no next step ([Li et al. 2010][li10]). The re-balance preview is the one
  place that always gives one, priced.
- **How.**
  - `CatchUpDialog.tsx` reuses the options block of `RescheduleDialog.tsx` (`reschedule_options`, about lines 590–636).
  - `NewCourseDialog.tsx` shows the outcome line first.
  - `NowNext.tsx` uses the `agenda-list` row.
  - `TimelineLoad.tsx` (`widgets/timeline-lanes`) is reused on Progress. It crosses modules, so move it to
    `packages/ui`, or pass it as a slot from the app, since modules never import each other.
  - **Size:** S–M.

## 5. Concepts for learning-curve

The owner's ask: make the plan useful, let them review the past, and give a clear view of the present and of the future.
Each concept names its surface, its backing, what it replaces, its risk and its size. **Decision** marks a question only
the owner can answer.

### C1. Course lifecycle with an intake queue and a logbook

Every course has a state: **Очередь** (Queued), **Запланирован**, **Идёт**, **Пройден**, or **Пауза** / **Брошен**.

- **Queue.** New course gets **В очередь**. A pasted syllabus becomes a queued course with modules, URL, estimate and a
  target month, but no sessions. Intake no longer forces a full schedule, which ends the re-import retries seen in the
  trash.
- **Promotion.** A queued course is promoted (**Начать**) through the same placer New course uses today.
- **Logbook.** Done and Dropped courses leave chips, lanes and per-course tables. They live in a **Пройдено** logbook
  with dates, hours, pace and a certificate link.
- **Totals.** Totals and history still count them. Search still finds them.

| | |
|---|---|
| **Surface** | Plan (chips, Calendars dialog, New course), Timeline (lane groups), Progress (tables) |
| **Backing** | Things Someday and Logbook, OmniFocus On Hold and Dropped, Linear status categories, GitHub archive ([§3.1](#31-course-lifecycle-at-scale)) |
| **Replaces** | `hidden` as the only way to declutter; full scheduling as the only way to add a course |
| **Risk** | A state change is a new `PlanChange` and protocol change. Derived states must not flicker when a session is unticked. |
| **Size** | L (M states, M queue) |
| **Decision** | Answered 4 Dec: yes, and the logbook is where a done course is viewed, rated and reviewed (§6). |

### C2. Past / Now / Next on the Timeline

The Timeline opens on **Сейчас**: 2 weeks back to about 12 weeks ahead.

- **Now** is the active lanes. **Next** is the planned lanes inside the window.
- **Past** is one folded row: **Пройдено: 5 курсов · 142 ч · последний 12 ноя**. It opens the logbook.
- **Later** is an undated column of queue cards on the right. Dragging a card into the window promotes it with a
  preview.
- **Весь план** stays as a zoom.
- Clicking a lane's name opens the course panel, which now reports progress as well as dates.

| | |
|---|---|
| **Surface** | Timeline |
| **Backing** | Now/Next/Later horizons ([ProdPad][prodpad]); overview then detail ([Shneiderman][shneiderman]); degree of interest ([Furnas][furnas]); rolling wave ([PMBOK, secondary][pmbok]) |
| **Replaces** | `'fit'` as the default zoom; finished lanes between active ones |
| **Risk** | People who liked the whole-plan view must find **Весь план**. Keep the last choice in localStorage. |
| **Size** | M (after C1) |

### C3. A flow hero on Progress

The top of Progress answers the review's questions in order:

1. **Эта неделя:** 7,5 ч из 12 ч, with the hours-per-week strip of the last 12 weeks and a 4-week average.
2. **Кому нужно внимание:** active courses sorted by forecast gap, each with a ring and **Дальше: <модуль>**.
3. **Тренд:** hours a week over 4 weeks; courses active now (WIP) against the limit.
4. **Пройдено:** courses this quarter, all time, and typical weeks per course.

The whole-plan % moves under the burn-up as "известный план". Rows without logged data fold into one line.

| | |
|---|---|
| **Surface** | Progress |
| **Backing** | Goal gradient and post-reward reset ([Kivetz][kivetz]); setbacks outweigh progress ([Amabile][amabile]); flow measures ([Kanban Guide][kanban-guide]) |
| **Replaces** | **Выполнено N %** as the hero; the 12-row forecast table of mostly empty rows |
| **Risk** | Finishes and weeks per course are thin for the first months. Show them only once one course is done. |
| **Size** | M |

### C4. One lateness vocabulary

**Built 4 Dec 2026** (`fc9a3e7` to `6d2ec3e`), with the gaps named **Сделано к плану**, **План к цели** and
**Прогноз к цели**: the app says «вы», so the «ты» of the first name was dropped. The rules are `docs/specs/schedule.md`
(prefix SC). Open parts are in `.claude/skills/planner-scheduling/trajectory.md`, Soon.

Three gaps in days, positive spare and negative late, everywhere:

- **Ты к плану**: Earned Schedule SV(t), with the hours in detail.
- **План к цели**: the plan's finish against the target: the deadline, else the planned finish (§6, answer 3).
- **Прогноз к цели**: p50 against the target, with p90 in detail; without a target, against the plan's finish.

There is one pace, **темп ×1,04 (потрачено / по плану)**. The other two ratios are labelled by what they cover. One
domain function computes all of it. Catch-up offers re-balance to the deadline when the plan gap is negative instead of
"менять нечего".

| | |
|---|---|
| **Surface** | Plan (Runway, Catch-up), Timeline (lane spare), Progress (tiles, forecast table) |
| **Backing** | EVM SV, SPI, CPI and EAC ([GAO-09-3SP][gao09], [NASA][nasa-evm]); Earned Schedule ([Lipke][lipke]) |
| **Replaces** | Six phrasings and two computations of the plan gap; three unlabelled paces |
| **Risk** | SV(t) is new to the owner; the label must say "к плану". |
| **Size** | M |
| **Decision** | Answered 4 Dec: a **planned finish** per course, not a deadline and not the p90; the target is the deadline, else the planned finish (§6). |

### C5. Reviews at landmarks: course finished, month, year

One review dialog, three triggers:

- **Course finished** opens a card. It shows start to finish (weeks), planned vs spent hours and pace, missed sessions,
  and the modules that overran (`moduleOverruns()` exists), with a note field. It ends with **Запланировать повторения**
  (C6) and **Взять следующий из очереди** (C9). The card becomes the logbook entry.
- **Month**, on the first study day of a month: status and discrepancy first, then 3–6 months of history, then one
  suggested action. The action is a priced re-balance or WIP option, so the review ends in a decision.
- **Year**, in December: courses finished, hours, the year's heatmap, and month-by-month load by course.

| | |
|---|---|
| **Surface** | Plan (the bar that offers it), a dialog, the Progress logbook |
| **Backing** | Stage model and reflection barriers ([Li 2010][li10]); six question types and phases ([Li 2011][li11]); GTD Get Current and Get Creative ([GTD][gtd]); fresh start ([Dai][dai]) |
| **Replaces** | Nothing. It extends **Итоги недели**. |
| **Risk** | Review fatigue. Keep each to one screen, and let a skip be one click. |
| **Size** | M |
| **Decision** | Answered 4 Dec: the month review, and the week review stays (§6). |

### C6. Spaced review of finished courses, fed into the plan

When a course turns Done, offer two 30–45-minute retrieval sessions: about 3 weeks and about 3 months later. Examples:
**Повторение: LangGraph — без конспекта**, a lab redone without notes, or the quiz retaken. The placers treat them as
low-priority filler inside the budget. Module reviews (1, 3 and 7 days) stay. The logbook shows each finished course's
next review.

| | |
|---|---|
| **Surface** | Plan (ReviewBar, calendar), Progress (logbook) |
| **Backing** | Optimal gap ~21–23 days for a year's retention ([Cepeda 2008][cepeda08]); practice testing is high utility ([Dunlosky][dunlosky]) |
| **Replaces** | The 14-day cutoff as the end of a course's life |
| **Risk** | At 12 courses a year, that is up to 24 extra sessions a year, about 12–18 h, or 2–3% of the budget. |
| **Size** | S (after C1) |
| **Decision** | Answered 4 Dec: yes, reviews count in the budget (§6). |

### C7. A WIP choice that re-balance obeys

Two plan settings: **Курсов одновременно** (1–3) and **Курсов в день** (1–2).

- The week panel always shows **2 курса параллельно**.
- New course and queue promotion warn when a start would exceed the limit, and offer the priced alternative:
  "начать после окончания HF Agents, 3 фев".
- The placers keep one course per day when the setting is 1.
- When re-balance of several courses lands (RB-several-calendars), the limit becomes a constraint and the A/B day
  pattern becomes its objective.

| | |
|---|---|
| **Surface** | Plan (BudgetPanel, New course, Settings), placers |
| **Backing** | Little's Law ([Little][little11], [Vacanti][vacanti-ll]); Personal Kanban's second rule ([PK][pk]); spacing ([Dunlosky][dunlosky]); attention residue ([Leroy][leroy]) |
| **Replaces** | Parallelism that grows by accident |
| **Risk** | The full version depends on a size-L re-balance change. Ship the visible count first. |
| **Size** | S visible count, M settings and placers, L several-course re-balance |
| **Decision** | Answered 4 Dec: a day may hold 1 to 3 courses, a setting, not a fixed 1; courses at once is open (§6). |

### C8. A course tag, and colour by the visible set

The calendar's `short` renders as a small tag wherever the course is otherwise ambiguous. Today's rows already keep
their `(1/2)` tail (`2144665`). Colours are chosen far apart within the Active and Planned set, and done courses go grey. `short` becomes
required, and New course suggests it.

| | |
|---|---|
| **Surface** | Plan, Timeline, Progress, Focus |
| **Backing** | Ware's ≤10 codes ([Ware][ware]); redundant coding; the owner's title ruling |
| **Replaces** | Colour as the only course identity; cut names (`Huggin…`) |
| **Risk** | Tags add width on a phone. Show a tag only when a row or day holds more than one course. |
| **Size** | S–M |

### C9. Finish, then pull from the queue

When a course turns Done, the finish card (C5) offers **Освободилось место — начать «LangGraph Academy»?** It shows the
top of the queue with a priced placement preview. A finish is a landmark and a reward, and the next goal should start
there rather than drift.

| | |
|---|---|
| **Surface** | Plan (the bar, the finish card) |
| **Backing** | Pull at the WIP limit ([Kanban Guide][kanban-guide]); post-reward reset ([Kivetz][kivetz]); fresh start ([Dai][dai]) |
| **Replaces** | Starting a course whenever it was pasted |
| **Risk** | Low. It is an offer, never automatic. |
| **Size** | S (after C1 and C7) |

### C10. A course health pill

Each course chip, lane and Курсы row carries one derived pill: **в норме**, **под риском** or **не успевает**.

- **в норме:** the forecast gap ≥ 0 at p90.
- **под риском:** the gap is ≥ 0 at p50 but < 0 at p90.
- **не успевает:** the gap is < 0 at p50.

It is Linear's On track / At risk / Off track, computed rather than typed. A click opens the three gaps.

| | |
|---|---|
| **Surface** | Plan, Timeline, Progress |
| **Backing** | Linear project health ([Linear][linear-updates]); the 50–90% band that already exists |
| **Replaces** | Reading three numbers to know whether to worry |
| **Risk** | Few logged sessions make the band wide. Show no pill before `MIN_LOGGED`. |
| **Size** | S (after C4) |

### C11. A forecast for the queue

Each queued course shows when it could start under the WIP limit and when it would likely end. For example: **старт ~3
фев · конец 50 %: 14 мар, 90 %: 2 апр**. It is computed by running the existing Monte Carlo over the queue in order at
12 h a week. Reordering the queue reorders the dates, so the owner sees what a new course in front costs the others.

| | |
|---|---|
| **Surface** | Timeline (the Later column), New course |
| **Backing** | Monte Carlo on history ([Vacanti][vacanti-ll], [Spolsky][ebs]); "85% … or less" as the way to state a forecast ([Kanban Guide][kanban-guide]) |
| **Replaces** | Guessing a start month by hand |
| **Risk** | Thin history at first; widen the band until enough is logged. |
| **Size** | M–L |

### C12. A course baseline

When a course is promoted to Active, store a snapshot of its planned hours by week. The finish card and the month
review can then show plan vs real, even after several re-balances moved the plan. Without a baseline, every re-plan
silently erases the slip it absorbed.

| | |
|---|---|
| **Surface** | Progress (logbook, finish card) |
| **Backing** | EVM measures against a performance measurement baseline ([NASA][nasa-evm]) |
| **Replaces** | Nothing |
| **Risk** | One more stored structure in `edits.json`. Keep it small (hours per week). |
| **Size** | M |

### C13. The Map as a rolling window

The **Карта** panel shows 16 weeks around now with a minimum cell size, and compresses the rest into month cells. The
bug from `usability-review.md` §4.4 is already fixed by scrolling (`49dee4e`). This replaces the scroll with
focus+context, so the whole plan stays in view.

| | |
|---|---|
| **Surface** | Plan (side panel) |
| **Backing** | Focus+context ([Furnas][furnas]) |
| **Replaces** | The scrolling week strip |
| **Risk** | Low. |
| **Size** | S |

### Ranked table

Ranked by the rule in `.claude/skills/planner-scheduling/trajectory.md`: broken first, then what blocks a stated goal,
then trust, then polish. Within a rank, the smaller item that unblocks a bigger one goes first.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | C4 One lateness vocabulary | Plan, Timeline, Progress | M | — | Answered: planned finish |
| 2 | C8 Course tag, colour by visible set | all | S–M | — | — |
| 3 | C1 Lifecycle, queue, logbook | Plan, Timeline, Progress | L | — | Answered: logbook |
| 4 | C7 WIP choice (visible count first) | Plan, placers | S → M → L | C1 | Answered: 1–3 a day; WIP open |
| 5 | C3 Flow hero | Progress | M | C1 for finishes | — |
| 6 | C2 Past / Now / Next timeline | Timeline | M | C1 | — |
| 7 | C6 Spaced review of finished courses | Plan, Progress | S | C1 | Answered: in budget |
| 8 | C5 Reviews at landmarks | Plan, dialog | M | C1, C4 | Answered: month and week |
| 9 | C9 Finish, then pull | Plan | S | C1, C7 | — |
| 10 | C10 Health pill | all | S | C4 | — |
| 11 | C12 Course baseline | Progress | M | C1 | — |
| 12 | C11 Queue forecast | Timeline, New course | M–L | C1, C7 | — |
| 13 | C13 Map as a rolling window | Plan | S | — | — |

C13 was first while the Map was broken; since `49dee4e` it is polish.

C1, C4 and C7 also give re-balance of several courses (`trajectory.md`, Soon) its inputs: which courses take part,
their targets, and the limit. That keeps re-balance at the heart of the app.

## 6. The owner's answers

The owner answered the six questions on 4 Dec 2026. Their words are quoted; the line under each says what changes.

1. **Courses at once, and courses in a day.** "Day could contain more than 1 course (probably from 1 to 3, but it is
   preliminary)". C7 keeps **Курсов в день** as a setting from 1 to 3, not a fixed 1, and drops the A/B day pattern
   as the default. **Курсов одновременно** was not answered: the visible count ships first, without a limit.
2. **Where a done course goes.** "Yes, there are could be some place where past courses could leave for having
   availability to be viewed, estimated, reviwed on demand". C1 holds: a done course leaves the chips and lanes, and
   the **Пройдено** logbook is where it can be opened, rated and reviewed.
3. **A target date per course.** "Not sure regarding the soft date, but course should have some finish deate,
   probably, not deadline, but ~planned date to be finished". Every course gets a **planned finish**: a day it is
   meant to be done by, not a deadline. It is set when the course is planned (the day of its last session), the owner
   can change or clear it, and a re-plan never moves it, so it also keeps the slip a re-plan absorbs (C12). It is not
   the forecast's p90. **План к цели** and **Прогноз к цели** measure against the deadline when the course has one,
   else against the planned finish.
4. **Reviews in the 12 h budget.** "yes". C6 places reviews inside the weekly budget.
5. **The streak.** "As recommended": weeks that met a minimum; the daily heatmap stays.
6. **Landmark reviews.** "Month, Week also possible". C5 adds the month review on the first study day of the month,
   and keeps the week review that exists.

## 7. Method and limits

### Method

- **The repository.** I read `docs/usability-review.md`, `docs/feature-research.md`, `CLAUDE.md` and the
  `planner-scheduling` skill (`SKILL.md`, `trajectory.md`, `features/placement/rebalance.md`).
- **The code.** A read-only search agent mapped `modules/planner/src`, `modules/dashboard/src`, `apps/web/src` and
  `packages/plan-domain/src`. I then checked these by hand: `PlanCalendar`, `RebalanceRequest`, `REVIEW_GAPS`,
  `planStats`, `laneSpare`, `StatTiles` and `PaceForecast`.
- **Web pages** were read with WebFetch on 2026-12-04.
- **PDFs** that WebFetch could not decode were saved by the fetcher and converted locally with `pdftotext`, then
  searched for the quoted passages. This covers Kivetz 2006, Dai 2014, Li 2010, Li 2011, Little 2011, Vacanti 2018,
  Rohrer & Taylor 2007, Kornell & Bjork 2008, Brunmair & Richter 2019, Cepeda 2008, Ware ch. 4 and Lipke 2003.
- **Quotes and numbers** are copied from those texts. Effect sizes appear only where the paper states them.

### Exact queries (WebSearch)

- `OmniFocus 4 manual project status active on hold completed dropped review perspective`
- `Linear docs project statuses Backlog Planned In Progress Completed Canceled lifecycle category`
- `culturedcode Things 3 Someday Logbook support article "Logbook"`
- `site:culturedcode.com things support someday logbook "Someday"`
- `Coursera help "My Learning" archive course "In Progress" "Completed"`
- `Todoist help archive project what happens archived projects completed tasks`
- `GitHub Projects roadmap layout docs "roadmap" date fields iteration zoom levels`
- `Udemy support archive a course "My learning" archived courses`
- `Linear docs project updates health "On track" "At risk" "Off track"`
- `Kanban Guide ProKanban 2025 WIP throughput cycle time work item age definitions`
- `Little 1961 "A Proof for the Queuing Formula: L = λW" Operations Research`
- `NASA Earned Value Management handbook planned value earned value actual cost SPI CPI definitions`
- `Lipke "Schedule is Different" earned schedule Measurable News 2003 SPI converges to 1.0`
- `GAO Cost Estimating and Assessment Guide earned value SPI CPI EAC formulas GAO-20-195G`
- `gaoinnovations.gov cost-guide earned value "schedule variance" "planned value" "earned value" "actual cost" definitions`
- `Vacanti "When Will It Be Done" Monte Carlo throughput forecast 85th percentile`
- `Personal Kanban Jim Benson two rules visualize your work limit your work-in-progress`
- `prokanban.org Vacanti Monte Carlo simulation "how many" "when" forecast throughput blog`
- `actionableagile Vacanti Little's Law "not for forecasting" assumptions blog`
- `Kivetz Urminsky Zheng 2006 "goal-gradient hypothesis resurrected" Journal of Marketing Research coffee card illusionary progress`
- `Nunes Drèze 2006 "The Endowed Progress Effect" Journal of Consumer Research car wash 19% 34%`
- `Nunes Dreze endowed progress effect pdf car wash "34" percent completion "19"`
- `Dai Milkman Riis 2014 "The Fresh Start Effect" Management Science temporal landmarks gym visits Google searches`
- `Amabile Kramer "The Power of Small Wins" HBR 2011 progress principle diary 12,000 entries`
- `Silverman Barasch "On or Off Track: How (Broken) Streaks Affect Consumer Decisions" Journal of Consumer Research`
- `Li Dey Forlizzi 2010 "A Stage-Based Model of Personal Informatics Systems" CHI preparation collection integration reflection action barriers`
- `Li Dey Forlizzi 2011 "Understanding my data, myself" discovery maintenance phases reflection UbiComp`
- `gettingthingsdone.com weekly review get clear get current get creative checklist`
- `Shneiderman 1996 "The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations" overview first zoom and filter details on demand`
- `Furnas 1986 "Generalized fisheye views" CHI degree of interest a priori importance distance`
- `Furnas "Generalized fisheye views" 1986 pdf "degree of interest" "a priori importance"`
- `Janna Bastow ProdPad Now Next Later roadmap origin "time horizons" invented 2012`
- `PMI rolling wave planning definition PMBOK "progressive elaboration" near term detail future higher level`
- `"rolling wave planning" PMBOK Guide glossary "iterative planning technique in which the work to be accomplished in the near term is planned in detail"`
- `Rohrer Taylor 2007 "The shuffling of mathematics problems improves learning" Instructional Science effect size test`
- `Brunmair Richter 2019 "Similarity matters: A meta-analysis of interleaved learning and its moderators" Psychological Bulletin g = 0.42`
- `Cepeda Vul Rohrer Wixted Pashler 2008 "Spacing effects in learning: A temporal ridgeline of optimal retention" optimal gap percentage of test delay`
- `Cepeda Pashler Vul Wixted Rohrer 2006 "Distributed practice in verbal recall tasks: A review and quantitative synthesis" Psychological Bulletin abstract`
- `Dunlosky Rawson Marsh Nathan Willingham 2013 "Improving Students' Learning With Effective Learning Techniques" high utility practice testing distributed practice interleaved moderate`
- `Kornell Bjork 2008 "Learning concepts and categories: Is spacing the enemy of induction?" Psychological Science paintings 78% judged massing`
- `Rohrer 2012 "Interleaving helps students distinguish among similar concepts" Educational Psychology Review unrelated material`
- `Leroy 2009 "Why is it so hard to do my work? The challenge of attention residue when switching between work tasks" Organizational Behavior and Human Decision Processes abstract`
- `Monsell 2003 "Task switching" Trends in Cognitive Sciences switch cost abstract`
- `Google Calendar API colors get reference "calendar" "event" colors definitions number of colors`
- `Google Calendar API event colorId values 1 to 11 calendar colorId 1 to 24 colors.get response`
- `support.google.com calendar change calendar color "custom color" preset colors event color`
- `Colin Ware "Information Visualization: Perception for Design" number of distinct colors for coding 5 to 10 symbol`
- `ColorBrewer qualitative schemes maximum number of classes 12 Set3 Paired Harrower Brewer 2003 Cartographic Journal`
- `Maureen Stone Tableau 10 color palette design blog "How we designed the new color palettes in Tableau 10"`
- `Tufte small multiples "Envisioning Information" definition edwardtufte.com`
- `blog.duolingo.com streak freeze habit research "streak" how Duolingo designs streaks`
- `Spotify newsroom Wrapped 2025 what it shows top artists minutes listened personal year in review`

### What could not be accessed, or came only from a secondary source

- **HTTP 403 to the fetcher:**
  - Udemy help (used through the search excerpt of Udemy's own page);
  - `guides.gaoinnovations.gov` (GAO-09-3SP read instead, on gao.gov);
  - the PMI library paper on rolling wave and projectmanagement.com;
  - `psychologicalscience.org` (Dunlosky's monograph; his own *American Educator* summary used instead);
  - the Tableau blog (search excerpt only);
  - DTIC.
- **HTTP 404:**
  - `linear.app/docs/project-updates` (`initiative-and-project-updates` used instead);
  - both University of Calgary and TU Wien copies of Furnas 1986.
- **Other failures:**
  - **Nunes & Drèze 2006:** the USC PDF reset the connection twice, so only the abstract was read. The often-repeated
    "34 % vs 19 %" completion figures are **not verified** and are not used here.
  - **PubMed** served a browser check, so the Cepeda 2006 abstract came through a search excerpt.
  - **`acq.osd.mil`** did not resolve (DNS).
  - **The *Envisioning Information* PDF** exceeded the fetch size limit.
  - **A direct `curl` of the GAO page** was refused by the session's permission rules. WebFetch with offsets was used
    instead.
- **Secondary or excerpt only:**
  - Furnas's DOI formula (secondary descriptions);
  - Tufte's small-multiples wording (quoted by UXmatters);
  - the PMBOK rolling-wave definition (a PMI Q&A book on O'Reilly);
  - ColorBrewer's class counts (RColorBrewer documentation);
  - Tableau 10/20 (excerpt);
  - Spotify Wrapped (newsroom excerpt);
  - the moderators of Silverman & Barasch 2023 (only one abstract sentence was read verbatim; the "weaker when
    repairable" moderator comes from the excerpt);
  - Rohrer 2012 (abstract excerpt).
- **Not consulted:**
  - Coursera, edX, Notion and Jira archive behaviour (no primary page found);
  - Strava's year in review;
  - Monsell 2003 (abstract not reachable; the switching claim rests on Leroy 2009 alone);
  - Vacanti's books (the 85th-percentile recommendation often attributed to them is not used; the Kanban Guide's own
    85 % example is);
  - Benson's book (no WIP number is attributed to Personal Kanban).

### Limits

- **No study compares this owner's actual choices.** None compares "three different courses an hour each a day" with
  "a course a day" for adult self-study. §3.5 extrapolates from item-level interleaving and from spacing of the same
  material. The recommendation of two courses is a judgement that combines learning science with Little's Law, not a
  measured optimum.
- **Cepeda 2008 taught facts and gave a single review.** The 3-week course review applies that optimum to course
  content. The 3-month review is my extrapolation.
- **Fresh-start effects are short-lived and mostly measured on social calendars** ([Dai][dai]). They justify the
  *timing* of a prompt, not a lasting boost.
- **EVM assumes a baseline.** This app's plan moves with every re-balance. SV against the current plan therefore
  understates slip that re-planning absorbed. C12 is the remedy, if the owner wants that view.
- **Tool behaviour is as documented on the dates read.** Linear, GitHub, Things, OmniFocus, Todoist and Google change
  their products. Google's 24-colour palette was still rolling out at the time of writing.
- **The file names in "How"** come from a read-only map of the code at `ee0c57b`. They name where a change would land,
  not a reviewed design.

[linear-status]: https://linear.app/changelog/2024-03-19-custom-statuses-for-projects
[linear-status-doc]: https://linear.app/docs/project-status
[linear-updates]: https://linear.app/docs/initiative-and-project-updates
[linear-cycles]: https://linear.app/docs/use-cycles
[gh-archive]: https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project
[gh-autoarchive]: https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/archiving-items-automatically
[gh-roadmap]: https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-roadmap-layout
[gh-contrib]: https://docs.github.com/en/account-and-profile/concepts/contributions-on-your-profile
[things]: https://culturedcode.com/things/support/articles/4001304/
[omnifocus]: https://support.omnigroup.com/documentation/omnifocus/universal/4.8.5/en/perspectives/
[todoist]: https://todoist.com/help/articles/115005780689
[udemy]: https://support.udemy.com/hc/articles/231583427
[kanban-guide]: https://kanbanguides.org/english/
[vacanti-pocket]: https://prokanban.org/blog/https-prokanban-org-blog-the-kanban-pocket-guide-chapter-6-the-basic-metrics-of-flow
[vacanti-ll]: https://scrumorg-website-prod.s3.amazonaws.com/drupal/2018-05/Little%E2%80%99s%20Law%20for%20Professional%20Scrum%20with%20Kanban.pdf
[little61]: https://doi.org/10.1287/opre.9.3.383
[little11]: https://people.cs.umass.edu/~emery/classes/cmpsci691st/readings/OS/Littles-Law-50-Years-Later.pdf
[pk]: https://www.personalkanban.com/pk/primers/personal-kanban-101/
[ebs]: https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/
[nasa-evm]: https://www.nasa.gov/evm/tutorial
[gao09]: https://www.gao.gov/assets/a77186.html
[lipke]: https://www.earnedschedule.com/Docs/Schedule%20is%20Different.pdf
[kivetz]: https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf
[nunes]: https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html
[amabile]: https://www.library.hbs.edu/working-knowledge/how-small-wins-unleash-creativity
[dai]: https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Dai_Fresh_Start_2014_Mgmt_Sci.pdf
[silverman]: https://udspace.udel.edu/items/42ce576b-8e1f-429a-8541-e29e48dbcfbb
[duo-habit]: https://blog.duolingo.com/how-duolingo-streak-builds-habit
[duo-improve]: https://blog.duolingo.com/improving-the-streak
[li10]: https://my.eng.utah.edu/~cs5540/au16/readings/PersonalInformatics-Li2010.pdf
[li11]: https://res.cloudinary.com/owlstown/image/upload/v1501822904/t04gekfq9y2wppuulgbh.pdf
[gtd]: https://gettingthingsdone.com/2009/05/the-gtd-weekly-review/
[wrapped]: https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/
[shneiderman]: https://drum.lib.umd.edu/items/cd983adb-568a-47d3-b43a-1d8d8b8c72f4
[furnas]: https://pages.cpsc.ucalgary.ca/%7Esaul/581/exer.eps/4furnas86.pdf
[prodpad]: https://www.prodpad.com/glossary/now-next-later-roadmap/
[bastow]: https://www.prodpad.com/blog/invented-now-next-later/
[pmbok]: https://oreilly.com/library/view/q-as/9781628254624/a_chapter06.xhtml
[rohrer07]: https://www.gwern.net/doc/psychology/spaced-repetition/2007-rohrer.pdf
[kornell08]: https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Kornell_Bjork_2008_PsychScience.pdf
[brunmair]: https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf
[rohrer12]: https://doi.org/10.1007/s10648-012-9201-3
[dunlosky]: https://www.aft.org/ae/fall2013/dunlosky
[cepeda06]: https://escholarship.org/uc/item/3rr6q10c
[cepeda08]: https://escholarship.org/uc/item/0kp5q19x
[leroy]: https://ideas.repec.org/a/eee/jobhdp/v109y2009i2p168-181.html
[ware]: https://courses.grainger.illinois.edu/cs519/fa2017/InfoVisPerceptionForDesign-Chapter4.pdf
[colorbrewer]: https://search.r-project.org/CRAN/refmans/RColorBrewer/html/ColorBrewer.html
[tableau]: https://www.tableau.com/blog/colors-upgrade-tableau-10-56782
[gcal]: https://workspaceupdates.googleblog.com/2026/06/custom-event-colors-in-google-calendar.html
[gcal-api]: https://developers.google.com/workspace/calendar/api/v3/reference/colors
[tufte]: https://www.uxmatters.com/mt/archives/2005/12/small-multiples-within-a-user-interface.php
