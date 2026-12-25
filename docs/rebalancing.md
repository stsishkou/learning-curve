# Re-balancing a calendar

Re-balancing moves the open sessions of **one calendar**, or of several that share the time, from a chosen day on,
onto the study days ahead, and keeps each course in order. Each course goes in one of two ways:

- **at a rhythm**: one session every three study days, every two, one a day, three in two days, two a day or three a
  day. The result shows when the course ends.
- **towards a deadline**: the gentlest even rhythm that still finishes before the day given.

It is the `Re-balance` mode of the planner's `Reschedule` dialog (`⋮` → `Reschedule`). MCP clients get it as the
`rebalance_calendar` tool. Either way, the result is a list of moves stored as one `events.move` with
`reason: 'rebalance'`: one history step that a single Undo takes back. A deadline typed in the dialog is kept as
the calendar's milestone, and is stored as its own step before the moves.

Several courses go in one request, in order of priority, and share the room: [Several courses](#several-courses).
A session that no free stretch before its deadline holds whole may go in sittings, as a last resort:
[Sittings](#sittings).

This document is for a reader who wants to trust the result or change how it is reached. It explains:

- the three steps;
- every rule and every row of the program;
- the order in which the aims are met;
- what the result guarantees and what it does not;
- a worked example whose numbers a test checks.

The rules themselves, each with an ID and the test that holds it, are in [`docs/specs/rebalance.md`](specs/rebalance.md)
and, for the study time and the room, [`docs/specs/rebalance-room.md`](specs/rebalance-room.md).
This document says why they hold and how the code meets them. Where the two disagree, the spec and its tests are right,
and this document is corrected.

## Where the code is

| Step | Code | Tests |
|---|---|---|
| What moves, the request | `packages/plan-domain/src/rebalance/request.ts` | `request.test.ts` |
| 1. Room | `packages/plan-domain/src/rebalance/room.ts` (`roomOf`) | `room.test.ts` |
| 2. Which day: the targets and the program | `packages/plan-domain/src/rebalance/model.ts` (`rhythmDays`, `targetDays`, `reachOf`, `buildModel`) | `model.test.ts` |
| 2. Which day: the order of aims | `packages/plan-domain/src/rebalance/lp.ts` (`solveInOrder`) | `lp.test.ts` |
| 2. Which day: the solver | `packages/plan-data/src/highs/solver.ts` (`solveLp`, HiGHS) | `highs/solver.test.ts` |
| 3. What time | `packages/plan-domain/src/rebalance/placement.ts` (`placeDay`) | `placement.test.ts` |
| Report | `packages/plan-domain/src/rebalance/report.ts` (`reportOf`) | through `planRebalance` |
| Options | `packages/plan-domain/src/rebalance/options.ts` (`rebalanceOptions`) | `options.test.ts`, `highs/rebalance.test.ts` |
| Study time | `packages/plan-domain/src/core/study-time.ts` (`studyTimeOf`, `defaultStudyHours`), `core/study-window.ts` | `request.test.ts`, `changes.test.ts` |
| Several courses: each in the room the ones above leave | `packages/plan-domain/src/rebalance/model.ts` (`courseModels`, `buildCourses`), `room.ts` (`roomFor`) | `model.test.ts`, `room.test.ts` |
| Sittings | `packages/plan-domain/src/rebalance/split.ts` (`sittingsOf`, `longestRun`, `linkedSittings`) | `split.test.ts`, `highs/rebalance.test.ts` |
| All together | `packages/plan-domain/src/rebalance/plan.ts` (`planRebalance`) | `packages/plan-data/src/highs/rebalance.test.ts`, `highs/rebalance.example.test.ts` |
| The change it stores | `packages/plan-domain/src/rebalance/change.ts` (`rebalanceChange`) | `change.test.ts` |
| Server, MCP | `packages/plan-service/src/services/rebalance.ts` (the use case, with the busy calendar and one request at a time through `queue.ts`), `apps/web/src/server/reschedule.ts`, `apps/mcp/src/server.ts` | `services/rebalance.test.ts`, `queue.test.ts` |

`plan-domain` builds the program in a neutral form (`LpModel`: variables, rows, an objective) and never imports
a solver. `planRebalance` takes a `solve` function; `PlanPorts.solve` in `plan-service` carries it. `plan-data/highs` supplies it as `solveLp`, which runs
[HiGHS](https://highs.dev) through the `highs` package (WebAssembly). The domain tests pass a fake solver, and the
`plan-data` tests pass the real one.

## Why three steps

```
request ─▶ 1. room          what the plan allows: study days, free half hours, room per day and per week
        ─▶ 2. which day     a target day for each session from the rhythm, then an integer program over
                            (session, day) that meets every rule and aim, solved one aim at a time
        ─▶ 3. what time     the start of each session on its day, by plain preferences
        ─▶ report           the finish, the heaviest week, what moved, and why it cannot be better

   step 3 cannot fit what step 2 put on a day ─▶ that day gets less room, step 2 runs again (at most 3 rounds)
   a session still out or late is longer than any free stretch before its deadline ─▶ it goes in sittings,
   and the steps run again; that answer is kept only when it is better
```

- **The room is rules.** Holidays, weekends, other events, the weekly budget and the study hours are facts of
  the plan, not choices, so a few plain functions with their own tests compute them.
- **Choosing the days is the hard part.** Several aims pull against each other here: order, room, budget,
  deadline, evenness, and leaving good sessions alone. A greedy pass that puts each session in the first free
  place piles sessions up at the start, or leaves a gap and then a crunch. That is exactly the result this
  feature must not give. So each session first gets a **target day** from the rhythm asked for. An integer
  program then states every aim, the rhythm among them, and finds the best placement, and the solver can prove
  that it is the best.
- **The time of day is a local choice.** Once a session's day is known, a person would keep its current slot or
  use the course's usual hour. Keeping times out of the program keeps it small: one variable per session and day,
  rather than one per session and half hour, which would be six to sixteen times as many.

Step 2 counts each day's room in hours. Sometimes the free time is in pieces that cannot hold a session at all, or
not in order. Step 3 then reports the hours it could not place, that day's room is lowered by them, and step 2
runs again. After three rounds, whatever still does not fit is reported as without room. It is never squeezed in.

## What moves

`movingSessions` takes each named calendar's open sessions (not done) that start on or after the first day, in
order of start. Some sessions are left out:

- finished ones;
- ones before the first day;
- reviews, because their spacing after a finished module must not follow the course;
- the one under way at the time of the request, started or not: it keeps its slot until it ends, so a re-balance
  from today never moves a session just taken ahead (RB-under-way-stays).

Everything else in the plan is fixed ground: calendars not named, repeats such as the gym, and the excluded sessions.

The request (`RebalanceRequest`) carries:

- the calendar, and in `also` the courses after it in order of priority, each with its own target and deadline;
- the first day;
- the target (`{ mode: 'rhythm', perDay }` with `perDay` one of `1/3, 1/2, 1, 3/2, 2, 3`, or `{ mode: 'deadline' }`);
- optionally a deadline typed in the dialog (otherwise the calendar's own milestone, if any);
- whether weeks may go over the budget;
- the study time (`windows`): the weekdays sessions may go on, each with one window of hours or several;
- optionally `freeze`, the near part that stays as it is: `today` or `week`.

**The frozen part** (RB-frozen-part) is today's study day, or the days up to the Sunday of this week, counted from
the moment of the request and not from the first day. `withoutFrozen` (`plan.ts`) takes out of the moving sessions,
course by course, the ones at the head that are still ahead, inside the part and in a sound slot. They become fixed
ground like any other event, and `roomOf` closes to the course every day before its last held session, so the rest
cannot land in front of them. The run ends at the first session that is missed or stands in a slot at fault
(RB-frozen-in-order): keeping the ones behind it would break the order of the course. The report counts the held
sessions as `kept` and the ones the run could not reach as `loose`, so the dialog says "3 sessions of this part
move all the same" where it would otherwise look as if the choice had been ignored. On the owner's plan, asked on a
Monday before the first session, a frozen week turned 33 moves of one course into 9 and 90 moves of three courses
into 79, with no more sessions late; asked a day later, after one session of each course was missed, it held
nothing and said so. Moving a missed session's content along the slots that stand, so the week keeps its shape, is
a repair of its own (ruling 8), not part of the freeze.

**A repair in place of the search.** `repair: 'slide'` (RB-slide) skips step 2. `slideDays` (`slide.ts`) gives each
course the days its sessions still ahead stand on, hands them to its open sessions in order and puts the sessions
left over after the last day, as far apart as the course's sessions usually stand; a day or a week that cannot take
what comes to it passes it on. Step 3 then picks the times as always. It is what a person does by hand after a
missed evening: Tuesday's topic on Wednesday, Wednesday's on Friday, and the course one session longer. It takes
2 to 7 ms on the owner's plan against up to ten seconds of search, and the same plan always gives the same answer.
The targets, the deadlines and the frozen part shape nothing in it; the report still counts what lands after a
deadline. A searched answer lists the slide in `repairs` with its report while a session of the request is not
marked (RB-slide-offered), and the dialog shows it under `How`: it is offered, never done unasked (ruling 8).

**Two more named answers.** `repair: 'soonest'` skips step 2 as well: `soonestDays` (`soonest.ts`) puts each session on
the first day it fits after the one before it. For one course nothing ends sooner; several courses take turns, the
next session being of the course with the smallest share of its hours placed (RB-soonest-share). It takes under 20 ms,
so every answer carries it in `repairs`. `repair: 'fewest-moves'` is a search with its levels in another order: nothing
left out, nothing late (each course with a date is held to it), the least over the budget, the most sessions on the
day they stand on, then the earliest days. It aims at no rhythm, starts from where the sessions stand
(`standingDays`), and step 3 leaves a session in its slot rather than spread the day over its windows. On the owner's
courses it takes 0.2 to 0.4 s for one and 4 to 5 s for four together, so it is worked out only when a request names
it; the dialog does so once the answer asked for is on screen (RB-shapes).

The dialog opens with this week frozen and remembers another choice per browser (RB-frozen-default,
`use-freeze.ts`); a tool freezes nothing unless asked, so the answers of existing callers do not change.

A frozen part can hold every session an answer would move: a course that ends next week has nothing left to move
with this week frozen. The dialog then says that nothing moves while those sessions are left as they are, and one
press asks again with nothing frozen (RB-frozen-held). Days opened for study are the case this was found on: taking
a day off away moves nothing by itself, so the planner says which days opened and offers the re-balance from
today with nothing frozen (TA-opened-offer in `docs/specs/time-away.md`). It starts from today because the sessions
that want the day are the ones crowded before it: a re-balance from the opened day alone has nothing to bring.

**The study time** is the plan's own (`meta.studyTime`, set in `Settings` → `Study days and hours` and stored by
the `plan.studyTime` change) unless the request names other days or hours for this one re-balance. `studyTimeOf`
reads it. A weekday may keep several windows, such as 07:00–08:00, 12:30–13:30 and 20:00–22:00 for study fitted
around work. Two windows of one day never overlap or touch: a session across where they met would fit the free time
but lie in neither.

**A window may run past midnight.** An end before the start is on the next day: Tuesday 22:00–01:00 is Tuesday's
evening, and a session from 23:00 to 01:00, or from 00:00 to 01:00 on Wednesday, is Tuesday's study. Every count
that goes by day (days off, the day limit, the week's budget, the rhythm, the usual start and the report) takes a
moment after midnight inside such a window as the evening it began in (`studyDayOf`), and any other moment as the
day it falls on. A fixed boundary such as 04:00 would do the same for the night but move an early-morning window,
03:30–05:00, to the day before, so the windows themselves decide (`docs/overnight-sessions-research.md`). The part
after midnight may meet the next weekday's first window but not overlap it: each study day keeps its own free time.

A plan that sets none studies Monday to Friday, at the smallest window, on the half-hour grid, that holds
the start and the end of at least nine in ten open weekday sessions (`defaultStudyHours`). A couple of sessions
moved to the evening by hand do not stretch it, and a plan with no open weekday sessions falls back to
10:00–18:00.

`parseRebalanceRequest` accepts the study time in three forms: `windows` as they are; `days`, the weekdays to use
instead of the plan's, each with the plan's windows for that day or at its usual hours; and `hours`, one window for
every study day in place of its own.

## Step 1: room

`roomOf` gives the study days of the year from the first day, the room on each day and in each week, and the
current slot of each moving session. A course that starts after the first day is looked at from its first open
session: a re-balance changes a course's rhythm and where it ends, never where it starts. A deadline it cannot meet
from there shows as late; starting the course sooner is a move, made on its own.

**Study days** are the weekdays the study time has a window for, and no others. Where the sessions stand now
does not matter: a session left on a Saturday does not make Saturday a study day, it is moved off it. A weekend
day takes a session only when the person switched it on, in Settings or for this one re-balance.

**Days off** are study weekdays without study: the plan's holidays, every day a busy all-day event of the plan
covers (a trip, sick leave), and every day the person's own calendar takes whole. No session goes on one, and the
report names them all.

**Several courses** share one room: the free slots, the day room, the day limit, one lab a day and the weeks. Each
keeps its own deadline and its own days off (a course on pause has days of its own). A day off for every course is
not a study day; one off for only some carries `closed`, the courses it is off for. `roomFor` gives one course its
view of the room: its deadline, its days off, and the days not closed to it, each keeping its index so the courses'
days compare.

**A year.** The room covers the 366 days from the first day, at any rhythm and towards any deadline. A course kept
to a few weekend days, or squeezed by full weeks, needs far more calendar days than it has sessions, and a
deadline months ahead must be reachable. The program does not use all of it: step 2 keeps only
[the days it needs](#the-days-the-program-needs).

**Free slots.** These are the 30-minute starts inside that weekday's study windows where nothing busy is; a window
past midnight has them up to its end, on the next date. The following block a slot:

- every occurrence of every other event (repeats included), unless it is marked `free`;
- the busy time of the person's own calendar, when one is connected;
- any slot that has already started.

A busy all-day plan event makes its days days off, as above. A `free` one blocks nothing: it is a marker.

The moving sessions' own slots count as free, since those sessions are the ones being placed.

**Whose hours.** The study hours are either the person's or a guess. They are the person's when the plan keeps a
study time, or when the request names or changes the days or hours for this re-balance (`intoHours` in the request).
Otherwise they are a guess from where the open sessions stand (RB-default-time).

- **The person's hours win.** A moving session whose current slot lies outside them, in none of its day's windows,
  has no room of its own. It moves into the hours, and its reason is "outside the study hours". Without this, a
  person who changed the hours saw nothing move: every session stood outside the new hours and kept its slot.
- **A guess judges no session.** While the hours are a guess, or when the person asks to keep such sessions for this
  re-balance, a session outside the hours that is still ahead (one put at 21:00 by hand) keeps that slot as room for
  itself alone, and being outside is never given as why it moved.

**Day room.** `cap_d` is half an hour for each free slot, over all the day's windows. `lab_d` says whether the day
holds four free slots in a row, which is the two hours a lab needs. Slots of two windows are never in a row, so a lab
needs two free hours inside one window. A session takes its length rounded up to the half hour.

**The day limit.** When the plan sets one (`meta.dayLimit`), `cap_d` is also no more than the limit less the study
already on that day in other calendars, counted as the week's budget counts it and rounded down to the half hour.
A day under the limit by less than two hours takes no lab. `limited` marks the days where the limit, not the free
time, is what the room stops at.

**What is wrong with a slot.** For each moving session `roomOf` also notes what, if anything, rules out the slot
it has (`causes`): it has passed, its weekday is not a study day, it is on a day off, it lies outside the study
hours, or something else takes the time. The report turns this into the reason each moved session moved.

**Week room.** `fixed_w` is the hours of everything else in week `w` that counts towards the weekly budget. That
is every timed event that is busy and does not repeat, the same rule the week's load bar uses. The room left in
the week is `left_w = max(0, budget_w − fixed_w)`, where `budget_w` is the week's own budget (`weekBudget`): the
weekly budget less a fifth for each of its Monday-to-Friday days that is a day off for every course, down to the
half hour.

## Step 2: which session on which day

### The rhythm

`rhythmDays` runs one pass over the sessions, in order. It is given a **gap**, in study days, and a first day.
The first session aims at the first day and each next one `gap` study days after the one before it, rounded down
to a day. A fraction carries over, so a gap of 2/3 gives two sessions, one, two, one. Each session lands on the
first day from its aim on where it fits, never before the previous session's day. "Fits" uses the program's own
rules: the day's room (or its own day, for a session outside the study hours), one lab a day, and the week's room
unless going over is allowed.

When a session has to wait for room, the rhythm **starts again from the day it lands on**: the next session aims
`gap` days after that day, not after the aim it missed. A stretch without room, such as a week whose budget is
spent or days that have passed, is never made up for with a crunch after it. A session that finds no day at all
leaves the rest of the course without one too, since only the end of a course can be left out.

### The earliest day of each session

`earliestDays` is the rhythm without a gap: each session on the first day from the previous session's day where it
fits.

No valid placement puts any session earlier than this day. The proof is by induction. The sessions before session
`i` are each no earlier than their earliest day, and they keep their order. So on every day the pass skipped for
`i`, they would leave `i` no more room than the pass did. The day's own room and lab block do not depend on the
placement at all.

The program uses this bound in three ways:

- **No variable before it.** The program has no `y` for a session before its earliest day. A session with no
  earliest day at all gets no `y`, so it is left out.
- **The most that can be in time.** Towards a deadline, it places the most sessions that can possibly finish
  before it.
- **A start** for the solver when the targets leave out a session that it can place.

The rhythm and the program must use the same rules. If they disagree, the bound is wrong and the program refuses
placements that are valid.

### The target of each session

`targetDays` gives each session the day it aims at, `τ_i`:

- **At a rhythm**, the rhythm with a gap of `1 / perDay` study days, starting at the course's first session. A
  re-balance changes the rhythm, not where the course starts. A first session that has already passed starts
  again today, by the restart rule.
- **Towards a deadline**, the **slowest** rhythm that still has every session before the deadline: the gentlest
  even rhythm that finishes in time. It is found by halving the gap 40 times between 0 and the number of study days
  before the deadline, far finer than a day. The rhythm starts at the course's first session here too. It keeps
  to the budget whenever that still finishes in time, even when going over is allowed, since going over serves only
  to be in time. When even the earliest placement cannot finish in time,
  the targets are that placement, as nothing finishes sooner, with each week's sessions spread over that week's
  days (RB-even-when-late, `spreadInWeeks`). The earliest placement fills a week from Monday until the budget is
  used up, so on the owner's plan a course read `12... 1211. 1211.` week by week: three sessions on a day beside
  empty days. Spread, the `j`-th of a week's `k` sessions aims at the middle of its share of the days,
  `(2j − 1) / 2k` of the way along, and takes the first day from there with room: the same course reads
  `1.1.1 11111 11111`. Every week keeps its sessions, so no week gets heavier and no session becomes late that was
  not; the last week is left as it is, so the course ends on the same day. A week with a sitting, with a session
  kept outside the study hours, or whose sessions do not all fit when spread, is left as it is.

A session the rhythm cannot place has no target, and the rhythm costs nothing for it.

### The days the program needs

`reachOf` cuts the year to what the program can use:

- **Towards a deadline every session can meet**, the study days before the deadline. Being late ranks right after
  being left out, so no best answer uses a later day.
- **Otherwise**, the study days up to 10 after the furthest day a session aims at or can first reach. The levels
  after the rhythm then have room to move, and a course that does not fit before its deadline shows as late
  sessions on real days, not as sessions without room.

### Notation

Sessions are `i = 0 … n−1`, in order. Session `i` lasts `len_i` hours, takes `room_i` of a day's room (its length
rounded up to the half hour) and aims at day `τ_i`. The study days the program keeps are `d = 1 … D`, and weeks
are `w`. `own_i` is the day session `i` is on now.

### Variables

The names below are the names in the model and in the LP text that `highs/solver.ts` writes. Each name uses indices,
never uids.

| Variable | Kind | Meaning |
|---|---|---|
| `y_i_d` | binary | session `i` is on day `d`. Only exists where it could be: from its earliest day on, on its own outside day, or where `cap_d ≥ room_i` and, for a lab, `lab_d` |
| `u_i` | binary | session `i` is left out (no room within the days the program keeps) |
| `late_i` | binary | towards a deadline only: session `i` is on or after the deadline |
| `Y_i_d` | 0…1 | session `i` is on day `d` or before: a running sum of its `y` |
| `t_i` | 0…D | the index of session `i`'s day, for the last tie-break |
| `L_d` | ≥ 0 | hours of the calendar on day `d` |
| `over_w` | ≥ 0 | hours over the week's room. Only exists when going over is allowed; otherwise the budget is hard |
| `Pw` | ≥ 0 | the heaviest week: everything that counts, this calendar included |
| `Pd` | ≥ 0 | the calendar's heaviest day |

### Rows

| Row | Constraint | Why |
|---|---|---|
| `reach_i_d` | `Y_i_d = Y_i_(d−1) + y_i_d` | the running sum |
| `once_i` | `Y_i_D + u_i = 1` | each session is placed once, or left out |
| `order_i_d` | `Y_(i+1)_d ≤ Y_i_d` | session `i+1` is never on an earlier day than session `i` |
| `tail_i` | `u_i ≤ u_(i+1)` | only the end of the course can be left out, so nothing placed comes after a gap |
| `day_i` | `t_i = Σ_d d · y_i_d` | the day index, for the tie-break |
| `late_i` | `late_i = Σ_(d ≥ deadline) y_i_d` | towards a deadline: late means on the deadline day or after it |
| `load_d` | `L_d = Σ_i len_i · y_i_d` | the day's hours |
| `room_d` | `Σ_i room_i · y_i_d ≤ cap_d` | the day's room. A session on its own outside slot does not take it |
| `labs_d` | `Σ_(i lab) y_i_d ≤ 1` | at most one lab a day |
| `peakd_d` | `L_d ≤ Pd` | the heaviest day |
| `week_w` | `Σ_(d ∈ w) L_d ≤ left_w (+ over_w)` | the week's room |
| `peakw_w` | `fixed_w + Σ_(d ∈ w) L_d ≤ Pw` | the heaviest week |

**The rhythm** needs no row. It is a cost on each `y`: `Σ_i Σ_d len_i · |d − τ_i| · y_i_d`, the session's hours
for every study day between the day it lands on and its target.

**Why a cost per session.** A line for the course as a whole, hours placed so far against hours that should be
placed by each day, looks simpler. But a course that loses days to a full week is then behind the line, and the
closest it can get is to catch up: three sessions on the day after. A cost per session and day measures each
session against its own target, and the target already starts again after the lost days. There is nothing to
catch up with, and no running total to carry.

**Why running sums for the order.** The order could be written on day indices, `t_(i+1) ≥ t_i`, which is a smaller
model. But the LP relaxation of that form (the program with the 0/1 variables allowed to take any value between)
is so weak that HiGHS could not place this repository's HF LLM course (about 35 sessions) in its time limit: most
of them were still left out when level 1 stopped. `Y_(i+1)_d ≤ Y_i_d` has three nonzeros a row, and its relaxation
is tight.

### The order of aims

The program is not solved once with a weighted sum of aims: weights would trade one aim against another, for
example one more late session for a lighter week. Instead the aims are **levels**, minimised one after another
(`solveInOrder`). Each level is solved with every level before it held at its best value. A lower aim therefore
never buys anything at the cost of a higher one, and there are no weights to tune.

| Level | Towards a deadline | At a rhythm |
|---|---|---|
| 1 | fewest left out, `Σ u_i` | fewest left out, `Σ u_i` |
| 2 | fewest late, `Σ late_i` | closest to the rhythm, `Σ len_i · ∣d − τ_i∣ · y_i_d` |
| 3 | least over the budget, `Σ over_w` (only when allowed) | least over the budget, `Σ over_w` (only when allowed) |
| 4 | closest to the rhythm, `Σ len_i · ∣d − τ_i∣ · y_i_d` | lightest heaviest week, `Pw` |
| 5 | lightest heaviest week, `Pw` | lightest heaviest day, `Pd` |
| 6 | lightest heaviest day, `Pd` | most sessions on their own day, `−Σ_i y_i_(own_i)` |
| 7 | most sessions on their own day, `−Σ_i y_i_(own_i)` | earliest days, `Σ t_i` |
| 8 | earliest days, `Σ t_i` | — |

What the order means:

- **Towards a deadline**, the course first finishes in time as far as the room allows. Then it follows the
  slowest even rhythm that does so. The heaviest week and day only settle what the rhythm leaves open.
- **At a rhythm**, the rhythm asked for comes first. The load is then as light as that rhythm allows.
- **Going over the budget**, when allowed, serves only what was asked. Towards a deadline, it is used only as far
  as it saves sessions from being late. At a rhythm, it is used only as far as it keeps the rhythm. It ranks right
  after those aims, so it is never used for anything else.
- **Staying put** comes after every aim of the result. A session that is already in a good place keeps its day,
  and step 3 then keeps its time.
- **The earliest days** settle what is still tied.

**Why the week does not come first.** A lighter heaviest week sounds like the gentlest result. But the week counts
every calendar, and other courses are rarely spread evenly. On this repository's plan, the other courses fill
January. With the heaviest week ranked above the rhythm, a re-balance of HF LLM towards 31 March or 31 May gave one
session in January, nothing for a month, then three on some days. With the rhythm first, the course runs evenly
from 4 January to the deadline, never more than one session a day: about one every two study days towards 31
March, one every three towards 31 May. Its heaviest week towards 31 March is 10 h instead of 8 h, still inside
the 12 h budget.

**When the program decides.** The targets follow the program's own rules. So when they place every session, and
no level above the rhythm asks for something else, they are the best placement: the rhythm costs nothing there and
more anywhere else, and the solver proves this at once. The program decides the rest:

- a session the rhythm cannot place within the year, which an earlier day can still take;
- going over the budget towards a deadline, when it is allowed and needed;
- every tie the rhythm leaves open.

A level with no terms (going over, when it is not allowed) is skipped.

Each level's bound is its best value plus `10⁻⁶ · max(1, |value|)`. Without that slack, a value that the solver
met within its own tolerance would make the next level infeasible.

**Limits.** Each level starts from the solution of the level before it. Level 1 starts from the targets, or from
the earliest placement when the targets leave out a session it can place. That start meets every bound so far.

- **A count of nodes, 1,000 a level** (RB-work-limit). HiGHS is deterministic, so a search cut at a counted step
  stops at the same solution on every run and every machine. A level stopped there keeps the best it found, at
  least as good as its start.
- **A clock, 10 seconds a level, as a guard** (RB-clock-guard). Where the clock cuts depends on how fast the
  machine was, so a level it stops is dropped, and no level after it is solved: the answer is that of the levels
  before it, which is again the same on every run.

Either way the result is marked as not proven best, with the largest gap the solver reported. If a later level
fails outright, the result of the levels before it stands, also marked as not proven.

Until 22 December the only limit was a clock of 2 seconds, and a stopped level kept what it had. On the owner's
plan, three courses towards dates they cannot meet gave two answers that differed in 11 sessions: one level needs
3.5 s, all of it at the first node of the search, and the clock cut it at a different point each time. With the
guard that request is proven best in about 9.5 s, with 10 sessions late where the stopped search left 11 or 14
(`docs/rebalance-creative-approaches-research.md`, K1).

## Step 3: what time

`placeDay` gives the sessions of each day their start times, in order. Each session tries, in turn:

1. its **current slot**, when its day did not change and the slot is still free. A slot outside the study hours
   that the session keeps (step 1, "Whose hours") is room for that session alone, so it stays too;
2. the calendar's **usual start** for that weekday: its most common start on that weekday among its sessions
   inside the study hours, the earlier one on a tie;
3. the slot right **after the previous session** of the day;
4. the free slot **nearest** to where the day's sessions are heading, the later one on a tie.

Each session starts after the one before it **in its course** ends, and takes whole half hours of the day's free slots
that follow each other, so it never spans the gap between two windows. Sessions of two courses never meet but keep no
order between them: a course named second keeps its 07:00 session on a day whose evening the first course takes. A choice is taken only if the sessions after it still fit,
each at its earliest start. Without that check, a session's own slot at 13:00 could shut the next session out of a
day that has room for both. A session that finds no room fails, and the round described under
[Why three steps](#why-three-steps) takes over.

**One window each first** (RB-spread-windows). On a day of several windows, among the choices after which the rest
of the day still fits, the one that leaves the day's sessions in **the most windows** wins, and the order above breaks
ties. The count completes the day greedily: each later session takes the first window nothing holds yet that still
lets the rest fit, else its earliest start. A window holds a session when one lies in it that day, of any calendar,
moving or staying. So a window takes a second session only when the others are full:

```
Windows 07:00–08:00, 12:30–13:30, 20:00–22:00, usual start 20:00, two sessions on the day:
  before   20:00–21:00, 21:00–22:00
  after    12:30–13:30, 20:00–21:00      (the first leaves the evening to the second)
```

Keeping a slot and the usual start yield to the spread: a session whose day stays may move inside it when that puts
the day's own sessions in more windows, and its cause is the pace. A window a session that stays holds never pushes a
session out of its slot: it only steers a session that moves anyway. So with one window, or one session that stays,
nothing changes, and asking again moves nothing, since a spread day is already at its most windows. With several courses, `placeDay` places
every course's sessions of the day together.

A session **moves** when its slot changes, in day or in time. `moves` lists only those sessions.

## Several courses

Courses that share the time go in one request: `calendar` is the first in priority and `also` lists the rest in
order, each `{ calendar, target, deadline? }`. The first day, the study time, going over the budget and `intoHours`
are shared. A course named twice is refused, and at most 300 sessions move in all. They are one program, not a
solve per course: a course solved alone would take the best days before the next course is even looked at, and the
one after could only fill what is left. In one program a course above can give up some evenness, never its deadline
or its rhythm, so that one below is not left out.

**Targets in priority** (RB-room-by-priority). `courseModels` takes the courses in order. Each one's targets and
earliest days are laid out in the room the courses above it leave at their own starts, so a course aims at days the
courses above have not taken. Its start for the solver is its targets, or its earliest days when the targets leave a
session out. The bound on each `y` is the course's earliest days alone in its room, which no placement can beat.

**One program.** `buildCourses` numbers every course's sessions in order of priority. `order`, `tail` and `late` are
rows of each course; `room`, `labs`, `load`, `week`, `peakw` and `peakd` are shared. Each course keeps only the days
it needs (`reachOf` per course), so a course with a near deadline does not carry a year of variables. `Pd` is the
heaviest day of every moving session.

**Levels** (RB-aims-several). Each aim is a level per course, in order of priority:

| Level | Several courses |
|---|---|
| 1 | left out, the first course, then the next, … |
| 2 | each course's own aim, in order: late towards a deadline, the rhythm at a rhythm |
| 3 | over the budget, when allowed |
| 4 | the even pace of each course towards a deadline, in order |
| 5 | the heaviest week |
| 6 | the heaviest day |
| 7 | staying on their day |
| 8 | the earliest days |

With one course this is the table of [The order of aims](#the-order-of-aims): a level with no terms (the even pace at
a rhythm, going over when it is not allowed) is dropped.

**A level at its floor is not solved** (RB-floor-skipped). When every term of a level is a non-negative cost on a
variable bounded below by 0, and the solution so far already gives it 0, the level is bound at 0 without a solve. It
is the best by construction. Most per-course levels are like this: nothing left out, nothing late, a course on its
targets.

**The answer.** `courses` gives each course's own report, in order of priority: its finish before and after, its
moves, what is late or left out, and its reasons. `report` is then the whole: the moves, the late and left-out
sessions summed, the latest finish, the shared week figures and reasons. The change is one `events.move` with every
course's moves and `calendars`, every course named, beside `calendar`, the first. History names them all
(«Перераспределено: HF LLM, HF Agents»), and one Undo takes all of it back.

**In the dialog** (RB-dialog-several, RB-gain-each), Re-balance takes every course picked. With two or more, they are
listed in order of priority: the nearest deadline first, then the ones without one in the queue order, set in
Calendars apart from the list (SC-queue-reads). ↑ and ↓ move a course, and the order is the request. Each row has its deadline field. A course without a
deadline has a rhythm in its row: **As now, done by** its last open session's day, the default, aims at the day after
it as Finish by does, so the course keeps its own pace, never rounded to an offered rhythm, and ends no later than now
while the room allows; or one of the offered rhythms (`severalRequest`). The answer is the whole in a line, what binds
more than one course said once under it, then a card per course. A course below another that ends later is said to
give way to the ones above when it aims at its finish of now or at a rhythm no slower than its pace (`keepsUp`); at a
slower rhythm it is not, since that alone moves its finish. On the owner's plan Practical Python, at 0.65 a study day,
ended 27 days later when it was rounded to one in two; aiming at its finish it ends on 9 March as now. The MCP tool takes
`also` as `[{ calendar, mode, perDay?, deadline? }]` and answers `courses` beside the update.

**Time.** On a copy of this repository's plan on 14 December 2026, from 08:00, with the 12 h budget and the study
hours guessed, every answer is proven best:

| Request | Sessions | Solve |
|---|---|---|
| Gemini Agent Development, towards its deadline | 20 | 48 ms |
| HF LLM, 1 a day | 35 | 70 ms |
| HF Agents, 1 a day | 26 | 38 ms |
| Practical Python, 1 every 2 study days | 30 | 78 ms |
| All four, in that order | 111 | 261 ms |
| All four, over the budget allowed | 111 | 299 ms |

Most per-course levels are at their floor and are not solved, which is why four courses cost about as much as the
four alone.

## Sittings

A session is split into **sittings** only as a last resort (RB-split-sittings), and the report says why
(RB-split-said). `planRebalance` first solves whole, with every round. A session is then a candidate when:

- the whole answer leaves it out or puts it on or after its deadline;
- it can be split at all: not a lab, a repeat or done (`splitProblem`, the rule of `event.split`);
- it does not keep its own slot outside the study hours;
- it is longer than its course's **longest run**: the longest stretch of free half hours in one window on one study
  day before the course's deadline, no more than the day's room (`longestRun`).

Each candidate becomes `⌈length / longest run⌉` sittings, at most 8, of the longest run each and the last one the
rest; the first keeps the uid. Sittings fall on the half-hour grid and none is shorter than half an hour
(RB-split-length, `sittingLengths`): a rest shorter than that takes half an hour from the sitting before it, so 1 h
15 min over hour-long lunches goes as 30 and 45 minutes, not 60 and 15. Over runs of only half an hour such a session
stays whole. They take the session's place in the course's order, and in the rhythm they count as
one session (RB-split-pace): a sitting after the first aims at the day of the one before it and does not move the
rhythm on. Then every step runs again. That answer is kept only when it leaves fewer sessions out, or as many out and
fewer late; otherwise the whole answer stands.

```
«ADK: tools (2/3)» длится 2 ч, а до 25 дек ни одно окно не вмещает больше 1 ч: оно пойдёт двумя заходами.
```

The answer carries `splits: { uid, parts }[]`, and `rebalanceChange` puts them in the same `events.move`, applied
as an `event.split` of each in the same step. A split session is not in `moves`. Sittings already in the plan,
linked by `from` to the session before them, count as one session when asked again (`linkedSittings`), so a second
ask moves nothing.

A session is split only by its shape, never because other sessions took the long windows: a session late only
because the long windows are taken stays whole and late, and the reasons name what would help.

## The report

| Field | Meaning |
|---|---|
| `finish`, `finishBefore` | the day of the last session after the re-balance, and before it |
| `deadline` | the deadline in force: typed, or the calendar's milestone |
| `peakWeek`, `peakWeekBefore` | hours of the heaviest week, everything that counts, after the re-balance and before it |
| `peakDay` | hours of the calendar's heaviest day |
| `overWeeks` | each week over the budget, with how far over |
| `moved`, `late`, `unplaced` | sessions that move, that land on or after the deadline, that found no room |
| `lateBefore` | sessions that stand on or after the deadline now |
| `provenBest` | false when a level stopped at a limit, or a later level failed |
| `reasons` | the facts that bound the result |
| `causes` | for each moved session, by uid, why it left its slot |
| `weeks` | each week up to the finish: the budget left (`left`), the hours its study days hold (`free`) and the hours the course takes there after the re-balance (`used`); the preview's room and binding read it |

With several courses, the result's `courses` holds this report for each course, and `report` is the whole.

**The gain.** `gainOf(report)` names what the re-balance buys against the plan as it stands, and the dialog leads
with it as a sentence. `nothing`: no session moves, the plan already does what was asked. `none`: sessions would move,
yet the finish is the same day, no week gets lighter, nothing stops being late and every moved session's cause is the
pace. `change`: anything else, with the days the finish moves by and the hours the heaviest week changes by. A
re-balance that gains nothing can still be applied, but Apply is not the dialog's leading button then.

A cause is first what was wrong with the slot the session had: `past`, `not-study-day`, `day-off`, `outside-hours`
or `taken` (RB-why-moved).

A session whose slot was sound gets its cause from a test, not from the solver (RB-why-put-back, `why.ts`): the
session is put back on its old day alone, everything else as the re-balance has it, and the first thing that breaks
is the cause. The levels of the program share one solution, so "the level that moved it" has no answer; "what goes
wrong if the move is undone" always has one, and anyone can check it on the calendar.

| Cause | What would break |
|---|---|
| `order` | a neighbour of its course moved past its day or onto it, for a reason of its own |
| `day-full` | the other courses' sessions leave the day no room for it |
| `week-full` | the other courses' sessions leave the week no budget for it |
| `in-time` | it would be after its date |
| `lighter-week` | its week would be the heaviest |
| `lighter-day` | its day would hold more of the course than any other |
| `sooner` | nothing; it went earlier in a course that cannot meet its date |
| `pace` | nothing; the rhythm asked for another day |

A session that only follows a neighbour takes the neighbour's cause when that is `in-time`, `sooner` or `pace`,
which are true of the whole course, and `order` otherwise: "its day is full" is true of the first session of a run
and false of the ones behind it. A day or a week counts as full only by what the other courses put there, since the
course's own sessions slide along one another. The dialog shows the cause under each row of "What moves"; a row of
the list of changes and a ghost on the grid leave out `pace` and `order`, which most moves share.

On the owner's plan (22 Dec) the 85 moves of three courses towards dates they cannot meet, all "pace" before, read:
50 order, 20 sooner, 10 pace, 4 lighter week, 2 day full. A change of rhythm reads as pace throughout, which it is.

At a rhythm, the deadline is not an aim, but `late` still counts the sessions that land after it.

The reasons, and when each one appears:

| Reason | When | The dialog says |
|---|---|---|
| `nothing-to-move` | no open sessions from the first day | "The calendar has no open sessions from this day on." |
| `full-weeks` | the budget is hard and weeks up to the finish have no room left, as runs of weeks | "The weeks of … are full: widen the study hours or allow going over the budget to finish sooner." |
| `days-off` | study weekdays without study up to the finish: holidays, busy all-day events of the plan, days the person's calendar takes whole | "Days off, so nothing goes there: …" |
| `day-limit` | the plan has a day limit and days up to the finish are filled to it, or left no room by it | "The day limit of … is reached on …: a higher limit in Settings would finish sooner." |
| `split` | a session no free run before the deadline holds whole goes in sittings | "“…” takes 2 h, and before … no window holds more than 1 h: it goes in 2 sittings." |
| `late` | sessions land on or after the deadline | "Fits … of … sessions before …: a later deadline, wider study hours, going over the budget or starting the course sooner with Move would help." |
| `no-lab-block` | a lab is left out and no study day has two free hours in a row | "“…” needs two free hours in a row, and the study hours have none." |
| `limit` | other sessions find no room within the year | "Some sessions find no room within a year: widen the study hours or allow going over the budget." |
| `not-proven` | a level stopped at a limit | "The search stopped at its limit, so a better placement may exist." |

While any session is without room, nothing is offered to store: `rebalanceChange` gives no change, so the
dialog's Apply stays off and the MCP tool's `update` is null. Storing the rest would move them around that session
and leave it where it was, on top of whatever took its place. The dialog also lists the rule warnings that
`previewUpdate` gives for the resulting `events.move`.

**The table of rhythms** (RB-paces, `paces.ts`). For one course the answer carries, for each of the six rhythms,
the day it would end, the heaviest week and the sessions after the deadline. No solve is behind it: `targetDays`
already lays the sessions out at a rhythm inside the room, the day limit and the budget, and the program follows
those days unless a level above the rhythm pulls a session away. On the owner's plan all 18 rows (three courses,
six rhythms) equal the solved answer. It reads `2 a day: 16 Feb` and `3 a day: 16 Feb` side by side, which is how a
person sees that the faster rhythm buys nothing. The dialog draws it under the rhythms and a row picks its rhythm.

**Torn topics.** The program ties the parts of a topic only by the order of the course, so a slower rhythm or
several courses in one room pull them apart. The report says so (RB-torn-topics): of the course's topics that take
several sessions, how many have two parts four or more calendar days apart, after the answer and as the sessions
stand now. A weekend alone is three days and does not count. On the owner's plan three courses towards 12 March
tear 4 of 10, 6 of 7 and 5 of 9 topics where 0, 0 and 5 are torn now. The count is a measure, not yet an aim.

## The options: what would give more

A report says what bounds the result. The options say what the person could change about it. `rebalanceOptions`
(`options.ts`) asks the same request again with more room, one way at a time:

| Option | The request it asks |
|---|---|
| `over-budget` | weeks may go over the budget |
| `saturday` | Saturday is a study day too, with the windows most study days keep |
| `weekend` | Saturday and Sunday are |
| `longer-days` | the last window of every study day ends an hour later: at 24:00 at the latest, unless it already runs past midnight, and never into the next day's window |
| `unfrozen` | nothing is frozen, when the request freezes a part: the answer says what the freeze costs |

A way the request already uses is not tried. Each is solved in full, and only those that do better than the
result are kept: fewer sessions without room, then fewer after the deadline, then an earlier end. They come best
first, each with its own report and the request that gives it.

Nothing is stored and the plan's study time does not change: taking an option re-balances once on those terms.
In the dialog the options appear by themselves when a session finds no room or lands after the deadline, and
behind `What would finish sooner?` at a rhythm. `Use` puts the option's days, budget switch and frozen part into the form, for this re-balance only. The
MCP tool returns them when called with `options: true`. They cost one solve each, so they are never worked out
unasked for a result that meets its aim.

## What "balanced" guarantees

Every guarantee below holds whenever the result is proven best. The last column names the test that checks it. In the
spec the guarantees are RB-order, RB-study-days-only, RB-free-slots, RB-day-limit, RB-budget, RB-aims-deadline,
RB-gentlest, RB-rhythm, RB-no-crunch and RB-stable.

| Guarantee | Why it holds | Test |
|---|---|---|
| **Order**: the sessions keep their order, and only the end of the course can be left out | `order`, `tail`, and step 3 placing a day's sessions in order | generated plans, `model.test.ts` |
| **Room**: no session on another busy event, a holiday, a day off, a weekday that is not a study day, busy time of the connected calendar, a slot that has passed, or outside the study hours (except its own slot there) | step 1, and step 3 placing only on free slots | `room.test.ts`, "never on another busy event, …" |
| **Day limit**: no day holds more study than the plan's limit, counting the other calendars | `cap_d` in step 1 | "under a day limit no day holds more than the limit" |
| **Budget**: no week over the budget unless allowed. When allowed, going over is used only as far as it serves the aim | `week_w`, and level 3 right after the aim it serves | generated plans, `model.test.ts` |
| **Deadline**: every session before it whenever the room allows | level 2 towards a deadline, right after the left-out count | "towards a deadline, against every possible placement" |
| **Gentlest rhythm**: towards a deadline, the slowest even rhythm that finishes in time, so no day holds more sessions than every placement that finishes in time needs | the targets, and level 4 | the brute force over every placement on small cases, "HF LLM towards a far deadline …" |
| **Rhythm**: at a rhythm, each session on the day the rhythm gives it whenever the room allows, at most `⌈perDay⌉` sessions on a day | the targets, and level 2 | "at half a session a day the sessions are two study days apart", "HF LLM at … a day …" |
| **No crunch to catch up**: after a stretch without room (a full week, days that have passed), the course goes on at its rhythm instead of making up for the days | the rhythm starting again where a session lands | "a re-balance never makes up for lost days with a crunch" |
| **Stability**: asking the same again moves nothing; sessions already in a good place keep their day and time | the rhythm starting where the course does, so the same question gives the same targets; and step 3 keeping a slot whose day stays | "asking again moves nothing", the worked example |
| **Determinism**: the same question gives the same answer | the earliest-days level, and HiGHS being deterministic on the same model | "the same answer comes twice" |

## What it does not do

- **Calendars it does not name never move**, and nor does anything else outside the moving sessions. To make room
  in another course, name that course too.
- **Lengths change only as a last resort.** A session is split into sittings only when no free run before the
  deadline holds it whole and the answer without sittings leaves it out or late; sessions are never merged. Catch
  up's options work with lengths.
- **Reviews and finished sessions stay**, and so do sessions before the first day.
- **A long wait in the worst case.** On this repository's plan, HF LLM (35 sessions) is proven best at every rhythm
  and towards every deadline tried, from 17 February to 31 May, each in 1.5 s or less in all, and four courses
  together, 111 sessions, take about 0.3 s ([Several courses](#several-courses)). Three courses towards dates they
  cannot meet take about 9.5 s. A larger or more crowded plan can still stop a level at a limit: the result is
  valid and the dialog says it may not be the best.
- **The count of nodes is not tuned.** Every level of every request measured on the owner's plan is proven at its
  first node, so no request there reaches 1,000 nodes; the number waits for a plan whose search grows.
- **The heaviest week is not the first aim.** Towards a deadline the rhythm ranks above it, so a week can be
  heavier than the lightest possible. It stays inside the budget unless going over is allowed.
- **Two asks can differ only around the guard.** A level that takes close to 10 seconds can be proven on one ask
  and dropped on the next. The `not-proven` reason says when a limit stopped a level.
- **Step 2 counts hours, not shapes.** Free time in pieces can refuse a session that the day's hours would hold.
  Three rounds usually settle this. What still does not fit is reported, never forced in.
- **The person's calendar is read when asked.** If it does not answer, its busy time is unknown and treated as
  free. The person's own calendar is never written to.
- **Limits.** At most 300 sessions in all courses: a larger request is refused with a message. The room is the year from the first
  day, and a session that finds none within it is reported without room. The server solves one request at a time,
  because a solve blocks its thread. A request still waiting when a newer one comes is dropped: the dialog asks
  again on every change and keeps only the newest answer.

## Worked example

`packages/plan-data/src/highs/rebalance.example.test.ts` runs this example with HiGHS and checks every number quoted
below. If the code changes a number, change the document in the same commit.

### The plan

The weekly budget is 6 h. The study hours are 11:00–14:00. Thursday 7 January 2027 is a holiday. The re-balance
starts on Monday 4 January, at 08:00.

| Session | Kind | Now |
|---|---|---|
| s1 | 1 h | Mon 4 Jan 11:00 |
| s2 | 1 h | Tue 5 Jan 11:00 |
| s3 | 1 h | Wed 6 Jan 11:00 |
| s4 | lab, 2 h | Mon 18 Jan 11:00–13:00 |
| s5 | 1 h | Tue 19 Jan 11:00 |
| s6 | 1 h | Wed 20 Jan 11:00 |

Another calendar, Talks, holds 12:00–13:00 on Tue 5 Jan and Tue 12 Jan. The course does three sessions, stops
for a week and a half, then crams 4 h into three days. That is the gap and the crunch a re-balance exists to
remove.

### Step 1: the room

| `d` | Day | Free | `cap_d` | Lab block |
|---|---|---|---|---|
| 1 | Mon 4 Jan | 11:00–14:00 | 3 | yes |
| 2 | Tue 5 Jan | 11:00–12:00, 13:00–14:00 | 2 | no |
| 3 | Wed 6 Jan | 11:00–14:00 | 3 | yes |
| | Thu 7 Jan | holiday | | |
| 4 | Fri 8 Jan | 11:00–14:00 | 3 | yes |
| 5 | Mon 11 Jan | 11:00–14:00 | 3 | yes |
| 6 | Tue 12 Jan | 11:00–12:00, 13:00–14:00 | 2 | no |
| 7 | Wed 13 Jan | 11:00–14:00 | 3 | yes |
| 8 | Thu 14 Jan | 11:00–14:00 | 3 | yes |
| 9 | Fri 15 Jan | 11:00–14:00 | 3 | yes |

The weekends are not study days, because the study time names Monday to Friday. The sessions' own slots count as free, which is
why Monday 4 still has three hours. Each talk takes an hour of its week's budget. The holiday leaves the week
of 4 January four fifths of the budget, 4.5 h to the half hour, so it has `fixed_w = 1` and `left_w = 3.5`. The
week of 11 January has `fixed_w = 1` and `left_w = 5`; the week of 18 January has 6.

### Towards a deadline of Friday 15 January

**Earliest days.** The pass without a gap puts:

- s1, s2 and s3 on Mon 4, which then holds its 3 h;
- s4 on Mon 11: the first week holds 3 h of its 3.5 and has no room for a two-hour lab;
- s5 on Mon 11 too, which then holds its 3 h, and s6 on Tue 12.

Every session can be before the deadline, so the program is built only on the 8 study days before 15 January.

**Targets.** The course starts on Mon 4, `d = 1`, and from there the rhythm can run slowest, so it starts there. With
a gap `g`, the sessions aim at `d = 1, 1 + g, …, 1 + 5g`, each rounded down. s6 must land by `d = 8`, Thu 14, so
`5g` must stay under 8: `g` must stay under 1.6. Halving finds the gap just below it:

| Session | Aim `1 + k · g` | Rounded down | Day | Fits |
|---|---|---|---|---|
| s1 | 1 | 1 | Mon 4 | its own slot |
| s2 | ≈ 2.6 | 2 | Tue 5 | its own slot |
| s3 | ≈ 4.2 | 4 | Fri 8 | the week holds 3 h of its 3.5 |
| s4 | ≈ 5.8 | 5 | Mon 11 | a lab block |
| s5 | ≈ 7.4 | 7 | Wed 13 | |
| s6 | just under 9 | 8 | Thu 14 | the week holds 4 h of its 5 |

Every session fits on its aim, so the rhythm never has to start again.

**Levels.** Nothing is left out and nothing is late. Going over is not allowed, so level 3 is skipped. The targets
meet every row, so the rhythm costs 0 there and more anywhere else. The heaviest week (5 h: the week of 11
January, 4 h of the course and the talk), the heaviest day (2 h, the lab) and the levels after them change nothing.

**Step 3.**

- s1 and s2 keep their slots, since their days stay.
- s3 lands on a Friday, where the course has no usual start, so it takes the free slot nearest the start of the
  study hours: 11:00.
- s4 takes the calendar's usual Monday start, 11:00.
- s5 takes the usual Wednesday start, 11:00.
- s6 lands on a Thursday, where the course has no usual start either: 11:00.

| Session | Before | After |
|---|---|---|
| s3 | Wed 6 Jan 11:00 | **Fri 8 Jan 11:00** |
| s4 | Mon 18 Jan 11:00–13:00 | **Mon 11 Jan 11:00–13:00** |
| s5 | Tue 19 Jan 11:00 | **Wed 13 Jan 11:00** |
| s6 | Wed 20 Jan 11:00 | **Thu 14 Jan 11:00** |

**Report.** 4 sessions move, and the course ends on 14 January instead of 20 January. The heaviest week is 5 h,
the heaviest day 2 h, and nothing is late. The result is proven best, with no reasons. The gap and the crunch are
gone: a session every one or two study days, from the first day to the last one before the deadline.

### At one session every two study days

**Targets.** The rhythm starts where the course does, Mon 4, and each session aims two study days after the one
before it: `d = 1, 3, 5, 7, 9, 11`. Day 10 is Mon 18 and day 11 Tue 19.

| Session | Aim | Day | Fits |
|---|---|---|---|
| s1 | 1 | Mon 4 | its own slot |
| s2 | 3 | Wed 6 | |
| s3 | 5 | Mon 11 | |
| s4 | 7 | Wed 13 | a lab block |
| s5 | 9 | Fri 15 | the week holds 4 h of its 5 |
| s6 | 11 | Tue 19 | s5 is there now, and moves too |

The weeks hold 2, 4 and 1 h of the course, all within their room, so every session fits on its aim. The program
keeps the study days up to ten after day 11, 21 in all.

**Levels.** Nothing is left out. The targets meet every row, so the rhythm costs 0 there and more anywhere else.
The heaviest week is 5 h (the week of 11 January, with its talk) and the heaviest day 2 h. s1 is already on its
day.

**Step 3.** Each session takes the usual start of its weekday, 11:00. s2 can take Wed 6 at 11:00 because s3, the
session in that slot now, is moving too. s5 lands on a Friday, where the course has no usual start, and takes the
free slot nearest the start of the study hours: 11:00.

| Session | Before | After |
|---|---|---|
| s2 | Tue 5 Jan 11:00 | **Wed 6 Jan 11:00** |
| s3 | Wed 6 Jan 11:00 | **Mon 11 Jan 11:00** |
| s4 | Mon 18 Jan 11:00–13:00 | **Wed 13 Jan 11:00–13:00** |
| s5 | Tue 19 Jan 11:00 | **Fri 15 Jan 11:00** |
| s6 | Wed 20 Jan 11:00 | **Tue 19 Jan 11:00** |

**Report.** 5 sessions move, and the course ends on 19 January instead of 20. The heaviest week is 5 h and the
heaviest day 2 h. The result is proven best, with no reasons. No gap, no crunch, and a session every other study
day from the course's first day.

### Asking again

Re-balancing either result with the same request moves nothing.

## Changing it safely

- **A priority.** The levels are the array at the end of `buildCourses` (`model.ts`), one entry per course where an
  aim is per course. Move a level, and update the tables in [The order of aims](#the-order-of-aims) and
  [Several courses](#several-courses). `model.test.ts` pins the first levels of each mode
  ("towards a deadline: nothing unplaced, nothing late, the least over the budget, then the rhythm", "at a rhythm:
  nothing unplaced, then the rhythm, …"). The worked example pins the rest: putting the heaviest week ahead of the
  rhythm in rhythm mode fails it. Towards a deadline, the brute-force test and "HF LLM towards a far deadline …"
  fail when the week goes ahead of the rhythm.
- **The rhythm.** `rhythmDays` and `targetDays` decide what each session aims at; their tests in `model.test.ts`
  give the rules by example. The tests under "a re-balance never makes up for lost days with a crunch" fail when a
  change brings the catch-up back.
- **A new aim.** Add its variables and rows in `buildCourses`. Name them by index, so they stay valid in an LP
  file. Give them their values in `startOf`, because the first level starts from that solution and it must meet
  every row ("starts from the days the sessions aim at, or the earliest when those leave one out, meeting every
  row" checks it). Then add the level where it ranks.
- **A room rule.** Change `roomOf` and `room.test.ts`. If the rule decides where a session fits, change
  `rhythmDays` in the same way. Otherwise the earliest-day bound refuses placements the program would allow, and
  the targets aim at days the program refuses.
- **A placement preference.** Change the candidate order in `placeDay` and `placement.test.ts`. Keep the check
  that the rest of the day still fits, or a re-balance stops being stable ("asking again moves nothing").
- **Always** run `pnpm run test`. The real-plan tests ("on the generated schedule of this repository": every
  rhythm, far deadlines, and 17 February) show whether a change still solves within its time. If the worked example's numbers
  change, change this document in the same commit and say why in the message.
