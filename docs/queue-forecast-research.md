# Queue forecast research: when each queued course could start and finish, and what a new one costs the others

Researched 2026-12-05 at `091ac0b` (branch `develop`, read from `.git/HEAD` and `.git/refs/heads/develop`). This turns
C11 of `docs/growing-plan-research.md` §5 into a design. `docs/competitive-landscape-research.md` §6.3 ranks C11 first
by competitive value: no checked rival forecasts courses not yet started. The numbers in §4 were computed on the live
plan, read once with `GET http://localhost:3000/api/plan` (6 calendars, 145 events, budget 12 h). Paths are relative to
the repository root.

Legend:

- **(d)** read on the page or paper that owns the claim. Web pages were read through WebFetch, which returns a model's
  summary, so a quote is as that summary gave it. Papers and the book sample were read as PDF text (`pdftotext`), so
  their quotes are exact.
- **(s)** seen only in a search-result snippet; the page itself could not be read.
- **(k)** my general knowledge, not re-verified here. Treat it as a lead.
- **(c)** read in this repository at `091ac0b`.
- **(computed)** my own numbers, from the scripts listed in Method and limits.

## 1. Short answer

1. **Most of the engine exists; the model does not.** `finishRange` already runs Evidence-Based Scheduling's Monte
   Carlo per session, and already forecasts the three courses that have not started, by borrowing the pace of every
   course (c). It cannot see a course with no sessions: `courseProgress` skips such a calendar, so a queued course
   (C1) is invisible (c). It knows no order and no limit of courses at once (C7). It assumes every booked slot is worked
   and then the full 12 h every week (c).
2. **Today's forecast already disagrees with itself twice.** For HF LLM the single date is **22 февр** (×1, since the
   course has no logged time) while its range says **50 % — к 1 мар** (pace borrowed from all courses) (computed). The
   per-course ranges end by 19 мар at 90 %, but the whole plan's range ends on 30 мар (computed): each course is
   poured as if the others kept to plan. A queue forecast that simulates all courses in one future fixes both.
3. **A queue forecast is EBS with a limit of courses at once.** FogBugz works each developer's list in priority order
   and scales a part-time developer's estimates up; Spolsky's team is done when its last developer is (d). Tempo's
   Portfolio Manager gives an *Expected Start* from higher-priority work and a finish range from 50 % (*Expected
   Finish*) to 90 % (*Latest Finish*) (d). A learner is one person, so the queue is one list; the limit (C7) splits the
   week's hours among the courses at once. Vacanti's throughput sampling does not fit: one course a month is too few
   items to sample (k), but his rules (percentiles are forecasts, forecast from today, reforecast on new data) carry
   over (d).
4. **On the real plan the queue forecast reads like this** (limit 2, 12 h a week, 10 logged sessions): Practical
   Python **старт ~3 февр · конец 50 %: 26 февр, 85 %: 9 мар** (90 %: 11 мар) (computed). A new 20-hour course moves
   the plan's last finish by 12–13 days wherever it goes. Its place decides who pays: at the front with limit 1 every
   course behind it ends 11–13 days later at 50 %; at the back with limit 1 nobody pays (computed). With limit 2 or 3 a
   course at the back still costs a course already running 6–12 days, because it shares the week once it starts.
5. **The band is honest and narrows with data, but hours worked matter more than pace.** For the last of the 4 courses
   the 85 % date is 16 days after the 50 % date with 6 logged sessions, 11 with today's 10, and 3 with a simulated
   3 months (computed). Down a 12-course queue it grows to 35 days today. Working the 9.8 h logged in the one full week
   instead of the 12 h budget moves every finish 6–13 days later at 50 % (computed), more than each course's whole
   85 % band.
6. **It is fast enough to rerun on every reorder.** 10,000 futures of 12 courses take 64–90 ms in Node on an Apple M5
   Pro; 1,000 take 6–9 ms (computed). With a fixed seed and the same random numbers per course, a reorder's delta is
   the change, not noise. 1,000 runs leave the last course's 50 % date jumping by up to 7 days between seeds; 10,000
   settle it (computed).
7. **Show it as dots, words and a delta, not as a widening cone.** A summary band that grows is read as the thing
   growing (the hurricane cone; Padilla et al. 2017) (d). Twenty-dot quantile dotplots beat density plots and 100 dots
   (Kay et al. 2016) and gave decisions at 97 % of optimal (Fernandes et al. 2018), where a single 85 % sentence did
   poorly (d). Hypothetical outcome plots win when the question compares two or three quantities (Hullman et al.
   2015) (d), which is "which course finishes first".

## 2. What exists (question 1)

**What the forecast samples** (c, `packages/plan-domain/src/insights/forecast.ts`):

- `finishRange` runs `RUNS = 1000` futures with a seeded generator (mulberry32). In each future, **every open session**
  takes its planned length times a ratio (real ÷ planned) drawn from logged sessions. A session spread over sittings
  counts as one (`paceSessions`, `core/accuracy.ts`).
- The draw is weighted by planned hours, so the middle stays at the pace. Each future first **resamples the pool**
  (a bootstrap) and draws from the resample. The doc comment says why: without it "the range shrinks to a day or two".
- A course draws from **its own** logged sessions once it has `MIN_LOGGED = 6`, otherwise from **every course's**
  (`scope: 'all'`). Logged times older than `HORIZON = 183` days drop out, after Spolsky's six months.
- If some open session has nothing to draw from (fewer than 6 logged in all), it returns `null`: no range.
- It reports `likely` (50 %) and `late` (90 %). The UI prints **50 % — к {likely} · 90 % — к {late}**, plus **по всем
  курсам** when the pace was borrowed (`dash_forecast_range`, `PaceForecast.tsx`).

**What it assumes about the week** (c, `pourer` in `forecast.ts`):

- The needed hours fill the booked slots of the open sessions first, as if every slot is worked in full.
- After the last booked session, each week gives `weeklyBudgetHours` (12) minus the **planned** hours of the courses
  outside the forecast; once those are over, the whole 12 h. Holidays and weekends are not skipped after the plan
  ends; a week is 7 days.
- Missed sessions (over, not done) add their hours to the work and are poured ahead.
- So the forecast samples **effort per planned hour**. It does not sample **hours worked per week**: it takes 12.

**What `paceForecast` (the single date) does differently** (c): it multiplies by each course's own pace, and a course
without 6 logged sessions gets ×1 (`courseProgress`: `pace: accuracy.pace ?? 1`). The range borrows; the date does
not.

**Accuracy today** (computed, `accuracyOf` on the live plan): 10 sessions logged, all in the certificate course,
between 26 Nov and 4 Dec. 13 h planned, 13.3 h spent: pace ×1.026. The typical session is ×1.08, 95 % interval
×0.75–×1.55. The ratios are 2.00, 1.50, 2.00, 1.00, 0.37, 1.25, 0.98, 0.92, 1.22, 0.72; the 0.37 is a 3.5 h lab done in
77 minutes.

**The existing forecast on the live plan** (computed, now = 5 Dec 12:00):

| Course | Open h | Last booked session | Single date (`paceForecast`) | 50 % | 90 % | Pace from |
|---|---|---|---|---|---|---|
| Gemini Agent Development (certificate) | 27 | 23 дек | 28 дек | 28 дек | 1 янв | its own 10 |
| HF LLM | 35 | 22 февр | 22 февр | 1 мар | 11 мар | all courses |
| HF Agents | 26 | 9 февр | 9 февр | 15 февр | 24 февр | all courses |
| Practical Python | 30 | 9 мар | 9 мар | 15 мар | 19 мар | all courses |
| Whole plan | 118 | 9 мар | 15 мар | 16 мар | 30 мар | all courses |

Two inconsistencies follow (computed):

- For the three courses not started, the single date equals the plan, and sits 6–7 days **before** the 50 % date shown
  under it. **Прогноз** says 22 февр; the line below says **50 % — к 1 мар**.
- No course's 90 % date is after 19 мар, but the whole plan's is 30 мар. Each per-course run pours the other courses at
  their planned hours (`others` in `pourer`), so their overruns never reach it.

**The C1, C7, C10, C11 and C12 sketches** (c, `docs/growing-plan-research.md` §5):

- **C1** gives a course a state (**Очередь**, **Запланирован**, **Идёт**, **Пройден**, **Пауза** / **Брошен**) and a
  queued course "modules, URL, estimate and a target month, but no sessions". Size L. Not built: `PlanCalendar` has no
  status and no estimate (c, `core/types.ts`).
- **C7** adds **Курсов одновременно** (1–3) and **Курсов в день**. The owner answered courses per day (1 to 3) on
  4 Dec; courses at once is still open (§6 there).
- **C10** derives a pill from the 50 % and 90 % dates against the target, and shows none before `MIN_LOGGED`.
- **C11** is ten lines: start and finish per queued course under the limit, reorder to see the cost.
- **C12** stores a course's planned hours by week when it starts, so a re-plan cannot hide a slip.

**What is missing for courses that have not started:**

1. **A course with no sessions.** `courseProgress` returns nothing for a calendar without sessions, so `finishRange`,
   `paceForecast`, `planStats` and Progress never see it (c). C1 must store its hours.
2. **Order.** Nothing says which course goes next. `calendars.order` is the list order of the Calendars dialog (c), not
   a priority.
3. **The limit of courses at once.** The pour has no notion of courses at once. The generated plan runs three courses
   in parallel from 4 Jan at 5, 5 and 2 h a week, and leaves 3–5 h of the budget unused in its last four weeks
   (computed from the live plan's week loads).
4. **A pace of their own.** None exists before a course is started. The pooled pace is the only evidence, and today it
   is one course's 10 sessions.
5. **A start date.** The forecast has only finishes. A queued course's start is the finish of whatever frees its place.
6. **Hours worked.** The week is taken as 12 h. The one full week logged (30 Nov – 4 Dec) held 12 h of sessions; 11 h
   of them were done, in 9.8 h of real time (computed).

#### Conclusion

The Monte Carlo, the pooled fallback, the bootstrap and the `MIN_LOGGED` gate are already right for a queue. What is
missing is the model (a queued course with hours, an order, a limit) and one change to the simulation: pour **all**
courses in the same future, in order, under the limit. That also removes the two disagreements visible on Progress
today.

## 3. How primary sources forecast a queue and present it (question 2)

### 3.1 Forecasting several items in order

**Evidence-Based Scheduling, Spolsky 2007** ([article][ebs]) (d):

- "When you divide estimate by actual, you get velocity". Each developer keeps a history of velocities, and old ones
  are dropped: "throw away any velocities older than, say, six months".
- "you can create 100 possible scenarios for the future"; in each you "divide each task's estimate by a
  randomly-selected velocity from that developer's historical velocities". "Each of these possible futures has 1%
  probability".
- Several people: the team is done when the last one is: "which developer is finishing last, because that's when the
  whole team will be done".
- The result is "a confidence distribution curve". Over time it charts three lines: "the 95% probability date, the
  middle is 50% and the bottom is 5%". A snapshot is taken "every night".
- The calendar counts: "you have to take into account each developer's work schedule, vacations, holidays, etc."
- Thin data: give a new estimator "a fake history with a wide range of velocities" until "they've finished a half-dozen
  real tasks".
- Cutting and adding: you see "how much it would help the schedule if you could cut the lower priority features"; a
  new feature takes "a piece of the appropriate buffer".

**FogBugz EBS documentation** ([support article][fb-ebs], © 2020; [FogBugz 7.0 help, mirrored][fb7]) (d):

- "EBS doesn't give you a single ship date. Instead, it produces a probability distribution curve." It runs the
  simulation "60 times" and "collects as many as 200 recent velocities from each estimator".
- Order: it assumes the developer does "all priority 1 features first, followed by all priority 2 features, etc."
- Several people: "the project will ship on the date that the last developer finishes their last task".
- Part-time work: "EBS scales adjusted estimates if the developer does not work 100% on that project". Its example: a
  1-hour feature becomes 5 hours at 20 % of the time. This is the same arithmetic as a limit of courses at once: a
  course that gets 4 of 12 weekly hours runs at a third of the speed.
- Calendar: it "spreads those hours out on the calendar, the developer's work schedule, vacations and holidays".
- Thin data: "EBS backfills that track record with six velocities that reflect a very poor estimator" for fewer than
  six; a team without history gets a "more gradual" curve.

**Tempo Portfolio Manager, formerly LiquidPlanner** (d):

- Ranged estimates: "Ranged estimates give each task a best-case and worst-case duration instead of a single fixed
  number" ([ranged estimation][tp-ranged]).
- The range "spans 50% confidence (Expected Finish) to 90% confidence (Latest Finish)". Expected Start is "when you are
  most likely to begin, based on the status of higher priority work". A hover shows "the Finish Range"
  ([schedule bars][tp-bars]).
- Priority: "Predictive Scheduling fills in lower priority work"; when higher work starts, "lower priority work is
  interrupted and scheduled to resume after higher priority work is finished". To start sooner, "change the schedule
  priority" ([targets and deltas][tp-targets]).
- Risk: "Risk alerts make you aware of Schedule Risk when Expected Finish falls after Target Finish" ([targets and
  deltas][tp-targets]); bars "turn red" ([schedule bars][tp-bars]). That is C10's **не успевает**.
- It "runs sophisticated Monte Carlo simulations on the whole portfolio", rerun "whenever priorities, assignments and
  estimates change" ([predicting outcomes][tp-predict]). The pages do not say how the simulation samples.

**Vacanti** (d unless marked):

- *When Will It Be Done?* has chapters "How To Make A Forecast For Multiple Items", "Percentiles Are Forecasts!",
  "Reforecast Based on New Information" and "Probabilistic Release Planning (Monte Carlo)" ([Leanpub][wwibd], table of
  contents only; the book itself was not read).
- *Actionable Agile Metrics for Predictability*, 10th anniversary edition, 2025 ([sample PDF][aamfp]): "A forecast is a
  statement about the future that contains a range of possible outcomes and a probability of an outcome occurring
  within that range." On percentiles: "Consider starting with the 50ᵗʰ, 70ᵗʰ, 85ᵗʰ, and 95ᵗʰ percentiles"; they are
  "agnostic of the underlying data distribution, and not being skewed by outliers". On commitments: "most teams start
  at the 85ᵗʰ percentile as their SLE", chosen "in close collaboration with their customers". He advises measuring
  throughput "in terms of days" for Monte Carlo planning. The 10th edition dropped its forecasting chapter in favour of
  *When Will It Be Done?*.
- ActionableAgile's *Monte Carlo: How Many* chart, by 55 Degrees ([docs, updated 11 Dec 2025][aa-howmany]): it phrases
  a result as "There's an 85% chance that we can finish 27 items or more by March 12th, 2024". It warns that some data
  "was generated in conditions unlike that for which your future work will be completed in", and advises narrowing the
  range and forecasting from today. "adding more trials doesn't often significantly change the range".
- His multiple-item method samples **throughput**: items finished per day (s, k). That needs many small items. A
  learner finishes about one course a month, of 20–40 h each, so a throughput sample would be mostly zeros (k). The
  hours-based EBS sample fits; Vacanti's rules on percentiles, data range and reforecasting still apply.

**The Kanban Guide, v2025.5, 1 May 2025** ([guide][kanban-guide]) (d): "A predictable workflow means being able to
accurately forecast value delivery within an acceptable degree of uncertainty." The SLE "has two parts: a period of
elapsed time and a probability associated with that period", for example "85% of work items will be finished in
eight days or less". Before data exists, "a best guess will do until there is enough historical data for a proper SLE
calculation". And "Kanban system members must explicitly control the number of work items in a workflow".

**What this means for a queue of courses:**

| Source idea | learning-curve today | For C11 |
|---|---|---|
| A velocity per person, from estimate ÷ actual (EBS) | Ratio per session, per course or pooled (c) | Keep; queued courses draw from the pooled ratios |
| One list worked in priority order (FogBugz) | No order (c) | A queue order |
| Part-time on a project scales estimates (FogBugz) | No limit (c) | The limit of courses at once splits the week |
| Last finisher ends the project (EBS) | Whole-plan range (c) | The plan's finish is the last course's finish |
| Expected Start from higher work; 50 % and 90 % finish (Tempo) | 50 % and 90 % finish only (c) | Start per queued course; keep the pair |
| Backfill six poor velocities (FogBugz) / "a best guess will do" (Kanban Guide) | `null` below 6 (c) | A plan-only date below 6, labelled as such |
| Forecast from today, narrow data to similar conditions (ActionableAgile) | `HORIZON` 183 days (c) | Keep |
| Rerun on every change (Tempo, Spolsky's nightly snapshot) | Recomputed on render (c) | Rerun on reorder; C12 keeps the baseline |

### 3.2 How a person who is not a statistician reads uncertainty

**The hurricane cone.** The National Hurricane Center draws a cone that widens with time. Ruginski et al. showed
non-experts three variants of the cone, a track without uncertainty and an ensemble of tracks: "individuals make
different decisions using uncertainty visualizations with different visual properties" ([CogSci 2015
abstract][ruginski15]) (d). The journal article ([Spatial Cognition & Computation 16(2) 154–172, 2016][ruginski16])
returned 403. Its authors' follow-up sums it up: "summary displays may result in more misinterpretations than
ensemble displays". That follow-up, Padilla, Ruginski and Creem-Regehr 2017 ([Cognitive Research: Principles and
Implications 2:40][padilla17]) (d), found:

- "salient features of summary displays of geospatial uncertainty can be misunderstood as displaying size
  information": people read the widening cone as the storm getting bigger.
- Ensembles were read more correctly, but people "may overweight individual ensemble members" when a single track
  passed a location.
- "decisions about visualization methods should be informed by the viewer's task".

For the queue: a band that widens down the queue is a cone. Drawn as one widening shape, it may read as "the later
courses are bigger" (k, by analogy). Drawn as single sample futures, one future may read as the plan.

**Quantile dotplots.** Kay, Kola, Hullman and Munson 2016, bus arrival on a phone ([CHI 2016][kay16]) (d): quantile
dotplots "reduce the variance of probabilistic estimates by ~1.15 times compared to density plots". Twenty dots worked;
a hundred "performed very similarly to density", since "counting dots is arduous". So: "we recommend discrete outcome
plots with few enough outcomes to take advantage of subitizing".

**Decisions, not just estimates.** Fernandes, Walls, Munson, Hullman and Kay 2018 ([CHI 2018][fernandes18]) (d) paid
people to catch a bus. "Decisions with quantile dotplots with 50 outcomes were (1) better on average, having expected
payoffs 97% of optimal", 5 points above no uncertainty, and "more consistent". "Cumulative distribution function
plots performed nearly as well, and both outperformed textual uncertainty". The text conditions gave the most probable
time and one interval in words, at 60 %, 85 % or 99 %. "decisions produced by text85 were poor, and exhibited little
learning"; text60 and text99 were nearly as good as 20 dots. Their reading: a single interval in text does not let
people adapt to the stakes of the moment.

**Hypothetical outcome plots.** Hullman, Resnick and Adar 2015 ([PLOS ONE 10(11)][hops]) (d): HOPs animate "a finite
set of individual draws", one per frame, every 400 ms in the study. "With HOPs, people made much more accurate
judgments about plots of two and three quantities. Accuracy was similar with all three representations for most
questions about distributions of a single quantity."

#### Conclusion

Every source that forecasts a queue does the same three things: a history of the person's own ratio, a Monte Carlo
over the list in order, and dates as percentiles from today. For a learner the list is one person's, so FogBugz's
per-developer serial order plus its part-time scaling is the exact model; the limit of courses at once is the part-time
share. On display, the evidence favours few dots over a band, two numbers over one, and an animation only when the
question compares courses. A single "85 %" sentence is the weakest of the options tested.

## 4. The numbers on the real plan (question 3)

### 4.1 Set-up

The prototype is `queue.ts` in the scratchpad (Method and limits). It copies the pool, the weighted draw, the bootstrap
and the seeded generator of `forecast.ts`, and changes only the pour (computed):

- **Courses in order**: the certificate (started, 27 h open) and the three courses not started, in the Calendars order:
  HF LLM (35 h), HF Agents (26 h), Practical Python (30 h). Their session lengths are used, their dates are not.
- **Not before 4 Jan** for the three, as `coursesStart` in `plan-content/src/schedule.ts` sets (c). Without it they
  would fill the holiday weeks the owner left empty.
- **The limit** (1, 2 or 3): a started course holds a place. A queued course starts when a place is free; strict order.
- **The week**: 12 h, spread over Monday to Friday, holidays off (as the generator's `isWorkday`). The courses at
  once share it equally. When fewer courses remain than the limit allows, they share the whole 12 h.
- **The pace**: today's 10 logged sessions, pooled. Each future resamples them, then draws a ratio per session.
- **10,000 futures**, seed 1. Ratios are drawn in a fixed order of course ids, so inserting a course leaves the others'
  random numbers unchanged (common random numbers).
- **Simplification**: the started course runs at the full week, not in its booked slots. That ends it on 22 дек at
  50 %, where `finishRange` says 28 дек. A real engine pours a dated course into its slots first (§5).

Dates print as the app's `fmtShort` would in Russian: `Intl` short month, dot removed, so **3 февр**, not "3 фев".

### 4.2 The queue forecast at limits 1, 2 and 3

Limit 2 (computed):

| Course | Start 50 % | Start 85 % | Finish 50 % | Finish 85 % | Finish 90 % | What the card would say |
|---|---|---|---|---|---|---|
| Certificate | started | — | 22 дек | 24 дек | 28 дек | **идёт · конец 50 %: 22 дек, 85 %: 24 дек** |
| HF LLM | 4 янв | 4 янв | 15 февр | 23 февр | 25 февр | **старт ~4 янв · конец 50 %: 15 февр, 85 %: 23 февр** |
| HF Agents | 4 янв | 4 янв | 4 февр | 10 февр | 11 февр | **старт ~4 янв · конец 50 %: 4 февр, 85 %: 10 февр** |
| Practical Python | 3 февр | 10 февр | 26 февр | 9 мар | 11 мар | **старт ~3 февр · конец 50 %: 26 февр, 85 %: 9 мар** |

Limits 1 and 3, finish 50 % / 85 % (start 50 % in brackets) (computed):

| Course | Limit 1 | Limit 3 | Today's plan, last session |
|---|---|---|---|
| HF LLM | (4 янв) 25 янв / 28 янв | (4 янв) 26 февр / 9 мар | 22 февр |
| HF Agents | (25 янв) 9 февр / 16 февр | (4 янв) 18 февр / 1 мар | 9 февр |
| Practical Python | (9 февр) 26 февр / 9 мар | (4 янв) 24 февр / 5 мар | 9 мар |

With every ratio at ×1 the 50 % dates move by at most a day or two: the pace is ×1.03 (computed). The limit, not the
pace, decides most of each course's dates. With limit 1, HF LLM ends about a month sooner than with limit 3, and the
last course ends on the same day (§4.6).

### 4.3 What a new 20-hour course costs the others

A new course of 20 one-hour sessions, not before 4 Jan, put first in the queue (right after the started certificate)
or last. Days later than without it, 50 % / 85 % (computed):

| Limit | Where | HF LLM | HF Agents | Practical Python | New course ends (50 % → 85 %) | Plan's last finish |
|---|---|---|---|---|---|---|
| 1 | front | +11 / +14 | +13 / +15 | +13 / +15 | 15 янв → 19 янв | +13 |
| 1 | back | 0 / 0 | 0 / +1 | 0 / +1 | 11 мар → 24 мар | +13 |
| 2 | front | 0 / 0 | +25 / +28 | +13 / +15 | 27 янв → 2 февр | +13 |
| 2 | back | 0 / 0 | 0 / 0 | +12 / +14 | 10 мар → 23 мар | +12 |
| 3 | front | +4 / +3 | +1 / +1 | +15 / +19 | 9 февр → 17 февр | +13 |
| 3 | back | +6 / +7 | +1 / +1 | +2 / +5 | 11 мар → 24 мар | +13 |

- **The plan's end moves 12–13 days in every case.** 20 h at 12 h a week is 11.7 days of study time, plus weekends.
  The last column compares the last finish with and without the course, whichever course that is. Where the course
  goes decides who pays, not how much.
- **Front, limit 1**: everyone behind pays about the course's length. **Front, limit 2**: the course next in line
  (HF Agents) waits for the newcomer and pays 25 days; the course already running pays nothing.
- **Back is free only with limit 1.** With limits 2 and 3 the newcomer starts when a place frees up and then shares the
  week with courses still running: HF LLM pays 6 days at limit 3.
- **At ×1, without any pace, the costs are nearly the same**: limit 1 front +10, +10, +13; limit 2 front 0, +23, +13;
  limit 3 back +6, 0, +2 (computed). The cost is mostly hours ÷ budget and the limit, so it can be shown before
  `MIN_LOGGED`.

### 4.4 How wide the band is, and how it narrows

The finish's 85 % date minus its 50 % date, and the 90 % date minus the 50 %, in days, limit 2 (computed). "3 months"
is about 130 logged sessions, simulated two ways: resampled from today's 10 (pace ×1.08, near today's ×1.03), and
from a log-normal fitted to them (geometric mean ×1.081, standard deviation of the logs 0.503; its pace comes out
×1.17, so its 50 % dates move later). The queue and today are kept the same, to isolate the data.

| Logged sessions | Certificate | HF LLM | HF Agents | Practical Python |
|---|---|---|---|---|
| 6 (as on 3 Dec) | +7 / +8 | +13 / +15 | +11 / +13 | +16 / +18 |
| 10 (today) | +2 / +6 | +8 / +10 | +6 / +7 | +11 / +13 |
| ~130, resampled from today's | +1 / +1 | +5 / +5 | +4 / +5 | +3 / +6 |
| ~130, log-normal | +4 / +5 | +6 / +7 | +3 / +6 | +3 / +4 |
| 10, drawn without the resample | +1 / +2 | +3 / +4 | +4 / +5 | +5 / +5 |

Down a 12-course queue (the 4 real courses and 8 made-up ones of 20–40 h, limit 2), the last course's 85 % − 50 % is
**55 days** with 6 logged, **35** today, **11** after 3 months resampled and **14** log-normal (computed). The band
grows with depth because every course ahead adds its own doubt.

- The band narrows honestly: 16 → 11 → 3 days for the fourth course.
- The bootstrap matters. Drawn straight from 10 ratios, the fourth course's band is 5 days, half of today's honest 11.
- The certificate's small numbers are lumpy: the holidays on 25 and 31 Dec and 1 Jan, with the weekends, turn a few
  hours of overrun into several days.

### 4.5 Hours really worked

The one full week logged (30 Nov – 4 Dec) held 12 h of sessions; 11 planned hours were done, in 9.8 h of real time
(computed). The forecast pours real hours, so the question is how many real hours a week the learner gives. Limit 2,
finish 50 % / 85 % (computed):

| Hours a week | Certificate | HF LLM | HF Agents | Practical Python |
|---|---|---|---|---|
| 12 h (the budget, today's assumption) | 22 дек / 24 дек | 15 февр / 23 февр | 4 февр / 10 февр | 26 февр / 9 мар |
| 9.8 h (the week logged) | 28 дек / 4 янв | 24 февр / 5 мар | 11 февр / 19 февр | 11 мар / 24 мар |

At 9.8 h every 50 % date is 6–13 days later. For each course that is more than its whole 85 % band (2, 8, 6 and 11
days at 12 h). One week is not evidence; it says the hours worked deserve their own draw once a few weeks exist.

### 4.6 Twelve courses, and the time it takes

Limit 1, the 12-course queue: the last course reads **старт ~25 июн · конец 50 %: 12 июл, 85 %: 16 авг** (computed).
With limits 1, 2 and 3 the plan's last finish is the same, 12 июл at 50 % and 16 авг at 85 % (13 авг at limit 3). A
course takes about **17 days** from start to finish at limit 1, **34** at limit 2 and **50** at limit 3 (difference of
the 50 % dates) (computed). That is Little's Law as `growing-plan-research.md` §3.2 states it (c): at a fixed budget,
fewer courses at once means each one finishes sooner, and the total does not move.

Speed, Node v26.13.1, one thread, Apple M5 Pro (computed):

| Futures | Pool | Median of 7 runs | Min – max |
|---|---|---|---|
| 1,000 | 10 logged | 6.3 ms | 6.2–6.7 ms |
| 10,000 | 10 logged | 64 ms | 63–65 ms |
| 1,000 | ~130 logged | 9.1 ms | 8.9–10.8 ms |
| 10,000 | ~130 logged | 90 ms | 90–91 ms |

For comparison, today's `finishRange` on the whole plan takes 24 ms for 1,000 futures (computed); the Progress table
calls it once per course and once for the plan.

Noise: the last of 12 courses, 10 different seeds, limit 2. With 1,000 futures its 50 % date spreads over 7 days and
its 85 % date over 5; with 2,000, 5 and 5; with 10,000, 0 and 3 (computed). `RUNS = 1000` was chosen so that today's
90 % date "settles to within a day" (its comment in `forecast.ts`) (c); a deep queue needs about ten times more.

#### Conclusion

On the real plan the prototype gives plain dates: **старт ~3 февр · конец 50 %: 26 февр, 85 %: 9 мар**. A new 20 h
course costs the plan 12–13 days wherever it goes; the limit and the place decide which course pays, and with limit 1
the cost is visible at ×1 before any pace exists. The band widens from 2 to 35 days down a 12-course queue today and
narrows to about a third with 3 months of data. The largest unmodelled effect is the hours really worked each week.
10,000 futures of 12 courses take under 0.1 s on this machine: fine on a drop, too slow to run on every frame of a drag,
where 1,000 to 2,000 with a fixed seed will do.

## 5. What it needs from the model (question 4)

**What C1 must store for C11.** Four things are needed now and a fifth is optional; the other states of C1 can follow.

| Stored | Where | Why |
|---|---|---|
| `status: 'queued'` (later `paused`, `dropped`) | `PlanCalendar.status?`; in `PlanEdits.statuses` by calendar id | A queued course has no sessions and must still be seen. **Идёт**, **Запланирован** and **Пройден** stay derived from its sessions, so a ticked or unticked session never flips a stored state (the C1 risk). |
| `estimate` in hours | `PlanCalendar.estimate?`; `PlanEdits.estimates` | The work of a course with no sessions. Hours of 1 h sessions and 2 h labs, as New course splits modules (`moduleHours`, `core/course-plan.ts`). |
| Queue order | `PlanEdits.queue?: string[]` | Which queued course goes next. Kept apart from `calendars.order`, which is the list order of the dialog. |
| Courses at once | `PlanMeta.wip?`; `PlanEdits.wip` | C7's **Курсов одновременно**. Without it the forecast cannot place starts. |
| Not before (optional) | `PlanCalendar.notBefore?` (`YYYY-MM-DD`) | C1's "target month". The live plan needs it: the courses start on 4 Jan. |

**The `PlanChange` kinds it adds** (each a case in `applyChange`, `core/changes.ts`, as `docs/architecture.md`
"A kind of edit" requires):

| Change | Shape | In an update (`UPDATE_CHANGE_TYPES`)? |
|---|---|---|
| `course.queue` | `{ name, color, short?, labels?, estimate, link?, notBefore?, position? }`: a calendar with no sessions, queued, at `position` or last | Yes: a chat that reads a syllabus should be able to queue it |
| `queue.order` | `{ ids: string[] }`: the queued courses in this order, the others after | Yes, when the person asks |
| `calendar.estimate` | `{ id, hours: number \| null }` | Yes |
| `course.start` | `{ id, sessions: NewSession[], finish? }`: the queued course gets its sessions and leaves the queue, one step | Yes: it is `course.add` for a calendar that exists |
| `calendar.status` | `{ id, status: 'queued' \| 'paused' \| 'dropped' \| null }` | Later, with the rest of C1 |
| `plan.wip` | `{ courses: number \| null }` | No: a setting, like `plan.budget` and `plan.dayLimit`, which stay with the person |

**What changes together** (c): the `PlanChange` union and `applyChange`; `parseChange` (also in `core/changes.ts`);
`PlanEdits`, `emptyEdits` and the edits parser in `core/edits.ts`; `PLAN_SCHEMA` (the calendar gets `status`,
`estimate`, `notBefore`) and one `change(...)` per update kind plus `UPDATE_CHANGE_TYPES` in `protocol/schema.ts`; the
table of changes and a rule ("a queued course has no sessions; start it with `course.start`") in `protocol/guide.ts`;
and an example the guide test applies. `pnpm run test` fails when they drift (`protocol/schema.test.ts`: "the guide
lists every change an update may carry in its table", "what the schema refuses the parser refuses too").

**Where the computation lives.** A new `packages/plan-domain/src/insights/queue.ts`, exported from `./insights`. It is
pure, like `forecast.ts`, and imports only `core`, so the layer rule holds (c, `docs/architecture.md` "plan-domain: one
package, several entries"). Its shape:

```ts
export interface QueueForecastOptions {
  wip: number // courses at once
  runs?: number // 10_000 on a drop, 1_000 while dragging
  seed?: number
  /** A queue order to try instead of the stored one: a reorder or a new course before it is applied */
  order?: readonly string[]
}
export interface CourseOutlook {
  calendar: string
  /** Wall-clock ms; null for a course already started */
  start: { likely: number; late: number } | null
  finish: { likely: number; late: number; dots: number[] } // 20 quantiles for the dotplot
  /** The same course at ×1: what the plan alone says */
  plan: { start: number | null; finish: number }
}
export interface QueueForecast {
  courses: CourseOutlook[]
  finish: { likely: number; late: number } // the last course's finish
  /** 'plan' below MIN_LOGGED: dates at ×1, no range */
  scope: 'course' | 'all' | 'plan'
  logged: number
}
export function queueForecast(plan: Plan, now: number, options: QueueForecastOptions): QueueForecast
```

- **One future for all courses.** In each future: the dated courses (started or planned) pour into their booked slots
  first, as `pourer` does; what a week's bookings leave of the budget is shared by the courses at once, up to the limit;
  a dated course's overrun and the queued courses take that room in order.
- **The rule the placers use.** If the placers keep giving courses unequal shares (5, 5 and 2 h today), the forecast
  must split the week the same way, or the forecast and the calendar will disagree (the C4 lesson, `SC-one-count`).
- **`finishRange` and `paceForecast` become views of it.** The per-course range on Progress then counts the other
  courses' overruns, and the single date uses the same pooled pace as the range. That retires both disagreements of §2.
- **The cost of a change** is two calls with the same seed: `queueForecast(plan, now, { order })` against the stored
  order, or `applyChange` of a `course.queue` in memory first (the reducer already runs in the browser for previews).
- **Agents.** `accuracyReport` (`insights/accuracy-report.ts`) feeds the guide's brief and the MCP `get_accuracy`
  tool (c). Adding the queue outlook there lets a chat say what a course costs, through the same numbers.

#### Conclusion

C11 needs the smallest slice of C1: a queued status, an estimate in hours, a queue order and the limit of courses at
once. That is four new `PlanChange` kinds an update may carry (`course.queue`, `queue.order`, `calendar.estimate`,
`course.start`) and one setting (`plan.wip`), each changed in the union, the reducer, the parser, the schema and the
guide together. The computation is one pure function in `plan-domain/insights` that replaces the per-course pour, so the
range on Progress stops disagreeing with itself.

## 6. Surfaces (question 5)

The names below are proposals; the app has no queue yet. **Шкала курсов** is the Timeline page, **Прогресс** the
Progress page and **Новый курс** the dialog (c, `packages/i18n/messages/ru.json`).

**The Later column of the Timeline** (C2's undated column; proposed name **Очередь**).

- Each card: the course name and hours, then one line: **старт ~3 февр · конец 50 %: 26 февр, 90 %: 11 мар**.
- Under it, a strip of 20 dots on the Timeline's own month axis: each dot is one in twenty futures. Kay et al.
  recommend about 20 (d). The started courses' lanes end in the same dots, so the eye compares like with like.
- Do not draw one shaded wedge from the first course to the last. The band grows from 2 to 35 days down the queue
  (§4.4); as one shape it is a cone, and a cone reads as size (Padilla 2017) (d).
- Thin data: below `MIN_LOGGED` the card shows **старт ~3 февр · конец ~25 февр по плану**, no dots, and a hint:
  **Диапазон появится после 6 занятий с записанным временем**. That is the Kanban Guide's "best guess" until there is
  data (d), labelled as a guess. When the pace is borrowed, the card says **по всем курсам**, as Progress does today.

**The New course dialog: "what this course costs the others"** (proposed heading **Что это изменит**).

- Two choices: **В начало очереди** and **В конец очереди**, with the limit of courses at once named
  (**2 курса одновременно**).
- For each course that moves: **HF Agents — позже на 25 дн.** at 50 %, with the late date's delta smaller beside it
  (28 days at 85 % in §4.3). One number first, the second for whoever wants it. The phrase reuses `gap_late`
  (**позже на {count} дн.**).
- Then the plan's end: **Весь план: позже на 13 дн.** It is the same whichever place is chosen (§4.3); the dialog says
  so, which teaches the trade-off: the place picks who pays.
- This is the re-balance preview's model, outcome first and priced alternatives (`growing-plan-research.md` I5) (c).
- Thin data: the cost is shown at ×1, labelled **по плану**. The ×1 cost is within 3 days of the Monte Carlo's 50 %
  cost in every case of §4.3, so nothing important is hidden.

**The plan-level finish** (**Прогресс**, and the header of **Шкала курсов**).

- **Весь план: 50 % — к 12 июл · 90 % — к 24 авг** (the 12-course example of §4.6): the last course's finish, from
  the same simulation.
- A help line from Little's Law: **Число курсов одновременно не меняет конец плана — только когда закончится каждый
  курс**. The computed case: 12 июл at limits 1, 2 and 3 (§4.6).
- With fewer than 6 logged sessions: **конец ~25 февр по плану** (the four real courses at ×1), no range.

**Reordering** (drag a card, or **Выше** / **Ниже** in its menu for keys and touch).

- While dragging, run 1,000 futures with the fixed seed (6–9 ms here) and show each card's delta, such as **−9 дн.**
  or **+12 дн.**. On the drop, run 10,000 (64–90 ms) and settle the numbers.
- The drop is one `queue.order` step, so **Отменить** takes it back like any edit.
- The same random numbers for every order: a delta is the reorder's effect, not the simulation's noise. With 1,000
  free-running futures the last date jumps by up to 7 days (§4.6).
- On a phone, which may be several times slower (k), the drag can show the ×1 deltas and the drop the full run.

**For one person who is not a statistician:**

- Lead with the 50 % date and say what it means once, in a hint: **половина вариантов будущего заканчивается к этой
  дате**. The help text already explains the 1000 futures this way (`help_forecast`) (c).
- Two numbers, never a lone **85 %** sentence: text at 85 % was the weakest display tested (Fernandes 2018) (d).
- Dots when a decision is being made (New course, reorder); text alone on compact surfaces (cards, chips).
- An animation of sample futures (HOPs) only on request, for "which course finishes first": that is where HOPs beat
  static plots (Hullman 2015) (d). It needs `prefers-reduced-motion` respected, and one frame must not look like the
  plan (Padilla 2017) (d).

#### Conclusion

Each surface answers one question: the card says when this course starts and ends, the dialog says who pays for a new
course, the plan line says when everything ends, and a reorder shows its price before it is kept. All four read one
function. With thin data they show the plan's own dates, labelled **по плану**, and the cost still shows, since the cost
is mostly hours and the limit.

## Concepts for learning-curve

Each concept names its surface, its backing, what it replaces, its risk and its size. Q1 and Q7 need no model change
and can ship before C1.

### Q1. One simulation for every course

`queueForecast` in `plan-domain/insights/queue.ts`: all courses in each future, in order, under the limit; booked slots
first; 20 quantiles per course; a fixed seed and common random numbers; a ×1 twin. Before C1 it orders the dated
courses not yet started by their first session.

| | |
|---|---|
| **Surface** | none by itself; feeds Progress, **Шкала курсов**, **Новый курс**, the MCP brief |
| **Backing** | EBS ([Spolsky][ebs], [FogBugz][fb-ebs]): serial order, part-time scaling, last finisher; Tempo's start from higher work ([schedule bars][tp-bars]); §4 (computed) |
| **Replaces** | the per-course pour in `finishRange`, which ignores the others' overruns |
| **Risk** | The week must be split as the placers split it (5/5/2 today), or the dates disagree with the calendar. |
| **Size** | M |

### Q2. A queued course: status, estimate, order, limit

The C11 slice of C1: `status: 'queued'`, `estimate`, `PlanEdits.queue`, `plan.wip`, optional `notBefore`; the changes
`course.queue`, `queue.order`, `calendar.estimate`, `course.start`, `plan.wip` (§5).

| | |
|---|---|
| **Surface** | **Новый курс** (**В очередь**), the Calendars dialog, the update protocol |
| **Backing** | C1 ([growing-plan §5][gp]); FogBugz priority order ([FogBugz][fb-ebs]); Kanban Guide on controlling WIP ([guide][kanban-guide]) |
| **Replaces** | full scheduling as the only way to add a course |
| **Risk** | Five union members and protocol changes at once; `courseProgress` and every per-course table must learn to skip or show a course with no sessions. |
| **Size** | M (the rest of C1 stays L) |

### Q3. Cards in the Later column

Start ~ and finish 50 % / 90 % per queued course, a 20-dot strip, and **по плану** below `MIN_LOGGED`.

| | |
|---|---|
| **Surface** | **Шкала курсов**, the Later column (C2) |
| **Backing** | Quantile dotplots ([Kay 2016][kay16], [Fernandes 2018][fernandes18]); cone misreading ([Padilla 2017][padilla17]) |
| **Replaces** | guessing a start month by hand |
| **Risk** | Dots are new to the owner; the hint must say "one dot = one in twenty futures". The column itself is C2 (M). |
| **Size** | S–M (after Q1, Q2, C2) |

### Q4. What a new course costs the others

In **Новый курс**: front or back, the delta per course at 50 % (90 % beside it), and the plan's end.

| | |
|---|---|
| **Surface** | **Новый курс** |
| **Backing** | Spolsky on cutting and adding work ([EBS][ebs]); priced alternatives (re-balance preview); §4.3 (computed) |
| **Replaces** | adding a course with no view of the others |
| **Risk** | At limits 2–3 a course at the back still costs a running course; the dialog must not say **в конце — бесплатно**. |
| **Size** | S (after Q1, Q2) |

### Q5. The plan's finish

**Весь план: 50 % — к … · 90 % — к …**, with the Little's Law hint.

| | |
|---|---|
| **Surface** | **Прогресс** (C3 hero), the **Шкала курсов** header |
| **Backing** | EBS "last finisher" ([Spolsky][ebs]); Little's Law ([growing-plan §3.2][gp]); §4.6 (computed) |
| **Replaces** | the whole-plan range of `finishRange` |
| **Risk** | Low; a date months away reads as a promise unless the 90 % is beside it. |
| **Size** | S (after Q1) |

### Q6. Reorder with prices

Drag or **Выше** / **Ниже**; deltas while dragging (1,000 futures), settled on the drop (10,000); one `queue.order`
step.

| | |
|---|---|
| **Surface** | **Шкала курсов**, Later column |
| **Backing** | Tempo: change priority to start sooner ([targets][tp-targets]); timing and noise in §4.6 (computed) |
| **Replaces** | nothing |
| **Risk** | Free-running seeds make dates jump up to 7 days; keep the seed fixed. A phone may need the ×1 deltas during the drag. |
| **Size** | M (after Q3) |

### Q7. One rule for thin data

Below `MIN_LOGGED`: dates at ×1 labelled **по плану**, no range, costs still shown. From 6: the range, **по всем
курсам** while borrowed. The single date on Progress takes the same pooled pace as its range.

| | |
|---|---|
| **Surface** | Progress forecast table, every Q surface |
| **Backing** | "a best guess will do" ([Kanban Guide][kanban-guide]); FogBugz's backfill ([FogBugz][fb-ebs]); §2 and §4.4 (computed) |
| **Replaces** | **Прогноз 22 февр** above **50 % — к 1 мар** for the same course |
| **Risk** | A ×1 date may read as a forecast; the label must say **по плану**. |
| **Size** | S |

### Q8. Hours really worked

Once 4 full weeks are logged, draw each future week's real hours from the logged weeks, capped at the budget. Until
then, a what-if chip: **если 10 ч в неделю**.

| | |
|---|---|
| **Surface** | Progress, **Шкала курсов** |
| **Backing** | Vacanti on throughput per day and data from similar conditions ([AAMFP][aamfp], [ActionableAgile][aa-howmany]); EBS's work schedule ([FogBugz][fb-ebs]); §4.5 (computed) |
| **Replaces** | the assumption that every week gives 12 h |
| **Risk** | Holidays and the owner's rest weeks look like slow weeks; they must be left out of the sample. |
| **Size** | S–M |

### Q9. The queue in the agent's brief

Add the queue outlook to `accuracyReport`, so `get_accuracy` and the chat brief carry it.

| | |
|---|---|
| **Surface** | MCP `get_accuracy`, the **ИИ-чат** brief |
| **Backing** | Pillar P5 ([competitive §6.2][cl]); the guide already reports accuracy (c) |
| **Replaces** | an agent guessing what a new course costs |
| **Risk** | Low; the guide must say the dates are a range, not a promise. |
| **Size** | S (after Q1) |

### Q10. A course-size factor from finished courses

When a queued course finishes, store real hours ÷ the estimate it was queued with (with C12's baseline). After a few,
each future draws one factor per queued course, on top of the session ratios.

| | |
|---|---|
| **Surface** | none new; widens the Q3 dots honestly |
| **Backing** | Tempo's ranged estimates ([ranged][tp-ranged]); C12 ([growing-plan §5][gp]) |
| **Replaces** | trusting a syllabus's "about 20 hours" |
| **Risk** | Needs several finished courses; until then the session ratios carry all the doubt, which may be too narrow. |
| **Size** | M (Later) |

### Q11. Sample futures on request

**Показать варианты**: the lanes and cards animate through 20 futures, 400 ms each, paused on demand.

| | |
|---|---|
| **Surface** | **Шкала курсов** |
| **Backing** | HOPs ([Hullman 2015][hops]); ensemble overweighting ([Padilla 2017][padilla17]) |
| **Replaces** | nothing |
| **Risk** | Motion; one frame read as the plan. Off by default; respect `prefers-reduced-motion`. |
| **Size** | M (optional) |

### Ranked table

Ranked as `growing-plan-research.md` §5 ranks: what is wrong today first, then what unblocks the most, then polish.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | Q7 One rule for thin data | Progress, all | S | — | 2, 5 |
| 2 | Q1 One simulation for every course | domain | M | — | 3 |
| 3 | Q2 Queued course: status, estimate, order, limit | Новый курс, protocol | M | — | 1, 4, 7 |
| 4 | Q4 What a new course costs | Новый курс | S | Q1, Q2 | 1 |
| 5 | Q5 The plan's finish | Прогресс, Шкала курсов | S | Q1 | 2 |
| 6 | Q3 Cards in the Later column | Шкала курсов | S–M | Q1, Q2, C2 | 2 |
| 7 | Q6 Reorder with prices | Шкала курсов | M | Q3 | — |
| 8 | Q8 Hours really worked | Progress, Шкала курсов | S–M | Q1 | 6 |
| 9 | Q9 Queue in the agent's brief | MCP, chat | S | Q1 | — |
| 10 | Q10 Course-size factor | — | M | Q2, C12 | — |
| 11 | Q11 Sample futures on request | Шкала курсов | M | Q3 | — |

Q7 and Q1 fix what Progress shows today and need no model change. Q2 is the C11 slice of C1 and unblocks Q3, Q4 and
Q6. Q4 is the smallest piece that delivers C11's headline: what a new course costs the others.

### Decisions for the owner

1. **Courses at once (C7, still open).** The forecast needs a number. At 12 h a week, limit 1 gives about 17 days per
   course, limit 2 about 34, limit 3 about 50, and the plan ends on the same day (§4.6).
2. **The second number: 85 % or 90 %?** The app says 90 % in four places (Progress, the burn-up's **диапазон
   50–90 %**, the help, C10's pill), and Tempo uses 50 % and 90 %. Vacanti and the Kanban Guide use 85 %. The two
   dates are 1–4 days apart for the four real courses and 8 days for the last of 12 (§4.2, §4.6). Recommendation: keep
   50 % and 90 %, and change all of them at once if ever.
3. **How the courses at once share a week.** Equal shares (the prototype), the first in the queue first (Tempo, FogBugz
   priority order), or the generator's weights (5, 5 and 2 h today). The forecast must follow the placers.
4. **Queue order apart from the list order?** Recommendation: a separate `queue`, so sorting the Calendars dialog never
   reorders priorities.
5. **Below 6 logged sessions:** dates **по плану** (recommended), nothing, or FogBugz's backfill of six poor ratios,
   which shows a wide range from the first day.
6. **Hours a week:** forecast at the 12 h budget, or at the hours really worked once 4 full weeks are logged. Today's
   one week says 9.8 h, which moves the dates 6–13 days.
7. **"Not before" per queued course:** a field (C1's target month), or one plan-level date like the generator's
   `coursesStart`.

## Method and limits

### Method

- **The repository** (c): `CLAUDE.md`, `docs/architecture.md`, `packages/plan-domain/src/insights/forecast.ts`,
  `insights/index.ts`, `insights/stats.ts`, `core/accuracy.ts`, `core/progress.ts`, `core/types.ts`, `core/edits.ts`,
  `core/changes.ts` (the union, `parseChange`, `applyChange`), `protocol/schema.ts`, `protocol/guide.ts`,
  `protocol/schema.test.ts` (test names), `docs/specs/schedule.md`, `docs/growing-plan-research.md` §3.2 and §5–6,
  `docs/competitive-landscape-research.md` §1, §5 and §6, `.claude/skills/planner-scheduling/trajectory.md`,
  `modules/dashboard/src/widgets/pace-forecast/ui/PaceForecast.tsx`, `packages/i18n/src/format.ts`,
  `packages/i18n/messages/ru.json`, `packages/plan-content/src/schedule.ts` (`DEFAULT_CONFIG`).
- **The live plan**: one `GET http://localhost:3000/api/plan`, saved as `plan-api.json` in the scratchpad. Nothing was
  written to the app, no MCP tool was called, and git was not run.
- **Scripts** (throwaway, in
  `/private/tmp/claude-501/-Users-Stanislau-Tsishkou-Study-AIJourney-learning-curve/641a9427-508a-4f6d-a9cd-ade3718eea1f/scratchpad/qf/`),
  run with `packages/plan-data/node_modules/.bin/tsx` from `packages/plan-data`, importing the domain's source by
  absolute path:
  - `existing.ts`: `accuracyOf`, `paceForecast` and `finishRange` on the live plan at 2026-12-05T12:00, per course and
    whole; the timing of `finishRange`; hours by week.
  - `queue.ts`: the prototype of §4.1 and every table of §4. Its output is `queue-output.md` beside it.
- **Prototype choices**, each a simplification: the started course runs at the full week instead of its booked slots;
  12 h spread evenly Monday to Friday with holidays off; equal shares; strict queue order; "not before 4 Jan" for every
  course not started; 8 made-up queued courses of 20–40 h for the 12-course runs; the 3-month data simulated, not
  observed.

### Pages read

- [Spolsky, Evidence Based Scheduling, 2007][ebs] (d)
- [FogBugz support: Evidence-Based Scheduling (EBS)][fb-ebs] (d); [FogBugz 7.0 Online Help, mirrored at UIC][fb7] (d)
- [Vacanti, When Will It Be Done?, Leanpub page][wwibd] (d, table of contents only)
- [Vacanti, Actionable Agile Metrics for Predictability, 10th anniversary edition, sample PDF][aamfp] (d)
- [ActionableAgile: Monte Carlo: How Many][aa-howmany] (d)
- [The Kanban Guide, v2025.5][kanban-guide] (d)
- [Tempo: Introduction to Schedule Bars][tp-bars], [Target Dates & Deltas][tp-targets], [Predicting Project
  Outcomes][tp-predict], [Ranged estimation][tp-ranged], [Ranged estimation blog][tp-blog] (d)
- [55 Degrees: Portfolio Forecaster][pf] (d; it names no method)
- [Ruginski et al., CogSci 2015][ruginski15] (d, abstract); [Ruginski et al. 2016][ruginski16] (title, authors and
  pages from `api.crossref.org/works/10.1080/13875868.2015.1137577`; the article itself returned 403)
- [Padilla, Ruginski & Creem-Regehr 2017][padilla17], read as full text from [Europe PMC][padilla17-epmc] (d)
- [Kay, Kola, Hullman & Munson, CHI 2016][kay16], read as the PDF at [vis.mit.edu][kay16-pdf] (d)
- [Fernandes et al., CHI 2018][fernandes18] (d)
- [Hullman, Resnick & Adar, PLOS ONE 2015][hops] (d)

### Exact queries (WebSearch)

- `Vacanti "When Will It Be Done" Monte Carlo multiple items forecast 85th percentile actionableagile`
- `FogBugz Evidence-Based Scheduling ship date probability help documentation`
- `actionableagile.com Monte Carlo When forecast percentile 85% "Monte Carlo" Vacanti blog multiple items`
- `55degrees.atlassian.net ActionableAgile "Monte Carlo: When" chart`
- `Vacanti "Percentiles Are Forecasts" OR "85th percentile" actionableagile.com blog Daniel Vacanti`
- `Tempo Portfolio Manager ranged estimates "expected finish" help`
- `help.tempo.io portfoliomanager "Expected Finish" "Latest Finish" 50% 90% likely schedule`
- `Ruginski 2016 "Non-expert interpretations of hurricane forecast uncertainty visualizations" pdf`
- `Ruginski Boone Padilla Liu Heydari Kramer Hegarty Thompson House Creem-Regehr 2016 "Spatial Cognition" hurricane cone size damage pdf`
- `Kay Kola Hullman Munson "When (ish) is my bus" CHI 2016 quantile dotplot pdf`
- `Fernandes Walls Munson Hullman Kay CHI 2018 "Uncertainty Displays Using Quantile Dotplots or CDFs Improve Transit Decision-Making" pdf`
- `Hullman Resnick Adar 2015 "Hypothetical Outcome Plots Outperform Error Bars and Violin Plots" PLOS ONE`
- `prokanban.org Vacanti Monte Carlo simulation forecast "how many" "when" multiple items blog`

### What could not be read

- **Vacanti's *When Will It Be Done?***: only its Leanpub table of contents. The sample PDF on Leanpub's S3 returned
  403. How the book forecasts several items, and whether it recommends 85 % for them, is (s) and (k) here.
- **ActionableAgile's *Monte Carlo: When* page**: the Confluence page rendered empty twice; only *How Many* was read.
  No actionableagile.com blog post by Vacanti was found.
- **Ruginski et al. 2016**: Taylor & Francis returned 403. Its findings are taken from the authors' 2015 abstract and
  from Padilla et al. 2017's account of it.
- **PubMed Central** served a browser check; Padilla 2017 was read through Europe PMC and the HOPs paper as the authors'
  PDF.
- **Tempo** does not document how its Monte Carlo samples ranged estimates or splits a person among tasks.
- **FogBugz**: the current page is a 2020 support article; the 7.0 help is a university mirror, not Fog Creek's site.

### Limits

- **Ten logged sessions from one course** are the whole evidence for every queued course. The pooled pace is that
  course's pace; a lab-heavy or reading-heavy course may differ, and nothing here measures it.
- **The 3-month band is simulated**, from today's ratios resampled or from a fitted log-normal. Real data may drift.
- **The prototype is not the engine.** It ignores booked slots, the day limit, study windows and **Курсов в день**,
  and shares the week equally. The dates in §4 show the effect of order, limit, pace and hours; they are not the dates
  the app should print.
- **Timings are from one fast laptop** in Node; a phone's browser may be several times slower (k).
- **The display findings come from bus arrival and hurricane studies** with many participants deciding once. This app
  has one reader who sees the same forecast every day; learning effects (Fernandes 2018 saw decisions improve over
  trials) may matter more here (k).
- **Concept sizes and the ranking are my judgement** from the code and the numbers, not a measurement.

[ebs]: https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/
[fb-ebs]: https://fogbugz.kayako.com/article/52556-evidence-based-scheduling-ebs
[fb7]: https://webapps-support.ccts.uic.edu/help/topics/schedules/Evidence-BasedScheduling.html
[wwibd]: https://leanpub.com/whenwillitbedone
[aamfp]: https://s3.amazonaws.com/samples.leanpub.com/aamfp-10th-sample.pdf
[aa-howmany]: https://55degrees.atlassian.net/wiki/spaces/ActionableAgile/pages/2407399482/Monte+Carlo+How+Many
[kanban-guide]: https://kanbanguides.org/english/
[tp-bars]: https://help.tempo.io/portfoliomanager/latest/introduction-to-schedule-bars
[tp-targets]: https://help.tempo.io/portfoliomanager/latest/target-dates-deltas
[tp-predict]: https://help.tempo.io/portfoliomanager/latest/predicting-project-outcomes
[tp-ranged]: https://tempo.io/products/portfolio-manager/ranged-estimation
[tp-blog]: https://www.tempo.io/blog/ranged-estimation
[pf]: https://www.55degrees.se/products/portfolioforecaster
[ruginski15]: https://escholarship.org/uc/item/96s9t7g5
[ruginski16]: https://doi.org/10.1080/13875868.2015.1137577
[padilla17]: https://doi.org/10.1186/s41235-017-0076-1
[padilla17-epmc]: https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5626802/fullTextXML
[kay16]: https://doi.org/10.1145/2858036.2858558
[kay16-pdf]: https://vis.mit.edu/classes/6.859/readings/pdfs/Kay-WhenishIsMyBus.pdf
[fernandes18]: https://mucollective.northwestern.edu/files/2018-UncertainBusDecisions-CHI.pdf
[hops]: https://mucollective.northwestern.edu/files/2015-HOPs-PLOS.pdf
[gp]: growing-plan-research.md
[cl]: competitive-landscape-research.md
