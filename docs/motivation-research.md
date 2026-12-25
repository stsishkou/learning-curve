# Motivation research: moments that reward, Progress with little data, start and close the day

Fetched 2026-12-05, 06:04–06:40 UTC (09:04–09:40 Europe/Minsk), at commit `a0d0214`. This answers X1, X2 and X10 of
`docs/experience-review.md`. It builds on `docs/growing-plan-research.md` (§3.3 progress psychology, C3 flow hero, C5
landmark reviews, C6 spaced review, §6 the owner's answers) and `docs/feature-research.md` §1.3 (goal ladder), and
does not repeat them. The code was read first. The live plan was read once with `GET /api/plan` at 06:04 UTC. Nothing
was written but this file. No MCP tool that writes was called, and no plan data went into a web query.

Legend:

- **(d)** documented on the linked page, read today.
- **(d†)** documented on a page read on 4 Dec for `growing-plan-research.md`, not re-read today.
- **(s)** from a search-engine snippet, or from a page that only summarises a source I could not open.
- **(k)** my own knowledge, not re-verified. Treat it as a lead.
- **measured**: counted today from the live plan or the code. **inferred**: my design reasoning.

Concepts are numbered **M1–M6** so they do not clash with C1–C13 (growing plan) or X1–X12 (experience review).

## 1. Short answer

1. **Reward with information, not with prizes.** In 128 experiments, positive feedback raised intrinsic motivation
   (d = 0.33), while expected rewards for doing or finishing a task lowered it (d = −0.40 and −0.36). Unexpected
   rewards did nothing (d = 0.01). Feedback worded as pressure ("you should keep up the good work") undermined it
   ([Deci, Koestner & Ryan 1999][deci99], d). So each moment should say what was done and what it means for the
   course, with no points, levels or badges. The Focus line after **Готово, записать** already does this.
2. **Make loudness follow rarity.** At 12 courses a year the plan holds about 400 sessions, 130 modules, 52 weeks and
   12 finishes (inferred: the live plan's 4 courses hold 128 sessions and 42 modules, scaled to 12). A session stays a
   tick, a module gets a line, a week gets a line on Monday, a course gets the one card with motion. Streak
   milestones come at growing gaps, because each extra unit of a long streak is worth less ([Duolingo 2024][duo-jp],
   d).
3. **Count the streak in weeks, scale it to the plan, give it slack, and never announce a break.** A broken streak
   that is pointed out lowers engagement, more so when people blame themselves, and less when the streak can be
   repaired ([Silverman & Barasch 2023][silverman], d). Goals with a few "emergency" skips were met up to 40 % more
   often ([Sharif & Shu, UCLA Anderson Review][sharif], d). Strava already counts weeks ([Strava][strava-streaks], d).
   GitHub's daily streak counter drove weekend work and one-commit days, which fell when it was removed ([Moldon et
   al. 2021][moldon], d).
4. **Stage Progress by data, as health products do.** Apple shows Trends only after 6 months of activity
   ([Apple][apple-activity], d). Garmin needs three weeks of sleep data for HRV Status and shows "No status" until then
   ([Garmin][garmin-hrv], d). RescueTime calls the first week "a baseline" ([RescueTime][rescuetime], d). The app
   already gates its forecasts at 6 logged sessions (`MIN_LOGGED`), but every Progress card draws its full canvas
   from day one. Hide a card until it has enough points, and put one line in its place that says what unlocks it.
5. **At day 10, show what is done. At month 6, show what is left.** Early in a goal, attention on progress made
   works better; near the end, attention on what remains does ([Koo & Fishbach 2012][koo], d). Motivation can dip
   halfway ([Bonezzi et al. 2011][bonezzi], d), which is where the module, a smaller goal, should lead.
6. **Close the day; do not open it.** Making a specific plan for an unfinished goal removed its intrusive thoughts
   ([Masicampo & Baumeister 2011][masicampo], d). Writing tomorrow's to-do list for 5 minutes at bedtime cut the time
   to fall asleep by about 9 minutes against writing what was done ([Scullin et al. 2018][scullin], d). The calendar
   already holds tomorrow's plan, so a morning ritual adds little. The shortest useful form is a strip after the
   day's last session: settle what is still open in one tap each, see tomorrow's first session, and optionally write
   one line. If nothing is open, it asks nothing.
7. **The edge over the market is the payload.** The products checked reward activity: days, minutes, tasks or
   uploads. None knows a dated finish, a weekly budget or a forecast band. learning-curve can put real numbers into
   each moment ("модуль за 3 ч 40 мин при плане 3 ч", "курс готов на 9 дней раньше плановой даты", "прогноз сдвинулся
   на 2 дня раньше"), scale the streak to the plan's own weeks, and re-place leftovers inside the budget instead of
   rolling them to tomorrow.

## 2. The plan at day 12

Measured from `GET /api/plan` at 2026-12-05 09:04 Minsk:

- 128 sessions (131 h) in 4 courses, 42 modules, plan end 9 Mar 2027.
- One course is active: **Certified Partner Specialist: Gemini**, 10 of 37 sessions done, 5 of 13 modules done. The
  other three start on 4 Jan 2027.
- All 10 done sessions have a logged length; 6 were measured by the Focus stopwatch.
- Six of the ten started at 22:00 or later. The owner studies late at night.
- Week of 23 Nov: 2 h planned, 2 h done, 3,5 h spent. Week of 30 Nov: 11 h of 12 h done by Saturday morning.
- `weekNotes` is empty: neither week has a review.

So five module finishes and a week close to budget have passed with no response except the module review offer.

## 3. X1. Moments that reward

### 3.1 What the code does today

`experience-review.md` X1 lists what is seen. Read in the code, four more facts matter:

- **The pop plays only in a list or grid on screen.** `useJustDone` (`modules/planner/src/shared/lib/use-just-done.ts`)
  marks an event that turned done between two renders, for 1,2 s. `DoneMark.tsx` then plays `lc-done-pop` and the week
  grid plays `lc-done-glow` (`packages/ui/src/theme.css`, both under `prefers-reduced-motion: no-preference`).
- **Focus already gives informational feedback.** After **Готово, записать**, the status line reads «"…" пройдена,
  записано 1 ч 13 мин», the ratio to the plan, and «темп курса ×1,15 · n 10» (`FocusPage.tsx`, `focus_logged`,
  `focus_logged_pace_course`). This is the right kind of reward: a fact about competence.
- **The only words about a finished module are framed as a question.** `ReviewBar.tsx` says «Модуль «…» пройден.
  Запланировать три коротких повтора…?». It is folded with the overdue and unlogged bars into **Ждут ответа: N**
  (`NoticeFold.tsx`), and its close button means **Не нужно для этого модуля**.
- **The week is framed as a debt, and missed days are red.** `LastWeekBar.tsx` says «Итоги прошлой недели (…) ещё не
  подведены». `StudyStreak.tsx` draws a missed day in a tint of `--today`, the red of lateness. The research below
  warns against pointing at breaks.

### 3.2 Research

**Informational vs controlling feedback.**

- The 1999 meta-analysis of 128 studies ([Deci, Koestner & Ryan][deci99], d):
  - Engagement-, completion- and performance-contingent rewards lowered free-choice intrinsic motivation (d = −0.40,
    −0.36, −0.28). So did all tangible and all expected rewards.
  - Positive feedback raised free-choice behaviour (d = 0.33) and self-reported interest (d = 0.31). It helped
    college students more than children.
  - Unexpected tangible rewards had no effect (d = 0.01, CI −0.20 to 0.22).
  - The same words can inform or control. In the studies cited, "Excellent, you should keep up the good work" was the
    controlling form, and a score with "considerably above average" the informational one. The controlling form led
    to less intrinsic motivation in both studies.
- **Measuring has a cost.** In six experiments, measuring an activity made people do more of it but enjoy it less, as
  it began to feel like work ([Etkin 2016][etkin], d). A press summary says the cost disappeared when people were
  pointed at what they learned rather than at output (s).
- **Self-determination theory** names autonomy, competence and relatedness as the needs that rewards help or thwart
  ([Deci, Koestner & Ryan][deci99], d, the "Interpersonal Contexts" section). For one adult learner, competence
  feedback and autonomy (the owner sets the rules and can turn the noise down) are the levers. Relatedness is out of
  scope.

**Goal gradient, small areas and the middle.**

- Effort rises as the goal nears, and drops back after the reward: the post-reward reset ([Kivetz et al. 2006][kivetz],
  d†). This is already in `growing-plan-research.md` §3.3.
- **Small-area hypothesis.** Motivation is higher when attention goes to whichever is smaller: progress made or
  progress left. Early on, "20 % done" beats "80 % left"; near the end, the reverse. The mechanism is an illusion of
  fast progress ([Koo & Fishbach 2012][koo], d).
- **Stuck in the middle.** Motivation can be higher far from and close to the end, and lower about halfway
  ([Bonezzi, Brendl & De Angelis 2011][bonezzi], d).

**Fresh starts.**

- Goal actions rise after temporal landmarks, briefly ([Dai, Milkman & Riis 2014][dai14], d†).
- Pointing at a landmark that starts a new period raised the intention to start a goal, partly by separating people
  from their "past, imperfect self" ([Dai, Milkman & Riis 2015][dai15], d). So a Monday after a bad week should open a
  new week, not report the bad one.

**Streaks and broken streaks.**

- Across seven studies, intact streaks shown in a log raised later engagement compared with broken ones. A streak is
  three or more repeats in a row. The effect grew when people blamed themselves for the break, and shrank when they
  could repair it. It depended on how the log looked, not on what people actually did ([Silverman & Barasch
  2023][silverman], d).
- INSEAD's summary of the paper ([INSEAD Knowledge][insead], d) adds:
  - In one study, 66,23 % chose another strength exercise with an intact streak, against 57,86 % with a broken one,
    after doing the same exercises.
  - Almost half would do something unpleasant, such as watching an ad, to keep or repair a streak.
  - Advice to designers: do not notify a break; define streaks more broadly, "weekly rather than daily"; help people
    see a break as partly outside their control; offer repair.
- **Slack helps.** In a month-long step challenge, goals of 7 days a week with 2 "emergency" skips were met up to 40 %
  more often than an easy (5 days) or a hard (7 days) goal. The day after a miss, people met the goal on 55 % of days
  with weekly reserves, 44 % with the easy goal and 37 % with the hard one ([Sharif & Shu, UCLA Anderson
  Review][sharif], d; the paper is JMR 54(3), 2017).
- **Habits survive a miss.** "Missing one opportunity to perform the behaviour did not materially affect the habit
  formation process" ([Lally et al. 2010][lally], s). The paper could not be opened.
- **Streak counters steer behaviour.** When GitHub removed its daily streak counters without notice in May 2016, long
  streaks were abandoned, weekend activity fell, days with a single contribution became rarer, and some people
  publicly chasing 100 days in a row quit ([Moldon, Strohmaier & Wachs, ICSE 2021][moldon], d). GitHub's own reason:
  the new graph "focuses on the work you're doing rather than the duration of your activity" ([GitHub
  2016][gh-2016], d).

### 3.3 What the market does

| Product | What it rewards | Unit and bar | How a break is handled | Documented numbers or warnings |
|---|---|---|---|---|
| Duolingo | Daily streak, milestone animation | A day with a lesson | Up to two Streak Freezes equipped in advance; a Weekend Amulet was tested in 2017; paid repair (s) | Animation: +1,7 % of new learners still active 7 days later. Two freezes: +0,38 % daily active learners. A 7-day streak: 3,6× more likely to finish the course ([2022][duo-habit], d). Weekend Amulet: +4 % back a week later, −5 % lost streaks; Streak Wager: +14 % day-7 retention ([2017][duo-2017], d) |
| Apple Fitness | Three daily rings, awards, streaks | A ring goal a day, settable per weekday | Pause the rings "for up to 90 days without breaking your award streak" ([Apple][apple-goals], d); reasons named: rest day, injury, a day off ([newsroom 2024][apple-news], d) | "Every Monday, you're notified about the previous week's achievements" ([Apple][apple-goals], d) |
| Strava | Weekly streak, banners | Any activity of 60 s or more, Monday to Sunday | Uploading a missed activity after the week ends restores the streak | Banners in weeks 2–5 and at 10, 15, 25 weeks and 1, 2, 3 years; "no feature available to disable these notifications" ([Strava][strava-streaks], d, published 17 Sep 2026) |
| Todoist Karma | Points, 8 levels from Beginner to Enlightened, daily and weekly streaks | Tasks done against a daily and weekly goal | Days off and Vacation mode keep streaks; support restores only the most recent break, on paid plans | "You lose Karma points when you have tasks that are five or more days overdue"; Karma can be switched off ([Todoist][todoist-karma], d) |
| Things 3 | Nothing explicit | — | — | The Logbook keeps every completed or cancelled item "indefinitely" ([Things][things], d). No streak or points that I could find (k) |
| GitHub | The contribution graph | A day with a contribution | Streak counters removed in 2016 | See §3.2 ([GitHub][gh-2016], [Moldon][moldon], d) |
| Forest | A tree that grows during focus; coins plant real trees | A focus session | "Open another app, and the tree dies." "Dead trees stay in your forest as an honest record of the journey" ([Forest][forest], d) | Coins buy up to 5 real trees with Trees for the Future (d) |
| Coursera | A progress bar per course and the recommended next item ([Coursera 2016][coursera-2016], d) | A course's items | — | Goal reminders made a learner 7 % more likely to finish ([Coursera Engineering][coursera-goals], s, page returned 403) |

### 3.4 Where these rewards backfire

- **Fear of loss stops people starting.** Duolingo writes that "the fear of losing a streak could prevent learners
  from even attempting one", and that a broken streak "can … feel quite demotivating" ([Duolingo 2022][duo-habit],
  d).
- **The metric gets gamed.** GitHub's counter produced one-contribution days and weekend work that vanished with it
  ([Moldon][moldon], d). Strava's bar is one activity of 60 s a week ([Strava][strava-streaks], d), so a walk to the
  shop keeps a training streak (inferred).
- **Punishment makes the reward controlling.** Todoist takes Karma away for tasks five days overdue
  ([Todoist][todoist-karma], d). Forest keeps dead trees on display ([Forest][forest], d). Both are the "pressure"
  form of feedback that undermined motivation in [Deci et al.][deci99] (d).
- **No way to turn it down.** Strava's streak banners cannot be disabled ([Strava][strava-streaks], d).
- **Measuring turns study into work.** Counting hours alone risks Etkin's cost ([Etkin][etkin], d). The moment should
  also name what was learned: the module's title, and later the note (X8).
- **Bingeing.** "Learners who binge on Duolingo lessons were much more likely to abandon the app than learners who
  pace themselves appropriately" ([Duolingo 2017][duo-2017], d). A reward for exceeding the budget would teach the
  wrong thing; the weekly budget is a ceiling as well as a target.

### 3.5 Where the market falls short for a self-directed learner with several courses

- **The unit is activity in one app,** not progress toward several dated finishes. Duolingo counts one course,
  Coursera one course at a time, Apple and Strava minutes, Todoist tasks.
- **The bar is fixed.** A day, 60 s, five tasks. It does not know that one week holds 6 h of study and the next 12 h,
  or that a holiday week holds none.
- **Breaks are repaired by money, support or not at all:** paid repair at Duolingo (s), a support request on a paid
  plan at Todoist (d), a manual upload at Strava (d).
- **Nothing says what a finish means.** No product checked can say "this course ended 9 days before its planned
  finish, at ×1,15 of the planned time", because none holds the plan or the real lengths together.

#### Conclusion

**What.** A ladder of moments, loudness inverse to frequency, each carrying facts:

| Moment | How often at 12 courses a year (inferred) | Response | Says (ru) | Where |
|---|---|---|---|---|
| Session done | ~8 a week | Today's pop and glow; the Focus line | «"…" пройдена, записано 1 ч 13 мин · ×1,22 · обычно ×1,15» (exists) | Grid, Today, Focus |
| Module done | ~2–3 a week | The row ticks in **Цели недели**; one results line | «Модуль «Tools» пройден: 3 занятия, 3 ч 40 мин при плане 3 ч» | Side panel, results line |
| Week | 1 a week | A results line on Monday | «Прошлая неделя: 11 ч из 12 ч · серия 2 недели» | Plan, above the calendar |
| Course done | ~1 a month | The finish card in the course colour, one short burst | «Gemini пройден за 4 недели: 40 ч при плане 37 ч, на 9 дней раньше плановой даты» | Plan, then the **Пройдено** logbook |
| Streak milestone | 5 a year | A mark inside the week line, no card | «серия 13 недель» | Week line |

Rules for every moment:

1. **State facts and consequences; never press.** No «Так держать!», no «должны», no «серия под угрозой», no
   exclamation marks.
2. **No points, levels or collections.** They are expected, completion-contingent rewards (d = −0.36, [Deci][deci99]).
3. **No moment for exceeding the budget,** and none for a break.
4. **One setting, Отклик: тихий / обычный.** Тихий keeps the lines and drops the glow and the burst. Reduced motion
   drops all motion, as `theme.css` already does.
5. **A course finish starts the next goal** (C9 **Взять следующий**), because motivation resets after a reward
   ([Kivetz][kivetz], d†).

**Why.** Informational feedback raises motivation and pressure lowers it ([Deci][deci99], d). Frequent moments must be
quiet or they become noise; Duolingo's own note on shrinking marginal value supports growing milestone gaps
([Duolingo 2024][duo-jp], d). Broken streaks should not be pointed at ([Silverman & Barasch][silverman], d).

**How.** Concepts M1, M2, M3 and M6 (§6).

## 4. X2. Progress with little data

### 4.1 What the code does today

- **Some gating exists, inside cards.** `MIN_LOGGED = 6` (`packages/plan-domain/src/core/accuracy.ts`). Below it,
  **Прогноз по вашему темпу** says «темп — с 6 записанных» (`PaceForecast.tsx`), and the ratio strip and the trend
  say «обычное занятие — с 6 записанных» and «Линия начнётся, когда записанных будет 6: осталось N»
  (`RatioStrip.tsx`, `BiasTrend.tsx`).
- **No card hides itself.** `DashboardPage.tsx` always renders `StatTiles`, `StudyStreak`, `WeekOutcomes`, `BurnUp`,
  `PaceForecast`, `RatioStrip`, `BiasTrend`, `WeeklyLoad`, `CourseBars` and `ModuleOverruns`, whatever the history.
- **The hero is the whole-plan share.** `StatTiles.tsx` leads with **Выполнено** and a ring of done ÷ planned hours of
  the whole plan.

### 4.2 How products stage their statistics

| Product | What needs history | Threshold before it shows | What stands in meanwhile |
|---|---|---|---|
| Apple Fitness | Trends | "If you've tracked at least 6 months of activity, it displays daily trend data"; it compares the last 90 days to the last 365 ([Apple][apple-activity], d) | Not stated on the page; community threads say Trends is simply absent (s) |
| Apple Watch | Training load | Last 7 days against the previous 28 ([Apple][apple-load], [newsroom][apple-news], d) | Threshold not stated (d) |
| Garmin | HRV Status | "three weeks of consistent sleep data" ([Garmin][garmin-hrv], d) | The status **No status**: "insufficient data to generate a seven-day average" (d) |
| Oura | Readiness contributors | "up to two weeks for the Oura App to learn your average values" ([Oura][oura], d) | Not stated (d) |
| WHOOP | Recovery | The first four days (s, a WHOOP podcast page) | The score is greyed out (s) |
| Strava | Fitness & Freshness | Subscription; heart rate or perceived exertion, or power; at least 10 rides with both measures to estimate load without power ([Strava][strava-ff], d) | — |
| RescueTime | Weekly patterns | "Your first week of data is a baseline" ([RescueTime][rescuetime], d) | The Dashboard of today: "a summary of what happened today" (d) |
| Anki | Retention | Today's stats are "not a reliable overall indicator"; single-day retention is noisy, monthly is better ([Anki][anki-stats], d). FSRS needs more than "a few hundred" reviews ([Anki][anki-options], d) | **Today**: "a brief list of textual statistics" at the top ([Anki][anki-stats], d) |

**Pattern.** A statistic that compares you with yourself waits for a baseline, and the wait is stated in days or
weeks. Before that, the product shows today's facts as text.

### 4.3 Progressive disclosure and empty states

- Progressive disclosure "defers advanced or rarely used features to a secondary screen". The split between initial
  and secondary must be right, and "It must be obvious how users progress" to the second level. More than two levels
  "typically have low usability" ([Nielsen 2006][nng-pd], d).
- Empty states should (1) say the system's status, since "Totally empty states cause confusion"; (2) teach in context;
  (3) give a direct path to the task that fills them ([Kaplan 2021][nng-empty], d).
- Applied to Progress: two levels only. Level one is the hero and the cards that have enough data. Level two is
  **Подробно**, where the analyst cards live. A locked card is one line, not an empty canvas: what it will show, when,
  and the action that fills it.

### 4.4 How many points a chart needs

- **Run charts.** A shift is "six or more data points" on one side of the centre line; a trend is "five or more data
  points constantly going up or constantly going down" ([IHI, Lloyd][ihi], d). IHI slides put "ideally 10–15" points
  before building a run chart (s).
- **Weekly charts** therefore say little before 5–6 weeks and support a claim ("часы растут") only from about 8–10
  weeks (inferred from IHI's rules).
- **Per-session ratios** already wait for 6 logged sessions per course (`MIN_LOGGED`), which matches the shift rule.
- **Daily noise.** Anki tells its users to judge retention monthly, not daily ([Anki][anki-stats], d). A daily heatmap
  is history, not a trend.

### 4.5 What a learner should see first

**At 10 days** (this plan today, measured in §2):

1. **Эта неделя: 11 ч из 12 ч**, a bounded goal close to done.
2. The active course as progress made: **Gemini: 10 из 37 занятий · 5 из 13 модулей** (small area early,
   [Koo & Fishbach][koo], d).
3. **Серия: 2 недели** (M1).
4. The forecast for Gemini, which already has 10 logged sessions: «50 % — к …, 90 % — к …».
5. One line per locked card: «Недели: план и что получилось — с 4-й недели (ещё 2)».

**At 6 months** (about 24 weeks, 4 courses finished, 2–3 active; inferred from a course a month):

1. **Эта неделя** against the budget, with the strip of the last 12 weeks (C3).
2. Active courses as what is left, nearest finish first, each with its health (C10): «осталось 6 ч · прогноз к 14
   мар». Courses past halfway show "left", courses before halfway show "done" ([Koo & Fishbach][koo], d).
3. **Пройдено: 4 курса**, weeks per course, the streak in weeks.
4. Trends unlocked: hours a week, plan against done, the pace trend.
5. The month review at the month's landmark (C5).

#### Conclusion

**What.** Stage Progress by data, with one rule per card:

| Card | Shows from | Before that, one line says |
|---|---|---|
| **Эта неделя**, active course rows, streak in weeks | Day one | — |
| Pace and forecast per course (`PaceForecast`) | 6 logged sessions of the course (exists) | «темп — с 6 записанных» (exists) |
| `WeekOutcomes`, `WeeklyLoad` as charts | 4 weeks with a done session | «появится с 4-й недели (ещё N)» |
| Any trend claim in words | 8 weeks | — |
| `BurnUp` with its 50–90 % band | 6 logged sessions in the plan | «прогноз появится с 6 записанных» |
| Finishes, weeks per course (C3) | The first finished course | «после первого пройденного курса» |
| `RatioStrip`, `BiasTrend`, `ModuleOverruns`, the table | Always, but under **Подробно** | — |

**Why.** Health products wait for a personal baseline and say so ([Apple][apple-activity], [Garmin][garmin-hrv],
[Oura][oura], d). Run-chart rules need 5–6 points for a signal ([IHI][ihi], d). Two disclosure levels, and empty
states that state status and give a path ([NN/g][nng-pd], [NN/g][nng-empty], d).

**How.** Concept M5 (§6), together with C3.

## 5. X10. Start and close the day

### 5.1 What the code does today

- The morning has **Сейчас** or **Дальше** with the countdown, and **Сегодня** with each session's state
  (`NowNext.tsx`). The calendar already says when each session is.
- A session left unticked after its end becomes **Прошедших занятий без отметки: N** the next time the page opens
  (`OverdueBar.tsx`, `PlannerPage.tsx`), folded into **Ждут ответа**.
- Each open row in **Сегодня** has a menu: done, skip, **move to the next free slot** (`menuOf` in `NowNext.tsx`).
- Nothing marks the end of the study day. The owner's sessions often end after 23:00 (§2).

### 5.2 What the market does

| Product | Morning | Evening | What happens to unfinished work |
|---|---|---|---|
| Sunsama | Guided planning, "the five Ps": process yesterday, plan, prioritize, prepare, publish to Slack ([Sunsama][sunsama-plan], d) | Shutdown after a set end of day (default 5:00 PM): **Today in review** (total time, what was worked on, what was not finished), then publish highlights and «Done for the day»; a reflection that starts "Today was…" ([Sunsama help][sunsama-shutdown], d) | Unfinished tasks "roll over to the next day as usual"; the reminder can be snoozed 30 min or dismissed (d) |
| Akiflow | Daily Planning: yesterday's recap, check the Inbox and the week's and month's to-dos, choose a focus, plan the shutdown ([Akiflow][akiflow], d) | Daily Shutdown: check what was done, "analyze how you spend your time", "Rate your Day", plan tomorrow (optional) (d) | An incomplete shutdown "becomes the first step of the next day's Daily Planning" (d) |
| Things 3 | Review **Today** each morning; keep it to what you will work on ([Things][things], d) | **This Evening** as a section of Today (d) | Unfinished items can be rescheduled (d) |
| Cal Newport (2009) | — | Update task lists, review the calendar two weeks ahead, review the plan, then say "schedule shutdown, complete"; doable "in 5 minutes"; its purpose is trust that nothing is forgotten ([Newport][newport], d) | Captured in the lists before stopping (d) |
| Routine | Not read; its board lists "Daily/weekly review & shutdown" with 25 votes, planned (`feature-research.md` §1.3, s) | — | — |

### 5.3 Research

- **Unfinished goals intrude; a plan stops it.** Unfulfilled goals caused intrusive thoughts, higher accessibility of
  goal words and worse performance on other tasks. Making specific plans for them removed all three. The benefit
  tracked how earnestly people planned ([Masicampo & Baumeister 2011][masicampo], d).
- **Write tomorrow, not today.** 57 adults wrote for 5 minutes before a night in the sleep lab. Those who wrote a
  to-do list fell asleep in 15,8 min, those who wrote what they had completed in 25,1 min (d = 0.63). The more
  specific the to-do list, the faster they slept ([Scullin et al. 2018][scullin], d). The study had no no-writing
  control (d).
- **The calendar is already a plan.** If-then plans ("when X, I will Y") had a medium-to-large effect on reaching
  goals, d = .65 over 94 tests ([Gollwitzer & Sheeran 2006][gollwitzer], d). A session with a day and an hour is such
  a plan. A morning ritual that re-plans it duplicates work the placers did.
- **Reflection helps once there is experience.** Articulating what was learned helped more than extra practice, once
  people had some experience, through better task understanding and higher self-efficacy ([Di Stefano et
  al.][distefano], d, abstract only).
- **Time management helps wellbeing more than output.** Across 158 studies it related moderately to job performance,
  academic achievement and wellbeing, and seemed to raise life satisfaction more than performance ([Aeon, Faber &
  Panaccio 2021][aeon], d, abstract). (The study count is from the press release, s.)
- **Lack of time is the first barrier to reflection** in personal informatics (10 of 68 people, [Li et al.
  2010][li10], d†).

### 5.4 Help or fatigue?

- **For this learner, a morning ritual is mostly duplication.** The day was planned by the placers and is on the
  calendar (Gollwitzer, d). Sunsama's and Akiflow's mornings build a day from an inbox of tasks; this plan has no
  inbox.
- **An evening close helps exactly when something is open.** An open session is an unfinished goal; settling it is
  the specific plan Masicampo and Baumeister measured. Showing tomorrow's first session is the to-do list Scullin
  measured, and for an owner who studies at 23:00 the close sits right before sleep.
- **Fatigue comes from steps and from debt.** Akiflow's shutdown has a rating and a time analysis, and a skipped one
  is carried into the next morning (d). Sunsama asks for highlights and a reflection every day (d). Li et al. found
  time the first barrier (d†). The app already has **Ждут ответа**; a daily duty on top of it would grow the pile.

#### Conclusion

**What.** The shortest form that helps:

1. **No morning ritual.** **Сейчас / Дальше** and **Сегодня** stay as they are. On Monday the week line (M2) is the
   only addition.
2. **A close strip, not a dialog,** in **Сегодня** after the day's last session has ended:
   - each open session with ✓, **Пропустить**, **Перенести**, one tap each;
   - one line about tomorrow: «Завтра: 2 занятия, 2 ч · первое в 11:00»;
   - an optional note (X8), offered, never required.
3. **When nothing is open, it asks nothing:** «День закрыт: 3 из 3 · завтра 2 занятия с 11:00». That line is also the
   day's quiet reward.
4. **Ignoring it costs nothing new:** tomorrow the same sessions appear in the existing **Прошедших занятий без
   отметки** bar. The close moves an existing question to the evening; it adds none.
5. **Target: under 30 seconds,** no rating, no time analysis (Focus has logged it), no recap of what was done.

**Why.** Plans for open goals free the mind ([Masicampo][masicampo], d); tomorrow's list beats a list of what was done
at bedtime ([Scullin][scullin], d); the calendar is already the morning plan ([Gollwitzer][gollwitzer], d); extra
steps and carried-over duties are where fatigue comes from ([Akiflow][akiflow], d).

**How.** Concept M4 (§6).

## 6. Concepts for learning-curve

Every concept keeps the rules in `CLAUDE.md`: plan data changes only through a `PlanChange`, UI strings go into ru, en
and es, and every motion has a reduced-motion form. A per-browser preference (like icons-only) is not plan data and
needs no `PlanChange`. Rules shared by the planner and the dashboard go into `packages/plan-domain/src/insights`,
because modules never import each other.

### M1. A streak of weeks, scaled to the plan, with a spare week

The owner chose weeks that met a minimum on 4 Dec (`growing-plan-research.md` §6, answer 5). This makes it concrete.

- **A week counts** when its done hours reach the minimum. Recommended minimum: half of the hours the week planned,
  and at least one session (inferred). A week with nothing planned, such as a holiday week, is skipped, as a day with
  nothing planned is skipped today (`insights/streak.ts`).
- **A spare week** (**запасная неделя**): one every 8 weeks. A week under the minimum uses it, and the run goes on.
  The spare refills 8 weeks later. Using it has a cost (it is gone), as in Sharif and Shu's reserves.
- **Repair inside the week.** A session moved into the week and done before Sunday ends counts. Strava restores a week
  the same way ([Strava][strava-streaks], d).
- **A break is never announced.** The Monday after a broken week, the week line opens the new week: «Новая неделя: 10
  ч в плане». Progress shows «Серия: 0 недель · лучшая: 6» without colour.
- **Milestones** at 4, 8, 13, 26 and 52 weeks, as a mark in the week line.
- **The daily heatmap stays as history**, with missed days in a neutral hatch instead of the `--today` tint.

| | |
|---|---|
| **Surface** | Progress (`StudyStreak.tsx` headline), Plan (the week line of M2) |
| **Backing** | Broken streaks pointed at lower engagement; repair softens it; weekly, not daily ([Silverman & Barasch][silverman], [INSEAD][insead], d). Emergency reserves: up to 40 % more goals met, faster rebound ([Sharif & Shu][sharif], d). Strava's weekly streak and late-upload repair ([Strava][strava-streaks], d). Fresh start framing ([Dai 2015][dai15], d) |
| **Replaces** | The day streak as the headline (`studyStreak().current`); the red tint of missed days |
| **Risk** | A derived minimum moves when the week is re-planned; freeze it at Monday 00:00 for that week. Ticking without studying keeps the run: send no "streak at risk" prompt on Sunday night, the nudge that drove GitHub's one-commit days |
| **Size** | S with a derived minimum (`weekStreak(plan, now)` in `insights/streak.ts`, tests in `streak.test.ts`, the card, messages). M if the owner wants to set it: a `plan.weekMinimum` change in `core/changes.ts` with schema, guide and `parseChange`, and a field beside **Часов учёбы в неделю** in `SettingsDialog.tsx` |
| **Competitive edge** | Duolingo needs a lesson a day, Strava 60 s a week, Apple a ring a day, Todoist a task count. None scales the bar to the plan's own week, so none asks less of a light week and nothing of a holiday week. Spare weeks are free here; Duolingo's repair is paid (s), Todoist's goes through support (d) |
| **Decision** | (a) The minimum: half of the week's planned hours, a fixed number of hours, or a number of sessions? (b) Spare weeks: one per 8 weeks, another rate, or none? |

### M2. Results apart from duties

**Ждут ответа** holds what needs an answer. Results get their own quiet line above it.

- **Duties stay folded:** overdue, unlogged, calendar events held for review, changes made in other apps.
- **Results go in one line,** in done ink, first on Monday:
  - the week: «Прошлая неделя: 11 ч из 12 ч · серия 2 недели · Итоги →»;
  - a finished module: «Модуль «Tools» пройден: 3 занятия, 3 ч 40 мин при плане 3 ч · Запланировать повторы».
- `LastWeekBar.tsx` changes from a debt («ещё не подведены») to a result with the review as an optional link. Closing
  it means "seen", not "declined".
- `ReviewBar.tsx` leads with the finish and its numbers; **Запланировать повторы** stays its action.

| | |
|---|---|
| **Surface** | Plan (`NoticeFold.tsx`, `LastWeekBar.tsx`, `ReviewBar.tsx`, `PlannerPage.tsx`) |
| **Backing** | Positive informational feedback raises motivation; pressure lowers it ([Deci][deci99], d). Apple reports the previous week every Monday ([Apple][apple-goals], d) |
| **Replaces** | The module finish and the week result as items of **Ждут ответа** |
| **Risk** | Two lines when results and duties coexist. Keep results to one line; extra results fold into it («и ещё 2 модуля») |
| **Size** | S: UI and messages only; the numbers come from `weekReview()` and `moduleOverruns()` |
| **Competitive edge** | Sunsama and Akiflow put the look back inside a ritual the person must run (d). Here the result arrives with its numbers before anything is asked |
| **Decision** | — |

### M3. The moments ladder, with one setting

The table in §3 Conclusion, built:

- **Session:** unchanged (`lc-done-pop`, `lc-done-glow`, the Focus line).
- **Module:** its row in **Цели недели** (`GoalLadder.tsx`) pops as it ticks; M2's line names it.
- **Week:** when the week's done hours reach its planned hours, the budget bar (`BudgetPanel.tsx`) glows once in the
  done colour. Monday gets M2's line.
- **Course:** the finish card of C5, in the course colour, with one burst of at most 900 ms. It shows weeks, hours
  planned and spent, pace, and the finish against the planned finish (`calendar.finish`). It ends with
  **Запланировать повторения** (C6) and **Взять следующий** (C9).
- **Milestone:** a mark in the week line (M1).
- **Отклик: тихий / обычный,** kept per browser like icons-only. Тихий keeps the lines and drops glow and burst.
  Reduced motion drops all motion.
- **Detection** is pure and lives in `packages/plan-domain/src/insights/moments.ts`: module, course and week-met
  events between two plans. A planner hook compares them across renders, as `useJustDone` does, and remembers the
  ones shown per browser, as `use-dismissed-reviews.ts` does, so a reload does not replay them. Undoing the tick that
  caused a moment withdraws it.

| | |
|---|---|
| **Surface** | Plan (grid, **Цели недели**, budget bar, the finish card), Focus (unchanged), Progress (the **Пройдено** logbook) |
| **Backing** | Informational feedback (d = 0.33) vs completion-contingent rewards (d = −0.36) ([Deci][deci99], d); measuring can turn study into work, a learning frame avoids it ([Etkin][etkin], d; s for the moderator); post-reward reset ([Kivetz][kivetz], d†); Duolingo's milestone animation lifted new learners' week-1 retention by 1,7 % ([Duolingo][duo-habit], d) |
| **Replaces** | Silence after a module, a week and a course |
| **Risk** | A moment caused by an MCP update or another device arrives without the person's act: show it as a line, never a burst. A wrongly ticked last session triggers the card: undo withdraws it. Moments must not reward going over the budget |
| **Size** | M. Module and week are S. The course card needs C1 (Done state) and C5 (the card) |
| **Competitive edge** | Each moment carries numbers only this app has: real lengths, the planned finish, the budget. Apple, Strava and Duolingo celebrate volume; none can say "9 days before the planned finish" |
| **Decision** | How loud is a course finish: a card with one burst, or a card only? (`experience-review.md` §7, question 1) |

### M4. Закрыть день

The conclusion of §5, built in the side panel.

- **When:** after the end of the day's last session, until midnight. If the last session ends after 23:30, at its
  end.
- **What:** in **Сегодня** (`NowNext.tsx`), a strip «Закрыть день: осталось 1 занятие» with ✓, **Пропустить** and
  **Перенести** on each open row (the existing `SessionActions`), and «Завтра: 2 занятия, 2 ч · первое в 11:00».
- **Перенести** uses the next free slot, as today. When that slot breaks the week budget or the day limit, it offers
  **Перебалансировать** with the priced preview instead.
- **Nothing open:** «День закрыт: 3 из 3 · завтра …», no buttons.
- **The note (X8)** is a field under the strip, offered, never required.

| | |
|---|---|
| **Surface** | Plan side panel (`NowNext.tsx`, `PlannerPage.tsx`); the phone home of X11 later |
| **Backing** | Plans for unfinished goals remove their intrusions ([Masicampo & Baumeister][masicampo], d); a to-do list at bedtime beats a done list (d = 0.63, [Scullin][scullin], d); the calendar is already an if-then plan ([Gollwitzer & Sheeran][gollwitzer], d); a 5-minute close ([Newport][newport], d); reflection after experience ([Di Stefano][distefano], d) |
| **Replaces** | The morning's **Прошедших занятий без отметки** for sessions settled the night before |
| **Risk** | Review fatigue if it grows steps. Hold it to the open sessions, one line about tomorrow and an optional note. It never opens a dialog and never carries into the morning as a ritual |
| **Size** | S with the existing actions; M with the note (X8 adds a `PlanChange`) |
| **Competitive edge** | Sunsama rolls unfinished work over (d) and Akiflow carries the ritual itself over (d). Here a leftover is re-placed inside the budget and day limit, with its cost shown before it is applied |
| **Decision** | (a) Show the strip after the last session, or at a fixed hour? (b) Offer the note there, or only in Finish? |

### M5. Progress that grows with its data

- **One stage rule** in `modules/dashboard/src/pages/dashboard/model/stages.ts`: weeks with a done session, logged
  sessions per course, finished courses. It decides which card shows (table in §4 Conclusion).
- **A locked card is one line,** with its unlock condition and the action that fills it: «Недели: план и что
  получилось — с 4-й недели (ещё 2)», «Прогноз — с 6 записанных · Отмечайте время в фокусе».
- **Two levels only.** The analyst cards (`RatioStrip`, `BiasTrend`, `ModuleOverruns`, the table) live under
  **Подробно** at every stage.
- **The course row changes frame at halfway:** «сделано 10 из 37» before, «осталось 6 ч» after.
- **The hero** is C3's once C1 lands. Until then, **Эта неделя** replaces **Выполнено** as the first tile.

| | |
|---|---|
| **Surface** | Progress (`DashboardPage.tsx`, `StatTiles.tsx`, every widget's empty state) |
| **Backing** | Health products wait for a baseline and say so ([Apple][apple-activity], [Garmin][garmin-hrv], [Oura][oura], [RescueTime][rescuetime], d); run-chart rules ([IHI][ihi], d); two levels and empty states that state status and give a path ([NN/g][nng-pd], [NN/g][nng-empty], d); small areas ([Koo & Fishbach][koo], d) |
| **Replaces** | Seven full-size canvases for two weeks of data; the whole-plan share as the hero |
| **Risk** | A card that appears later can surprise. Each unlock is stated in advance, and the first appearance is a one-line mention in the week line |
| **Size** | S for the stages and the lines; M with C3 |
| **Competitive edge** | Apple, Garmin and Oura gate health metrics; no learning tool checked says when its forecast becomes trustworthy. This app already computes that point (`MIN_LOGGED`) and can say it everywhere |
| **Decision** | Do the analyst cards stay under **Подробно** for good, or return to the first screen once unlocked? |

### M6. The forecast as the payload of the week

- The week line (M2) and the course card (M3) carry the forecast's move for each active course: «Прогноз «Gemini»: 23
  дек → 21 дек (50 %)».
- **Weekly only,** not per session: sessions are noisy, and setbacks weigh two to three times more than progress
  ([Amabile & Kramer][amabile], d†). A week aggregates both.
- **Only when it moved** by a day or more, and only for a course with 6 logged sessions.
- **A later forecast is stated with its action,** **Догнать план**, in neutral ink, never in red alone.
- The last shown p50 per course is kept per browser at first. If the owner wants it in the plan, it joins `WeekNote`
  when the review is saved, as the week's numbers already do.

| | |
|---|---|
| **Surface** | Plan (the week line), the finish card |
| **Backing** | Informational feedback about competence ([Deci][deci99], d); the existing Monte Carlo band (`finishRange` in `insights/forecast.ts`) and `scheduleStatus` (C4, built) |
| **Replaces** | Nothing; it adds the one number the market does not have |
| **Risk** | A move caused by re-planning, not by study, reads as progress. Say which: «план перестроен» when a re-balance happened that week |
| **Size** | S–M, after M2 |
| **Competitive edge** | No product checked has a dated goal, so none can show progress as a finish date moving |
| **Decision** | Should a later forecast appear in the week line, or only on Progress? |

### Ranked table

Ranked by the rule in `.claude/skills/planner-scheduling/trajectory.md`: the owner's asks first, then data safety,
then the stated goals, then polish. Within a rank, the smaller item that unblocks a bigger one goes first.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | M1 Streak of weeks with a spare | Progress, Plan | S (M if stored) | — | Minimum; spare rate |
| 2 | M2 Results apart from duties | Plan | S | — | — |
| 3 | M5 Progress that grows with its data | Progress | S (M with C3) | C3 for the hero | Analyst cards' place |
| 4 | M4 Закрыть день | Plan side panel | S (M with the note) | X8 for the note | When; note there or not |
| 5 | M3 Moments ladder and **Отклик** | Plan, Focus, Progress | M | M2; C1 and C5 for the course card | Course finish loudness |
| 6 | M6 Forecast in the week line | Plan | S–M | M2; C4 (built) | Show a later forecast? |

M1 is first because the owner asked for it. M2 is small and changes the tone of what exists. M5 matters now, while the
plan is at day 12. M3's course card waits for C1, which also gives C5 and C9 their trigger.

### Decisions for the owner

1. **The week minimum** (M1): half of the week's planned hours (recommended), a fixed number of hours, or sessions?
2. **Spare weeks** (M1): one per 8 weeks (recommended), another rate, or none?
3. **A course finish** (M3): a card with one short burst (recommended), or a card only?
4. **The close strip** (M4): after the day's last session (recommended), or at a fixed hour?
5. **The note** (M4, X8): offered in the close strip too, or only in Finish?
6. **Analyst cards** (M5): under **Подробно** for good (recommended), or back on the first screen once unlocked?
7. **A later forecast** (M6): in the week line with **Догнать план** (recommended), or only on Progress?

## 7. Method and limits

### Method

- **The repository.** Read `docs/experience-review.md`, `docs/growing-plan-research.md` (§1, §3.3, §3.4, §5, §6, §7),
  `docs/feature-research.md` (§1.3, §5), `docs/architecture.md`, `docs/time-off-research.md` (its streak findings),
  and `trajectory.md`.
- **The code.** Read by hand: `insights/streak.ts`, `core/goals.ts`, `core/types.ts`, `core/accuracy.ts` (for
  `MIN_LOGGED`), `insights/reviews.ts`, `DashboardPage.tsx`, `StatTiles.tsx`, `StudyStreak.tsx`, the wait lines of
  `PaceForecast.tsx`, `RatioStrip.tsx` and `BiasTrend.tsx`, `DoneMark.tsx`, `use-just-done.ts`, `WeekReviewDialog.tsx`,
  `LastWeekBar.tsx`, `ReviewBar.tsx`, `use-dismissed-reviews.ts`, `NoticeFold.tsx`, `OverdueBar.tsx`, the notices in
  `PlannerPage.tsx`, `GoalLadder.tsx`, `NowNext.tsx`, the Focus status line in `FocusPage.tsx`, the motion rules in
  `theme.css`, and the ru messages they use.
- **The live plan.** One `GET http://localhost:3000/api/plan` at 06:04 UTC, summarised with `node` in the scratchpad.
  Counts only.
- **Web pages** were read with WebFetch on 2026-12-05. PDFs the fetcher could not decode were saved by it and
  converted with `pdftotext` (Deci, Koestner & Ryan 1999; Deci, Koestner & Ryan 2001 was converted but not used).
  PubMed abstracts that PubMed would not serve were read through the Europe PMC REST API
  (`ebi.ac.uk/europepmc/webservices/rest/search?query=…&resultType=core`): Masicampo & Baumeister, Bonezzi et al.,
  Dai et al. 2015, Aeon et al.
- **Quotes and numbers** are copied from those pages. The Duolingo 2024 post was served in Japanese and read through
  the fetcher's translation.

### Exact queries (WebSearch)

- `Silverman Barasch "On or Off Track: How (Broken) Streaks Affect Consumer Decisions" Journal of Consumer Research abstract`
- `Deci Koestner Ryan 1999 meta-analytic review extrinsic rewards intrinsic motivation Psychological Bulletin pdf`
- `blog.duolingo.com streak freeze streak repair research habit anxiety`
- `GitHub blog 2016 contribution graph streaks removed "streaks"`
- `support.apple.com pause Activity rings Apple Watch watchOS 11 customize goals by day`
- `todoist.com help Karma levels daily goal weekly goal streak days off vacation mode`
- `support.strava.com streaks weekly streak feature`
- `Etkin 2016 "The Hidden Cost of Personal Quantification" Journal of Consumer Research abstract`
- `support.apple.com Fitness app Trends "180 days" Apple Watch`
- `Garmin support HRV Status baseline "three weeks" no status training status how long`
- `nngroup progressive disclosure article Jakob Nielsen; nngroup empty state design guidelines`
- `Apple Watch Training Load watchOS 11 support "28 days" effort rating requires`
- `Anki manual statistics "true retention" FSRS optimize parameters minimum number of reviews docs.ankiweb.net`
- `RescueTime help weekly report first week data productivity pulse how long until`
- `Strava support Fitness and Freshness requires heart rate data "Progress" tab subscriber Training Log`
- `help.sunsama.com daily shutdown ritual daily planning ritual guide`
- `Akiflow rituals daily planning shutdown ritual help docs`
- `calnewport.com blog "shutdown complete" work shutdown ritual 2009 Drastically Reduce Stress`
- `Masicampo Baumeister 2011 "Consider it done! Plan making can eliminate the cognitive effects of unfulfilled goals" abstract`
- `Scullin 2018 bedtime writing to-do list completed activity list polysomnographic sleep onset abstract`
- `Di Stefano Gino Pisano Staats "Making Experience Count: The Role of Reflection in Individual Learning" working paper 23 percent`
- `Lally 2010 "How are habits formed: Modelling habit formation in the real world" missing one opportunity abstract 66 days`
- `Koo Fishbach 2012 "small-area hypothesis" progress monitoring goal adherence Journal of Consumer Research abstract`
- `Bonezzi Brendl De Angelis 2011 "Stuck in the middle" psychophysics of goal pursuit Psychological Science abstract`
- `Gollwitzer Sheeran 2006 implementation intentions meta-analysis 94 studies d = 0.65 abstract`
- `Dai Milkman Riis 2015 "Put your imperfections behind you" temporal landmarks fresh start Psychological Science abstract`
- `Forest app official how it works tree withers leave app real trees planted Trees for the Future help`
- `Coursera help center weekly learning goal streak "weekly goal" set learning plan reminders`
- `Apple support "Earn awards" Apple Watch Activity monthly challenge personalized based on history`
- `Duolingo help center streak repair streak freeze weekend amulet how it works`
- `coursera.support "goal" "days per week" learning goal set weekly target help article`
- `Sharif Shu 2017 "The Benefits of Emergency Reserves" goals with slack Journal of Marketing Research abstract`
- `Aeon Faber Panaccio 2021 "Does time management work? A meta-analysis" PLOS ONE wellbeing performance`
- `Oura support readiness score baseline "two weeks" calibrating first days what you see`
- `WHOOP support calibration period first days recovery not available "calibrating"`
- `IHI run chart tool minimum number of data points rules shift trend "at least 10"`
- Three further queries were refused because the session's search budget ran out: Munson & Consolvo 2012 (rewards in
  a physical-activity app), Epstein et al. 2015 (lapsing and resuming in personal informatics), and the Apple
  newsroom page (fetched directly instead).

### What could not be accessed, or came only from a snippet

- **Blocked:** PubMed (cookie page) for Deci 1999, read from a PDF copy instead; PMC (reCAPTCHA) for Aeon et al., read
  through Europe PMC; Wiley and core.ac.uk (403) for Lally et al. 2010, so its claim is **(s)** and the often-quoted
  "66 days" median is **not used**; SSRN (403) for Di Stefano et al., abstract read on RePEc, so the often-quoted
  "23 %" gain is **not used**; Medium (403) for Coursera Engineering's "The Power of Goals", so the 7 % figure is
  **(s)**; EconBiz (bot wall) for Sharif & Shu's JMR abstract, read through UCLA Anderson Review instead.
- **Partly read:** RescueTime's "Your first insights" returned encoded text after its first 100 000 characters, so
  its later sections on weekly patterns were not read. The Apple Trends page does not say what shows before 6 months.
  Apple's Training Load page gives no data threshold. The NSW Clinical Excellence Commission page did not resolve
  (DNS), so the "at least 10 points" rule is **(s)**.
- **Wrong page:** `support.apple.com/en-us/108766` was a temperature page; the Trends text came from `HT210343`.
- **Secondary only:** the Etkin moderator (learning frame) from Duke Fuqua's summary in a search snippet; WHOOP's
  four greyed-out days from a podcast page in a snippet; Duolingo's paid repair from third-party guides; Apple's
  monthly challenges from community threads (not used in the concepts).
- **Not consulted:** Routine's own documentation; Duolingo's help centre; Apple's awards page; Strava's Training Log;
  Munson & Consolvo 2012; Epstein et al. 2015; Zeigarnik's original papers (the effect is cited here only as framed by
  Masicampo & Baumeister and Scullin et al.).

### Limits

- **Most evidence is not about study.** Deci's experiments used puzzles and tasks; Silverman and Barasch used
  exercise and language learning; Sharif and Shu used steps; Scullin used sleep onset in young adults. The transfer
  to one adult running several online courses is a judgement.
- **Vendor numbers are vendors' own.** Duolingo's +1,7 % and +0,38 % are internal A/B results, not peer reviewed, and
  the 3,6× completion figure is a correlation.
- **No study tests a week streak scaled to a plan.** M1's minimum and spare rate are designs inferred from the
  emergency-reserve and broken-streak results, not measured optima.
- **The frequencies in §3 Conclusion** are extrapolated from 15 weeks of one plan to a year of 12 courses.
- **Products change.** Strava's streak article is dated 17 Sep 2026; Apple's pause arrived in watchOS 11. Behaviour is
  as documented on 2026-12-05.
- **File names in the concepts** say where a change would land, from a read of the code at `a0d0214`. They are not a
  reviewed design; each stage gets a design spec in `docs/superpowers/specs` before code, as `experience-review.md`
  §6 asks.

[deci99]: https://leeds-faculty.colorado.edu/dahe7472/deci%201999.pdf
[silverman]: https://academic.oup.com/jcr/article/49/6/1095/6623414
[insead]: https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive
[etkin]: https://scholars.duke.edu/publication/1134328
[koo]: https://ideas.repec.org/a/oup/jconrs/doi10.1086-663827.html
[bonezzi]: https://doi.org/10.1177/0956797611404899
[dai15]: https://doi.org/10.1177/0956797615605818
[sharif]: https://anderson-review.ucla.edu/emergency-reserves/
[lally]: https://doi.org/10.1002/ejsp.674
[moldon]: https://arxiv.org/abs/2006.02371
[gh-2016]: https://blog.github.com/news-insights/product-news/more-contributions-on-your-profile/
[duo-habit]: https://blog.duolingo.com/how-duolingo-streak-builds-habit
[duo-jp]: https://blog.duolingo.com/duolingo-streak-research/
[duo-2017]: https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals
[apple-goals]: https://support.apple.com/en-us/HT212501
[apple-news]: https://www.apple.com/newsroom/2024/06/watchos-11-brings-powerful-health-and-fitness-insights/
[apple-activity]: https://support.apple.com/en-us/HT210343
[apple-load]: https://support.apple.com/guide/watch/track-your-training-load-apde4c07a6cf/watchos
[strava-streaks]: https://support.strava.com/en-us/articles/15401580-streaks-on-strava
[strava-ff]: https://support.strava.com/en-us/articles/15402032-how-fitness-freshness-is-calculated
[todoist-karma]: https://todoist.com/help/articles/introduction-to-karma-OgWkWy
[things]: https://culturedcode.com/things/support/articles/4001304/
[forest]: https://forestapp.cc/
[coursera-2016]: https://blog.coursera.org/new-progress-tracking-features-on-coursera
[coursera-goals]: https://medium.com/coursera-engineering/the-power-of-goals-a5134b8d0e1f
[garmin-hrv]: https://www8.garmin.com/manuals/webhelp/GUID-607F08F6-33FC-40BF-9727-84E54043D82D/EN-US/GUID-9282196F-D969-404D-B678-F48A13D8D0CB.html
[oura]: https://support.ouraring.com/hc/en-us/articles/360057791533
[rescuetime]: https://help.rescuetime.com/article/457-your-first-insights
[anki-stats]: https://docs.ankiweb.net/stats.html
[anki-options]: https://docs.ankiweb.net/deck-options.html
[nng-pd]: https://www.nngroup.com/articles/progressive-disclosure/
[nng-empty]: https://www.nngroup.com/articles/empty-state-interface-design/
[ihi]: https://www.ihi.org/Documents/OpenSchoolCourseTranscripts/BobLloydWhiteboard-RunCharts1.html
[sunsama-plan]: https://www.sunsama.com/features/daily-planning-and-shutdown
[sunsama-shutdown]: https://help.sunsama.com/docs/daily-shutdown
[akiflow]: https://akiflow.featurebase.app/en/help/articles/0805246-rituals
[newport]: https://calnewport.com/drastically-reduce-stress-with-a-work-shutdown-ritual/
[masicampo]: https://doi.org/10.1037/a0024192
[scullin]: https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411
[gollwitzer]: https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f
[distefano]: https://ideas.repec.org/p/ebg/heccah/1181.html
[aeon]: https://doi.org/10.1371/journal.pone.0245066
[kivetz]: https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf
[dai14]: https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Dai_Fresh_Start_2014_Mgmt_Sci.pdf
[amabile]: https://www.library.hbs.edu/working-knowledge/how-small-wins-unleash-creativity
[li10]: https://my.eng.utah.edu/~cs5540/au16/readings/PersonalInformatics-Li2010.pdf
