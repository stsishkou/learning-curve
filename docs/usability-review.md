# Usability review: plan, timeline and progress as the courses grow

Reviewed 2026-12-04 at `60baf58`, on the live plan (read-only) and on a scratch copy grown to a year of courses.

## 1. Short answer

1. **The app is built for one project, but the owner runs a pipeline.** The countdown, Catch-up, the re-balance of one
   calendar and the "% of the whole plan" hero all assume one finite plan with one deadline. The owner adds a course
   a month, so the plan is a stream: courses arrive, run two or three at a time, and finish. Nothing in the UI has
   that lifecycle. A finished course stays as a chip, a lane, a legend entry and a progress row for good. Deleting it
   loses its history. The headline number also punishes growth: adding 8 courses dropped **Выполнено** from **8 %
   to 3 %**, with no session done or undone.
2. **At about 12 courses, telling courses apart becomes the main problem.** A session block names its module only,
   which is the owner's naming rule. So the course shows only as a colour. Names are cut in every tight spot:
   timeline lanes, chips, Today, phone. On a phone the two Hugging Face courses both read `Huggin…`. Short names
   exist but are not used where space is tight, and the course with the longest name (Gemini) has none.
3. **Progress gives several answers to "am I late?" that disagree.** On one screen and its neighbours: **+1,5 ч
   впереди плана**, **опоздание 4 д**, **на 4 дн. позже плана**, **прогноз позже на 7 дн.**, **позже на 3 дн.**,
   **5 занятий после дедлайна**. Catch-up says **"менять нечего"** while the deadline is missed. Each number answers
   a different question (plan vs deadline, you vs plan, forecast vs deadline), but the UI does not say which.
   The same goes for pace, which shows as ×1,04, ×1,12 and ×1,38 for one course.
4. **One widget broke with a long plan.** The side panel's **Карта** drew nothing once the plan spanned about 36
   weeks (§4.4). Fixed in `49dee4e`.
5. **What works is strong. Keep it as the model.** Focus is calm and single-purpose. List is the clearest agenda.
   The re-balance preview tells you what a change costs and what would help (**Что даст больше**). The hours-per-week
   strip over the timeline and the stacked **Нагрузка по неделям** chart are the best capacity views in the app.

## 2. Method

- **Driven like a user.** Playwright drove the live dev server on :3000 with all four pages, all five planner views,
  the panels, the dialogs, the palette and the event card. Viewports were 1440×900 and 390×844 (phone). Every
  non-GET request was aborted except the re-balance preview, which only computes. Nothing was written to the live
  plan, and the browser console had no errors.
- **Grown copy.** I built a scratch worktree of `60baf58` and served it on 127.0.0.1:3217, with `PLAN_DATA_DIR` set to
  a copy of the data. Through `POST /api/plan-update` (`course.add`) I added 8 synthetic courses, one starting each
  month from Feb to Sep 2027, 18–30 sessions each. That makes 13 calendars, 332 events and 316 sessions, ending
  11 Oct 2027. The copy and the worktree are deleted.
- **Angles.**
  - The daily learner: what do I do now?
  - The weekly reviewer: how did the week go, and what do I move?
  - The monthly course-adder: where does the new course fit?
  - The quarterly self-assessor: am I getting anywhere?
  - The analyst: do the numbers agree?
  - The phone user.
  - Scale: 4 courses today, 12 in a year.

## 3. What works (keep)

- **Focus** answers "what now" alone. It has a big timer, the queue, **Открыть курс** and a pace hint.
- **List** shows full titles, a course dot, checkboxes and four filters. It is the most readable view at any scale.
- **Re-balance preview** gives the outcome first: **Окончание: Пн, 21 дек (было Чт, 24 дек) · 27 занятий переносятся ·
  2 после дедлайна**. It names the blocker and offers a priced alternative: **Больше 12 ч в неделю → конец 18 дек,
  13 ч**. This is the "plan says what each change costs" goal, met.
- **The timeline's hours-per-week strip** with the 12 h budget line shows capacity at a glance, and scales.
- **Нагрузка по неделям** on Progress shows best of all how courses share the weeks.
- **The Курсы tab** shows each course's ring and **Дальше: <next module>**, which answers "what's next per course".
- **Цели недели**, the month goal and **Итоги недели** are the goal ladder from `feature-research.md` §1.3, and it
  exists.
- **New course** takes a pasted syllabus with lab, quiz and exam markers, and adds nothing until confirmed.
- **The palette** offers natural-language quick add and a single key for every view.

## 4. Findings by angle

### 4.1 Growth: a project model on a pipeline

- **No course lifecycle.** A course is a calendar. The Calendars dialog offers colour, name, short name, hide, clear
  and delete. There is no "done" or "archived" state. A finished course stays forever in:
  - the chip strip;
  - the timeline lanes;
  - every Progress section: forecast table, per-session chart, typical-session chart, load legend, Курсы card.

  Hiding it removes it from the stats too.
- **No intake queue.** A course you want next month has to be fully scheduled to exist. **Missed sessions**
  (`features/backlog`) is a different thing. The trash holds four earlier versions of the Gemini course (`[old] …`,
  `[Google Skills for Partners] …`, `Gemini Certs 2027`). That suggests a course was re-imported rather than
  reshaped, so intake costs retries.
- **The hero metric shrinks as you grow.** **Выполнено 8 % → 3 %** and **11 ч из 131 ч → 11 ч из 319 ч** after
  adding courses, with no change in effort. In a stream, the motivating numbers are rates and finishes, not a share
  of an ever-growing total:
  - hours per week over the last 4 weeks;
  - sessions per week;
  - courses finished this quarter;
  - active courses at once (work in progress);
  - start-to-finish time per course.
- **Parallel load is not a visible choice.** From 4 Jan, three courses run every weekday: 11:00 LLM, 12:00 Agents,
  13:00 Python. Interleaving may be what you want, but the plan never shows "3 courses in parallel" or asks for a
  limit. With monthly intake, that number grows without anyone deciding it.
- **One deadline in focus.** `meta.countdown` shows one course. Only 1 of 4 real courses has a deadline. For the
  rest, **в срок** on the forecast means "on the plan's own dates", which is always true.

### 4.2 Telling courses apart

- **Colour alone does not scale.** A session block says `Ch 3: Fine-tuning (2/4)` or `Unit 2.1: smolagents (1/4)`, and
  the course is its colour. At 12 courses the hues repeat: in the grown copy, three greens and four red, orange or
  brown courses were hard to separate in the load legend and the week grid.
- **Names are cut where space is tight:**
  - timeline lanes (`Certified Partner Spec…`, `Hugging Face: LLM Co…`);
  - chips (`Certified Partner Specialist: Ge…`);
  - **Сегодня**, where both rows read `Build Enterprise …` and you cannot tell (1/2) from (2/2) (fixed in
    `2144665`: the counter is kept and the topic cut);
  - the Курсы tab (`Дальше: Build Enterprise Ag…`);
  - the phone timeline (`Huggin…` twice, `Certifi…`, `Practic…`).
- **Short names are underused.** HF LLM and HF Agents have one, Gemini and Python don't. The timeline, chips, Today
  and legends show the full name even where the short one is set.
- **The part counter gets cut.** In a 1 h week block, `Craft ADK Agents with Persistent` loses `Memories (1/8)`, the
  only part that tells the eight sessions apart.
- **Search finds titles, not courses.** Typing `LangGraph` finds HF Agents' `Unit 2.3: LangGraph` and offers
  **Только «LangGraph Academy»**, but none of LangGraph Academy's own sessions, because they are titled by module.

The owner's ruling stands: a session title is its module alone, and the calendar says the course. So the fix is
presentation, not titles: render the calendar's `short` as its own small element where the course is otherwise
ambiguous.

### 4.3 Plan page

- **Chrome takes the screen.** The week grid starts at y≈367 of 900 px, so 41 % of the window sits above it. With
  **Ждут ответа** open it starts at y≈467 (52 %). There are six rows: title, countdown, awaiting, filters,
  view and date, then a separate row for search, undo and **+ Событие**. The grid's own toolbar wraps to a second
  line at 1440 px.
- **The filter strip hides its overflow.** Labels (**Все · Google · Cert · Без метки**) and course chips share one row.
  At 4 courses its content is 1416 px wide in a 1200 px box with the scrollbar hidden (`scrollbar-width: none`), so
  **AI Journey** and **+ Календари** are off-screen with no sign they exist. At 12 courses most chips are hidden.
- **New course is buried.** It is the 12th of 16 items in ⋮, and a button inside the Calendars dialog. This is the
  monthly action, and it has no visible entry point.
- **The event card's action row is seven unlabeled icons** (delete, duplicate, split, focus, …). The card also lacks
  where you are: module k of n, course %, next session.
- **Сейчас showed a session already marked done**, with a progress bar and **ещё 6 мин** (the 23:30–01:00 session on
  3 Dec). Fixed in `2144665`: a done or skipped session is never current or next.
- **Year view opens on January 2026.** The first screen is nine months before the plan began and shows none of it.
- **The best content sits below the fold.** In the side panel, **Цели недели** and the month goal appear under the
  week budget. They are clipped at 900 px and fully visible only on a phone, where the panel stacks.

### 4.4 Map panel collapsed on a long plan (bug, fixed in `49dee4e`)

`modules/planner/src/widgets/plan-map/ui/PlanMap.tsx` lays out one `flex-1 min-w-0` button per week. Each button has
`p-[2px]` and sits in a `gap-[3px]` row inside a side panel about 250 px wide. Per week, the content width is
(250 − 3·(n−1)) / n − 4 px, which reaches 0 at n ≈ 36 weeks. Past that the cells (`aspect-square w-full`) and bars
have no width.

In the grown copy (46 weeks) the panel showed only overlapping month labels (`Но Дек`), cut at July, and no data.
The live plan is 16 weeks long, so it still renders today.

The fix gives each week a minimum width, lets the strip scroll, and scrolls the week on screen into view. Rolling
weeks up into months is still an option if a year-long strip feels too long to scroll.

### 4.5 Timeline

- **The whole-plan window squeezes the present.** At 12 courses the active course is a sliver at the left edge, and
  **сегодня** sits by the axis start. A default window around now (two weeks back, three months ahead) would keep
  today readable. **Весь план** would stay as an option.
- **Lanes never retire.** In a year, most lanes are finished courses above or between the active ones. Collapse the
  done ones into one summary row (count, hours, finish dates). Optionally group by status: active, upcoming, done.
- **The course panel plans but does not report.** Clicking a bar opens dates, deadline, buffer, shift and
  **Другие варианты**: good for re-planning. It shows no progress (modules done or left, next session, pace). Clicking
  the course *name* in the lane does nothing, though it looks like the obvious target.
- **The re-balance reasons are dropped** (already in Open item 4 of `calendar-views`).

### 4.6 Progress

- **Lateness has four day counts and two directions:**

  | Where | Shows |
  |---|---|
  | Countdown | **5 занятий после дедлайна** |
  | Timeline | **опоздание 4 д** |
  | Forecast | **▼ на 4 дн. позже плана**, then **прогноз позже на 7 дн.** |
  | Catch-up | **До дедлайна: позже на 3 дн.** with **"Пропусков нет… менять нечего"** |
  | KPI | **▲ +1,5 ч впереди плана** |
  | KPI | **До дедлайна 17 дн. · в этом темпе — к Пн, 15 мар**: one course's deadline next to the whole plan's finish |

  These measure three different things:

  - **Plan gap:** the plan itself ends after the deadline.
  - **Pace drift:** you against the plan.
  - **Forecast gap:** the forecast against the deadline.

  Name them once and use the same words everywhere. And make Catch-up offer the plan-gap fix, or point to
  Перепланировать, instead of "nothing to change".
- **Pace has three values for one course:** ×1,04 (forecast, "записано 8 из 8"), ×1,12 ("обычно", n 8) and ×1,38
  (Focus, "такие занятия", n 6). The UI never says the windows differ: all sessions vs study only, a ratio of sums vs
  a typical session. Pick one headline pace and label the others by what they cover.
- **Length scales with the course count.** The page is 2921 px for 4 courses and 4025 px for 12. In the grown copy
  the forecast table has 12 rows, and 11 of them read **— / в срок / 50 % — … 90 % — … · по всем курсам**: no logged
  data, so no information. The streak heatmap overflows sideways at 11 months.
- **The questions come in the wrong order.** The page opens on "% of everything", then the streak, then charts. A
  reader asks, in order:
  1. Is this week on track?
  2. Which course needs me?
  3. Am I trending better?
  4. What did I finish?

### 4.7 Phone (390 px)

- **The app bar's tabs do not all fit.** On **План** the bar shows `План · Шкала курсов · Фок…`. This is by design:
  the tabs are a swipe strip with a fade on its edge, and the active tab scrolls into view. **Прогресс** can be
  reached, but you cannot see it from **План** without swiping. Shorter labels or icons on a phone would show all
  four.
- **Progress scrolled sideways**: the content was 437 px wide in a 390 px window. The cause was the burn-up chart's
  legend, which did not wrap. Fixed in `6ab38c1`.
- **Timeline labels collide:** `Huggin…` twice, month names cut to two letters, **сегодня** to `годня`. The last one is
  known: Open item 3 of `calendar-views`.
- **The Plan page stacks well.** Now and Today come first, the week grid shows three days, and the side panel follows
  with **Цели недели** and the month goal visible. The phone is the only place those goals are visible without
  scrolling inside the panel.

### 4.8 Under the hood

- **History grows with the plan.** Each `history.json` step is a full snapshot of the edits, up to `HISTORY_LIMIT` =
  100 steps. Live: 77 steps take 5.7 MB at 64 KB of edits. Adding 8 courses doubled the edits to 129 KB, because
  added courses live in `edits.json`. At the cap, history is about 100 × the edits, rewritten on every change. It is
  not a problem yet, but it grows with every course.
- **The page payload grows with the plan:** 388 KB of SSR HTML at 144 events, 552 KB at 332. Loads stayed around 2 s on
  the dev server.

## 5. Ranked recommendations

The ranking follows `trajectory.md`: broken first, then what blocks the stated goal (the plan bends to real life,
including a growing set of courses), then trust, then polish.

| # | What | Why | Size |
|---|---|---|---|
| 1 | ~~Fix the Map panel past ~36 weeks~~ (done, `49dee4e`) | It disappeared as the plan grew | S |
| 2 | Phone: ~~stop Progress overflowing sideways~~ (done, `6ab38c1`); show all four app-bar tabs without a swipe (shorter labels or icons) | Прогресс is hidden from План on a phone | S |
| 3 | Course lifecycle: upcoming → active → done (archived) → removed. Done leaves the chips, lanes and per-course stats but counts in totals and history | Without it every surface grows linearly, forever | M–L |
| 4 | Short names everywhere space is tight (lanes, chips, Today, Курсы tab, legends, phone); suggest one in New course and fill the missing ones | Courses stay distinguishable at 12+ without breaking the title rule | S–M |
| 5 | One course picker instead of the chip strip: active first, searchable, labels as groups, visible overflow | The strip hides most courses already | M |
| 6 | One vocabulary for lateness (plan gap / pace drift / forecast gap), one headline pace; Catch-up acknowledges a plan gap | Numbers that disagree erode trust in the forecast | M |
| 7 | Progress leads with flow: hours/week (4-week rolling), sessions/week, active courses, courses finished; per-course rows sorted by need; rows without data folded into one line | The "%" hero shrinks with every course added | M |
| 8 | Timeline: default window around today; done lanes collapsed; the lane name opens the panel; the panel shows progress as well as dates | Keeps the present readable in a 12-month plan | M |
| 9 | Less chrome above the grid: countdown and awaiting merged into one attention row; **New course** made visible (for example **+ Событие** as a split button: Event / Course) | The grid gets ~60 % of the window; the monthly action is hidden | S–M |
| 10 | An intake queue: a course can exist unscheduled (name, URL, modules, target month) and be placed later by re-balance | Monthly adds without re-imports | M |
| 11 | Show and decide parallelism: "N courses in parallel this week" in the week panel; an optional limit for New course and re-balance | WIP grows by accident otherwise | S, plus M for the limit |
| 12 | Event card: labels or tooltips-with-text for the icon row; course context (module k/n, course %, next) | Discoverability; orientation | S |
| 13 | ~~Today and Сейчас: keep the tail `(1/2)` visible; don't show a done session as current~~ (done, `2144665`) | Two identical rows today | S |
| 14 | Search matches calendar name and short name and offers "go to course" (timeline lane, next session) | Course titles never contain the course | S |
| 15 | Year view opens on a rolling 12 months or the plan's span | First screen is empty | S |
| 16 | History: store change deltas or cap by size, not only by steps | It grows with the plan; not urgent | M |

Items 3, 6, 8 and 10 meet the trajectory's **Re-balance of several courses at once**, with the reasons shown on the
timeline (`trajectory.md`, Soon). A lifecycle and an intake queue give that re-balance its inputs.

## 6. Questions for the owner

1. **How many courses at once is right for you?** Should the plan warn above that number, or only show it?
2. **When a course is finished,** should it stay visible as a trophy row, or leave every view except history and
   totals?
3. **Should every course have a target date,** even a soft "by end of March"? Today 3 of 4 courses have none, so their
   forecasts are always **в срок**.
4. **Three courses in one day, an hour each:** do you want that, or would a day per course (or two blocks) suit you
   better? Interleaving helps retention but costs a context switch each hour.
5. **What should Progress lead with:** hours this week, courses finished, or a share of the plan?

## 7. Reproducing the evidence

- **The live app.** Dev server on :3000. Abort every non-GET request except the server function whose id decodes to
  `src/server/reschedule.ts` (`rebalancePlan`).
- **A grown plan.**
  1. `git worktree add --detach <dir> HEAD`.
  2. Run `pnpm install --frozen-lockfile --offline && pnpm exec nx run @lc/web:build` in it.
  3. Copy `edits.json`, `plan.json`, `history.json` and `focus.json` into a scratch data directory.
  4. Run `HOST=127.0.0.1 PORT=3217 PLAN_DATA_DIR=<scratch> node .output/server/index.mjs` in `apps/web`.
  5. Post `course.add` updates to `http://127.0.0.1:3217/api/plan-update`.
- **Measurements.** Chrome height came from `getBoundingClientRect` of the grid header. Overflow came from
  `scrollWidth` against `clientWidth`.
