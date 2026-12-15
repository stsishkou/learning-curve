# v2 re-balance: one window each, sittings as a last resort, several courses in one room

Status: designed 2026-12-14 for workstream W3 of `2026-12-14-v2-design.md`. Builds rulings 14, 15 and 16. Branch
`feat/v2-rebalance`.

## Intent

The rulings, as the owner made them on 2026-12-14 ("as recommended"):

| # | Ruling |
|---|---|
| 14 | RB-spread-windows (b): a day's sessions go one per study window first. |
| 15 | RB-split-sittings (b): re-balance may split a session into linked sittings, only as a last resort when no whole slot fits before the deadline. |
| 16 | RB-several-calendars (b): re-balance moves several courses at once in one shared room, each with its own priority and deadline. |

Behind them, in the owner's words: re-balance is "the strongest feature and the root feature, heart of the
application" (1 Dec); a study day has "morning time, laucnh time, evening time" (3 Dec); a session can be "splitted
between multiple sessions during day or week" (28 Nov); the owner rearranges whole courses when their path changes
(30 Nov). And from the v2 index: "the brave and great feature you have, then more effort give it".

## Goals

- A day with two sessions and two windows puts one in each, not both back to back in one.
- A 2 h session in a plan whose windows are 1 h lunch breaks is placed as two linked sittings instead of being left
  out or late, and the report says why.
- The person re-balances HF LLM, HF Agents and Practical Python together, Gemini first: one program, one preview with
  a line per course (moves, finish before and after, what it costs), one Apply, one Undo.
- A re-balance of one calendar, from the dialog, the MCP tool or W1's day-off offer, gives the same answer as
  before, except where rulings 14 and 15 change it.

## Non-goals

- The course queue, course states and "courses at once" of Stage 3 (C1, C7).
- Plans in place of a rhythm, presets, remembering the last choice (re-balance Open items 11 to 13).
- A rhythm per course in the several-courses form: a course there aims at its deadline or keeps its current rhythm.
- The options ("What would finish sooner?") for several courses by themselves: they come only when asked.

## Anti-goals

- Weights between courses or between aims. Priority is an order, as the levels are (RB-levels).
- A split the person did not need: never to make a session fit a nicer day, never a lab, never while a whole
  session fits a window before its deadline.
- Moving a course the person did not name.

## Constraints

- The single-calendar `RebalanceRequest`, `planRebalance`, `RebalanceService.rebalance` and `rebalanceChange` keep
  their signatures: W1 calls them in parallel. New fields are optional.
- `events.move` stays one step (RB-one-step); a split rides in it, not in an `event.split` step of its own.
- The protocol (`schema.ts`, `guide.ts`, `parseChange`) and the MCP tool change together.
- The owner's live plan sets no study time, so it studies in one guessed window: rulings 14 and 15 change nothing
  there; ruling 16 is the one it feels.

## Approaches

### Several courses

| | (A) One program, priority inside each aim | (B) One solve per course, in order (R7) | (C) One program, weights by priority |
|---|---|---|---|
| What it is | All courses' sessions in one integer program over one room. The levels keep their order; inside each, course by course in priority order | Re-balance the first course alone, then the next in the room it left, and so on | One program, each aim a sum weighted by priority |
| A course below can… | be in time at the cost of the even pace of a course above, never its deadline or its rhythm | nothing: the course above takes the room first in every aim | buy anything with enough weight |
| Speed | one larger program, more levels | as fast as single re-balances | one program |
| Fit with the rules | RB-levels holds | RB-levels holds per course | breaks RB-levels |

**Pick: (A).** It is what "one shared room" means: the order of aims holds across courses, so no course is left out
or late to keep another's even pace, while the course above still gets its own aim first. (B) is what the person can
already do by hand, two re-balances in a row; (C) is ruled out by RB-levels. The cost of (A) is time; it is measured
on the owner's plan (step 10 of the plan) and bounded by skipping levels already at their floor (below).

### Splitting

| | (A) Before step 2: the session becomes sittings in the course's order | (B) In step 3: a day that cannot hold a session in one run spreads it over its windows |
|---|---|---|
| Two 1 h lunch breaks on two days | yes | no: sittings only on one day |
| The rhythm | sittings share their session's target day | untouched |

**Pick: (A)**, as the owner's own example is a lunch break a day. The program places sittings as it places sessions.

### Spreading

Inside `placeDay` (step 3) only: a choice of start is scored by how many study windows the day's sessions then use.
Step 2 counts hours and does not change.

## The design

### Words

- **course**: a calendar a re-balance names. The first one named is the first in priority.
- **priority**: the order of the courses in the request.
- **sitting**: one part of a split session; the first keeps the session's uid, the others link to it by `from`, as
  `event.split` makes them. They draw as one thread and share one note.
- **a window holds a session** when a session of any course lies in it on that day, moving or staying.
- **longest run** of a course: the longest stretch of free half hours in one window on any study day of the course
  before its deadline (in the whole room when it has none).

### Ruling 14: one window each

`RoomDay` gains `windows`: the day's study windows as wall-clock spans, each with `held`, true when a session that
stays (any calendar, not moving) lies in it. `placeDay` keeps its candidates in today's order (own slot, usual
start, after the previous session, every free slot by nearness), and then picks, among the candidates after which the
rest of the day still fits, the one that leaves the day's sessions in **the most windows**. The rest of the day is completed greedily for the count: each later session
takes the first unheld window that holds it and still lets the rest fit, else its earliest start. Ties go to the
candidate order, so with one window, or one session, nothing changes.

```
Windows 07:00–08:00, 12:30–13:30, 20:00–22:00, usual start 20:00, two sessions on the day:
  before   20:00–21:00, 21:00–22:00
  after    12:30–13:30, 20:00–21:00      (the first leaves the evening to the second, nearest window first)
```

A session whose day stays keeps its slot unless moving inside its day puts the day's sessions in more windows
(RB-keep-slot yields to RB-spread-windows). Asking again moves nothing: a spread day is already at its most windows.

### Ruling 15: sittings as a last resort

1. Solve whole, as today (all rounds).
2. A session is a **candidate** when the whole answer leaves it out or late, it is not a lab, a repeat or done, it
   does not keep its own slot outside the hours, and it is longer than its course's longest run.
3. No candidate: done. Otherwise each candidate becomes `⌈length / longest run⌉` sittings of the longest run each
   (on the half-hour grid), the last one taking the rest. They take the session's place in the course's order, and
   in the rhythm they count as one session: a sitting after the first aims at the day of the one before it and does
   not move the rhythm on.
4. Solve again. Keep this answer only when it leaves fewer sessions out, or as many and fewer late; else the whole
   answer stands.
5. The answer carries `splits: { uid, parts: Slot[] }[]`. `rebalanceChange` puts them in the same `events.move`
   (new optional field `splits`), applied as `event.split` of each in the same step. A split session is not in
   `moves`.
6. The report gives a reason per split session: `{ kind: 'split', title, hours, longest, parts, deadline }`.

```
«ADK: tools (2/3)» длится 2 ч, а до 25 дек ни одно окно не вмещает больше 1 ч: оно пойдёт двумя заходами.
```

### Ruling 16: several courses in one room

**Request.** `RebalanceRequest` gains `also?: RebalanceCourse[]`, the courses after `calendar` in priority, each
`{ calendar, target, deadline? }`. The first day, the study time, `overBudget` and `intoHours` are shared. At most
300 moving sessions in all (RB-max-sessions). `parseRebalanceRequest` checks each like the first and refuses a course
named twice.

**Room.** The moving sessions are every course's. Free slots, the day room, the day limit, labs (one a day) and the
weeks are shared. Each course keeps its own deadline and days off (`blockedDays(plan, calendar)`: a course on pause);
a day off for every course is not a study day, a day off for some carries `closed`, the courses it is off for.

**Targets, in priority.** For each course in order: its target days (`targetDays`: a rhythm, or the gentlest rhythm to
its deadline) and earliest days are laid out in the room the courses above it leave at their starts. Its start is
its targets, or its earliest days when the targets leave a session out. The earliest-day bound of each `y` is the
course's earliest days alone in the whole room, which no placement can beat.

**Program.** One variable set as today, indexed by session over all courses; `order`, `tail` and `late` rows within a
course; `room`, `labs`, `load`, `week`, `peakw`, `peakd` rows shared. Each course's `y` and `Y` stop at its own reach
(`reachOf` per course), so a course with a near deadline does not carry a year of variables.

**Levels.** Each aim course by course, in priority:

| Level | Several courses | One course towards a deadline | One course at a rhythm |
|---|---|---|---|
| 1 | left out, each course | left out | left out |
| 2 | each course's aim: late towards a deadline, the rhythm at a rhythm | late | the rhythm |
| 3 | over the budget (when allowed) | over the budget | over the budget |
| 4 | the even pace of each course towards a deadline | the rhythm | the heaviest week |
| 5 | the heaviest week | the heaviest week | the heaviest day |
| 6 | the heaviest day of the moving sessions | the heaviest day | staying on their day |
| 7 | staying on their day | staying on their day | the earliest days |
| 8 | the earliest days | the earliest days | — |

With one course the table is RB-aims-deadline and RB-aims-rhythm unchanged.

**A level at its floor is not solved.** When every term of a level is a non-negative coefficient on a variable whose
lower bound is 0, and the solution of the level before already gives it 0, the level is held at 0 without a solve.
It is the best by construction, and it saves most of the per-course levels (nothing left out, nothing late, every
course on its targets).

**Report.** `RebalanceResult` gains `courses: { calendar, report }[]` in priority, when there are several; `report` is
then the whole: moved, late, late before and left out summed, the latest finish, the shared week figures, the
shared reasons. Each course's report is today's report of that course in the shared result.

**Change.** One `events.move` with `reason: 'rebalance'`, every course's moves and splits, and `calendars` (new
optional field, every course named) beside `calendar` (the first). History names them all: «Перераспределено: HF LLM,
HF Agents».

**MCP.** `rebalance_calendar` gains `also`: `[{ calendar, mode, perDay?, deadline? }]`. The answer adds `courses`
when there are several. Guide and schema say both, and the `events.move` schema gains `calendars` and `splits`.

### The dialog

One course picked: the form of today, unchanged. The picker in Re-balance mode takes several (check boxes); with two
or more the aim block becomes the priority list.

```
Перепланировать                                                     ✕
[ Сдвинуть | Перераспределить ]

Календари   (● Gemini) (● HF LLM) (● HF Agents) (○ Practical Python)

Начиная с [14.12.2026]

Очерёдность
Курс выше получает место первым. С дедлайном курс идёт равномерно до него, без дедлайна —
в нынешнем темпе. Новый дедлайн сохранится как дедлайн календаря.
 1. ● Gemini Agent Development        Дедлайн [25.12.2026]                         [↑][↓]
 2. ● HF LLM                          Дедлайн [дд.мм.гггг]  в нынешнем темпе: 1 в день  [↑][↓]
 3. ● HF Agents                       Дедлайн [дд.мм.гггг]  в нынешнем темпе: 1 раз в 2 дня [↑][↓]

▸ Учебные дни и часы: Пн–Пт 11:00–14:00
☐ Можно больше 12 ч в неделю

3 курса: 31 занятие переносится. Самая загруженная неделя — 11 ч, было 12 ч.
┌ 1. ● Gemini Agent Development
│    Закончится на 34 дн раньше: 22 дек. Больше ничего не опаздывает.
│    12 занятий переносятся · 0 без места
├ 2. ● HF LLM
│    Закончится на 14 дн позже: 3 мар. Уступает место курсам выше.
│    15 занятий переносятся · 0 без места
└ 3. ● HF Agents
     Менять нечего: план уже такой.

Что сдвинется: 31
  …the list of today, each row with why it moved…
                                         [Отмена] [Показать в календаре] [Применить]
```

States:

- **Working:** the whole line and every course card show the pulse of today's summary; the last answer stays dimmed.
- **A course left out or late:** its card says so in the words of today's reasons, under its own name; Apply stays
  off while anything is left out (RB-all-or-nothing).
- **Nothing to change:** the whole line says «Менять нечего: план уже такой.» and the cards are not shown.
- **Gains nothing:** «Выигрыша нет…» as today, and Apply is not the leading button.
- **Error:** «Не удалось рассчитать: …» as today.
- **Phone (375 px):** a row wraps: the number, dot and name on the first line; the deadline field, the rhythm note and
  the arrows below. Cards stack.
- **Keyboard:** the list is an `ol`; ↑ and ↓ are buttons named «Поднять «HF LLM»» and «Опустить «HF LLM»», disabled at
  the ends, and focus stays on the pressed button as its row moves.

Default order: by deadline, the nearest first, then the courses without one in the order of the Calendars list.
`ReschedulePreset` for `rebalance` gains `also?: string[]`, so W1 can open the dialog on every course a day off
touches.

## Rules

Into `docs/specs/rebalance.md`, `planned` first, then `holds` with pins:

- The rule of one calendar a re-balance is replaced by **RB-named-courses**: a re-balance moves only the moving sessions of the courses it
  names, each course in order, and nothing else.
- **RB-several-calendars** (answered): several courses share one room; each keeps its own target, deadline and order.
- **RB-aims-several:** the levels of the table above. **RB-room-by-priority:** each course's rhythm is laid out in
  the room the courses above it leave.
- **RB-floor-skipped:** a level already at its floor is held there without a solve.
- **RB-gain-each:** with several courses the dialog gives each its own finish before and after, moves and what is late
  or left out.
- **RB-spread-windows** (answered), and RB-keep-slot and RB-usual-start yield to it.
- **RB-split-sittings** (answered), **RB-split-pace** (sittings count as one session in the rhythm) and
  **RB-split-said** (the report says why).
- RB-one-step gains the splits and every course.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| Call | Cost if wrong |
|---|---|
| Several courses are one program with priority inside each aim (A), not one solve per course (B). | A course above can lose some evenness (never its deadline or rhythm) for one below. Switching to (B) is a change of the level list. |
| A course in the several-courses form aims at its deadline; without one, at its finish of now (As now) or a rhythm picked in its row (review, 14 Dec). | As now spreads the course evenly up to its last day, so its sessions may move while its finish stays (Practical Python: 26 moves, 9 March as now). |
| The default order is by deadline, then the Calendars list. | One drag of ↑ per course. |
| A typed deadline in a course row is stored as the calendar's milestone, a step of its own before the moves, as RB-deadline-kept says for one course. | Undo takes two steps for a re-balance that also set a deadline, as today. |
| A window "holds a session" also when a staying session of another course lies in it. | A moving session may avoid a window it could share; a flag on the score. |
| A session whose day stays may change its time to spread the day. | Moves inside a day where two sessions stood back to back with a free window beside them; each says "чтобы держать темп". |
| Split only by shape (longer than any free run before the deadline), never because other sessions took the long windows. | A session late because long windows are taken stays late and whole; the reason names the lever. |
| Sittings are cut at the longest run, the rest last (2.5 h in 1 h windows: 1 + 1 + 0.5). | Unequal sittings; equal parts are a one-line change. |
| Options for several courses come only when asked, never by themselves. | One click more when a course is late. |
| A level at its floor is skipped. | None to the answer; a test pins that the skipped level is bound. |
| Replaced after review: a course without a deadline was kept at the offered rhythm nearest its pace, and Practical Python (0.65) ended 27 days later at one in two. It now aims at its finish of now, a rhythm per row beside it. | Lateness past that finish reads as late against a day the person did not type, as with Finish by. |
| Built: a course below another is said to give way when it ends later aiming at its finish of now or at a rhythm no slower than its pace. | A course that gave way at a slower rhythm is not said to; its card still says the finish. |
| Built: a reason that more than one course meets is said once, under the whole line. | The card no longer names which of the courses a shared days-off list bound. |

## Left to the builder

- The exact Tailwind of the course rows and cards, inside the kit's tokens.
- How the greedy completion of the spread count breaks ties beyond the candidate order.
- Measuring and recording solve times (one course, all courses) in `docs/rebalancing.md`.
