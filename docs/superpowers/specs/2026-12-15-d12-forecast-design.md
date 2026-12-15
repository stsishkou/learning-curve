# D12, finished: worked hours, a queue order of its own, one pace

Status: directed by the owner on 2026-12-15 ("go ahead" to finishing D12). Size: the three `planned` rules D12 left in
`docs/specs/schedule.md` after W9 (`2026-12-14-v2-phone-design.md`): SC-forecast-worked-hours (Q8 of
`docs/queue-forecast-research.md`, Stage 2 item 8 of `docs/competitive-direction.md`), SC-queue-order (the order half of
Stage 3 items 1 and 3, C1 and C11) and SC-one-pace (C4 of `docs/growing-plan-research.md`). One change to the forecast
in `plan-domain/insights`, one new kind of edit with its protocol, a section of the Calendars dialog, and a vocabulary
pass over the three languages.

## Intent

- **14 Dec, D12, "as recommended"** (`2026-12-14-v2-design.md`): "Keep 50/90; a queue order apart from the Calendars
  list; **по плану** dates below 6 logged sessions; worked hours after four full weeks." W9 built the first and the third
  clause (SC-forecast-one-pool, SC-forecast-plan, SC-forecast-50-90); this design builds the other two.
- **4 Dec, C4** (`growing-plan-research.md` §6 and C4): "There is one pace, **темп ×1,04 (потрачено / по плану)**. The
  other two ratios are labelled by what they cover."
- **15 Dec:** "go ahead" to finishing D12, under the standing rule of the same day: "All decisions should follow best
  recommended option."

What that means. Once the plan has four full weeks behind it, a forecast stops assuming that every week ahead gives the
whole budget and takes what the person's weeks really gave. Which course goes first when courses compete is a list of
its own, set where calendars are managed, and dragging the Calendars list into another order never touches it. And the
word «темп» (pace, ritmo) means one ratio everywhere: hours spent ÷ planned hours of the done sessions with a logged
time.

## Goals

1. **Worked hours (SC-forecast-worked-hours).** From four worked weeks, the date and the range of every forecast give
   each week ahead a share of its budget drawn from the worked weeks, never above the budget. Below four, the budget,
   as today. While a forecast is **по плану**, the budget too.
2. **Said where it is shown.** Every forecast that takes the worked hours says so, with the hours a week; Progress's
   forecast card says in one line which week it took and, at the budget, how many full weeks are counted so far.
   `get_accuracy` and the focus snapshot carry the same.
3. **A queue order of its own (SC-queue-order).** The courses in order of priority, stored apart from the Calendars
   list, shown and changed in the Calendars dialog, one undo step a move, and an update may carry it.
4. **Priorities read the queue.** Every place that took the Calendars list as a priority takes the queue order:
   re-balance's default order of several courses, the day-off ask's turn of courses, and the countdown's tie.
5. **No surprise.** A plan that never set a queue order has the Calendars order as its queue, and the first move of the
   Calendars list keeps the queue where it was.
6. **One pace (SC-one-pace).** «Темп», "pace" and «ritmo» name only `accuracy.pace`, of a course or of every course;
   every other ratio is named by what it covers, in ru, en and es, in the Mac app and in what an agent reads.

## Non-goals

- Course states, a queue of courses not started, an estimate in hours, **Пройдено** (C1), courses at once (C7), the
  queue forecast and reordering with prices (C11, Q2–Q6). The queue order here is the order those will read.
- One simulation for every course (Q1). Each course's forecast still pours the other courses at their booked hours.
- A what-if chip **если 10 ч в неделю** (Q8's "until then"): the card says the budget and the count instead.
- Renaming code identifiers or JSON keys (`pace` in `read_course`, `PaceBasis`): a key is not a label a person reads.
- Rewriting chapters of the guide written at its pinned commit (guide-coverage: chapters 1 to 24 describe that tree).

## Anti-goals

- **A forecast that jumps without saying why.** The day the fourth week closes, the dates may move by days; the card
  says the week it took and the hours, before and after.
- **Reordering the owner's priorities by moving a list.** No change to the Calendars list may change who goes first.
- **A default that differs from today.** Re-balance, the day-off ask and the countdown answer exactly as they do now on
  a plan that never set a queue.
- **A number named «темп» that is not the pace.** Including a rhythm of sessions a day called «темп» in re-balance.
- **Counting rest as a slow week.** A week with nothing asked of it, or with no budget, is no sample.

## Constraints

- Layers: the hours rule lives in `plan-domain/insights` beside the forecast; the queue in `plan-domain/core` with the
  other edits; modules read both through props and pure functions.
- A new kind of edit is one member of `PlanChange`, its case in `applyChange`, `parseChange`, the update schema, the
  guide's table and `UPDATE_CHANGE_TYPES`, changed together (`docs/architecture.md`, "A kind of edit").
- The focus snapshot's `progress` is one protocol with `apps/apple/FocusKit`: a new field goes into the schema, the
  fixture and the Swift type together, optional on the Swift side so an older server still decodes.
- Every string in ru, en and es; strict TypeScript; a story with a `play` test for every new or changed UI.

## Approaches

### How the worked hours enter the forecast

| | (A) One share for the plan, every course's week cut alike (picked) | (B) Per course | (C) One share for the plan, given out in queue order |
|---|---|---|---|
| What a week gives | Its budget × a share drawn from the worked weeks; the courses not forecast keep that share of their booked hours, the forecast courses take the rest | Each course its own hours a week, from its own past weeks; a course not started borrows the plan's | As (A), but the courses above in the queue take their booked hours first |
| Data | Every full week counts: four weeks are four samples | A course's own weeks: thin for months, none before it starts | As (A) |
| Course vs plan | A course's forecast and the plan's cut the same week the same way | A course's weeks depend on how many ran beside it then | The plan's finish and a low course's date agree only if Q1 pours them together |
| On the owner's plan | All four courses slip by the same share | Three courses not started have no weeks | At 10 h of 12, HF Agents and Practical Python get almost nothing while Gemini and HF LLM run: weeks, from a default order the owner never set |

**Pick: (A).** It is the hours the person gives, not a split of them, and it moves every date by the evidence alone.
(C) is the model C11 needs once a queue holds courses not started and one simulation pours them all (Q1); built now,
it would let the Calendars order the owner never chose as a priority move two courses by weeks. (B) has no data for
the courses that matter most.

### What a worked week measures

| | (a) Real hours worked | (b) A share of the week's budget | (c) A share of what the week asked (picked) |
|---|---|---|---|
| The week of 7 Dec (asked 7 h, worked 5.7 h, everything done) | 5.7 h: reads as a slow week | 0.48: reads as half a week | 0.81 |
| A week with a holiday (budget 9.5 h) | Low | Fair | Fair |
| A week off (budget 0) or with nothing planned | 0 h: a slow week | Left out | Left out |

**Pick: (c).** "What the week asked" is the smaller of its plan (the hours the streak counts for it, `weekBar`) and its
budget. A week ahead then gives that share of its own budget, so a lighter plan in the past does not read as less
effort, and a holiday week neither. Each week's share is capped at 1, which is "never above the budget".

### Where the queue order is set

| | (1) A section of the Calendars dialog (picked) | (2) The Reschedule dialog's priority list | (3) Settings | (4) The Timeline's lanes |
|---|---|---|---|---|
| Discoverable | Where calendars are ordered, so the two orders are told apart in one place | Only while re-balancing several | Far from the courses | The C2 Later column, not built |
| Cost | One section, ↑/↓ as Reschedule has | Its ↑/↓ change one request; storing them too would mix the two | A list in a form of numbers | M |

**Pick: (1).** It answers "apart from the Calendars list" where the list is: the person sees both orders, one above
the other, and the hint says which does what. Reschedule keeps its own ↑/↓ for one request and starts from the queue.

### The default of a plan that never set one

(i) **The Calendars order as it stands, frozen into the queue on the first move of the list (picked):** nothing
reorders, and from that move on the list and the queue are apart. (ii) By deadline, then first session: a new order
the owner never saw, which would change who re-balance and the day-off ask serve first. (iii) Freeze it when the plan
is read: a write on a read. Declined.

## The design

### Terms (into `docs/specs/schedule.md`)

- **full week**: a week from Monday to Sunday that is over.
- **worked week**: a full week of the last 183 days that starts on or after the day of the first logged session, and
  whose plan asked hours: the smaller of its plan (`weekBar`) and its budget is above 0.
- **hours worked**: the real hours of the sessions done in a week, by session day, as the week streak counts its
  plan: the logged time, or the planned hours of a session done without one. A skipped session gives none.
- **week share**: a worked week's hours worked ÷ the hours it asked, never above 1.
- **forecast week**: the hours a forecast gives a week ahead: from 4 worked weeks, its budget × a week share (the date
  takes the mean of the shares; each future of the range draws one per week from a resample of them); otherwise its
  budget.
- **queue order**: the courses in order of priority. A course higher gets room first where courses compete.

### Worked hours, state by state

The pour (`pourer` in `forecast.ts`) gains a week cap that only the worked basis sets, so a forecast at the budget is
the code of today, line for line:

- Each week ahead has its forecast week of hours. The courses not in the forecast keep the same share of their booked
  hours that the week gives all its bookings; the forecast's courses get the rest.
- Work that fits the slots ahead is poured into them in order, each week's slots up to what the week gives; what a
  week cannot give carries to the next days with room, as missed hours already do.
- The current week counts from now like any other: it gives its whole forecast week to what is still booked in it.

**State 1, fewer than 4 worked weeks** (the owner today: 2). Progress, «Прогноз по вашему темпу», under the table:

```
Курс                 Темп            Осталось  По плану  Прогноз
● Gemini Agent Dev   ×0,87           27 ч      24 дек.   24 дек.
  n 17 из 17                                             ✓ в срок
                                                         50 % — к 24 дек. · 90 % — к 28 дек.
● HF LLM             —               35 ч      22 февр.  19 февр.
  темп — с 6 записанных                                  ▲ запас 7 дн.
                                                         50 % — к 19 февр. · 90 % — к 22 февр.
                                                         по записям всех курсов
                                                         цель: плановый финиш 22 февр.
…
Неделя в прогнозе — бюджет, 12 ч. С 4 полных недель прогноз возьмёт часы,
которые у вас уходят на неделю плана; сейчас их 2.
```

**State 2, 4 or more worked weeks** (illustrative: four weeks at 0.85):

```
● HF LLM             —               35 ч      22 февр.  24 февр.
  темп — с 6 записанных                                  ▼ позже на 2 дн.
                                                         50 % — к 23 февр. · 90 % — к 3 мар.
                                                         по записям всех курсов
…
Неделя в прогнозе — 10,2 ч из 12: столько в среднем у вас уходило на неделю
плана за 4 полные недели.
Дедлайн «Gemini Agent Dev», 25 дек.: ▲ запас 1 дн. · при 10,2 ч в неделю
```

**State 3, по плану** (fewer than 6 logged in all): the dates are the plan's, and the card line says the budget, as in
state 1.

**Elsewhere:**

| Place | At the budget | With worked hours |
|---|---|---|
| Tile «До дедлайна» | «прогноз к цели: ▲ запас 9 дн.» (as today) | «прогноз при 10,2 ч в неделю: ▲ запас 9 дн.» |
| Burn-up legend | «Прогноз», «Прогноз по записям всех курсов», «Прогноз по плану» | the same, then «, при 10,2 ч в неделю» |
| The deadline line under the forecast | as today | « · при 10,2 ч в неделю» added |
| `get_accuracy` | `week: { basis: "budget", hours: 12, worked: 2, needed: 4 }` | `week: { basis: "worked", hours: 10.2, share: 0.85, worked: 4, needed: 4 }` |
| Focus snapshot `progress` | `weekly: null` | `weekly: 10.2`; the Mac's day-done line: «При таком темпе и 10,2 ч в неделю работа выйдет за конец плана. Дней сверх плана: 3» |
| The web Focus page | unchanged: it tells a session its course's pace (SC-pace-focus), not a date | unchanged |

With both a borrowed pace and worked hours, one line names both: «по записям всех курсов, при 10,2 ч в неделю».

The help of the forecast card gains a line: «Неделя в прогнозе: пока не прошло 4 полных недели после первого
записанного занятия — весь бюджет; потом — столько, сколько у вас в среднем уходило на неделю плана, но не больше
бюджета. Неделя, в которой ничего не стояло, не считается.»

### The queue order

**Stored** as `PlanEdits.queue?: string[]`, applied as `plan.meta.queue`. `queueOrder(plan)` in `core` reads it: the
ids it names that are calendars of the plan and not «Личное», then every other such calendar in the Calendars order.

**Changed** by `{ type: 'queue.order', ids }`: the courses named first, in this order, the others after them in their
queue order of now; refused for a calendar not in the plan, for «Личное», and for an id named twice. One step.

**Kept apart:** `calendars.order` on a plan without a stored queue first stores the queue as the Calendars order was,
in the same step, so the list moves and the queue stays.

**Read by:**

- re-balance's default order of several courses: the nearest deadline first, then the queue order (was the Calendars
  list);
- the day-off ask: the courses under the new days, re-balanced in turn in queue order (was the Calendars list);
- the countdown and the runway's other deadlines: two deadlines on one day, the course higher in the queue first;
- the guide an agent reads: the calendars listed in queue order, each with its place.

**Shown** in the Calendars dialog, a section under the new calendar's row, when two or more courses have open sessions:

```
Календари                                                               ✕
Переименуйте, перекрасьте и упорядочьте календари…
  ⋮⋮ ● Certified Partner Specialist: Gemini …   [Gemini]   👁 ⌫ 🗑
  ⋮⋮ ● Hugging Face: LLM Course                 [HF LLM]   👁 ⌫ 🗑
  ⋮⋮ ● Hugging Face: AI Agents Course           [HF Agents] 👁 ⌫ 🗑
  ⋮⋮ ● Practical Python                         [PyPy]     👁 ⌫ 🗑
  Новый календарь                                     [Новый курс]
  …

Очерёдность курсов
Курс выше получает место первым, когда курсы делят время: при
перепланировании нескольких сразу и при выходном. Порядок списка
выше её не меняет.
 1. ● Certified Partner Specialist: Gemini Agent …           [↑] [↓]
 2. ● Hugging Face: LLM Course                               [↑] [↓]
 3. ● Hugging Face: AI Agents Course                         [↑] [↓]
 4. ● Practical Python                                       [↑] [↓]

Метки …
```

- **States:** fewer than two courses with open sessions: the section is not shown. A hidden course keeps its row,
  muted, with «скрыт». A press stores at once (one step); while it is stored the arrows stay where they are; a failure
  shows under the dialog as every change there does.
- **Keyboard:** the list is an `ol`; ↑ and ↓ are buttons named «Выше в очерёдности: «HF LLM»» and «Ниже в очерёдности:
  «HF LLM»», inert at the ends but focusable, and focus stays on the pressed button as its row moves. A polite status
  says «HF LLM — 1-й из 4 в очерёдности».
- **Phone (375 px):** the number, dot and name on the first line, truncated; the two 44 px arrows at the right.
- **Undo:** the dialog's undo bar says «Очерёдность курсов», as History does.

**Reschedule** keeps its list and arrows for one request; its hint names where its first order comes from:

```
Очерёдность
Курс выше получает место первым. Сначала — курсы с дедлайном, ближайший раньше, затем — по очерёдности курсов из
«Календарей». С дедлайном курс идёт равномерно до него. Без дедлайна — в своём ритме и заканчивает не позже, чем
сейчас, или в ритме, выбранном для него. Новый дедлайн сохранится как дедлайн календаря.
```

### One pace

Every label found, by what it shows:

| Where | Today | Shows | After |
|---|---|---|---|
| Progress, the Темп column; Focus; the course card; the week review; Catch-up's «по темпу своего курса»; «Темп и сроки» | «Темп …» | `accuracy.pace` of a course or of every course | unchanged |
| Forecast: the borrowed pool (range, tile, burn-up, deadline line, help) | «по темпу всех курсов» | the pool of every course's logged sessions, measured against stated minutes where a session keeps them (IN-pace-pool) | «по записям всех курсов» |
| New course's field, its notes and «Вы задали темп сами» | «Темп ×0,95» | real ÷ stated hours of every course's pool: the factor on a course's own lengths | «Поправка длин ×0,95», «поправка — с 6», «Вы задали поправку сами» |
| Re-balance: the order hint, a reason, the preview's reasons, «Выигрыша нет», the day-off ask | «в своём темпе», «чтобы держать темп», «ради ровного темпа» | the rhythm: sessions a study day | «ритм» (ru), "rhythm" (en), «cadencia» (es) |
| «Лучшие часы»: the column, the line under it | «Обычно», «… · ×0,9 против ×1,1» | a part of the day's typical session (geometric, shrunk) | «Обычное занятие» |
| The ratio strip and the trend | «n 17 · обычно ×1,08» | the typical session | «n 17 · обычное занятие ×1,08» |
| Help of the burn-up | «продолжает ваш реальный темп» | the forecast | «продолжает прогноз: ваш темп, а с 4 полных недель — и часы недели» |
| The Mac's day-done line | «При таком темпе …» | the plan's forecast | with worked hours: «При таком темпе и 10,2 ч в неделю …» |
| MCP `read_course`, the guide's New course step | "the pace New course would offer" | the length factor | "the length factor (every course's logged time against stated minutes)" |
| Focus's «обычно» | gone since SC-pace-focus (15 Dec) | — | — |
| The guide's chapters (parts 3–4) | "pace" for a rhythm in re-balance | written at the pinned commit | left as written; one untold line |

The pin: a test in `packages/i18n` that lists the messages allowed to say «темп», "pace" or «ritmo» in each language,
and fails on any other.

### Rules

Into `docs/specs/schedule.md`, first `planned`, then `holds` with pins:

- the terms above;
- **SC-forecast-worked-hours**: each week ahead gets at most its forecast week, shared with the courses left out;
- **SC-forecast-worked-plan**: while a forecast is **по плану** it takes the budget;
- **SC-forecast-week-named**: a forecast at worked hours says so with the hours a week; the forecast card names the
  week it took, and at the budget the count of worked weeks;
- **SC-forecast-week-reported**: `get_accuracy` and the snapshot carry it;
- **SC-forecast-pool-named** takes the place of the rule that named the borrowed pace: «по записям всех курсов» in
  place of «по темпу всех курсов» (a rule whose words change gets a new ID);
- **SC-queue-order**, **SC-queue-default**, **SC-queue-change**, **SC-queue-reads**, **SC-queue-shown**,
  **SC-queue-guide**;
- **SC-one-pace**.
- RB-dialog-several: "then the Calendars list" becomes "then the queue order".

### Where the code goes

- `packages/plan-domain/src/insights/weeks.ts` (new): `MIN_WEEKS`, `workedWeeks`, `forecastWeeks`; `forecast.ts`: the
  week cap in `pourer`, `paceForecast` and `finishRange` take it, `PaceForecast.week`; `accuracy-report.ts`: `week`;
  `progress.ts`: `weekly`.
- `packages/plan-domain/src/core`: `queue.ts` (`queueOrder`), `edits.ts` (`queue`), `changes.ts` (`queue.order`, the
  freeze in `calendars.order`), `types.ts` (`meta.queue`), `deadlines.ts` (ties), `history.ts`.
- `packages/plan-domain/src/protocol`: `schema.ts` (the change, `meta.queue`), `guide.ts` (the table, the calendars in
  queue order, the week), the focus schema and fixture.
- `modules/planner`: `manage-calendars/ui/CourseQueue.tsx` (new) in `CalendarsDialog`, `reschedule/model/courses.ts`,
  `shared/ui/day-off/use-ask.ts`, `history/model/describe-step.ts`.
- `modules/dashboard`: `PaceForecast`, `StatTiles`, `BurnUp`, `DashboardPage`.
- `apps/mcp/src/tools.ts`: descriptions. `apps/apple`: `StudyProgress.weekly`, `DayHint`, `HintLines`, strings.
- `packages/i18n/messages/*.json` and the vocabulary test.

## Left to the builder

- The exact copy of the card line, inside the meaning above; the names of helpers and messages.
- Whether the queue section's rows reuse Reschedule's arrow style (they should).
- The order of the help's lines.

## Calls made while building, for the owner to review

Each with its cost if wrong.

1. **Worked hours are one share for the whole plan, every course's week cut alike** (A), not per course and not in
   queue order. Cost: a person who keeps one course whole and lets another slip sees both forecast to slip alike; (C)
   is the change once Q1 pours every course in one simulation.
2. **A week's share is of what it asked** (the smaller of its plan and its budget), not of its budget. Cost: a week
   that asked 2 h and got them counts as a full week; a person who studies beyond a light plan gets no credit for it.
3. **A person who does everything faster than planned is forecast to finish on plan, not early,** once four weeks are
   counted: their weeks gave less than the budget because the plan asked no more. Cost: the early finish the budget
   promised disappears on the owner's data (pace ×0,87) on the day the fourth week closes; the card says why.
4. **The date takes the mean of the week shares; the range draws one per week from a resample**, as the pace does.
   Cost: one strong week counts as one sample, however many hours it held.
5. **The current week gives its whole forecast week to what is still booked in it.** Cost: on a Friday of a slow week
   the forecast still counts a full week's hours for the weekend.
6. **The first full week is the first Monday on or after the first logged session; a week with nothing asked is not
   counted.** On the owner's data: 30 Nov and 7 Dec so far; four from Monday 28 Dec if the next two weeks ask hours.
   Cost: a person who logs from a Monday counts that week, one who logs from a Thursday waits for the next.
7. **While a forecast is по плану it takes the budget**, so **по плану** stays the plan. Cost: a person who ticks
   without times has worked weeks but no worked-hours forecast until six sessions are logged.
8. **The queue order is set in the Calendars dialog, under the list.** Cost: one more section in a long dialog; a
   phone scrolls to it.
9. **A plan with no queue takes the Calendars order, frozen on the first move of the list.** Cost: until that move the
   queue follows the list, so a sort right now still sets the priorities it had; nothing else.
10. **Reschedule's ↑/↓ change one request, never the queue.** Cost: an order set there for a re-balance must be set
    again in Calendars to stay.
11. **The day-off ask takes the queue order alone; Reschedule puts deadlines first, then the queue**, as each did with
    the Calendars order. Cost: the two can start in different orders; one helper would join them, a change of what the
    ask does.
12. **The queue lists only courses with open sessions;** the stored order keeps every calendar. Cost: a finished
    course drops from the section and comes back at its place when a session is reopened.
13. **"Pace" stays a JSON key** (`read_course.pace`, `PaceBasis`); only labels and prose change. Cost: an agent reading
    the raw key may still call the length factor a pace; the guide names it.
14. **The borrowed forecast says «по записям всех курсов»,** since its pool is measured against stated minutes, not
    the planned hours `accuracy.pace` takes. Cost: three words for two that read well; for a plan without stated
    lengths the two numbers are the same.
15. **The guide's chapters keep "pace" for a rhythm where they were written** (guide-coverage: chapters 1 to 24 stay at
    their pinned commit); one untold line records the vocabulary. Cost: a reader of part 4 meets the old word.

## After the review of 15 Dec

Two reviews of the branch found the week cap above wrong in model and in copy. What changed, each a call by the
owner's standing rule of 15 Dec, "All decisions should follow best recommended option":

16. **One model for both bases** (replaces "Worked hours, state by state"). The pour is the budget's, unchanged; the
    forecast share then stretches its days: each forecast day from today counts as the share of a day, and the date
    is the day those add up to the forecast days up to the budget's date, that day counted. At a share of 1 the dates
    and the range are the budget's exactly, so the fourth week moves nothing by itself; a course and the plan stretch
    over the same days, so a course slips as the plan does. The cap moved the plan 9 → 24 Mar at a share of 1 and HF
    Agents two weeks for the plan's one day. Cost: a share stretches every course alike, the call (A) made already.
17. **A week's share counts the planned hours of its done sessions, not the time logged** (replaces "What a worked
    week measures" (c) in part). The pace already stretches each session to the time it takes; counting logged time
    as well counted it twice. Cost: a week that did all it asked in twice the time counts as a full week; the pace
    carries the slowness. Call 3 above is reversed: a person who does everything is forecast at the budget's dates.
18. **The plan finishes no earlier than any course** (SC-forecast-plan-last): its date is the latest of the pour of
    all its courses and each course's own pour, before the share. Cost: none seen; the joint pour alone let a course
    finish after the plan at a pace of ×0,5.
19. **The card says a share, never hours** (SC-forecast-week-named): «при 81 % недели», once under the table, after
    the verdict on the tile, in the burn-up's legend, in `get_accuracy` and on the Mac. Not «(9,8 ч из 12)»: the
    share applies to each week's own plan, so no one figure of hours is true of every week. Cost: a person reads a
    percent, not hours; the help says what it counts.
20. **No date when the share is 0 or the work does not fit three years** (SC-forecast-no-date): the date, the range
    and the progress' finish are null, and the card and the tile say why. Cost: none; the day the forecast gave up
    read as a forecast.
21. **Reschedule's list is «Порядок этого перепланирования»** and a tick keeps it as the course priority in the places
    of the queue its courses held (replaces call 10); its hint links to Calendars at the queue
    (SC-queue-from-reschedule). Cost: one more tick in a long dialog, shown only once a row moved.
22. **A long course name wraps on both lists**, not the `short` name: the short name is optional and the full one
    tells two courses of one school apart. Cost: a taller row on a phone.
23. **The guard on «темп» reads the protocol's schema and guide and the Mac's strings** too; the Mac's break rhythm
    reads «Cadencia» in es. Cost: none.

## After the second review of 15 Dec

Both reviews checked the calls above again; the ones below are new, each by the same standing rule.

24. **Replaced by call 29.** **Each forecast stretches over its own pour's days** (SC-forecast-worked-hours,
    SC-forecast-plan-last; replaces "a course and the plan stretch over the same days" in call 16). A forecast day is
    one the pour of the same courses works on: a study day not off for them, or a day an open session falls on, off or
    not. A day off for the whole plan that keeps any course's session counts for every course, since the plan studies
    that day; a course's own pause counts only with a session of that course on it. The plan's date is the latest of
    its pour and each course's, each stretched over its own days. Two weeks off in January with their sessions left no
    longer move the plan, 21 May at 0,5 both ways; a course paused for two weeks, its sessions moved past the pause,
    no longer counts the pause as its study. Cost: a day off with no session on it at all, before the budget's date,
    still drops out of the count, so at a share below 1 it brings the date in by (1 − share) ÷ share of a day;
    counting it would push every vacation whose sessions moved past it twice as far at 0,5, the common case.
25. **A date without a range says why** (SC-forecast-no-range): `finishRange` gives `NoRange` when one future in ten
    does not end within three years; the card puts the reason where the range stands and the tile after its verdict.
    The burn-up draws no band and `get_accuracy` keeps `range` null, its description saying when. Cost: one more
    line in the row and on the tile.
26. **Reschedule's order follows the course priority until a row is moved** (SC-queue-from-reschedule): the hint
    says what leads, the deadlines then the priority, the priority alone, or the order set here; the tick appears
    only after a move, and the summary under it says the order will be kept. Cost: a priority changed after a move
    does not show in this dialog; opening it again starts from the priority. No reset button: one more control for a
    case the reopen covers.
27. **No date: the reason once, a dash per row, the deadline unknown, one next step** (SC-forecast-no-date). The
    next step is to mark the sessions done, not to read the forecast by the budget: the card has no budget view to
    switch to, and marking is what moves the share. It shows only while the share is the worked weeks'. Cost: a row
    no longer says why by itself.
28. **Copy**: «при 60 % плана недели», "at 60% of each week's plan", «con el 60 % del plan de cada semana»; Spanish
    says «previsión» only, and the word guard keeps «pronóstico» out; «нет даты: работы больше чем на три года»; a
    row's number stands before its dot, on the name's first line, on both priority lists. Cost: none.

## After the third review of 15 Dec

The correctness review found call 24 breaking the design's own principle: taking a day off never makes a forecast
earlier. Each free day off brought a date in by (1 ÷ share − 1) days, as it counted study days, not work. The calls
below are the coordinator's, under the owner's standing rule.

29. **Stretch the work, not the days** (SC-forecast-worked-hours, SC-forecast-plan-last; replaces call 24 and the days
    of call 16). The budget pour is unchanged and gives the budget's date. Each week leaves (1 − its share) of the
    hours poured into it undone; each day after the budget's date pays its share of its room (its windows within the
    day limit, less the other courses' sessions, within what the week's budget leaves) until the shortfall is paid. A
    day off with nothing booked before the budget's date leaves the date where it was; a pause that keeps its sessions
    leaves it; a break whose sessions moved past it moves it by its length, once; a day off while the shortfall is
    paid puts it off. Share 1 is the budget's date, the plan is never before a course, three and four weeks at ×1,5
    agree, and January off at 0,5 moves nothing. Cost: a course pays its shortfall only in the room the other courses
    leave, so where they fill the weeks a few days off can move it far: in the fixture at 0,5 the certificates end 28
    Dec, and 16 Feb with the four free December days off. Free room before the budget's date pays nothing, and the
    stretch is no longer the same number of days for a course and the plan.
30. **No range: said once on the card, marked short on the tile** (SC-forecast-no-range; refines call 25). The card
    says «Прогноз без диапазона: каждый десятый вариант будущего не кончается и за три года.» above its rows, as the
    no-date state does, and each row keeps its date; the tile adds «без диапазона», "no range", «sin rango» after its
    verdict. Cost: a row without a range no longer says so in its own cell when other rows have one.
31. **The tick is offered while the order differs from the default** (SC-queue-from-reschedule; refines call 26). It
    no longer hangs on a flag set by the first move: a row moved and moved back offers nothing, and the list follows
    the priority again. Cost: none seen.

## After the fourth review of 15 Dec

The correctness review confirmed call 29's four cases and found the plan ending six weeks after its last course at a
share of 0,5: each course paid its shortfall in the room the other courses' sessions left, as if their shortfalls
were not there, and the plan's own pour paid one shortfall for them all. The call below is the coordinator's, under
the owner's standing rule.

32. **The courses catch up in one pass** (SC-forecast-plan-last, SC-forecast-worked-hours, SC-queue-reads; refines
    call 29). Every course is followed over the same days: its sessions hold their day, and the work carried past
    them and the shortfalls take the room left in the queue order, the course higher in it first. The plan's date
    is its last course's; a course's date is the same whether the forecast asks for it or for the plan, and a range
    draws its futures once per plan for every course. In the fixture at 0,5 the plan and Practical Python end 20
    Apr, HF LLM 23 Mar, HF Agents 1 Apr, the certificates 28 Dec. Cost: a course's date now depends on the courses
    above it, so a change to one course can move another's date, and a course low in the queue reads later than its
    own work alone would say. A free day off is free only before every course's budget day: the certificates catch
    up on the free December days, so taking them off puts the certificates off and the courses after them. A
    forecast of one course follows them all; the futures of a range are drawn once per plan, so the card, the tile
    and the burn-up share them.
