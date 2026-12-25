# Re-balance against its rivals: even spread, topics kept together, a force mode, and what users really ask for

Written 2026-12-22 at `a466402c`. It follows `docs/reschedule-research.md` (6 Dec: what a re-balance buys, and the
thread through a topic) and `docs/rival-reviews-research.md` (21 Dec: timers, capture and study tools). The owner's
ask of 22 Dec: "the work of the current implemented algo is not clear and stable: events doesn't have uniform
distribution, connected events splitted by days, instead of being keeped together (optional), also there is no force
mode that helps to balance in more clear and dence approach. Research rivals and comments with negative and positive
feedback with all their votes and comments to understand what is really users wants".

This note has four parts. §2 measures the three complaints on the live plan with the real solver. §3 says what
rivals' users praise and complain about, with their vote counts. §4 says how rivals' algorithms do the three things.
§5 to §7 propose what to build; those are ideas, not findings, and each names the evidence it leans on. The evidence
itself stands below as three sweeps: §8 auto-scheduling calendars (about 7,500 App Store reviews, four feedback boards
with votes, Hacker News, Trustpilot), §9 study and training planners (the Anki and TrainerRoad forums, GitHub issues,
App Store reviews, vendor help), §10 algorithms (vendor documentation, the source code of nine open-source schedulers,
papers).

Short keys: **A** is the auto-scheduler sweep (§8), **B** the study-planner sweep (§9), **C** the algorithms sweep
(§10). "A P1" is row P1 of sweep A's pain table; "C 2b" is formulation 2b of sweep C's last section. **(m)** marks
what was measured here. Rules of this repository are cited by their spec ID (`RB-…`, `PV-…`, `SC-…`).

**What could not be read.** Reddit refused every route in both user sweeps, so r/MotionApp, r/reclaimai, r/Mcat,
r/step1 and r/Anki are not in this note. The exam planners whose headline feature is "rebalance" (Blueprint, the
former Cram Fighter; UWorld; AMBOSS) are covered by their vendors' help text only, with no first-hand user quote. G2,
Capterra and Student Doctor Network answered 403. Each sweep lists its own holes under "Where it was read".

## 1. Short answer

1. **All three complaints are real and measurable on the live plan, and a fourth sits under them** (§2). The same
   request asked twice placed 11 sessions differently. A course towards a date it cannot meet is packed at the start
   of each week, three sessions on a day beside empty days. Spreading three courses evenly tears 6 of 7 topics of one
   course. And every one of 85 moves carries the same reason, "pace".
2. **Users of rival products do not mainly ask for a better placement. They ask not to be moved without consent, to
   see what changed and why, and to take it back.** The top voted fix is a lock (Sunsama, 63 votes, A P1); the largest
   thread is about moving a block of work by hand (TrainerRoad, 339 likes, B P3); "accept some changes and not others"
   has 23 likes on its first post (B A2). learning-curve already has what most rivals lack here: a preview on the
   calendar before Apply, and one undo step per change. It lacks the lock, the partial accept and distinct reasons.
3. **An even load is the best-supported of the three gaps**, with two corrections from the evidence. Even means
   against a capacity the person sets per weekday, not a flat line (B gap 1). And evenness is praised as a property of
   a new placement and resented when it re-opens what was settled (B P2, B M11).
4. **No rival reaches an even load the way this program tries to.** The program has only two peaks, the heaviest week
   and the heaviest day, each minimised once (`Pw`, `Pd`). A minimised maximum shapes one week or one day and leaves
   every other one to the tie-breaks. Anki weights each day by about the inverse square of its load, Timefold scores
   squared deviation from the mean, OR-Tools and SkedPal use a band per period, FlowSavvy ships it as a switch,
   **Balanced** or **Front-load** (C notes to B and D).
5. **Keeping the parts of one topic together has no direct user quote in what was read.** The nearest are 224 votes
   for moving related tasks as one block (A A3) and the fight over splitting, which is wanted both ways: "do not
   chunk" has 14 votes, "split over several days" has 49 (A A16, A A11). So the evidence supports it only as the
   owner framed it, an option. In rival code the opposite, keeping related items apart, is the more common rule (C).
6. **A force mode is wanted as "meet this date, and tell me when you cannot"**, not as a denser style. Dense by
   default is what people complain about: "absolutely unrealistic" (A P4, A M2). A wholesale re-lay that lands work
   on a few days is the top pain of the study sweep (B P1, B P2). The cautionary case is Motion's "hard deadline" that
   slid by a month "without notifying me" (A P6).
7. **In rivals a force mode is two things: an earliest-first aim, and a list of limits that may be broken, each its
   own switch** (C §E). The program already owns the first half (`earliestDays`) and the second as four separate
   what-ifs (RB-options). What is missing is one mode that names them, shows the load per day before Apply, and says
   what it could not fit.
8. **The proposal in one line: make the answer repeatable and explained first, then give the person two shapes to
   choose from, Even and Dense, and the topic as a third switch.** Seven ideas in §5, five rulings in §6, an order in
   §7.

## 2. The three complaints, measured

Measured on 22 Dec on the live plan with `services.rebalance.rebalance` and the real HiGHS adapter, through the same
request builder as the MCP tool (`requestFromTool`). Nothing was stored. The plan: three courses from 4 Jan, HF LLM
(35 open sessions), HF Agents (26), Practical Python (30), all sessions one hour, 12 h a week, study hours guessed as
11:00 to 14:00 on weekdays (`meta.studyTime` is not set).

A strip shows one course from Monday 4 Jan: one character a weekday, a space between weeks, the digit is the sessions
on that day, a dot is none. "Torn" counts the topics with a hole of four or more calendar days between two of their
parts; a weekend alone is three.

**The plan as it stands** (m):

```
HF LLM     111.1 11111 11111 11111 11111 11111 11111 1      ends 22 Feb   torn 0 of 10
HF Agents  111.1 11111 11111 11111 11111 11                 ends  9 Feb   torn 0 of 7
Py         1.1.. 1.1.. 1.1.. 1.1.. 1.1.. 1.1.. 1.1.. 11211 21211 .12     ends 10 Mar   torn 5 of 9
all three, hours a week: 10 12 12 12 12 9 7 7 7 3
```

**The runs** (m):

| Run | Request | Result |
|---|---|---|
| A | Practical Python, rhythm one in two days | ends 6 Apr (was 10 Mar), 28 moves, weeks 1,2,2,2,2,3,2,3,2,2,3,2,3,1 h, torn 7 of 9 |
| B | Practical Python, towards 13 Feb | ends 25 Feb, 16 late, weeks **1,2,2,2,2,5,7,9 h** |
| C1 | all three towards 6 Feb, 6 Feb, 20 Feb | 85 moves, 14 late, HF Agents ends **9 Feb**, not proven (gap 40%), 3.3 s |
| C2 | the same request again | 86 moves, 11 late, HF Agents ends **22 Feb**, not proven (gap 14%), 7.3 s |
| D | all three at their own rhythms | HF LLM and HF Agents do not move; Practical Python as in A |
| E | HF Agents, rhythm one a day | 23 moves, ends 10 Feb (was 9 Feb), torn 1 of 7 |
| G | HF LLM, towards 6 Feb | ends 16 Feb, 12 late, days `12... 1211. 1211. 1211. 1211. 1223. 22` |
| H | all three towards 12 Mar | 85 moves, none late, weeks 9,9,10,9,9,9,10,10,9,7 h, torn **4 of 10, 6 of 7, 5 of 9** |

Run C2, drawn:

```
HF LLM     212.1 21121 21121 21211 21212
HF Agents  12... 122.. 122.. 1211. 121.. 1.... ..... 3
Py         ..... ..... ..... ..... ..... .2333 .3333 .331
```

Run H, drawn:

```
HF LLM     111.. 111.1 1.111 .111. 11.11 1.11. 111.1 11.11 .111. .111
HF Agents  11..1 .1.1. 1.1.1 .11.1 .1.1. 1.1.1 .11.1 .1.1. 1.1.1 ..11
Py         11..1 1.1.1 1.11. 1.11. 1.11. 11.1. 11.1. 11.11 .1.11 ..11
```

### 2.1 What the runs show

- **Not stable: the same question got two answers.** C1 and C2 are one request. They differ in 11 sessions, in the
  finish of HF Agents by 13 days and in the count of late sessions. A third ask through the MCP tool gave C2's
  answer. Each stopped a level at its 2-second limit, and `docs/rebalancing.md` says so: "Determinism ends at the
  time limit". The earlier measurement of four courses in 0.3 s was of dates the courses can meet; dates they cannot
  meet are what the limit does not survive. The dialog asks again on every change of a field, so the person sees
  this as a plan that shifts while they look at it.
- **Not uniform inside a week.** In G and in C, HF Agents and HF LLM are packed onto Monday to Wednesday and Thursday
  and Friday stay empty, up to three sessions on a day. The cause is a chain of sound rules. When no rhythm meets the
  date, the targets are the earliest placement (`targetDays`). The earliest placement fills each week's budget from
  Monday. The only aim that could spread the days is `Pd`, a minimised maximum ranked below the rhythm: once one day
  must hold three, every other shape of the week costs the same.
- **Not uniform across weeks.** In B, one course is squeezed behind two that do not move: seven weeks of 1 to 2 h,
  then 5, 7 and 9. The other courses are walls (RB-several-calendars covers only the courses the request names). In
  H, where all three are named and the date is loose, the weeks come out even: 9 to 10 h. So the program can spread
  evenly across weeks, but only when asked for everything at once, and the dialog opens on one course.
- **A lower course gets what is left.** In C, Practical Python does not start until 9 Feb and then runs three a day.
  The priority is strict by design (RB-several-calendars), and the result is a course that waits five weeks.
- **Not uniform by weekday.** Even in H no course keeps a pattern: `111.. 111.1 1.111 .111.`. Nothing in the program
  prefers the same weekdays from one week to the next, so an even plan still reads as scattered.
- **Topics are torn, and more by an even spread than by a dense one.** The plan as it stands tears none of HF
  Agents' seven topics; H tears six, with holes of up to five days inside a topic. The program ties the parts of a
  topic only by order (`order_i_d`). The measurement of 6 Dec found one such tear (`docs/reschedule-research.md`
  §2.1); with several courses in one room it is the rule.
- **The result cannot explain itself.** All 85 moves of C and H carry the cause "pace". The report names the days off
  and the late counts, never why Thursday is empty or why a course waits.
- **A dense plan exists only as a side effect.** C and G are the densest answers the program gives, and they appear
  only because the date cannot be met. Nothing asks for dense on purpose, says what the dense plan buys, or chooses
  which limit gives way.

### 2.2 Causes, in one table

| What the owner said | Cause | Evidence |
|---|---|---|
| "not … stable" | A level stopped by its clock returns how far the solver got | C1 against C2 (m) |
| "events doesn't have uniform distribution" | Evenness is only two minimised peaks, below the rhythm; unmet dates fall back to earliest-first; unnamed courses are walls; no weekday pattern | G, B, C, H (m); C gap 1 |
| "connected events splitted by days" | The program knows order, not topics | H: 15 of 26 topics torn (m); `docs/reschedule-research.md` R8 |
| "no force mode … clear and dence" | Dense appears only when a date is missed, front-loaded by week and strict by priority | C, G (m); C gap 3 |
| "not clear" | One cause for every move; no reason for the shape | 85 of 85 "pace" (m) |

## 3. What users of rivals want

Ranked by how many independent sources carry it and how high the votes go. The numbers are as each page showed them.

| # | What they want | Strongest evidence | Where learning-curve stands |
|---|---|---|---|
| 1 | **Not to be moved without consent; a lock on what they placed** | Sunsama "Pin Tasks to prevent auto-rescheduling", 63 votes, five merged duplicates (A P1, A A7); Morgen's 355-vote thread: "it auto-rescheduled (bumped into the future!) tasks that I didn't want that happening to" | Nothing moves before Apply. There is no lock on one session; a session outside the study hours keeps its slot only while the hours are a guess (RB-guess-judges-none) |
| 2 | **A plan that repairs itself, on a press, with a look first** | The most repeated praise in A (L1, L2); asked for with 355 votes (Morgen), 258 (Sunsama), 172 (ClickUp). The praised form is a button and a preview (A L4; B L5, 9 likes: "I like to see the proposed Adaptations so I feel engaged") | Built: Reschedule, the preview on the calendar (PV), Apply |
| 3 | **To see what changed and why, and to accept part of it** | TrainerRoad: "AT recommended 11 changes but do I really need to accept all?" 23 likes, thread 71 (B A2); "we get no feedback" (B P4, threads of 101 and 79 likes); Motion: "You really have to learn to think like the app", helpful 2 of 2 (A P5) | The preview lists every move under its week with a cause. The cause is "pace" for all of them (§2), and a row cannot be dropped from the change (re-balance leaf, Open 8) |
| 4 | **To take it back** | "there is no way to undo that other than restoring … from a backup", 6 likes (B P6, B A13); Blueprint and Runna both state their re-lay "cannot be undone"; Coursera's reset lost finished work | Built: every change is one undo step, and the history keeps the roads not taken |
| 5 | **An even load, against a capacity per weekday, measured in time** | Anki's load balancer: "I didn't even realize I wanted this … not having big spikes", 10 likes, asked for four years (B L1, B A3); light weekdays loved and asked finer (B L3, B A7 to A9); "even amount of cards … the workload (measured in minutes) can still differ greatly" (B P9) | The rhythm spreads sessions by count; the load has two peaks only. Study windows per weekday exist; a share per weekday does not |
| 6 | **Spread or pack, as a choice** | ClickUp "saturate" against "even distribution", 15 votes (A A15); FlowSavvy's Balanced and Front-load, praised as a switch: "depending on how productive I'm feeling" (A L6) | Two aims, a rhythm or a date; neither is named by its shape |
| 7 | **A date that must be met, and a clear word when it cannot** | "this deadline MUST be met. And lose your mind if you aren't going to make it" (A A27); Anki's deadline thread, 36 likes, 3,043 views: "One of the most commonly requested scheduling-related features" (B A4); praise for being told early (A L3) | The deadline aim, the late count and the options exist. Limits give way only as separate what-ifs |
| 8 | **No wall of work after a re-lay** | The top pain of B: 12 sources on the wall (B P1), 6 on a re-lay that creates it (B P2); Blueprint's own advice: "You don't want to rebalance 100 tasks when you only have one week" | RB-no-crunch holds at a rhythm. A dense answer has no guard and no load shown per day beyond the preview's weeks |
| 9 | **Related work moved as one, and a say in splitting** | Sunsama time slots, 224 votes (A A3); splitting asked both ways, 14 votes against and 49 for (A A16, A A11); TrainerRoad block push, 339 thread likes (B P3) | Sittings are a last resort (RB-split-sittings). A topic is not a unit of the solver. Move by days exists |
| 10 | **A session under way left alone** | FlowSavvy: "it causes my Task to keep rescheduling while I am doing it" (A P9) | Built: RB-under-way-stays |

**Minority views that bound the ideas below.**

- Some people want to be re-planned all day and say so (A M1); most others resent it. The vendors that held back say
  why: "Motion felt too opinionated and proactive" (Sunsama, A H5); Reclaim 2.0 no longer turns tasks into events by
  itself (A M6).
- "Deadline mode" is not one thing: once before the date, a fixed daily amount, or a target (B M8). A simulation of
  one such mode still showed the load exploding near the date.
- The loud request can be rarely used: TrainerRoad counted about 200 uses of push week in three months (B M7).
- Do not make up a miss at all (B M2, B M9): the backlog is not a debt.

**How strong each of the owner's three gaps is in this evidence.**

| Gap | Verdict | Why |
|---|---|---|
| Uniform spread | **Supported**, the best of the three | Praised when it exists, asked for by name, shipped as a switch by one rival. Narrowed: it is about days and weekdays; no source asks for evenness across weeks, and an even result reached by moving many things is itself a cost |
| Connected sessions together | **Weak, and only as an option** | No user in what was read describes parts 1/3 to 3/3 of a topic. Indirect support: blocks moved whole, splitting contested. The place such a request would live, Reddit and the exam-prep forums, could not be read |
| Force mode | **Supported as must-fit with a warning; contradicted as a denser style** | Dense is the default people leave; predictable has the votes. A force mode that cannot say "this does not fit" is received worse than none |

## 4. How rivals' algorithms do it

The full tables are in §10. What matters for the three gaps:

**Even load.**

| Method | Who | What it does to the shape |
|---|---|---|
| Minimise the maximum | this program (`Pw`, `Pd`) | Cuts the one highest period and says nothing of the rest; never fills an empty one |
| Inverse-square weight per day | Anki, FSRS Helper (source read) | A greedy pull towards the emptier days, seeded by the item so the same question answers the same |
| Squared deviation from the mean | Timefold (source read) | Pulls peaks and valleys in; one number, so it trades a peak for several bumps |
| A band per period, soft below and above | OR-Tools, XHSTT, SkedPal budgets | The person's own words, "between 2 and 4 hours"; a minimum above zero is the only form that forbids an empty week |
| A switch, Balanced or Front-load | FlowSavvy | Balanced per day, and it gives way to front-loading near a deadline by itself |
| A share per weekday | Anki Easy Days, Blueprint | Even against a capacity the person sets |

Project-management levelling (Microsoft Project, Primavera, OmniPlan) is not evening: it only removes overloads.

**Related work.** Order is common (Motion blockers, FlowSavvy dependencies, SkedPal sequential sub-tasks). Closeness is
rare: UniTime's `Next Day`, `Back-To-Back Day` and `Max Workdays Range`, each usable as required or preferred; the
"isolated lecture" penalty of curriculum timetabling; fluid-calendar's `groupByProject`. Keeping apart is coded more
often: Anki and FSRS Helper disperse siblings, Reclaim has a cooldown between sessions of one task. The spacing
papers (Cepeda 2006, 2008; Kornell and Bjork 2008) measured repeated study of the same material, which here is the
reviews; none measured consecutive parts of new material, so they do not settle this.

**Force.** The names in use are **ASAP** (Motion, Akiflow), **Up Next** (Reclaim), **Front-load** and **Do ASAP**
(FlowSavvy), **Hard deadline** (Motion) and **Simple (Sequential): "Predictable slot-filling approach"** (Trevor).
The limits that may break are listed most plainly by SkedPal, four ticks: no buffer, extend the hours, ignore the
budgets, ignore the minimum block; and by Primavera, which over-allocates by a stated percent only after the float is
used. No source documents an order in which several limits give way together.

**Stability.** Rivals buy it with pins and with incremental re-runs, not with the objective: Microsoft Project's
priority 1000 and "Clear leveling values before leveling" switched off, Reclaim's lock and auto-lock, SkedPal's
fixed-time plans. One code base prices a move: Clock Panda charges a flat 30 for every block that changed. The
literature's measure is the count of changed assignments beyond those the input forces (Müller and Rudová 2004).

**The three pull against each other**, and the sources show it without resolving it: curriculum timetabling prices
spread and compactness as two terms of one objective; FlowSavvy's Balanced silently becomes Front-load; Timefold
warns that an unweighted fairness term "will dominate the score". Here, keeping a topic together and earliest-first
both make weeks lumpier, and an evenness aim ranked high undoes RB-no-crunch. Each has to be a level with a stated
rank.

## 5. Ideas

Ideas, not findings. Each names what it replaces, its evidence, its cost and the ruling it needs.

### N1. The same question gets the same answer

When a level stops at its limit, do not hand over how far the solver got. Two ways, not exclusive: bound a level by
work done instead of the clock, so a stopped level stops at the same place every time (HiGHS has node limits; to be
checked against its options before design); and when the answer is not proven, fall back to the placement a rule
makes (the targets, or `earliestDays` in queue order), which is the level's own start and is the same every time.
The dialog then says which it shows.

| | |
|---|---|
| **Replaces** | "Determinism ends at the time limit" (`docs/rebalancing.md`, What it does not do) |
| **Evidence** | C1 against C2 (§2); A P2, A P5: a plan that changes with no visible reason is read as random |
| **Cost** | S to M. The fallback can be worse than the half-solved answer; the report must say so |
| **Ruling** | 5 in §6 |

### N2. Even days inside a week, and a regular weekday

A level "even days": with each week's hours settled by the levels above, minimise the squared load of the course's
days in that week (`Σ L_d²`, made linear by tangent rows on the half-hour grid, C 1b). It turns `12... 122..` into
`1.1.1 11.11` without changing a week's hours or the finish. A second, lower level prefers the weekdays the course
already uses, so a course at three a week keeps Monday, Wednesday, Friday.

| | |
|---|---|
| **Replaces** | `Pd` as the only word on days; no weekday pattern at all |
| **Evidence** | G, C, H (§2); B L1 (10 likes), B L3, B A7 to A9; C notes: no source read uses a minimised maximum alone |
| **Cost** | M. A new level is up to 2 s more; it must rank below late and below the rhythm, or it undoes RB-no-crunch (C 1a) |
| **Ruling** | None for the first half: it only settles ties the program leaves open today. The weekday preference needs a rule in `docs/specs/rebalance.md` |

### N3. Two shapes to ask for: Even and Dense

The dialog asks for an outcome by its shape, beside the rhythm and the date. **Even** is today's deadline aim with N2
under it: the gentlest plan that is in time. **Dense** is new: every session on the first day it fits, in queue
order. For one course `earliestDays` already is that answer, proven earliest, with no solve; for several the queue
order decides who takes the early days. Dense is one sentence a person can check by eye, which is what "clear" asks
for. It answers with the date it buys against Even, and the load per day before Apply.

| | |
|---|---|
| **Replaces** | A dense plan that appears only when a date is missed (§2); a form that asks for `perDay` (re-balance leaf, Open 10) |
| **Evidence** | A A15 (15 votes), A L6; FlowSavvy's switch and Trevor's "Predictable slot-filling" (C §E); B gap 3: products that do this give an explicit choice between moving the end and keeping it |
| **Against** | A P4, A M2: dense is what people leave. B P1, B P2: the wall. So Dense is never the default, shows each day's hours before Apply (as SuperMemo's dialog shows items per day, B), and keeps the day limit and the budget unless N4 is ticked |
| **Cost** | M. A third target mode in the request, the protocol, the MCP tool and the dialog; `docs/rebalancing.md` states that a greedy pile "is exactly the result this feature must not give", so this is a ruling |
| **Ruling** | 1 in §6 |

### N4. The limits that may give way, in one stated order

Today four what-ifs are solved one at a time (RB-options): weeks over the budget, Saturday, the weekend, an hour more
a day. Make them ticks of one request, each a slack with its own level, in an order the person sees, so one solve
uses the mildest break that suffices (C 3c). Each break is a line in the report: "2 h over the budget in the week of
8 Feb".

| | |
|---|---|
| **Replaces** | Options that widen the room one way at a time and are never combined |
| **Evidence** | SkedPal's four ticks and Primavera's percent (C §E); A A28: "overtime" hours only for hard deadlines; A P6: Motion's hard deadline that broke its promise silently |
| **Cost** | M. The order is policy, and no rival documents one to copy |
| **Ruling** | 2 in §6 |

### N5. A topic kept together, as a switch

Three steps, each useful alone. First count: the report and the preview say "topics pulled apart: 6" (R8 of
`docs/reschedule-research.md`, now with a number to show). Then aim: with the switch on, a part after the first aims
at the next study day after the part before it, and the rhythm steps once per topic; this is the sittings rule
(RB-split-pace) with "same day" replaced by "next day" (C 2a), and needs no new rows. Then, if the count still
bothers, a level that counts torn topics against a span in study days (C 2b), in the shape of the `order` rows.

| | |
|---|---|
| **Replaces** | A solver that knows sessions, not topics: 15 of 26 topics torn in run H |
| **Evidence** | §2; the owner's ask of 22 Dec; indirect: A A3 (224 votes), B P3. No direct user quote (§3) |
| **Against** | It makes weeks lumpier, against N2 (C, Where the three meet). Rival code more often keeps related items apart (B M5), so the switch may later want its third position, "at least N days between" |
| **Cost** | S for the count, S to M for the aim, M for the level |
| **Ruling** | 4 in §6 |

### N6. A reason for each move, and for the shape

Replace one cause for every move with the cause that decided it: the date, a full week, a day off, room made for a
course above, kept beside its topic, moved to even the week. And say the shape in a sentence: "Thursday and Friday
are empty because the week's 12 h are used by Wednesday".

| | |
|---|---|
| **Replaces** | 85 of 85 moves read "pace" |
| **Evidence** | B P4 (threads of 101 and 79 likes); A P5; B L6: one plain account of the rule ended a seven-month argument |
| **Cost** | S to M: the levels already know which one bound each session; `binding.ts` does this for weeks |
| **Ruling** | None |

### N7. A lock on a session, and a change accepted in part

A session the person locks is fixed ground for every placer, and the preview lets a row be dropped from the change
before Apply, the rest worked out again around it.

| | |
|---|---|
| **Replaces** | All or nothing; "put there by hand" inferred from the hours |
| **Evidence** | A P1 and A A7 (63 votes, the top voted fix of the sweep); B A2 (23 likes, thread 71); C 3d: every rival buys stability with pins |
| **Cost** | M. A lock is a new `PlanChange` and a mark on every grid; a lock can make the rest late, so the report names it as the cause |
| **Ruling** | 3 in §6 covers what a lock yields to |

### Not proposed

- **A rhythm counted in hours** (C 1d). Every open session of the three courses is one hour, so today it changes
  nothing (m).
- **Evenness across all weeks as a high aim** (C 1a). No user evidence asks for it, run H shows the program already
  reaches it when every course is named, and ranked high it undoes RB-no-crunch.
- **Re-planning by itself in the background.** The praised form is a press and a look (A L4); the vendors that ran
  ahead of the person retreated (A M6).

## 6. Rulings the ideas need

1. **What Dense means.** The earliest finish the limits allow, or a date met whatever it takes? The evidence says
   these are different asks (B M8). Recommended: Dense is the earliest finish inside the limits; meeting a date by
   breaking limits is N4, ticked on purpose.
2. **Which limits may give way, and in what order.** Recommended, mildest first: an hour more a day, Saturday, the
   week's budget, Sunday. Never the day limit set in Settings, and never a day off.
3. **Several courses in a Dense plan: strict queue order, or a share each?** Strict order starves the last course for
   weeks (run C). Recommended: strict order stays for the date aim, where it is the point; Dense and Even give each
   course room in proportion to its hours left, unless the person ticks "in queue order".
4. **Where the topic ranks.** Above an even week, or below it? Recommended: off by default, counted always; when on,
   below late and above the even days, since the person asked for it by ticking.
5. **An unproven answer.** Show the rule-made plan that is the same every time, or wait longer for a better one?
   Recommended: the rule-made plan at once, with "a better one may exist" and a button to look longer.

## 7. Order

1. **N1 and N6.** Stability and reasons come first: every later idea adds a level, and a level that cannot be
   repeated or explained makes the complaint worse. Neither needs a ruling on the plan's shape.
2. **N2, even days.** The cheapest answer to "not uniform", and it changes no finish.
3. **N5, the count only.** It makes the torn topics visible before any aim is argued.
4. **N3 and N4.** The two shapes and the limits, after rulings 1 to 3.
5. **N5, the aim.** After ruling 4.
6. **N7.** The lock and the partial accept, the largest and the best supported by votes; it touches every grid.

The sweeps below are the evidence as gathered, unedited except for their heading levels.

## 8. Sweep A: Auto-scheduling calendars and task planners: what their users say about automatic scheduling

Research date 2026-12-22. Evidence only; no design proposals. Three gaps of the planner's re-balance are tested at the end: (1) sessions not spread evenly, (2) connected sessions split apart, (3) no "force" mode that packs denser and more predictably.

### Where it was read

**Read first-hand**

- **Apple's public customer-review feed**, US store (most helpful + most recent, up to 500 each) and eight more stores (gb, ca, au, de, in, nl, ie, sg; most recent) for Motion, FlowSavvy, SkedPal, Sunsama, Akiflow, Morgen, Amazing Marvin, Sorted³, Lifestack; US only for Structured, TickTick, Todoist, Tiimo, Amie, TimeFinder, Day Flow, Ellie. About 7,500 reviews downloaded and filtered by keyword (reschedul-, reshuffl-, rearrang-, auto-schedul-, spread, evenly, split, chunk, cram, deadline, algorithm), then read.
- **Vendor feedback boards with vote counts:** Sunsama roadmap (Canny), Morgen feedback (Featurebase), ClickUp feedback (Canny), ByDesign (Featurebase).
- **Hacker News** through the Algolia API: nine threads walked in full, plus comment search for ten product names.
- **Trustpilot** pages for Motion and Reclaim; **Product Hunt** review pages for FlowSavvy and Motion.
- **Vendor help centres** for the "how it decides" section: Motion, Reclaim, FlowSavvy, SkedPal, Sunsama, Morgen, Amazing Marvin, Clockwise.

**Did not load, or held nothing**

| Source | What happened |
|---|---|
| Reddit (every route: www, old., .json, search restricted to the domain) | Refused to the fetch tool and to the search tool. **There is no Reddit evidence in this file.** r/MotionApp, r/reclaimai, r/skedpal, r/FlowSavvy, r/ADHD, r/todoist were not read. |
| G2 (Motion), Capterra (Motion), MacRumors forum (Todoist Smart Schedule thread) | HTTP 403 |
| Chrome Web Store (Clockwise) | Redirects to a consent page; not followed |
| Google Workspace Marketplace (Reclaim) | Rating only (4★, 244 ratings); review text not served |
| FlowSavvy's own board (flowsavvy.featurebase.app) | "Sign in to see the roadmap" |
| Akiflow's auto-schedule request (product.akiflow.com/p/tasks-auto-schedule) | "This post is private"; the public part of the board has no post on auto-scheduling |
| Motion, Reclaim, SkedPal | No public feedback board with votes was found |
| Product Hunt (Reclaim), AlternativeTo (Motion) | Loaded, zero reviews |
| GitHub issues | Searched by 👍; no open-source planner has an auto-scheduling issue with more than 1 👍. Super Productivity's closest are #3511 "Schedule View should allow you to... actually schedule" (4 👍, 2024-09) and #11591 "Auto time blocking" (0 👍, 2026-11). Nothing usable. |
| Google Play, Trevor AI, BeforeSunset AI (2 App Store ratings), TickTick board | Not read or nothing to read |

**Limits**

- Quotes are verbatim, typos kept, cut only at the ends. No usernames.
- Board and Trustpilot pages were read through a fetch tool that returns quotes of at most about 120 characters; those quotes are short for that reason, not by choice.
- App Store reviews carry stars and a "helpful" count (shown as `helpful n/m`: n found it helpful out of m who voted). Most have 0/0; the feed is the only number Apple gives.
- Sample bias: the US feed mixes "most helpful" and "most recent"; the other stores are most recent only. Motion's low-star share in the sample (602 of 1,130) is mostly billing, price and the mobile app, not the scheduler.
- Hacker News barely discusses this subject; it is thin here on purpose.
- Todoist's Smart Schedule: no official statement on its removal was found and the one user thread is on Reddit. Nothing is claimed about it.

#### Source keys

| Key | Source |
|---|---|
| AS-Motion | https://apps.apple.com/us/app/id1580440623?see-all=reviews (4.1★, 1,866 ratings; 1,130 reviews read across stores) |
| AS-FlowSavvy | https://apps.apple.com/us/app/id1620112581?see-all=reviews (4.8★, 446; 166 read) |
| AS-SkedPal | https://apps.apple.com/us/app/id1056883314?see-all=reviews (4.1★, 46; 31 read) |
| AS-Sorted | https://apps.apple.com/us/app/id1306893526?see-all=reviews (Sorted³, 4.7★, 4,065; 1,179 read) |
| AS-Akiflow | https://apps.apple.com/us/app/id1621279084?see-all=reviews (4.3★, 218; 117 read) |
| AS-Sunsama | https://apps.apple.com/us/app/id1475755747?see-all=reviews (4.5★, 538; 134 read) |
| AS-Tiimo | https://apps.apple.com/us/app/id1480220328?see-all=reviews (4.6★, 22,950; 871 read) |
| AS-TickTick | https://apps.apple.com/us/app/id626144601?see-all=reviews (4.9★, 47,643; 856 read) |
| SS-`slug` | https://roadmap.sunsama.com/improvements/p/`slug` (mobile board: /mobile-apps/p/`slug`) |
| MG-`slug` | https://feedback.morgen.so/p/`slug` |
| CU-`slug` | https://feedback.clickup.com/feature-requests/p/`slug` |
| BD | https://bydesign.featurebase.app/p/allow-tasks-to-be-chunked-and-span-several-days |
| HN-n | https://news.ycombinator.com/item?id=n |
| TP-Motion | https://www.trustpilot.com/review/usemotion.com (3.6, 583 reviews; 50% five-star, 28% one-star; 9 of the 20 on the first page are about billing) |
| TP-Reclaim | https://www.trustpilot.com/review/reclaim.ai (2.0, 25 reviews; 72% one-star) |
| PH-FlowSavvy | https://www.producthunt.com/products/flowsavvy/reviews (4.7, 9 reviews) |
| PH-Motion | https://www.producthunt.com/products/motion/reviews (2.9, 7 reviews) |

The App Store feed is `https://itunes.apple.com/<cc>/rss/customerreviews/page=<n>/id=<id>/sortby=mostHelpful/json`; a store other than `us` is named in the row.

### Pains

Ranked by how many separate sources carry the pain and how many votes stand behind it.

| # | Pain | How often, how strongly | Quotes |
|---|---|---|---|
| P1 | **The scheduler moves things the person had placed, and there is no lock.** | The clearest voted item in the sweep: Sunsama "Pin Tasks to prevent auto-rescheduling" **63 votes** (five merged duplicates, 2022–2025). Also Morgen's main AI Planner thread (355 votes), three Motion reviews, Sorted³ once, Reclaim on Trustpilot once. About 11 sources. | Sunsama, 63 votes, 2023-01: "we need the ability to lock start/end time in calendar, so that the automation won't move them around" (SS-pin-tasks-to-prevent-auto-rescheduling) · Sunsama, same post, 2024-05, 1 like: "I don't really use the auto-scheduler currently because I have tasks that need to be" [pinned] · Morgen, 355-vote thread, 2024-10: "it auto-rescheduled (bumped into the future!) tasks that I didn't want that happening to." (MG-ai-planner-auto-schedule-tasks) · Motion, 2★, 2023-08, au, helpful 1/1: "the AI just puts it into any other time slot it thinks works (instead of just leaving it where I put it). This is extremely frustrating especially when it moves it days later" (AS-Motion) |
| P2 | **A small change reshuffles the whole day or week.** The person wanted "push everything 30 minutes" and got a new plan. | Motion 3 reviews, Sunsama 3 board posts (52, 2 and 1 votes). About 7 sources. No single high-vote item; the feeling is strong where it appears. | Motion, 1★, 2024-08, helpful 1/1: "it doesn’t understand how to just push everything 30 mins, it rearranged EVERYTHING and turns an organized day that was pushed 30 mins cause a call ran long, I to chaos!" (AS-Motion) · Sunsama, 52-vote post, 2022-12: "Rescheduling shouldn't be active during planning" (SS-completing-a-task-should-free-up-calendar-space) · Sunsama, 2025-01, 1 vote: "It just avoids it completely. That doesn't really make sense to me." (SS-auto-reschedule-delays-the-start) · Motion help, on tasks that "keep moving": the advice is to "lock the task manually" (H1) |
| P3 | **Splitting goes wrong: short tasks chopped into crumbs, long ones left as one slab, no say in chunk size.** | Sunsama "Task projection splitting" **14 votes** with three merged requests (2025–2026) and a 3-like comment; FlowSavvy asked twice for a maximum chunk; Motion, SkedPal and Sunsama reviews. About 9 sources. | Sunsama, 2026-04, 3 likes: "It's exhausting and stressful and destroys productivity." · Sunsama, 2026-01, 2 likes: "I'm seeing 10 and 15 min tasks projected to be split into 5 min increments when that is not possible" · Sunsama, 2026-05: "I was baffled when it decided to split a 20-minute task into two 10-minute chunks" (all SS-task-projection-splitting) · SkedPal, 2★, 2024-09, gb: "created task Gym 2h Today. When I clicked on ‘Update Calendar’ the app put in two separate time blocks for the task, one time block for 1h and the other for 15mins… for tomorrow." (AS-SkedPal) |
| P4 | **Everything is packed back to back, as early as possible; no breathing room, and the day looks impossible.** | Motion 3 reviews, Sunsama "Schedule breaks inbetween tasks" **19 votes**, FlowSavvy has a help article answering exactly this complaint (H4), a FlowSavvy review asking for unplanned breaks. About 7 sources. | Motion, 1★, 2025-06: "You need at least 10 minute gaps or breaks in between your tasks and the “AI “ doesn’t consider that. The agent isn’t smart and it’s more of an algorithm of “is there an empty time slot? If so choose the highest deadline and priority to fill it in”." (AS-Motion) · Motion, 4★, 2023-09, helpful 1/1: "AI scheduling is far too rigid and productivity-centric." (AS-Motion) · Trustpilot, Motion, 1★, 2026-06: "the AI calendar booking is overwhelming. It doesn't have good prioritisation" (TP-Motion) · FlowSavvy help article title: "Why are tasks scheduled right after each other instead of spread out throughout the day" (H4) |
| P5 | **The placement looks random; the person cannot tell why a session landed there.** | Motion 6 reviews (two with helpful votes), Sorted³ 2, Sunsama 1. About 9 sources. | Motion, 2★, 2024-06, helpful 2/2: "You really have to learn to think like the app and understand how it prioritizes to make it work with a schedule like mine." · Motion, 3★, 2024-02, nl: "the AI seemed to chose time very randomly despite my choices. And once the task was scheduled by AI in a certain day, then it was very hard to move to other days." · Motion, 2★, 2025-04: "it scheduled me for Sunday at 7 am. Had to do all the scheduling myself because it just randomly throws stuff wherever." (all AS-Motion) · Sorted³, 1★, 2024-12, helpful 3/3: "autoschedule seems to leave a huge gap open in the middle of the day and put a bunch of things at the evening." (AS-Sorted) |
| P6 | **Deadlines and priority are not honoured when the plan is full: work slides past the due date, or stops being scheduled at all.** | Motion 5 reviews (helpful up to 2/2), Morgen "Allow AI Planner to Schedule Tasks After Due Date" 9 votes and 13 comments, Morgen priority thread 121 votes. About 9 sources. | Motion, 1★, 2025-01, helpful 2/2: "I created a task with a “hard deadline” and manually selected the date but the app changed that deadline (to about a month later!) without notifying me" · Motion, 1★, 2023-09: "Motion continuously scheduled the tasks to be worked on AFTER the due date (even when selecting “hard deadline”)." · Motion, 2★, 2024-06, helpful 2/2: "My days frequently fill up, and tasks get pushed to future dates—regardless of priority or deadline." (all AS-Motion) · Morgen, 2025-02: "it just stops scheduling anything after the due date." (MG-allow-ai-planner-to-schedule-tasks-after-due-date) |
| P7 | **The plan is changed without asking; people want a suggestion first.** | Sunsama Autoplan post (3 votes, 2026-11), FlowSavvy review, Morgen thread (355 votes), Reclaim on Trustpilot twice. About 6 sources. Morgen and Reclaim 2.0 both moved to a preview step (H2, H6). | Sunsama, 2026-11, 3 votes: "tasks that do not fit into the day are automatically moved to other days by default" … "Having to track them down and call them back causes unnecessary friction." (SS-autoplan-suggest-task-moves-instead-of-automatically-moving-them) · FlowSavvy, 5★, 2025-06: "please show me a prompt before rescheduling a task that I’ve already failed to complete. If I didn’t complete it, don’t schedule it for later, I can do that myself" (AS-FlowSavvy) · Trustpilot, Reclaim, 1★, 2026-08: "Added hundreds of focus time and lunches to my gcal (with no warning)" (TP-Reclaim) |
| P8 | **"It says it cannot fit, but I can see that it would."** The solver gives up where a person sees room. | Motion 2, FlowSavvy 1, Morgen 1 (in the 121-vote thread). 4 sources. | FlowSavvy, 5★, 2024-12: "It will say a task can’t be completed, but I can see if things were rearranged it should work." (AS-FlowSavvy) · Motion, 1★, 2024-08, helpful 1/1: "even though there’s now a blank time block in my schedule, says I’m not going to get the task done - just let me put it in the available time block!!!" (AS-Motion) · Motion, 2★, 2023-03, gb, helpful 1/1: "It was determined to add my 'asap' tasks to the next day, even though i changed the day to today, multiple times" (AS-Motion) |
| P9 | **The work being done right now gets rescheduled under the person.** | FlowSavvy 1 review; Motion 1 review; FlowSavvy has a "Lock started time blocks" setting and Reclaim an auto-lock (H2, H4). 4 sources. | FlowSavvy, 5★, 2024-12, de: "the feature to “start” a task is not there and it causes my Task to keep rescheduling while I am doing it." (AS-FlowSavvy) · Motion, 3★, 2025-01, helpful 2/2: "I’m working on a particular task and I can’t even tell the app that I’m actually working on it" (AS-Motion) |
| P10 | **Set-up cost: the scheduler only behaves after weeks of learning its rules.** | Motion 4, SkedPal 2. 6 sources. | SkedPal, 3★, 2024-03: "not very intuitive, steep learning curve (I gave up several hours in and after 10+ videos)" (AS-SkedPal) · Motion, 5★, 2024-09, ca: "it takes months of experimenting to set it up in an optimal way" (AS-Motion) |

### Loved

| # | Praise | How often, how strongly | Quotes |
|---|---|---|---|
| L1 | **When life breaks the plan, the plan repairs itself.** By a wide margin the most repeated praise. | In the samples, reviews that mention rescheduling or auto-scheduling: Motion 78, of which 51 at 4–5★; FlowSavvy 35, of which 33 at 4–5★; Sorted³ 102, of which 89 at 4–5★. Sunsama's request for it has **258 votes**, Morgen's **355 votes**. | Motion, 5★, 2024-09, helpful 5/7: "when 11:00 hits and I haven’t checked them off, the rest of my day reschedules to make sure I get those 2 important things in somewhere…maybe a few low priority things will shift to tomorrow" (AS-Motion) · FlowSavvy, 5★, 2025-11: "The auto rescheduling feature is the shining crown." (AS-FlowSavvy) · HN, 2023-04, 1 reply: "I just make the task longer and it reshuffles all my other tasks to make room." (HN-35471670, on SkedPal) · Sunsama, 2022-09, 6 likes: "being able to set a due date and a priority and have it find the best time for that task would be a game changer." (SS-automatically-schedule-tasks-to-calendar) |
| L2 | **It takes away the re-planning, which is the part people cannot face.** Often said by people with ADHD. | Motion about 10 reviews, FlowSavvy about 8. | FlowSavvy, 5★, 2024-11, au: "as soon as I miss a deadline I might as well give up because the schedule no longer matches reality. Re-evaluating and rescheduling tasks is quite demanding on executive function." … "Being ahead or behind of schedule is no longer a bad thing since I can just click the magic button." (AS-FlowSavvy) · Motion, 5★, 2023-10: "Taking the decision making out of my hands, not having to rearrange when interruptions mess up my day has changed everything." (AS-Motion) · Motion, 5★, 2023-09, helpful 2/2: "I found myself dreading reorganizing my tasks as I was sometimes too optimistic in my deadlines. Now I don’t dread opening Motion as it automatically makes adjustments." (AS-Motion) |
| L3 | **It shows early that the load does not fit.** | Motion 4, Sorted³ 6, FlowSavvy 2. | Motion, 5★, 2024-09, ca: "you can see if you’ve overcommitted yourself. At first motion would tell me that 10+ tasks were overdue. This forced me to prioritize certain things" (AS-Motion) · Motion, 3★, 2023-07, gb, helpful 1/1: "effortlessly rescheduling tasks and identifying when you’ve reached the point where you’re out of capacity." (AS-Motion) · Sorted³, 5★, 2019-01, helpful 9/11: "the auto-schedule feature, which helps me be REALISTIC about what I can actually accomplish in a day and forces me to prioritize." (AS-Sorted) · Motion, 5★, 2024-02: "warns me if I’m going to miss a deadline" (AS-Motion) |
| L4 | **A button the person presses, not a process that runs on its own.** Praise for the one-press "recalculate" and for a plan that waits. | FlowSavvy 4 reviews, Sorted³ 3, Product Hunt 1. | FlowSavvy, 5★, 2024-07, helpful 1/1: "There’s a big “recalculate” button that can account for rescheduling things you have missed. If that isn’t going to be possible for whatever reason you’ll get an alert and have multiple options to account for it." (AS-FlowSavvy) · Sorted³, 5★, 2023-10: "I found that full-on AI scheduling is clumsy and cluttering while fully manual scheduling is tedious, so this app found a beautiful middle ground regarding automation." (AS-Sorted) · Product Hunt, FlowSavvy, 1 helpful: "it recalculates everything almost instantly." (PH-FlowSavvy) |
| L5 | **Large work cut into sessions for me.** | Motion 5 (one helpful 3/3), FlowSavvy 2. | Motion, 5★, 2025-01, gb: "motion allowed me to split these up into chunks and tackle each part of this projects bit by bit" · Motion, 4★, 2024-09, gb: "completely eliminated the need to figure when and how to split my tasks." (both AS-Motion) · FlowSavvy, 5★, 2024-03, gb: "splits massive tasks into manageable sections that reduce anxiety." (AS-FlowSavvy) |
| L6 | **A choice between front-loading and spreading.** Rare, but said in so many words. | FlowSavvy 1 review; the setting itself is in FlowSavvy's own text (H4). | FlowSavvy, 5★, 2022-08: "I can switch between front-loading my task scheduling and spreading it out, depending on how productive I’m feeling." (AS-FlowSavvy) |
| L7 | **Getting things done early instead of at the deadline.** Praise for packing forward. | Motion 3. | Motion, 5★, 2024-10, ca: "I am meeting deadlines for things I need to finish without cramming in evenings and weekends. Motion helps me ensure I get things done early." · Motion, 5★, 2024-09, helpful 5/7: "motion will fit it into a convenient spot so I’m not scrambling at the last minute" (both AS-Motion) |
| L8 | **Fine-grained settings, once learnt, earn trust.** | SkedPal 3 reviews. | SkedPal, 5★, 2019-06, nl: "the only auto scheduling tool that works in practice for me, thanks to its fine grained settings" · SkedPal, 5★, 2022-11, au: "I can fully trust SP to plan my day for me and I know I won’t miss a deadline" · SkedPal, 5★, 2019-05: "gives me a greater say in how to prioritize when everything doesn’t fit in my schedule." (all AS-SkedPal) |

### Asks

Vote counts as shown on the page on 2026-12-22. "n/a" = an App Store review, which has no votes.

| # | Ask | Product | Votes | Status | Date | Source |
|---|---|---|---|---|---|---|
| A1 | Auto-schedule tasks by priority, deadline, duration and free time | Morgen | **355** (27 comments) | Completed 2024-11 | 2023-06 | MG-ai-planner-auto-schedule-tasks |
| A2 | Automatically schedule tasks to the calendar | Sunsama | **258** (26+ comments) | Complete | 2020-11 | SS-automatically-schedule-tasks-to-calendar |
| A3 | Time slots: one block that holds several related tasks, moved as one ("Time Slots to group related tasks" merged in) | Sunsama | **224** | open | 2020-03 | SS-time-slots-visualized-blocks-of-time-to-schedule-timebox-multiple-tasks-into |
| A4 | Automated scheduling ("Like skedpal & focuster") | ClickUp | **172** | not shown | 2019-06 | CU-automated-scheduling |
| A5 | Re-plan on its own when priority or due date changes; schedule higher priority first | Morgen | **121** (10 comments) | In Review | 2024-10 | MG-ai-planner-proactive-support-prioritydue-dates-changes-motion-like |
| A6 | Schedule recurring tasks to the calendar once and keep their slots | Sunsama | **68** | open | not read | SS-automatically-timebox-schedule-all-recurring-tasks-to-the-calendar |
| A7 | **Pin / lock a task so auto-rescheduling works around it** | Sunsama | **63** | open | 2022-12 | SS-pin-tasks-to-prevent-auto-rescheduling |
| A8 | A start date ("defer until") the planner may not schedule before | Morgen | **59** (29 comments) | Completed | 2025-02 | MG-planner-start-date |
| A9 | Free the calendar when a task ends early (shipped as auto-reschedule; then asked to be optional) | Sunsama | **52** | Complete | 2022-01 | SS-completing-a-task-should-free-up-calendar-space |
| A10 | Auto-reschedule on the mobile app | Sunsama | **51** | open | not read | /mobile-apps/p/auto-reschedule-on-mobile-app |
| A11 | Schedule sub-tasks as their own blocks over several days, not one slab | Sunsama | **49** | open | 2023-10 | SS-timeboxschedule-subtasks-to-calendar |
| A12 | Auto-schedule every task in today's list in one go | Sunsama | **23** | open | not read | SS-auto-schedule-all-tasks-in-todays-task-list |
| A13 | Breaks between tasks | Sunsama | **19** | open | not read | SS-schedule-breaks-inbetween-tasks |
| A14 | Unschedule overdue tasks / roll them to today | ClickUp | **16** (8 comments) | Completed | 2018-08 | CU-unschedule-overdue-tasks |
| A15 | **Workload distribution modes: "saturate" a day up to capacity, or "even distribution"** | ClickUp | **15** | not shown | 2025-09 | CU-options-to-automatically-distribute-workload |
| A16 | **Control over splitting: keep as one block, per-task "do not chunk", do not split small tasks, or split on purpose** | Sunsama | **14** (3 merged) | open | 2025-07 | SS-task-projection-splitting |
| A17 | Re-plan a task already scheduled further out when an earlier gap opens | Morgen | **14** | In Review | 2025-07 | MG-ai-planner-reschedule-future-tasks |
| A18 | Keep scheduling a task after its due date instead of dropping it | Morgen | **9** (13 comments) | Completed 2025-03 | 2025-02 | MG-allow-ai-planner-to-schedule-tasks-after-due-date |
| A19 | Smarter AI time-blocking; in comments, a cap per period: "the task would get spread out over 5 weeks at 3hrs per week" (2025-12) | ClickUp | **5** (6 comments) | not shown | 2025-06 | CU-enhance-ai-time-blocking-with-smarter-scheduling-features |
| A20 | Suggest moves to other days instead of making them | Sunsama | **3** | open | 2026-11 | SS-autoplan-suggest-task-moves-instead-of-automatically-moving-them |
| A21 | Shift several time boxes together, forward or back | Sunsama | **2** | open | 2025-01 | SS-manual-auto-reschedule-for-tasks-timeboxes |
| A22 | Planner makes room when a task is dropped in (reschedules, not only suggests) | Morgen | **2** | In Review | 2025-08 | MG-ai-planner-drag-reorganize |
| A23 | Bundle small related tasks into one work block | Sunsama | **1** | open | 2026-12 | SS-autoplan-automatically-bundle-small-tasks-into-work-blocks-with-subtasks |
| A24 | Chunk a task over several days with min and max session length | ByDesign | **1** (2 comments) | already in auto-schedule, per the team | Jul (year not shown) | BD |
| A25 | **A maximum chunk length**, so an 8 h task is not "6h an einem Tag und 2h am nächsten" | FlowSavvy | n/a (two reviews: de 2025-01, ca 2026-05) | — | — | AS-FlowSavvy |
| A26 | **Choose how chunks are spread between now and the deadline**, and order them by dependency | Motion | n/a (4★, 2023-09, helpful 1/1) | — | — | AS-Motion |
| A27 | **A hard deadline that must be met**: "this deadline MUST be met. And lose your mind if you aren’t going to make it." | FlowSavvy | n/a (5★, 2025-07, ca) | — | — | AS-FlowSavvy |
| A28 | "Overtime" hours used only when hard-deadline tasks are overdue | Motion | n/a (5★, 2024-10) | — | — | AS-Motion |
| A29 | Undo for auto-schedule | Sorted³ | n/a (5★, 2022-04: "Needs option to undo auto schedule option.") | — | — | AS-Sorted |
| A30 | Pack tighter: "making more of an effort to squeeze things into available time slots, rather than focusing on keeping the order of the tasks" | Sorted³ | n/a (5★, 2023-08) | — | — | AS-Sorted |
| A31 | Dependencies for recurring tasks; "No dependent tasks(!!!)" | FlowSavvy; Motion | n/a (5★ 2024-12; 1★ 2024-12, helpful 1/1) | — | — | AS-FlowSavvy, AS-Motion |
| A32 | Split big tasks over several days automatically | Akiflow | n/a (5★, 2026-01, helpful 1/1) | — | — | AS-Akiflow |
| A33 | Order rules by type: "1 physical task after 2 mental tasks" | Motion | n/a (3★, 2024-06, sg) | — | — | AS-Motion |

### How each product decides

From each vendor's own help centre or site, one or two lines each.

| # | Product | Rule, in the vendor's words | Source |
|---|---|---|---|
| H1 | **Motion** | Order: "Prioritizes deadlines and high-priority tasks first"; priority levels are ASAP, High, Medium, Low. A start date is a floor: "Tasks will not be scheduled before this point, even if time is available." Long tasks are split "if needed", with a minimum chunk per session. No spread setting is documented. When it does not fit: "Motion flags the task with a warning" and it "remains unscheduled until you adjust its parameters" (state "Could not fit"). Re-plans by itself when "higher-priority work or new events appear". The only stated defence against moving: "lock the task manually if the time is critical". A user's walk-through of the same rule: HN-39032816 (2024-01). | https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/how-auto-scheduling-works-behind-the-scenes.md · https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/what-auto-scheduling-considers.md · https://www.usemotion.com/help/project-management/task/reference-tasks/troubleshooting-why-tasks-arent-scheduling-as-expected.md |
| H2 | **Reclaim** (1.0, "legacy" per the page) | "Higher-priority Tasks get scheduled sooner than lower-priority ones." Each task has min and max block length, and "Reclaim will use the max duration to 'space out' your Tasks" so blocks are not back to back. A setting picks what drives placement: due date and work remaining (default), due date mostly, or priority mostly. **Auto-lock** freezes tasks at the start of each day or week to cut late moves. "Up Next" overrides priority. **Reclaim 2.0:** "Tasks don’t automatically become individual calendar events."; work blocks are asked for and "Reclaim will propose the calendar changes in Preview Mode first"; tasks are flagged "At Risk". | https://help.reclaim.ai/en/articles/5108936 · https://help.reclaim.ai/en/articles/10491907-customize-your-scheduling-settings-for-reclaim-events · https://help.reclaim.ai/en/articles/16558552-reclaim-2-0-tasks-overview |
| H3 | **SkedPal** | Priority "defines which tasks should get scheduled first". The plan window schedules, not the deadline: "SkedPal does not use this property to schedule your task; it always uses the plan." Tasks are splittable with a **minimum block length**; spreading is done with **time budgets**: "Zone budgets and task-level budgets set a maximum limit for the hours scheduled per day or per week." When a plan does not fit, switches let it ignore the minimum block, ignore budgets, stretch the time map, or auto-defer; with auto-defer off, "SkedPal will make a suggestion for a new date". Sequential projects can schedule every task or only the next one. | https://docs.skedpal.com/understanding-task-properties · https://docs.skedpal.com/advanced-options |
| H4 | **FlowSavvy** | A two-way setting: "Front-load (schedules everything ASAP)" or "Balanced (Intelligently spreads out your workload to avoid overly busy or light days)". Balance is across days only; within a day it "schedules tasks as early as possible" because "most people prefer to have tasks grouped together". Order: "Tasks are prioritized by priority, then by due date." (free plan: due date only); a fixed sequence needs task dependencies. When it does not fit: scheduled past the deadline and flagged, or "ignored" (repeating tasks by default). Re-plans on changes, not on the clock: "It does not recalculate based on the amount of time has passed."; with auto-recalculate off it "_only_ reschedules when you click the "Recalculate" button." A "Lock started time blocks" setting exists. | https://flowsavvy.app/flowsavvy-vs-reclaim · https://help.flowsavvy.app/en/articles/7953858-why-are-tasks-scheduled-right-after-each-other-instead-of-spread-out-throughout-the-day · https://help.flowsavvy.app/en/articles/8932012-how-to-prioritize-auto-scheduled-tasks · https://help.flowsavvy.app/en/articles/9381298-ignored-tasks-and-tasks-missing-their-deadlines · https://help.flowsavvy.app/en/articles/19075145-when-does-flowsavvy-recalculate-the-schedule |
| H5 | **Sunsama** | One press places one task in the first free time that day, inside working hours. "Tasks of 1 hour or less are split only if they have to be."; longer ones fill gaps in at most three blocks; Shift keeps one block. A full day opens an "Overcommitted?" window: schedule anyway, another day, defer, cancel. Auto-reschedule moves only the person's own sessions on a conflict or an early finish; "Meetings and other calendar events are never moved."; both triggers can be switched off, and Shift skips it once. The team's stated stance (2023-01, on the 258-vote post): "Motion felt too opinionated and proactive when it came to scheduling things" and "We likely won't add a 'automatically schedule all tasks to calendar' button with this in mind." | https://help.sunsama.com/docs/usage-guides/timeboxing/timeboxing-auto-scheduling · SS-automatically-schedule-tasks-to-calendar |
| H6 | **Morgen** | The AI Planner proposes, the person approves: "you are invited to review and adjust it while in preview mode before choosing to approve and save it." Tasks go into Frames (time templates per kind of work), ranked by "available capacity, importance levels and upcoming due dates". Splitting is a preference and a slider in the preview. Horizon: "At most, the Planner can propose plans for the next 8 days."; the advice is "1-2 days at a time". | https://www.morgen.so/guides/plan-your-day-using-the-ai-planner |
| H7 | **Amazing Marvin** | No placement solver. The "Auto-schedule due tasks" strategy only pulls due work into today: "tasks and projects that are due soon or overdue are automatically scheduled for today"; "Tasks you scheduled for another day yourself stay where you put them." | https://help.amazingmarvin.com/en/articles/1950195-auto-schedule-due-tasks |
| H8 | **Clockwise** | Moved only meetings marked flexible, in one daily run, and not close to the meeting (the vendor's pages say "up to 4pm the day before" and, elsewhere, not within 20 hours; read from search snippets of support.getclockwise.com, not first-hand). The vendor's page now says the product stops being available on 2026-03-27 and "Flexible Meetings will stop moving". | https://getclockwise.com/blog/more-control-of-meeting-moves |
| H9 | **Sorted³** | No help page read. From reviews: one "auto schedule" press per day, a chosen start time and a buffer between tasks ("add a 5 minute buffer between tasks", 5★, 2021-12, helpful 4/4); it keeps the order of the tasks as selected (A30). | AS-Sorted |

### Minority views

| # | View | Evidence |
|---|---|---|
| M1 | **Being rescheduled all day is the point.** Some people want the plan rebuilt constantly and say so. | Motion, 5★, 2026-01: "the fact that the calendar is perpetually redone based on what you have scheduled, the time you have available and what is the new priority is absolutely a game changer." · Motion, 5★, 2025-07: "it automatically reshuffles everything to keep me on track. I think my brain has just experienced major calm!" (AS-Motion) |
| M2 | **Packing as much in as possible felt good, then stopped being believable.** The same person, three months apart. | Motion, 1★, 2025-06: "it made me feel like I could stay organized and be as efficient as possible by squeezing as much in as I could get done. About three months in, I realized it’s absolutely unrealistic" (AS-Motion) |
| M3 | **Grouped and back to back is what most people prefer**, says one vendor, against the complaints in P4. | FlowSavvy help: "most people prefer to have tasks grouped together" (H4). No count is given. |
| M4 | **No AI scheduler at all, please.** | TickTick, 5★, 2025-10: "I also like it's not trying to push some ai bot that's gonna schedule everything for me." (AS-TickTick). Against it, same app, 5★, 2025-06, helpful 1/1: "I really wish this app had an AI scheduler" |
| M5 | **A plan made by "someone else" is easier to obey.** | HN, 2020-07: "My brain perceives this as reactive work (i.e. I didn't schedule it, someone else did) - and as a result I'm more likely to make the time" (HN-23765300, on Reclaim) |
| M6 | **The vendors that held back.** Sunsama declined a schedule-everything button (H5); Akiflow's team: "Motion puts a lot of focus on ai powered scheduling while we are more focused on making sure the users can plan their time "intentionally"." (HN-33457139, 2022-11); Reclaim 2.0 no longer turns tasks into events by itself (H2), which a FlowSavvy reviewer reads as a retreat: "Reclaim.ai Backed Away from Auto Scheduling, FlowSavvy Delivers" (5★, 2026-12, AS-FlowSavvy). |
| M7 | **Long tasks should not be split.** Against the splitting praise in L5. | Sunsama, 2025-07, 1 like: "No subtasks = indivisible item. Do not split." Against it, same thread, 2026-05, 1 like: "It puts a 2.5 hour task as one large chunk, when typically I will take breaks in that tasks." (SS-task-projection-splitting) |
| M8 | **"It is not AI, it is an algorithm", said as a complaint and as a compliment.** | Motion, 2★, 2024-05, helpful 13/14 (the most-voted review in the sample): "It looks like there is an algorithm that works based on the constraints that I set(time of day, priority, deadline, duration). It just fills the schedule based on these parameters." · Motion, 5★, 2024-11, ca: "If you recognize this app is not literally intelligent, but based on a wide variety of algorithms, then you can appreciate its value." (AS-Motion) |
| M9 | **Auto-ignore: drop what cannot fit, so it does not pile up.** FlowSavvy turns this on by default for repeating tasks (H4). No user quote for or against was found. |

### What it says about the three gaps

#### Gap 1. Sessions are not spread uniformly

**Supports**

- Both shapes are asked for by name, as a choice: ClickUp's "saturate" versus "even distribution" (A15, 15 votes) and FlowSavvy's Front-load versus Balanced (H4), which a user praises as a switch (L6).
- The complaint that an ASAP rule produces heavy, unbelievable days is real and repeated (P4, M2), and one reviewer asks to "customize *how* the chunks are spread out between now and the deadline" (A26).
- Uneven output with no visible reason is read as a fault: "a huge gap open in the middle of the day and put a bunch of things at the evening" (P5).
- The two products that offer evenness do it with a **cap**, not with a target: SkedPal's per-day and per-week budgets (H3), ClickUp's "3hrs per week" ask (A19), Reclaim's max block that "spaces out" (H2).

**Contradicts, or narrows**

- Even spread is not the mass request. The voted asks are about being scheduled at all (A1, A2, A4: 355, 258, 172 votes) and about not being moved (A7: 63). The only voted "even" ask has 15 votes.
- Front-loading has its own praise: done early, no scramble at the deadline (L7), and FlowSavvy says most people want tasks grouped (M3).
- FlowSavvy balances **across days only**, never within a day (H4). No source asks for evenness inside a day; the within-day ask is breaks (A13, 19 votes).
- No product documents a rule for evenness across weeks. The evidence is about days.

#### Gap 2. Connected sessions are split apart; keep them together, as an option

**Supports**

- Wrong splitting is a ranked pain with votes (P3; A16, 14 votes, three merged duplicates, a 3-like comment calling it "exhausting and stressful").
- "As an option" is exactly how it is asked: a per-task flag (A16: "a per-task flag that prevents it from being chunked up"), a modifier key (Sunsama's Shift, H5), a slider in the preview (Morgen, H6), a minimum block (SkedPal, Motion, FlowSavvy: H1, H3, H4) and, still missing, a maximum block (A25).
- Related tasks moved as one unit is the third-largest ask in the sweep: Sunsama time slots, 224 votes, "to only have to reschedule one time block" (A3); also A23 and Morgen's "Timebox (grouping scheduled tasks)" request (seen in a search result only, votes not read).
- Sequence is asked for separately from grouping: dependencies (A26, A31); SkedPal and FlowSavvy have them (H3, H4).

**Contradicts, or narrows**

- The opposite ask is as loud: split it over several days, in smaller blocks (A11, 49 votes; A24; A32; L5; M7's second voice). Together and apart are both wanted, by different people and for different tasks.
- Nearly all of this is about **chunks of one task**. Nobody in the sources describes parts 1/3, 2/3, 3/3 of one topic and asks for them on neighbouring days. The nearest things are grouping blocks (A3) and dependencies (A31). The gap as the owner states it has no direct quote here.
- Keeping together costs fit: SkedPal's own docs say the minimum block "sometimes causes a task not to get scheduled earlier" and ship a switch to ignore it when the plan would not fit (H3).

#### Gap 3. No "force" mode that packs denser and more predictably

**Supports**

- "Must fit" is asked for in plain words: "this deadline MUST be met. And lose your mind if you aren’t going to make it." (A27); overtime hours for hard deadlines (A28); pack tighter (A30); keep scheduling past the due date instead of dropping the task (A18, 9 votes, shipped).
- The pain it would answer is ranked: deadlines not honoured when the plan is full (P6), and "it says it cannot fit, but I can see that it would" (P8).
- Rivals do have an escalation ladder: SkedPal's switches to ignore the minimum block, ignore budgets and stretch hours when a time-bound plan does not fit (H3); Sunsama's "Schedule anyway" outside working hours (H5); FlowSavvy's Front-load (H4); Motion's ASAP priority (H1).
- Predictability is what the top pains are about (P1, P2, P5, P7), and the praised form of it is a press, a preview and a result that stays: L4, H4's manual Recalculate, H6's preview, H2's auto-lock and Preview Mode.

**Contradicts, or narrows**

- Dense is the default people complain about, not the mode they lack: back to back, no gaps, "absolutely unrealistic" (P4, M2). Where density is asked for, it is for hard deadlines, not as a general style.
- "Dense" and "predictable" are two different asks in the evidence. Predictable has the votes (A7 63, A9's follow-ups, A20); dense has single reviews.
- Motion's "hard deadline" is the cautionary case: the label promised must-fit and the plan slid anyway, with no notice (P6, two 1★ reviews, helpful 2/2). A force mode that cannot say "this does not fit" is worse received than none.
- What users praise when it does not fit is being told early and given choices (L3; FlowSavvy's alert "and multiple options", L4), not silent overflow.

## 9. Sweep B: Products that lay study or training work over a calendar and re-lay it

Research date 2026-12-22. Evidence only; no design proposals.

Scope: exam study planners with a "rebalance", spaced-repetition load tools, MOOC deadline resets, adaptive training plans, reading plans. The question behind it: what do users say when the product re-places their remaining work after they fall behind or change dates.

### Where it was read

#### How to read the numbers

- **Quotes** are verbatim, typos kept, cut only at the ends. No usernames.
- **Votes** are as the page shows them: forum likes on the quoted post ("likes"), likes summed over a whole thread ("thread likes"), GitHub 👍, App Store "helpful" votes. "Votes not shown" means the source shows none (Hacker News never shows comment points). Nothing is estimated.
- Help pages and Trustpilot were read through a fetch tool that returns extracted text; their quotes are as that tool returned them. Forum, GitHub, Hacker News and App Store quotes were copied from the raw data.
- **"Snippet"** marks a fact read from a search-result summary of the page, not from the page itself. Those are used only in "How each product decides", never as user quotes.
- **Sample bias:** forums over-represent experienced, vocal users. TrainerRoad's own staff say so about their forum (row P3). App Store samples are the most helpful and most recent reviews only.

#### Loaded and read first-hand

| Key | Source | What was read |
|---|---|---|
| AF | Anki forum, `https://forums.ankiweb.net/t/<id>` | about 17 threads, searched by likes: load balancer, Easy Days, backlog, reschedule, deadline |
| GH | GitHub issues, `ankitects/anki`, `open-spaced-repetition/fsrs4anki`, `fsrs4anki-helper`, sorted by 👍 | 30 issues listed, 5 used |
| AD | Anki manual, https://docs.ankiweb.net/deck-options.html | Easy Days, Reschedule Cards on Change |
| SM | SuperMemo help, https://help.supermemo.org/wiki/Mercy | whole page |
| HN | Hacker News comments through the Algolia API, `https://news.ycombinator.com/item?id=<id>` | 8 comments read in full |
| TR | TrainerRoad forum, `https://www.trainerroad.com/forum/t/<id>` | about 20 threads, searched by likes and by title |
| TRH | TrainerRoad help, https://support.trainerroad.com/hc/en-us/articles/4404676155035-Calendar-Annotations | whole page |
| GF | Garmin forums, 4 threads (links in the rows) | first post and replies |
| IC | Intervals.icu forum, `https://forum.intervals.icu/t/<id>` | 1 relevant thread found |
| DL | DeepLearning.AI community (its courses run on Coursera), `https://community.deeplearning.ai/t/<id>` | 3 threads on "Reset deadlines" |
| BPH | Blueprint (ex Cram Fighter) help: [rebalancing](https://help.blueprintprep.com/en/articles/5702218-rebalancing-your-study-schedule), [overloaded schedule](https://help.blueprintprep.com/en/articles/5861099-adjusting-an-overloaded-schedule), [customizing](https://help.blueprintprep.com/en/articles/8481024-customizing-your-study-plan); blog [How to Rebalance](https://blog.blueprintprep.com/medical/how-to-rebalance-during-your-dedicated-usmle-study-period/) (2017-05-18) | whole pages |
| RH | Runna help, https://support.runna.com/en/articles/10026375 (Plan Realignment) | whole page |
| AS-Runna | App Store reviews, https://apps.apple.com/us/app/id1594204443?see-all=reviews (4.85★, 36,709 ratings; 903 read, 249 at ≤3★) | keyword search |
| AS-Bible | https://apps.apple.com/us/app/id282935706?see-all=reviews (YouVersion Bible, 4.91★, 13.9 M ratings; 1,000 read, 12 at ≤3★) | keyword search |
| AS-Shovel | https://apps.apple.com/us/app/id1467742357?see-all=reviews (Shovel Study Planner, 4.27★, 257 ratings; 52 read, 24 low) | all low-star reviews |
| AS-other | TrainingPeaks (id408047715, 693 read), My Study Life (id910639339, 697 read), UWorld Medical (id991621303, 256 read), AMBOSS Qbank (id1169403493, 122 read), Blueprint MCAT (id6737921990, 7 read), Blueprint PA (id6477401153, 21 read), Blueprint SMNP (id6468119161, 51 read) | keyword search; almost nothing on re-laying a plan (see below) |
| TP-Runna | Trustpilot, https://www.trustpilot.com/review/runna.com (TrustScore 3.3, 1,122 reviews) | first page, review text cut by the page |

The App Store feed is `https://itunes.apple.com/us/rss/customerreviews/page=1/id=<id>/sortby=mostHelpful/json`.

#### Did not load, or loaded with nothing usable

- **Reddit: no route worked.** `www`, `old`, `api` and the `.json` form all answered 403 or an empty redirect, and the fetch tool refuses the domain. So r/Mcat, r/step1, r/medicalschool, r/barexam, r/CPA, r/CFA, r/Anki, r/GetStudying, r/college were **not read**. This is the largest hole: it is where Cram Fighter / Blueprint, UWorld and AMBOSS planner users talk. Several Anki forum and GitHub posts link to Reddit threads as their evidence; those links were not followed.
- **Student Doctor Network** (403), **G2** (403), **Khan Academy help community** (403), **TrainingPeaks UserVoice** (410, gone), **Google Play** review text (404 for the app id tried).
- **Trustpilot for Blueprint**: loaded, 2 reviews, neither about the planner.
- **RemNote feedback board** (feedback.remnote.com): loaded, but results are drawn in the browser; nothing read. RemNote's forum redirects in a loop.
- **AnkiWeb add-on pages** (ratings): the page is an app shell with no ratings in it; not read.
- **Blueprint, UWorld, AMBOSS, Kaplan, Princeton, Themis, Barbri, AdaptiBar, Becker, Surgent, CFA planners: no first-hand user quotes about their rebalance were found anywhere that loaded.** The Blueprint apps' reviews talk about question banks; the only planner remarks are that the plan cannot be seen or refreshed in the app. What is here for these products is the vendors' own help text.
- **Not attempted:** Duolingo (its forum is closed), Mochi, Goodreads, Readwise, Bookly, Strava, JuggernautAI, Hevy, Princeton, AdaptiBar, Surgent.
- **Thin:** Coursera and edX rules are snippets; Coursera's own help centre did not come up. My Study Life and Shovel reviews say nothing about re-laying (neither is really a rebalancer); TrainingPeaks reviews likewise.

### Pains

Ranked by how many independent sources carry the pain and how high the votes go.

| # | Pain | How often, how strong | Quotes |
|---|---|---|---|
| P1 | **Missed work arrives as one wall.** The product keeps every missed item due "now", so a break is met by a pile, with no date when it ends. People stop using the product at this point. | 12 sources in 4 products (Anki forum ×5, GitHub ×2, HN ×5). Votes are low per post (1–6) because it is spread over many small threads; the thread count is the signal. | **Anki**, AF t/70487, 2026-07-21, 1 like: "Seeing a massive, unending wall of cards causes many users to give up on Anki entirely—not because they don’t want to learn, but because of mental fatigue." [link](https://forums.ankiweb.net/t/70487) · **Anki**, HN, 2023-04-10, votes not shown: "use Anki for two weeks, then drop it, and pick it back up six months later only to find you have 600 cards due for review. This is not encouraging" [link](https://news.ycombinator.com/item?id=35517160) (the commenter is quoting the article under discussion, then disagreeing with its model) · **Anki**, HN, 2024-01-15, votes not shown, 5 replies: "This feature was pretty much the reason why I stopped using Anki. […] I just want to practice when I feel like it, maybe with large breaks between sessions, and not feel like there's a backlog building up." [link](https://news.ycombinator.com/item?id=39006302) · **Anki**, AF t/64522, 2025-07-24: "thousands of due cards that I cannot study in one or a few sessions - maybe I could but I dont want to inflict this torture to myself." [link](https://forums.ankiweb.net/t/64522) |
| P2 | **A re-lay itself creates the pile.** Pressing "reschedule" or changing a setting moves many items onto today. People then avoid the feature. | 6 sources (AF ×4, GH ×2). GH #175: 2 👍, 22 comments; AF t/35967 post 55: 5 likes. | **Anki FSRS**, AF t/35967/55, 2023-10-25, 5 likes: "most of users would not read the doc and the backlog is quite a discouraging blow" [link](https://forums.ankiweb.net/t/35967/55) · **FSRS Helper**, GH #175, 2023-08-06, 2 👍: "most users see a huge backlog after rescheduling their cards […] we need an additional load balancing feature when rescheduling a large (say, >1000 cards) amount of cards to spread the reviews across several days or a week" [link](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/175) · **Anki**, AF t/65363, 2025-08-07: "avoided rescheduling all cards on change because it results in a large backlog that I do not have time for." [link](https://forums.ankiweb.net/t/65363) · **FSRS Helper**, GH #194, 2023-08-19, 1 👍, 36 comments: "they don't want to reschedule all their cards while switching to FSRS from SM-2 because it results in a huge backlog" [link](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/194) |
| P3 | **Missed work is cancelled or frozen instead of moved, and the tool to shift a block was taken away.** Users with no fixed end date want the plan to slide; users with one want the missed session placed on another day. | The single biggest thread in the sweep: TR t/64967, **134 posts, 339 thread likes, 10,008 views**, first post 23 likes. Plus TR ×5, Garmin ×4 (first post "4 like this"), Intervals ×1. | **TrainerRoad**, t/64967, 2021-11-06, 23 likes: "the desktop calendar doesn’t allow you to delete, push or pull full weeks anymore. […] Sometimes I get new insights or need to change things around. This was much easier when i could delete, push or pull full weeks." [link](https://www.trainerroad.com/forum/t/64967) · **TrainerRoad**, t/105081, 2025-08-11, 8 likes (reply "this is my number one frustration with plan builder at the moment", 4 likes): "whenever I add time off, it seems to be at its wits end: just cancels workouts instead of adapting. […] Why not move that workout to another day instead of just skipping it?" [link](https://www.trainerroad.com/forum/t/105081) · **Garmin Coach**, "over 3 years ago", first post liked by 4, reply +1: "yep, the reason why I decided to quit the plan. I had great mood for run, wanted to run the yesterday's missed workout but nope, can't do it.." [link](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-andriod/335037/garmin-coach-missed-workout-cannot-be-rescheduled) · **Garmin Coach**, "over 1 year ago", votes 0: "The workout I missed is a long run which I really want to make up. It's very different than missing an easy run […] I think it's a design flaw to arbitrarily forbid making up for all missed workouts." [link](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/400635/reschedule-a-missed-workout-in-garmin-coach-plan) |
| P4 | **The plan changes and the person cannot see what changed or why, and must take all changes or none.** Trust drops; some go back to arranging by hand. | TR ×6: t/83455 (41 posts, 101 thread likes), t/63396 (37 posts, 71 thread likes, first post 23), t/106679 (28 posts, 79 thread likes), t/111835 (33 thread likes), t/64967/78, t/102135. | **TrainerRoad**, t/63396, 2021-09-23, 23 likes: "AT recommended 11 changes but do I really need to accept all? CAn we add a feature where it can be selective?" [link](https://www.trainerroad.com/forum/t/63396) · **TrainerRoad**, t/83455, 2023-05-02, 9 likes: "The idea is GREAT. The implementation is slowly getting more and more on my nerves. Every time I log in, I need to deal with adaptations. There’s no way to selectively accept some or not others" [link](https://www.trainerroad.com/forum/t/83455) · **TrainerRoad**, t/64967/78, 2022-05-23, quoted inside a 7-like staff reply: "when we add an annotation we get no feedback. It seems that adding the annotation does nothing at all. […] it would be nice to see what happened when I added the annotation." [link](https://www.trainerroad.com/forum/t/64967/78) · **TrainerRoad**, t/106679, 2025-12-03, 4 likes: "without a little understanding of why, I can’t blindly accept them." [link](https://www.trainerroad.com/forum/t/106679) · **TrainerRoad**, t/111835, 2026-03-05, 3 likes: "The new version delegates far too much to AI at the expense of transparency and user control." [link](https://www.trainerroad.com/forum/t/111835) |
| P5 | **Uneven days.** Some days heavy and some nearly empty, by chance or after a change; people ask for an even line and for a say per weekday. | 9 sources (AF ×6, GH ×2, TR ×1). AF t/46007: 84 posts, 42 thread likes; AF t/3824 first post 5 likes. | **Anki**, AF t/3824/3, 2021-09-04, 1 like: "Totally random fuzzing results in too much variance, with some days just randomly having way more reviews due than other days." [link](https://forums.ankiweb.net/t/3824/3) · **Anki**, AF t/66786, 2025-10-01, 2 likes: "I want to have less new cards on mo and tu, because I work longer hours and have less time overall. Then for other weekdays I can do more. On the weekend I want a day off from new cards. Problem: Currently, there is no way to achieve this behaviour" [link](https://forums.ankiweb.net/t/66786) · **Blueprint planner**, vendor help page naming its users' complaint as a heading: "Blueprint's Med School Study Planner allocates too little (or too much) time for me to complete my tasks." and "find that you have way too many tasks scheduled each day" [link](https://help.blueprintprep.com/en/articles/5861099-adjusting-an-overloaded-schedule) · **TrainerRoad**, t/114184, 2026-07-02, 0 likes (20 posts, 10 thread likes): "I have a hard limit on my Friday workout of 45mins as set in my plan. […] I’ve just spotted in my Google calendar I’m scheduled for a 1 hour session." [link](https://www.trainerroad.com/forum/t/114184) |
| P6 | **A re-lay cannot be taken back, or it destroys something.** | 7 sources in 4 products. AF t/35967/58: 6 likes. Vendors state the no-undo rule themselves (Blueprint, Runna). | **Anki FSRS**, AF t/35967/58, 2023-10-25, 6 likes: "if a user switches from the old algorithm to FSRS and reschedules all cards, there is no way to undo that other than restoring the collection from a backup." [link](https://forums.ankiweb.net/t/35967/58) · **Coursera "Reset deadlines"**, DL t/5861, 2021-05-14 (7 posts, 2 others report the same): "I reset dedlines after which my finished assignment in week 2 disappeared. […] I did not recieve any warning messages during the reset process." [link](https://community.deeplearning.ai/t/5861) · **Coursera**, DL t/159/30, 2021-05-22, 0 likes: "This morning I reset my deadlines and lost ALL my progress on the first 3 weeks of the course." [link](https://community.deeplearning.ai/t/159/30) · **Anki add-on "Postpone card’s review"**, AF t/74920, 2026-12-07: "I then tried shifting the dates backward and adding and subtracting days. Now the profile […] shows a median interval of about 40,000 years and no reviews due." [link](https://forums.ankiweb.net/t/74920) |
| P7 | **No way to fit the work to a date.** The product has no "everything before the exam" mode, or its answer to a short runway surprises. | 6 sources. AF t/56675: 23 posts, 36 thread likes, 3,043 views, first post 5 likes. | **Anki**, AF t/56675, 2025-03-04, 5 likes: "One of the most commonly requested scheduling-related features is setting a deadline such that all cards are guaranteed to be reviewed at least once before that deadline. I’m actually quite surprised that Anki doesn’t have that" [link](https://forums.ankiweb.net/t/56675) · **TrainerRoad**, t/84823, 2023-06-26, 0 likes: "I have a 100mi gravel race in three weeks […] Plan builder did its thing and gave me entirely VO2 Max and Anaerobic workouts between now and then. I'm curious as to why" [link](https://www.trainerroad.com/forum/t/84823) · **Runna**, Trustpilot 3★, 2026-10-11, votes not shown: "UNLESS you need to do something very simple eg change your race date. Then the whole thing falls apart." [link](https://www.trustpilot.com/review/runna.com) · **Runna**, App Store 3★, 2025-09-09, no helpful votes: "when you change your “race date” it doesn’t actually change the plan as it insinuates." · **YouVersion**, App Store 4★, 2023-08-19, helpful 3 of 3: "life happens and I often fall behind or I want to finish in a certain length of time and because of the inability to edit the START time, I’ll finish later than I’d like. It’s extremely discouraging." |
| P8 | **The shift tool is too coarse or too fenced.** Only whole weeks; only future items; only inside this week; one item at a time. | 6 sources (TR, Runna ×3, Garmin, Intervals). | **TrainerRoad staff**, t/64967/75, 2022-05-23, 7 likes, on the old Push Week: "You can only push a week at a time. So if you were only not training for a few days, 10 days, 18 days, etc; you couldn’t push the workouts correctly." [link](https://www.trainerroad.com/forum/t/64967/75) · **Runna**, App Store 3★, 2025-09-09: "When I go to reschedule the runs on my plan calendar, there are restrictions on what can be moved where." · **Runna**, App Store 4★, 2026-03-25: "Would be great if there was a way to click on a missed run and reschedule it." · **Intervals.icu**, t/110060, 2025-08-05, 0 likes, 78 views, no reply: "with the inevitable interruptions, is it currently possible to shift all future/planned workouts 1-day (or similar) in bulk? If not, this would be extremely helpful" [link](https://forum.intervals.icu/t/110060) |
| P9 | **Balanced by count, not by effort.** An even number of items per day is still uneven hours. | 2 sources. GH #474: 2 👍. | **FSRS Helper**, GH #474, 2024-10-06, 2 👍: "even though there is an even amount of cards due every day, the workload (measured in minutes) can still differ greatly from day to day" [link](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/474) · **Blueprint**, vendor help heading (see P5): "allocates too little (or too much) time for me to complete my tasks." |
| P10 | **Falling behind is answered with shame mechanics or nagging.** | 4 sources (YouVersion ×3, Coursera ×1); helpful votes up to 4 of 18. | **YouVersion**, App Store 5★, 2021-05-07, helpful 3 of 5: "the “tool” is not good for people like me who deal with heavy shame when expectations aren’t met" (about streaks) · **Coursera**, DL t/74516/2, 2021-12-12, 3 likes: "The deadlines here are meaningless in the sense that there is no penalty for missing them. They will just automatically reset and they’ll start hassling you about the new one." [link](https://community.deeplearning.ai/t/74516/2) · **Shovel**, App Store 2★, 2019-11-26: "Initial setup is way too complicated and takes too much time." (the only planner-shaped complaint in 24 low-star Shovel reviews; the rest are about the mobile app, crashes and price) |

### Loved

| # | Praise | How often, how strong | Quotes |
|---|---|---|---|
| L1 | **An even daily load, once it exists, is felt at once.** | AF ×3. Praise post 10 likes; add-on release post 10 likes (thread 15, 4,496 views). | **Anki 24.11**, AF t/53769, 2024-12-31, 10 likes: "The load balancer is great! I didn’t even realize I wanted this but it feels really pleasant, not having big spikes in reviews from one day to the next." [link](https://forums.ankiweb.net/t/53769) · **FSRS Helper**, AF t/27350/2, 2023-02-11, 2 likes, on Load Balance and Free Weekend: "Just gets better and better, thank you for you effort!" [link](https://forums.ankiweb.net/t/27350) · **Anki**, AF t/3824, 2020-09-29, 5 likes: "It seems like it is one of the more commonly used addons, so maybe that means it is something that should be added directly to anki itself." [link](https://forums.ankiweb.net/t/3824) |
| L2 | **One press that moves the dates to where the person is, with no guilt.** | YouVersion ×5 reviews in a 1,000-review sample, Runna ×2. No helpful votes on these. | **YouVersion**, App Store 5★, 2020-10-10: "I have appreciated the ability to hit an icon that says “catch me up” and it takes me to where I left off instead of giving me the reading for that particular day." · **YouVersion**, 3★, 2026-06-16: "With the catch up feature that adjusts the dates to where you are there’s no concern over falling behind." · **YouVersion**, 5★, 2023-10-18: "In case I miss a day I can either go back and catch up, or simple adjust it to be current." · **Runna**, 5★, 2024-12-03: "If I missed a workout or needed to adjust my schedule, the app recalibrated without guilt-tripping me" |
| L3 | **Lighter weekdays by choice.** | AF ×2. | **Anki Easy Days**, AF t/66374, 2025-09-10, 1 like: "I love the Easy days feature. I think it would be helpful to allow for a bit more fine tuned adjustments (I.e. 1-10) instead of just low, mid, and high." [link](https://forums.ankiweb.net/t/66374) · **Anki**, AF t/68257, 2026-01-13: "I used to have very few reviews on Fridays (because I've changed it in Easy days settings to minimum)." [link](https://forums.ankiweb.net/t/68257) (said while reporting that filtered decks then ignored it) |
| L4 | **Moving one session to another day by hand, and the plan staying whole.** | Runna ×2, TR ×2. | **Runna**, App Store 5★, 2026-02-02, helpful 1 of 1: "I love how if I can’t make the schedule day I can reschedule so I don’t feel like I am failing." · **Runna**, Trustpilot 2★, 2026-07-22: "I like that you can move your runs if you need to" · **TrainerRoad**, t/70009/9, 2022-02-26, 3 likes: "Just drag and drop the original workout in the calendar from Tuesday to Wednesday […] I do this regularly as I’ve a shifting schedule." [link](https://www.trainerroad.com/forum/t/70009/9) |
| L5 | **Seeing the proposed changes before they are kept.** | TR ×3; 9, 5 and 16 likes. | **TrainerRoad**, t/106679/28, 2025-12-04, 9 likes: "I like to see the proposed Adaptations so I feel engaged in the process, but 90% of the time I accept them." [link](https://www.trainerroad.com/forum/t/106679/28) · t/83455/13, 2023-05-02, 5 likes: "I accept them ( after a quick look ) 99% of the time." [link](https://www.trainerroad.com/forum/t/83455/13) |
| L6 | **The vendor showing what the mechanism does.** A walk-through ended a seven-month argument. | TR ×1, 6 likes. | **TrainerRoad**, t/64967/88, 2022-05-23, 6 likes: "This thread has been going on for a long time and I have been one of the quiet ones hoping for push/pull to come back and not understanding why it didn’t happen …and then in one post Nate showed me why everyone was talking past each other and how to fix the issue" [link](https://www.trainerroad.com/forum/t/64967/88) |
| L7 | **"Missing one does not matter" as a stated rule.** | TR ×1, 4 likes. | **TrainerRoad**, t/77750/4, 2022-11-16, 4 likes: "Just do whatever you can and dont stress too hard about it. TR will adapt, you’ll carry on and won’t really be any worse off missing the odd workout" [link](https://www.trainerroad.com/forum/t/77750/4) |

### Asks

| # | Ask | Product | Votes as shown | Date | Link |
|---|---|---|---|---|---|
| A1 | Bring back push / pull / delete of whole weeks | TrainerRoad | first post 23 likes; thread 134 posts, 339 likes, 10,008 views. Not restored; "Time Off" offered instead | 2021-11-06 | [t/64967](https://www.trainerroad.com/forum/t/64967) |
| A2 | Accept some proposed changes and not others | TrainerRoad | first post 23 likes; thread 37 posts, 71 likes | 2021-09-23 | [t/63396](https://www.trainerroad.com/forum/t/63396) |
| A3 | Load balancing built in, not an add-on ("should be the default") | Anki | first post 5 likes, thread 7; shipped in 24.11 after t/46007 (84 posts, 42 likes) and PR #3230 (157 comments) | 2020-09-29 | [t/3824](https://forums.ankiweb.net/t/3824) |
| A4 | A deadline / exam date: everything seen at least once before it | Anki | first post 5 likes; thread 23 posts, 36 likes, 3,043 views; open | 2025-03-04 | [t/56675](https://forums.ankiweb.net/t/56675) |
| A5 | Time off that moves workouts and fits rest weeks around it, with a kind of time off (stressful / regular / recovery) | TrainerRoad | first post 8 likes, thread 17; "number one frustration" reply 4 likes | 2025-08-11 | [t/105081](https://www.trainerroad.com/forum/t/105081) |
| A6 | With no end date, extend the current block by the time missed and push the later blocks out | TrainerRoad | staff reply sketching it 6 likes; a follow-up staff post "We definitely want a “insert recovery” and let people type in the amount" 7 likes | 2022-05-23 | [t/64967/103](https://www.trainerroad.com/forum/t/64967/103) |
| A7 | Easy Days by first day of week per system setting | Anki | 7 likes | 2025-05-17 | [t/61117](https://forums.ankiweb.net/t/61117) |
| A8 | Easy Days: finer steps than three levels; pick a specific date | Anki | first post 1 like; the "specific date" reply 5 likes; thread 7 | 2025-09-10 | [t/66374](https://forums.ankiweb.net/t/66374) |
| A9 | A different new-card limit for each weekday | Anki | 2 likes, thread 5 | 2025-10-01 | [t/66786](https://forums.ankiweb.net/t/66786) |
| A10 | Reschedule a missed workout (at least yesterday's) | Garmin Coach | first post liked by 4; one reply +1 | "over 3 years ago" | [thread](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-andriod/335037/garmin-coach-missed-workout-cannot-be-rescheduled) |
| A11 | On a miss, slide the whole plan by one session so the same workout waits | Garmin Coach | votes 0, no replies | "over 1 year ago" | [thread](https://forums.garmin.com/outdoor-recreation/outdoor-recreation/f/fenix-8-series/424407/feature-suggestion-flexible-garmin-coach-plan-that-adapts-to-missed-workouts) |
| A12 | Warn about the backlog before a reschedule runs | Anki FSRS | 5 likes | 2023-10-25 | [t/35967/55](https://forums.ankiweb.net/t/35967/55) |
| A13 | Undo for a reschedule ("un-schedule") | Anki FSRS | 6 likes | 2023-10-25 | [t/35967/58](https://forums.ankiweb.net/t/35967/58) |
| A14 | Spread a large reschedule over several days or a week | FSRS Helper | 2 👍, 22 comments, open | 2023-08-06 | [#175](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/175) |
| A15 | Balance by answer time, not card count | FSRS Helper | 2 👍, 0 comments, open | 2024-10-06 | [#474](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/474) |
| A16 | A "Backlog Recovery Planner": pick a recovery speed, see the date the pile ends | Anki | 1 like, 2 posts, 143 views | 2026-07-21 | [t/70487](https://forums.ankiweb.net/t/70487) |
| A17 | Keep the plan's time limit per day; offer the longer session as an option | TrainerRoad | first post 0 likes; thread 20 posts, 10 likes | 2026-07-02 | [t/114184](https://www.trainerroad.com/forum/t/114184) |
| A18 | A one-tap "sick" reason on a skipped workout | TrainerRoad | first post 0 likes, thread 9; staff answer (add an Illness note on the day) 4 likes | 2026-01-24 | [t/110375](https://www.trainerroad.com/forum/t/110375) |
| A19 | Shift all planned workouts by N days in bulk | Intervals.icu | 0 likes, 0 replies, 78 views | 2025-08-05 | [t/110060](https://forum.intervals.icu/t/110060) |
| A20 | Set a plan's length and start date | YouVersion | helpful 3 of 3 | 2023-08-19 | AS-Bible |

### How each product decides

| Product | What the vendor says the re-lay does | Source |
|---|---|---|
| **Blueprint Med School Study Planner** (ex Cram Fighter) | "Here you can choose to redistribute your overdue tasks over the rest of your schedule." Start "today or […] the following day". Working ahead: "you can rebalance to create an even distribution of tasks over the rest of your schedule." "Note: if you rebalance your Study Schedule, this action cannot be undone!" No effect on overdue tasks of an expired study block. | [help](https://help.blueprintprep.com/en/articles/5702218-rebalancing-your-study-schedule) |
| Blueprint, weighting | "Rebalancing spreads these tasks over your schedule, according to your distribution of study hours." "We recommend a set catch-up day in every schedule". "You don't want to rebalance 100 tasks when you only have one week". So the spread follows the hours set per day, and the product's own advice is a kept-empty day. | [blog, 2017-05-18](https://blog.blueprintprep.com/medical/how-to-rebalance-during-your-dedicated-usmle-study-period/) |
| Blueprint, when it does not fit | No stated limit or refusal. The advice is to "change your study plan dates", or "remove a resource from your schedule or deselect a few videos or chapters"; "After you rebalance your schedule, you will see recalculated study times." | [help](https://help.blueprintprep.com/en/articles/5861099-adjusting-an-overloaded-schedule) |
| Blueprint, by hand | "Move assignments to preferred dates by dragging and dropping them on the calendar." Blocked vacation days make their assignments "rebalance". The page does not say whether a hand-placed date survives the next rebalance, nor anything about keeping a chapter together. | [help](https://help.blueprintprep.com/en/articles/8481024-customizing-your-study-plan) |
| **Anki load balancer** (24.11+) | As a user describes the add-on it grew from: "instead of randomly scheduling a card within its fuzz range, the card gets scheduled to the day within its fuzz range that has the least scheduled reviews so far." The built-in version weights the days in that range instead of always taking the emptiest (PR #3864). Either way a card stays inside its small range. | [t/3824/3](https://forums.ankiweb.net/t/3824/3), [PR #3230](https://github.com/ankitects/anki/pull/3230) |
| **Anki Easy Days** | "After the interval is calculated, it will be adjusted by a small amount to change the due date. Note that setting all days to “Reduced” or “Minimum” will result in the same workload as setting all days to “Normal”." And: "Changing your Easy Days configuration doesn’t retroactively change existing intervals and will only affect future intervals." So it is a weight per weekday, and it never re-lays what is already placed. | [manual](https://docs.ankiweb.net/deck-options.html#easy-days) |
| **Anki "Reschedule Cards on Change"** | "The default is not to reschedule cards: future reviews will use the new scheduling, but there will be no immediate change to your workload." Re-laying existing work is opt-in. | [manual](https://docs.ankiweb.net/deck-options.html#reschedule-cards-on-change) |
| **FSRS Helper** (add-on) | Postpone: "You can use Postpone if you have a huge backlog of review. It will lower your pressure. And Advance could help you increase the retention to target before an exam." (its author, 4 likes). "Apply easy days now" exists to apply a weekday change "while creating a much smaller backlog" (2 likes). | [t/26854/3](https://forums.ankiweb.net/t/26854/3), [t/65363/4](https://forums.ankiweb.net/t/65363/4) |
| **SuperMemo Mercy** | Three uses on one dialog: "reschedule outstanding repetitions to a later time", "make repetitions ahead of time, e.g. before a vacation", "spread repetitions in equal portions, e.g. before an exam". The dialog shows "Number of elements per day" for the chosen period and asks the person to judge whether it is "a realistic value". Example: "spread all its 3000 items in equal portions of 100 items per day." Later versions dropped it for a priority queue with auto-postpone: "A substantial overload becomes a norm, and the user is supposed to only do his or her best to pass as much of the top-priority material as possible." | [help](https://help.supermemo.org/wiki/Mercy) |
| **TrainerRoad Time Off** | Staff: time off "does the exact same thing as push/delete weeks", for any number of days, with "Automatic understanding and adjustment of work/recovery/taper cycle" and an easier return after a longer gap. "Everything adapts the exact same way, so in most cases (but not all), if you push out a week you’ll be doing those same workouts a week later." Only Time Off, Illness and Injury trigger it; plain notes do not. With a fixed event the date does not move, so workouts in the gap are removed (users' reading, rows P3). | [t/64967/75](https://www.trainerroad.com/forum/t/64967/75), [help](https://support.trainerroad.com/hc/en-us/articles/4404676155035-Calendar-Annotations) |
| TrainerRoad, why Push Week went | Staff: "very few of our athletes used the push-week functionality, and it was a common source of confusion." Counted: "push/pull/delete each had about 200 interactions" in three months, out of "hundreds of thousands". | [t/64967/72](https://www.trainerroad.com/forum/t/64967/72), [/75](https://www.trainerroad.com/forum/t/64967/75) |
| TrainerRoad, one missed workout | Community-team answer (11 likes): "Just skip, dont delete!" so the system knows what was missed. Moving it by drag is allowed and "does NOT ‘break’ the Adaptive Training logic" (3 likes). | [t/70009](https://www.trainerroad.com/forum/t/70009) |
| **Runna Plan Realignment** | Appears "when the app detects that you've missed more than three workouts, or a week of training", "Typically […] on a Monday". It asks; it does not act alone. Choices: "Skip last week’s missed workouts and continue with the current week." or "Move missed workouts to later in the week (make sure not to double up!)". After weeks away: "Extend your plan" (no fixed end date) or "Rebuild your plan with your current end date" (fixed date), or "Continue your plan unchanged", which "may increase injury risk". "once confirmed, it can't be undone." | [help](https://support.runna.com/en/articles/10026375) |
| Runna calendar (snippet) | A missed session can be moved only inside the current or later weeks; Holiday Mode shuffles deload weeks around the dates. | snippet of [calendar help](https://intercom.help/runna/en/articles/10137793-how-to-use-and-manage-your-training-calendar) |
| **Garmin Coach** | Staff reply: "the Experts let you reschedule while the Run plans do not as they are adaptive so if a workout is missed, it adapts." A missed workout is dropped and later ones are recomputed. | [thread](https://forums.garmin.com/sports-fitness/running-multisport/f/forerunner-965/415817/scheduling-a-missed-workout) |
| **Coursera "Reset deadlines"** | Per a course mentor: missed deadlines carry no penalty and "will just automatically reset". Resetting can move the learner into a newer version of the course, which is how finished work was lost (P6). Coursera's own help page was not read. | [DL t/74516/2](https://community.deeplearning.ai/t/74516/2), [t/5861](https://community.deeplearning.ai/t/5861) |
| **edX "Shift due dates"** (snippet) | Offered only after a suggested date is missed, only on the verified track; progress is kept; the course end date does not move. | snippet of [edX help](https://support.edx.org/hc/en-us/articles/206501098-I-can-t-make-a-deadline-can-I-get-an-extension) |
| **YouVersion "Catch Me Up"** | As users describe it: one press "adjusts the dates to where you are"; the alternative is to read the missed days. Nothing is dropped; the end date moves. | AS-Bible (row L2) |
| **Barbri Personal Study Plan** (snippet, marketing pages) | "recalibrates" daily from progress and time left; when behind it "prioritizes the most critical assignments". That is dropping by priority, not squeezing. | snippet of [barbri.com](https://www.barbri.com/personal-study-plan) |
| **Becker study planner** (snippet, vendor blog) | Not "a rigid calendar that penalizes you for missing a day"; advises against making up every missed hour. | snippet of [becker.com](https://www.becker.com/blog/cpa/what-happens-if-i-get-behind-when-studying-for-the-cpa-exam) |
| **AMBOSS custom study plans** (snippet) | A custom plan cannot be changed after it is made; only archived and made again. | snippet of [AMBOSS help](https://support.amboss.com/hc/en-us/articles/4416258516884) |
| **UWorld study planner** (snippet, press release) | "redistribute tasks and recalculate study time" after a missed session; no detail. | snippet of [press release](https://prnewswire.com/news-releases/uworld-introduces-dynamic-study-planner-to-optimize-prep-time-for-shelf-and-licensing-medical-exams-302302149.html) |

### Minority views

| # | View | Votes | Quote |
|---|---|---|---|
| M1 | **Do not spread the pile; clear it or ignore it.** Shifting every date just moves the problem. | AF t/64522/3, forum staff, 2 likes | "Definitely don’t do that. That spreads the backlog problem to every card in your deck, making everything worse." [link](https://forums.ankiweb.net/t/64522/3) |
| M2 | **The backlog is not a debt.** | HN ×2, votes not shown | "People should just stop worrying about their Anki backlog. The truth is, every little bit you do helps, even just one card a day." [link](https://news.ycombinator.com/item?id=45201835) · "the best way to 'dig your way out' of that hole is to keep reviewing on a regular schedule and not to overwork or cram." [link](https://news.ycombinator.com/item?id=40986553) |
| M3 | **No dates at all: a daily amount, most urgent first.** Three people built their own tool this way. | HN ×3, votes not shown | "ended up hiding the details of what was overdue and instead just let you set up a daily goal of number of cards reviewed. […] If you miss a few days, the cards still remain overdue, but when you return it doesn't feel bad." [link](https://news.ycombinator.com/item?id=25162252) · "I simply space out the amount that people have to catch up on if they develop a huge backlog." [link](https://news.ycombinator.com/item?id=24859247) · "to make it feel like I'm less surprised by the scheduling, and less like a slave to it." [link](https://news.ycombinator.com/item?id=44023324) |
| M4 | **Balancing is not needed; large numbers even out.** | AF t/46007/75, 2 likes | "I don’t use load balancing yet my daily load is usually between 160 to 175 reviews/day (within the 10% range)." [link](https://forums.ankiweb.net/t/46007/75) |
| M5 | **Related items should be kept apart, not together.** In Anki the wish is the opposite of gap 2. | AF t/46007/40, 2 likes; GH helper #174, 1 👍, 22 comments | "I am in favor of a dumb “if a card has a sibling on the easiest day then put siblings on the next-easiest day”" [link](https://forums.ankiweb.net/t/46007/40) · "disperse siblings should be automatically called after reschedule" [link](https://github.com/open-spaced-repetition/fsrs4anki-helper/issues/174) |
| M6 | **Accept what the system re-lays and move on.** The most-liked reply in the "adaptations annoy me" thread. | TR t/83455/12, 16 likes | "Maybe it’s just me, but I just accept them all and move on with life. Why wouldn’t I trust the system?" [link](https://www.trainerroad.com/forum/t/83455/12) |
| M7 | **The loud request was rarely used.** | TR staff, 19 likes on the post | "very few of our athletes used the push-week functionality, and it was a common source of confusion." [link](https://www.trainerroad.com/forum/t/64967/72) |
| M8 | **A deadline mode is not one thing.** | AF t/56675/2, 6 likes (the top reply) | "I’m not sure that it is well defined / that everyone wants the same thing from a “deadline mode”." A simulation of one proposed fix in the same thread surprised its authors: "I thought for sure this would alleviate the issue of exploding workload as the deadline approaches." (post 8, 2 likes). [link](https://forums.ankiweb.net/t/56675/2) |
| M9 | **Do not make up a miss; time cannot be reversed.** | Garmin forum, votes 0 | "You cannot reverse time. Right? If not, than you have a bit less time to accomplish what you want […] but definitely bit different than it was scheduled for yesterday." [link](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/400635/reschedule-a-missed-workout-in-garmin-coach-plan) |
| M10 | **The order of catching up does not matter.** | AF t/64522/7, 3 likes | "in my experience in practice, it doesn’t really matter how you do them and in what order." [link](https://forums.ankiweb.net/t/64522/7) |
| M11 | **Re-lay less often, and only the near future.** | TR t/83455/2, 7 likes; /4, 10 likes | "for most regular users, our ability in a zone doesn’t change after one good or bad day, or one skipped session." A 10-like reply proposes fixing only the near days and leaving later ones as placeholders, which "would greatly reduce the churn". [link](https://www.trainerroad.com/forum/t/83455) |

### What it says about the three gaps

#### Gap 1. Sessions are not spread uniformly

**Supported, and it is the best-evidenced of the three.**

- People notice and praise an even line when they get it (L1: 10 likes; "I didn’t even realize I wanted this"), and asked for it for four years before it shipped (A3).
- The products that advertise a rebalance define it as an even spread: Blueprint's "even distribution of tasks over the rest of your schedule", SuperMemo's "equal portions" (How each product decides).
- "Even" is wanted against a **per-day capacity the person sets**, not as a flat line. Blueprint spreads "according to your distribution of study hours"; Anki users love light weekdays and ask for finer ones (L3, A7–A9); a TrainerRoad user objects when a 45-minute day gets an hour (P5, A17).
- "Even" should be measured in **time, not item count** (P9, A15).
- A kept-empty day is part of even spread, by the vendor's own advice (Blueprint "catch-up day"); Anki's "Free Weekend" was released together with Load Balance (L1).

**What contradicts or limits it.**

- Anki's balancer only nudges each item a little inside a small range; it does not re-lay the whole plan. Wholesale re-laying is exactly what its users fear (P2) and why the default is "no immediate change to your workload". An even result reached by moving many things is a cost in itself.
- M4: with many items, chance already evens out. A course of a few dozen sessions is not that case, so this view carries less weight here; noted as untested.
- M11 and P4: frequent re-spreading wears on people. Evenness is praised when it is a property of new placements, and resented when it re-opens what was settled.

#### Gap 2. Connected sessions are split apart instead of kept together (as an option)

**Weakly supported. This sweep found no user asking a study planner to keep the parts of one topic on adjacent days**, and Blueprint's help pages say nothing about grouping. The sources where such a request would live (Reddit, Student Doctor Network) could not be read. What was found is indirect:

- **Sequence and block integrity matter to users.** The largest thread (P3, A1: 339 thread likes) is about moving a block as a block. A user without an end date would "rather extend" a block than "miss out on part of" it; staff agreed and sketched it (A6, 6 likes). A Garmin user asks that a miss slide the whole plan so the same session waits (A11). A missed long run "is very different than missing an easy run" (P3): users see sessions as having roles, not as interchangeable units.
- **Vendors guard the internal shape of a block.** TrainerRoad's stated reason against blunt week-pushing is that it could "mess up your work/recovery/taper cycle"; Runna warns "make sure not to double up!".

**What contradicts it.**

- M5: where the related items are tests of the same fact, Anki users want them **apart** and want that as the default after a reschedule. Parts 1/3–3/3 of a topic are consecutive lessons, not repeats of one fact, so this is not the same case; but it shows "related" can mean either "keep close" or "keep apart", which fits the owner's framing of it as an option.
- M10: for catching up, some hold that order does not matter at all.
- Nothing here measures how many people want adjacency. The claim rests on the owner's own experience plus analogy.

#### Gap 3. No "force" mode that packs the plan denser and more predictably

**Supported as a need; the evidence also says how such modes go wrong.**

- A fit-to-date mode is asked for outright: Anki's deadline thread calls it "One of the most commonly requested scheduling-related features" (A4: 36 thread likes, 3,043 views). YouVersion users want to set the length (A20). SuperMemo and FSRS Helper have had "advance before an exam" for years.
- Products that do it give an **explicit choice between moving the end and keeping it**: Runna's "Extend your plan" against "Rebuild your plan with your current end date"; YouVersion's catch up against reading the missed days (L2). Users praise the choice being theirs.
- **Predictable** is the stronger half of the ask. P4 (A2: 23 likes; threads of 101 and 79 likes) is about not seeing what changed and why. L5 and L6 show a look before keeping, and a plain account of the rule, restore trust. SuperMemo's dialog shows the resulting items per day before the person confirms.

**What contradicts or limits it.**

- **Squeezing is where the wall comes from.** P1 and P2 are the top pains, and both are "everything lands on now". Blueprint's own warning: "You don't want to rebalance 100 tasks when you only have one week". The Anki simulation of a deadline mode still showed the workload exploding near the date (M8). Barbri and Garmin drop by priority instead of squeezing; M2 and M9 argue for that.
- **No product read here says "this no longer fits".** Blueprint leaves it to the person to see "way too many tasks scheduled each day" and remove material or move the date; Runna only says the unchanged plan "may increase injury risk". The absence is itself a finding: users are left to discover overload from the calendar (P5).
- **No undo makes a dense re-lay dangerous** (P6, A13: 6 likes). Blueprint and Runna both state the action cannot be reversed; Coursera's reset lost finished work.
- M8: "deadline mode" means different things to different people (at least once before the date; a retention target; a fixed daily amount). One switch called "force" may hide that choice.

#### Across the three

- The complaint "unclear and unstable" matches P4 and P2 more closely than any of the three named gaps: users of adaptive plans object less to where things land than to **not being shown the move, not being able to keep part of it, and not being able to take it back**.
- Every figure above comes from forums of Anki and TrainerRoad power users, a few hundred App Store reviews, and vendor help text. The exam-planner user base, the one closest to this product, is represented only by what vendors write about it.

## 10. Sweep C: how others' algorithms spread work, keep related work together, and pack it dense

Read on 22 Dec 2026, web and source code only. Compared against `docs/rebalancing.md` of the repository (read in
full). `docs/reschedule-research.md` §6 and `docs/competitive-landscape-research.md` §2.1 already hold prices,
platforms, previews, named outcomes and the Vieira stability terms; none of that is repeated here.

Marks: **(d)** the vendor's or author's own page, read through the page reader; **(c)** source code or a PDF read
directly, line by line; **(s)** only a search-result snippet of the owning page; **(m)** my own arithmetic or reading,
not a citation.

### Where it was read

**How to weigh the quotes.** Pages marked (d) were read through a fetch tool that returns a small model's extract of
the page, with short quotes. A quoted phrase is the phrase the tool returned; I did not see the raw HTML. Code and PDFs
marked (c) were downloaded and read as text, so those are exact.

**Loaded and read**

| Area | What |
|---|---|
| Motion | [Auto-scheduling][mo-auto], [behind the scenes][mo-behind], [what it considers][mo-considers], [how-to guide][mo-howto], [task scheduling FAQ][mo-faq] (d) |
| Reclaim | [Tasks (1.0)][re-tasks], [priorities][re-prio], [cooldown announcement][re-cool], [2.0 tasks overview][re-2] (d) |
| SkedPal | [Task properties][sk-props], [setting a plan][sk-plan], [prioritization][sk-prio], [time maps][sk-maps], [advanced options][sk-adv], [dependencies][sk-dep], [zones and budgets][sk-zones], the [contents page][sk-toc] (d) |
| FlowSavvy | [Why tasks sit back to back][fs-spread], [tasks not scheduled][fs-notsched], [prioritizing][fs-prio], [task fields][fs-fields], [splitting large tasks][fs-split] (d) |
| Morgen | [Plan your day with the Planner][mg-guide] (d) |
| Akiflow | [Schedule Optimizer][ak-opt], [Time Slots][ak-slots] (d) |
| Trevor AI | [AI & Automation Features][tr-ai] (d) |
| Anki | `rslib/src/scheduler/states/load_balancer.rs` at `main` ([file][anki-lb]) (c) |
| FSRS Helper | `schedule/reschedule.py`, `schedule/disperse_siblings.py`, `README.md` at `main` ([repo][fsrs]) (c) |
| Timefold | [Load balancing and fairness][tf-fair] (d); `DefaultLoadBalance.java`, `LoadBalance.java` ([solver][tf-lb]) and the school-timetabling, task-assigning and maintenance-scheduling constraint providers ([quickstarts][tf-qs]) (c) |
| OptaPlanner | `CurriculumCourseConstraintProvider.java` ([file][op-course]) (c) |
| OR-Tools | `examples/python/shift_scheduling_sat.py` at `stable` ([file][or-shift]) (c) |
| UniTime | `cpsolver` `GroupConstraint.java` at `master` ([file][ut-group]) (c) |
| fluid-calendar | `src/services/scheduling/SlotScorer.ts`, `SchedulingService.ts` ([repo][fluid]) (c) |
| Clock Panda | `OptimizationConstraintsProvider.kt` ([repo][cpanda]) (c) |
| Super Productivity | `create-schedule-days.ts`, `get-tasks-within-and-beyond-budget.ts` ([dir][sp-dir]) (c) |
| Taskwarrior | [Urgency][tw-urg] (d) |
| Microsoft Project | [Resource Leveling dialog box][msp-dialog], [Distribute project work evenly][msp-level] (d) |
| Primavera P6 | [Level Resources dialog box][p6-dialog] (d) |
| OmniPlan | [Maintaining your project, 3.6][omni] (d) |
| LiquidPlanner Classic | [Priority-based scheduling][lp-prio] (d) |
| Linear | [Use cycles][lin-cycles] (d) |
| XHSTT | [Constraints documentation][xhstt] (d) |
| Papers | Müller and Rudová, PATAT 2004 ([PDF][mpp]) (c); Ceschia, Di Gaspero and Schaerf 2022 ([arXiv][edutt]) (c, PDF text); abstracts of Cepeda 2006, Cepeda 2008 and Kornell and Bjork 2008 through Europe PMC; abstracts of Sridharan 1987 and Ogryczak 2014 through Crossref (c, abstract only) |

**Did not load, or loaded without the content**

| What | What happened | What stands in for it |
|---|---|---|
| ITC-2007 Track 3 official report (Di Gaspero, McCollum, Schaerf; [QUB][itc07]) | Timed out three times, at both QUB addresses; the Wayback copy answered 503 | The four soft constraints as the track's authors restate them in their 2022 survey (c), and the weights as OptaPlanner's implementation of that benchmark codes them (c). **The official wording and the official weights were not read.** |
| ITC-2019 format page and PATAT 2018 paper ([itc2019.org][itc19]) | A script-only page: only the title came back | UniTime's `GroupConstraint.java`, which holds the same family of distribution constraints (c). **No ITC-2019 definition is quoted.** MaxDays, MaxDayLoad, MaxBlock and MaxBreaks are named in my task but were not read anywhere. |
| El Sakkout and Wallace 2000 ([DOI][sakkout]) | Springer redirects to a login; Crossref and Semantic Scholar hold no abstract; DBLP refused | Only the citation is confirmed. The definition of the minimal perturbation problem below is from Müller and Rudová, who cite it. |
| Müller, Rudová and Barták 2005, the LNCS version ([DOI][mpp05]) | Springer login | The 2004 PATAT paper by two of the authors, same title, read in full |
| Rohrer and Taylor 2007 ([record][rohrer]) | Publisher withholds the abstract from the open APIs; the university record gave a paraphrase only | Reported as a paraphrase, marked (d) |
| Ogryczak et al. 2014, full text ([DOI][ogry]) | Wiley answered 403 | Abstract only |
| Sridharan, Berry and Udayabhanu 1987, full text ([DOI][srid]) | INFORMS answered 403 | Abstract only |
| Burgess and Killebrew 1962 (sum of squares in resource levelling) | Not found on any page that owns it | Not cited as read. The sum-of-squares row in §D rests on Timefold's code and on arithmetic. |
| Clockwise help centre | The product is gone: "Our product will no longer be available starting on March 27, 2026" ([site][cw]) (d); `support.getclockwise.com` no longer resolves | Nothing. Flexible meetings and Focus Time are **not described** in this file. |
| Motion, the old chunking article | 301 to the task index | The chunk rules come from the FAQ and the behind-the-scenes page |
| FlowSavvy help index (`flowsavvy.app/help`) | 404 | The articles were found by search and read one by one |
| OmniPlan 3.14 manual chapter | 301 to the documentation index | The 3.6 chapter was read. "Allow Splitting" with a minimum duration is from a search snippet of the 4.5 iOS manual (s). |
| Microsoft Project, internal tie-break order | Microsoft's pages give the criteria but no full order | Not stated. An MPUG article that claims one was not opened. |
| Asana, monday.com, ClickUp Workload, Smartsheet | Search snippets only (s) | One line each in §C, marked (s) |
| Vikunja, org-mode | Not searched for an algorithm; no auto-placing scheduler is known to me in either | Not covered |
| taskcheck (Taskwarrior add-on) | GitHub's API rate limit was reached before its files were listed | One line from a search snippet (s) |
| Reclaim "flexible vs busy" | No page read covers it | Not covered |

### A. Auto-scheduling calendars

| Product | Ordering rule | Spread or stacked | Related work together or in sequence | Dense / ASAP switch | What stays fixed | Limiting change on re-run |
|---|---|---|---|---|---|---|
| **Motion** | A numbered hierarchy: 1 ASAP, 2 hard deadlines, 3 soft deadlines by due date, 4 priority High > Medium > Low, 5 duration (chunks), 6 start dates, 7 recurrence. Its example puts a medium task due tomorrow above a high task due in 10 days ([auto-scheduling][mo-auto]) (d) | Earliest fit. "Long tasks are split into smaller blocks, but splits respect a minimum block size" ([behind][mo-behind]); the person sets "the desired minimum chunk duration" ([FAQ][mo-faq]) (d). No evenness setting was found. | Order only: "use blockers to create dependencies between tasks… Task A is always scheduled first" ([FAQ][mo-faq]) (d). Nothing about closeness. | Priority **ASAP**: "a special task state that overrides all other scheduling parameters" ([auto-scheduling][mo-auto]). **Hard deadline**: "Motion will schedule the task outside those hours to meet the deadline" ([auto-scheduling][mo-auto], [FAQ][mo-faq]) (d) | "lock the task manually if the time is critical"; calendar events "always override task blocks" ([behind][mo-behind]) (d) | None stated. "Tasks reschedule automatically if new meetings or conflicts arise" ([behind][mo-behind]) (d) |
| **Reclaim** (1.0 articles; in 2.0 "Tasks don't automatically become individual calendar events", [2.0][re-2]) | Priority P1 to P4; "Tasks with the same priority level will be prioritized by soonest due date" ([priorities][re-prio]) (d) | Stacked by default: "By default, Reclaim tries to schedule as many task sessions as possible in your workday." The **cooldown** setting spaces them: 30 minutes, 1 hour, 2 or 4 hours, or "Once per day" ([cooldown, 5 Feb 2025][re-cool]). Max duration is also used "to 'space out' your Tasks" ([tasks][re-tasks]) (d) | Not found. Cooldown does the opposite: it keeps the sessions of one task apart. | **Up Next**: "scheduled ASAP before everything else on your task list, overriding priority" ([tasks][re-tasks]) (d) | "Locked Tasks and Habits, no matter what their priority, will remain fixed in place" ([priorities][re-prio]) (d) | Not covered in the pages read |
| **SkedPal** | "Priority is a relative value that defines which tasks should get scheduled first" ([properties][sk-props]). A time-bound plan beats a higher-priority flexible one: "Since A is flexible and B must be done today, SkedPal schedules task B today" ([prioritization][sk-prio]) (d) | Earliest fit: without a budget it "tries to schedule the full duration of your task as soon as possible"; a budget is "the maximum hours per day or maximum hours per week" ([plan][sk-plan]); "you can set the minimum hours per day or per week for a project or task" ([zones][sk-zones]). Time-map colours are tried in order: green, then yellow, then red ([time maps][sk-maps]) (d) | **Sequential** sub-tasks: "They must be scheduled one after another. The order must be maintained" ([properties][sk-props]). **Dependencies** carry one gap field: "If you would like some gap between the dependent tasks, use this field"; a task tied to an event can be "right before", "right after" or "during" it ([dependencies][sk-dep]) (d). The gap is a minimum; no maximum distance. | No one switch. The advanced options say what gives way when a time-bound plan does not fit: see §E ([advanced][sk-adv]) (d) | Fixed-time plans "do not get rescheduled like other tasks with fuzzy planning" ([plan][sk-plan]) (d). Pinning a block by dragging is from a snippet of the calendar article (s). | Re-plan runs on "update schedule"; "Schedule my sequential tasks one at a time" places only the next step of a sequence ([advanced][sk-adv]) (d) |
| **FlowSavvy** | Free: by due date, ties by the order entered. Pro: Do ASAP, High, Normal, Low, then due date. It "may schedule a later task first if it fits a free block better" ([prioritizing][fs-prio]) (d) | **A setting**: `Settings > General > Workload distribution`. **Balanced**: "FlowSavvy tries to schedule roughly the same amount of work every day to avoid overly busy or light days." **Front-load**: as early as possible ([not scheduled][fs-notsched]). Inside a day it never spreads: "FlowSavvy does not spread out tasks during the day" ([spread][fs-spread]) (d) | Order only: task dependencies, a Pro feature ([fields][fs-fields]). A big task becomes a repeating task: "2hrs * 10 occurrences = 20hrs total" ([splitting][fs-split]) (d) | **Front-load**, and priority **Do ASAP**: "Do as soon as this task is allowed to be scheduled" ([prioritizing][fs-prio]). Balanced gives way by itself: "FlowSavvy front-loads tasks when they are close to missing their deadline or are overdue" ([not scheduled][fs-notsched]) (d) | A task with Auto-schedule off sits where the person put it ([fields][fs-fields]) (d) | Auto-recalculate on every change is the default (s). No stability rule found. |
| **Morgen** | A "Morgen Priority Factor"; overdue tasks are discounted, and "After a long period of being overdue, tasks will not be prioritized" ([guide][mg-guide]) (d). How the factor is computed is not on the page. | Fills Frames; "At most, the Planner can propose plans for the next 8 days"; may split long estimates into sessions; recommends "inflating time estimates by 20%" ([guide][mg-guide]) (d) | Not found | A missed task can be rescheduled ASAP, or the plan rearranged "to make room for the incomplete task" ([guide][mg-guide]) (d) | Events; travel-time blockers ([guide][mg-guide]) (d) | Nothing is stored until approved: "review and adjust it while in preview mode before choosing to approve and save it" ([guide][mg-guide]) (d) |
| **Akiflow** | None across days. Optimize keeps the existing order and shifts the tasks below the changed point ([optimizer][ak-opt]) (d) | Today only; neither feature plans across days, splits long tasks or reorders by priority ([optimizer][ak-opt]) (d) | Replanning suggests "the next slots of the same series or with the same project already planned in your calendar" ([time slots][ak-slots]) (d): closeness by project, as a suggestion | **ASAP**: one task into the first open slot today ([optimizer][ak-opt]) (d) | Calendar events, time slots, recurring instances, tasks above the changed one, completed tasks ([optimizer][ak-opt]) (d) | Nothing runs unasked; Undo in the toast ([optimizer][ak-opt]) (d) |
| **Trevor AI** | Two named strategies. **Simple (Sequential)**: "Predictable slot-filling approach. Schedules tasks in order by priority first, then by due date." **Adaptive**: "Uses machine learning to determine optimal scheduling" ([AI features][tr-ai]) (d) | A window of a day, 3 days, 4 days or a week ([AI features][tr-ai]) (d) | Not found | The Simple strategy is the dense one | Scheduling hours and scheduling blocks ([AI features][tr-ai]) (d) | Suggestions are accepted one by one or all ([AI features][tr-ai]) (d) |
| **Clockwise** | Not read: the product closed on 27 March 2026 ([site][cw]) (d) | | | | | |

**Notes**

- **One product ships evenness as a switch**, and with two values: FlowSavvy's Workload distribution, Balanced or
  Front-load. Its Balanced is per day ("roughly the same amount of work every day"), it does not hold near a deadline,
  and the help centre treats it as the likely cause when "tasks are not being scheduled, but there is plenty of space".
- **Everyone else is earliest-fit by default** and tames it with caps: a maximum per day or week (SkedPal budgets), a
  wait between sessions of one task (Reclaim cooldown), a maximum block (Reclaim), a minimum block (Motion, SkedPal,
  FlowSavvy).
- **Related work**: order is common (blockers, dependencies, sequential sub-tasks). Closeness is not: no page read
  offers "keep these within N days". SkedPal's gap is a minimum distance, and Reclaim's cooldown is a rule for keeping
  the pieces of one task apart.
- **Trevor names its predictable mode.** "Simple (Sequential)… Predictable slot-filling" beside an adaptive one is the
  closest thing read to a user-facing "clear and dense" switch.

### B. Open-source schedulers, from the code

| Project, file, function | Rule | Mark |
|---|---|---|
| **Anki** load balancer: `load_balancer.rs`, `LoadBalancer::find_interval`, `select_weighted_interval` ([file][anki-lb]) | A review may land on any day of its fuzz range. Each day gets a weight and one is drawn at random with a seed. In the code: a day with no cards gets weight 1.0; otherwise `(1 / card_count)^2.15 * (1 / target_interval)^3 * sibling_modifier * easy_days_modifier`. The doc comment above still says `(1 / (cards_due))**2 * (1 / target_interval)`, so comment and code differ. The interval term is there because "Without this, the load balancer ends up being very biased towards later days". Intervals over `MAX_LOAD_BALANCE_INTERVAL = 90` days are not balanced: "the need to balance is low". | (c) |
| **Anki** Easy Days: same file, `calculate_easy_days_modifiers`, `EasyDay::load_modifier` | A weekday is Normal 1.0, Reduced 0.5 or Minimum 0.0001. A Reduced day is switched to Minimum or Normal for this draw by comparing its count, divided by 0.5, with the other days' count per unit of their percentages. So a reduced day is a target share of the load, not a penalty. | (c) |
| **Anki** siblings: same file, `calculate_sibling_modifiers`, `SIBLING_MODIFIER_RANGE` | Cards of one note are pushed **apart**: a day that holds a sibling gets 0.000001, the days one to four away get 0.2, 0.4, 0.6, 0.8, and modifiers of several siblings multiply. "gently nudge siblings so they don't clump together". | (c) |
| **FSRS Helper** load balance: `reschedule.py`, `FSRS.load_balance`, `apply_fuzz` ([repo][fsrs]) | The same weights as Anki, `1 if r == 0 else (1 / (r**2.15)) * (1 / (delta_t**3))`, times an easy-days modifier, drawn with `random.choices`. The seed is per card: `random.seed(rotate_number_by_k(cid, 8) + reps)`, so the same card with the same history draws the same number. | (c) |
| **FSRS Helper** disperse siblings: `disperse_siblings.py`, `maximize_siblings_due_gap`, `find_max_min_gap_and_arrangement` | An exact max-min: each sibling has a window of allowed due days; a binary search over the gap finds the **largest minimum gap** for which every sibling fits its window; "Stable identities make the result independent of database/insertion order"; then each is pushed to the latest day that keeps the gap. | (c) |
| **FSRS Helper** flatten, advance, postpone: `README.md` | Flatten: "If the number of future due cards exceeds the limit, the cards are postponed." Advance and postpone sort cards so that "the deviation from the original review schedule is minimal while meeting the number of cards you set". | (c) |
| **Timefold** load balance: `DefaultLoadBalance.unfairness` ([solver][tf-lb]); docs ([fairness][tf-fair]) | `unfairness = sqrt( Σ (x_i − mean)² )`, kept incrementally and rounded to six digits. The docs define the aim as leximax in words: "A schedule is fair if the employee with most tasks has as few tasks as possible", then "the second most loaded employee", and warn that unweighted "the unfairness constraint will dominate the score". | (c), (d) |
| **Timefold** school timetabling: `TimetableConstraintProvider` ([quickstarts][tf-qs]) | `teacherTimeEfficiency`: +1 soft for each pair of a teacher's lessons on one day where one "isDirectlyFollowedBy" the other ("dislikes gaps between lessons"). `studentGroupSubjectVariety`: −1 soft when the same subject follows itself ("dislikes sequential lessons on the same subject"). `teacherRoomStability`: −1 per pair of a teacher's lessons in different rooms. | (c) |
| **Timefold** task assigning: `TaskAssigningConstraintProvider.minimizeMakespan` and the priority constraints | Makespan as a square: penalty `employee.getEndTime() * employee.getEndTime()` per employee, which also evens the employees' end times. Priority is a weight on the end time: `task.getEndTime() * 4` critical, `* 2` major, `* 1` minor. | (c) |
| **Timefold** maintenance scheduling: `beforeIdealEndDate`, `afterIdealEndDate`, `tagConflict` | A two-sided target date with very unequal weights: 1 per day early, 1,000,000 per day late. Jobs that share a tag are kept apart: 1,000 per shared tag and day of overlap. | (c) |
| **OptaPlanner** curriculum course (the ITC-2007 problem): `CurriculumCourseConstraintProvider` ([file][op-course]) | `minimumWorkingDays`: `ofSoft(5)` times the days short. `curriculumCompactness`: `ofSoft(2)` for each lecture of a curriculum with no lecture of that curriculum in the timeslot before or after on the same day. `roomStability`: `ONE_SOFT`. `roomCapacity`: `ofSoft(1)`. | (c) |
| **OR-Tools** shift scheduling: `shift_scheduling_sat.py`, `add_soft_sum_constraint`, `add_soft_sequence_constraint` ([file][or-shift]) | A sum with a soft and a hard bound on each side: `delta == soft_min - sum_var`, `excess = max(delta, 0)`, cost `min_cost * excess`, and the same above `soft_max`. A run of consecutive shifts gets the same treatment, with a linear penalty on the length below `soft_min` or above `soft_max`. All penalties go into one weighted sum. | (c) |
| **UniTime** cpsolver: `GroupConstraint.ConstraintType` ([file][ut-group]) | Day-level relations between classes, each usable as required, preferred, discouraged or prohibited. **Back-To-Back Day**: "Classes must be offered on adjacent days". **Next Day**: "The second class has to be placed on the following day of the first class (if the first class is on Friday, second class have to be on Monday)". **Two Days After**. **More Than 1 Day Between**: "must have two or more days in between". **Max Workdays Range**: "between any first meeting and any last meeting of all classes in the constraint there cannot be more N - 2 work days in between… Days during weekends… and during holidays are not counted". **Precedence**. **At Most N Hours A Day**. **Work Day**: "no more than given number of hours between the start of the first class and the end of the class one on any day". | (c) |
| **fluid-calendar**: `SlotScorer.scoreSlot`, `scoreProjectProximity`, `scoreTimePreference`; `SchedulingService.scheduleMultipleTasks` ([repo][fluid]) | Greedy. Tasks are sorted by their best slot score, then each takes its best free slot. The score is a weighted average with fixed weights: deadline proximity 3.0, priority 1.8, energy match 1.5, time preference 1.2, work hours 1.0, buffer 0.8, **project proximity 0.5**. Project proximity, only when the setting `groupByProject` is on, is `exp(-closestDistance / 4)` in hours to the nearest scheduled task of the same project. Without a time preference, earlier wins: `exp(-(ln 2 / 7) * daysToSlot)`, "Decay to 0.5 over a week". Tasks with `scheduleLocked` are left out. | (c) |
| **Clock Panda**: `OptimizationConstraintsProvider` ([repo][cpanda]) | A Timefold model with hard, medium and soft levels. `personalTaskShouldBeScheduledAsSoonAsPossible`: soft penalty of the minutes from the start of the range to the task's start, doubled for high priority. `existingFocusTimeShouldOnlyBeMovedIfTheyGiveMoreFocusTime`: a flat medium penalty of 30 for every existing focus block that changed, so a block moves only when the move buys more than 30 minutes. | (c) |
| **Super Productivity**: `createScheduleDays`, `getTasksWithinAndBeyondBudget` ([dir][sp-dir]) | No optimisation. Unscheduled tasks flow in list order into each day's remaining budget; the first task that does not fit, and everything after it, goes to the next day (`beyond`). Order is the person's; density is total. | (c) |
| **Taskwarrior** urgency ([docs][tw-urg]) | A weighted sum for ordering only, never placing: next 15.0, due 12.0, blocking 8.0, priority H 6.0, M 3.9, L 1.8, scheduled 5.0, active 4.0, age 2.0, waiting −3.0, blocked −5.0. | (d) |
| taskcheck | "parses your pending and waiting tasks sorted decreasingly by urgency and tries to schedule them in the future" | (s) |

**Notes**

- **No code read uses min-max alone for an even load.** Anki weights each candidate day by about the inverse square of
  its load; Timefold scores the root of the summed squared deviations and describes the aim as leximax; OR-Tools
  penalises the distance outside a soft band per period.
- **Randomness is seeded by identity** where it is used (Anki's `fuzz_seed`, FSRS Helper's card id plus repetitions),
  which is how a randomised balancer still answers the same twice.
- **Keeping apart is coded more often than keeping together.** Anki and FSRS Helper disperse siblings, Timefold's
  school example penalises a subject following itself, its maintenance example separates jobs with a shared tag. Keeping
  together as a scored aim was found in three places: UniTime's day relations, the ITC-2007 compactness rule, and
  fluid-calendar's `groupByProject`.
- **A price for moving** exists in code once: Clock Panda's flat 30 per moved block.

### C. Project-management levelling

| Product | Switches | What the docs warn about | Source |
|---|---|---|---|
| **Microsoft Project**, Level Resources | **Leveling order**: ID Only; Standard, which looks at "predecessor relationships, slack (more slack is delayed first), start dates (later starts are delayed first), priorities, and constraints"; Priority, Standard, which checks priority first. **Look for overallocations on a … basis**: minute, hour, day, week or month; a coarser period flags fewer overloads. **Level only within available slack**: "Prevents the finish date of your project from being delayed." **Leveling can create splits in remaining work**, also per task. **Leveling can adjust individual assignments on a task**. **Clear leveling values before leveling**: left off, only new overloads are rescheduled. **Level entire project** or a date range. Priority **1000** means "do not level". | With slack-only on, "you may get error messages indicating that Project can't level the entire schedule". Levelling only delays or splits: "Project doesn't change who is assigned to each task". A task with an actual start is not delayed, though its remaining work may be split. The result is read in the Leveling Gantt view; **Clear Leveling** undoes it. | [dialog][msp-dialog], [level][msp-level] (d) |
| **Primavera P6**, Level Resources | **Leveling priorities**: an ordered list of fields; "Priorities are used only when more than one activity competes for the same resource at the same time"; a tie falls to the Activity ID (s). **Level resources only within activity Total Float**: "delay activities with resource conflicts only up to their late finish date". **Preserve minimum float when leveling**. **Max percent to over-allocate resources**: "This increased resource availability is used to level if resources on an activity cannot be leveled after using up the activity's float limit." **Preserve scheduled early and late dates**. **Automatically level resources when scheduling**. **Log to file**. | The over-allocation percent is the documented second step after float runs out: a stated order of giving way. | [dialog][p6-dialog] (d) |
| **OmniPlan** | Level on demand or "whenever a change is made, if Project ▸ Automatically Level Resources is selected". Tasks competing for a resource are ordered by: 1 "Requirements to end by a certain time", 2 "Task Priority", 3 "Position in the task outline; tasks that are higher in the outline are scheduled earlier". Allow Splitting with a minimum duration (s). **Reschedule** moves only "tasks with incomplete work that was scheduled for before the date you specify". | Without levelling, as-soon-as-possible scheduling means "resources may end up overutilized". | [3.6 manual][omni] (d) |
| **LiquidPlanner Classic** | No levelling step: dates come from the ranged estimate, the owner's availability and the "order that your work is placed in, from top to bottom". "your top priority task is scheduled to start on the current day", and each next one starts when the one above can finish. | A deadline never moves work: "Deadline dates drive alerts to let you know when you're at risk of missing a deadline." | [priority-based scheduling][lp-prio] (d) |
| **Linear** cycles | "Open issues generally roll over automatically." Capacity "is calculated from the velocity of the previous three completed cycles". | "There is no way to keep unfinished issues in a closed cycle." Rollover is not balancing: everything unfinished goes to the next cycle, whatever its capacity. | [cycles][lin-cycles] (d) |
| **ClickUp** | Reschedule dependencies shifts waiting tasks "by the same number of days" as the blocker moved (s). Workload view shows capacity; no automatic rebalance was found (s). | | search of help.clickup.com (s) |
| **Asana** | Workload shows a red bar over capacity; rebalancing is by dragging (s). | | search of asana.com (s) |
| monday.com, Smartsheet | Not found | | — |

**Notes**

- **Levelling is not evening.** In every tool read, "level" means remove overloads above a capacity by delaying or
  splitting. None fills valleys, and none has an "even" objective. The even-load idea is the scheduler products' and
  the timetabling literature's, not project management's.
- **The useful switches for this planner are three**: the bucket overload is measured in (day or week), whether the
  finish may move (slack only), and whether work may be split.
- **Incremental versus from scratch is one checkbox** in Microsoft Project (`Clear leveling values before leveling`),
  and the per-task opt-out is a priority value (1000).

### D. Method literature

#### Objective functions for an even load

Let `h_w` be the load in period `w`, `W` periods, total `H`, mean `m = H / W`.

| Objective | As an integer program | Shape it gives | Source |
|---|---|---|---|
| **Minimise the maximum** | `P ≥ h_w` for all `w`; minimise `P` | Cuts the highest period down to the best possible peak and says nothing of the rest: every plan with that peak is equally good, so valleys and second peaks are left to later tie-breaks. It never fills an empty period. | (m). `docs/rebalancing.md` uses this twice (`Pw`, `Pd`). |
| **Lexicographic min-max** (leximax) | Solve min-max, fix the peak, minimise the next highest, and so on; or minimise the sum of the `k` largest for `k = 1 … W` | The peak, then the second peak, and on down: the flattest profile in the strict sense. Costs up to `W` solves, or `W²` extra variables. | Timefold defines fairness this way in words ([docs][tf-fair]) (d). "the so-called lexicographic maximin optimization (max-min fairness)" as the standard equitable model: Ogryczak et al. 2014 ([abstract][ogry]) (c, abstract only) |
| **Sum of squares** | Minimise `Σ h_w²`. With `H` fixed this equals minimising `Σ (h_w − m)²`. On a half-hour grid `h_w` takes few values, and the square is convex, so tangent rows `z_w ≥ a_k · h_w + b_k` make it linear without extra binaries. | Penalises each period by the square of its distance, so one period 4 h over costs as much as four periods 2 h over. Peaks and valleys are both pulled in. A single number that trades a peak against several smaller bumps: it is not lexicographic. | Timefold's code: `sqrt(Σ (x_i − mean)²)` ([file][tf-lb]) (c). Anki's weight `(1/count)^2.15` is the greedy counterpart ([file][anki-lb]) (c). The equality is arithmetic (m). |
| **Sum of absolute deviations** | `h_w − m = p_w − n_w`, `p_w, n_w ≥ 0`; minimise `Σ (p_w + n_w)` | Linear and cheap. Indifferent between one period 4 h off and four periods 1 h off, so it allows one bad week if the rest are exact. Usually paired: minimise the largest deviation first, then the sum. | OR-Tools writes the banded version, `excess = max(soft_min − sum, 0)` and `max(sum − soft_max, 0)` ([file][or-shift]) (c) |
| **Minimise the range** | `U ≥ h_w ≥ Lo`; minimise `U − Lo` | Two variables. Ignores everything between the extremes; one unavoidable empty period (a holiday week) sets `Lo = 0` and the objective stops working unless such periods are left out. | (m) |
| **Soft band per period** | `under_w ≥ lo_w − h_w`, `over_w ≥ h_w − hi_w`; minimise a cost on both | The person's own words ("between 2 and 4 hours a week"). A minimum above zero is the only form here that forbids an empty week outright. | OR-Tools `add_soft_sum_constraint` ([file][or-shift]) (c); XHSTT Limit Busy Times and Limit Workload ([docs][xhstt]) (d); SkedPal minimum and maximum hours per day or week ([zones][sk-zones]) (d) |

XHSTT names the cost-function choice outright: a constraint's cost is `Weight * CostFunction(Deviations)`, with
`Sum`, `SumSquares`, `SquareSum`, `SumSteps` (how many deviations are positive) and `StepSum` (whether any is)
([docs][xhstt]) (d). The same deviation list gives five different shapes depending on that one word.

#### Curriculum-based course timetabling (ITC-2007, Track 3)

The official report did not load. The four soft components, as the track's authors restate them: the objective
"penalize[s] the following cases: (i) the capacity of the room assigned to a lecture is less than the number of
students attending the course, (ii) the lectures of a course are not spread into the given minimum number of days,
(iii) a lecture is isolated, i.e., not adjacent to any other in the same curriculum, (iv) the lectures of a course are
not given all in the same room" (Ceschia, Di Gaspero and Schaerf 2022, §3.3, [arXiv][edutt]) (c).

| Name | What is counted | Weight, as OptaPlanner codes the benchmark ([file][op-course]) (c) |
|---|---|---|
| Minimum Working Days | For a course, the days short of its minimum number of days | 5 per day short |
| Curriculum Compactness (isolated lectures) | Each lecture of a curriculum with no lecture of the same curriculum in the timeslot before or after, same day | 2 per isolated lecture |
| Room Stability | Lectures of a course outside one room | 1 |
| Room Capacity | Students over the room's seats | 1 |

Two things matter here. **Spread and compactness sit in one objective and pull opposite ways**: the lectures of one
*course* are pushed onto several days, while the lectures of one *curriculum* are pushed next to each other inside a
day. And **an isolated lecture is defined by its neighbours**, not by a distance: the penalty is per lecture that has
no neighbour, which is how "torn" can be counted without a span.

#### Spacing and grouping constraints between related events

| Constraint | Definition | Source |
|---|---|---|
| Spread Events (XHSTT) | The number of events of an event group that start in each chosen time group lies between a minimum and a maximum; the deviation is the distance outside | [docs][xhstt] (d) |
| Cluster Busy Times (XHSTT) | The number of time groups (days) in which a resource has at least one time lies between a minimum and a maximum | [docs][xhstt] (d) |
| Limit Idle Times (XHSTT) | The idle times of a resource, a free time with busy times both before and after it in the same time group, lie between a minimum and a maximum | [docs][xhstt] (d) |
| Split Events, Distribute Split Events (XHSTT) | How many sub-events an event may be split into and how long each may be; how many sub-events of one given duration there must be | [docs][xhstt] (d) |
| Avoid Split Assignments (XHSTT) | The events of a group take the same resource; "The deviation is the number of distinct resources above 1." It is about who, not when. | [docs][xhstt] (d) |
| Link Events (XHSTT) | The events of a group are at the same times | [docs][xhstt] (d) |
| Back-To-Back Day, Next Day, Two Days After, More Than 1 Day Between, Max Workdays Range, Precedence (UniTime) | Quoted in §B. Each takes a level from required to prohibited, so "next day" as a preference and "not adjacent" as a prohibition are one type. | [file][ut-group] (c) |
| SameDays, MinGap, MaxDays, MaxDayLoad, MaxBreaks, MaxBlock (ITC-2019) | **Not read**: the format page returned no content | — |
| Order Events (XHSTT) | **Not on the page read**: the reader reported no such section | — |

#### Stability

- **Minimal perturbation problem.** "The minimal perturbation problem incorporates these changes, along with the
  initial solution, as a new problem whose solution must be as close as possible to the solution of an initial
  problem." What is minimised: "the number of additional perturbations… given by subtraction of the final number of
  perturbations and the number of input perturbations", or in the other reading the number of "variables in initial
  and new problem which were assigned differently" (Müller and Rudová, PATAT 2004, abstract and §3.1, [PDF][mpp]) (c).
  The count is of changed assignments; the changes the input forces are not charged.
- **Freezing under a rolling horizon.** "One method of achieving stability is to freeze some portion or all of the
  MPS. While freezing the MPS can limit the number of schedule changes, it can also produce an increase in production
  and inventory costs." Simulation "suggest[s] that freezing up to 50% of the planning horizon has a marginal effect
  on production and inventory cost under a wide range of operating conditions" (Sridharan, Berry and Udayabhanu 1987,
  abstract, [Crossref][srid]) (c, abstract only). That is a result about production lots, not study sessions; what
  carries over is the mechanism, a frozen near part and a free far part.

#### Spacing versus massing, for the study side

What the papers measured, not what they are taken to mean. Cepeda et al. 2006 pooled "839 assessments of distributed
practice in 317 experiments located in 184 articles" on verbal recall and found that "the ISI producing maximal
retention increased as retention interval increased" ([Europe PMC][cep06]) (c, abstract). Cepeda et al. 2008 taught
"more than 1,350 individuals" a set of facts, gave one review "after a gap of up to 3.5 months" and a final test "at a
further delay of up to 1 year": "an increase in the interstudy gap at first increased, and then gradually reduced,
final test performance", and "the optimal gap declined from about 20 to 40% of a 1-week test delay to about 5 to 10%
of a 1-year test delay" ([Europe PMC][cep08]) (c, abstract). Kornell and Bjork 2008 had people study paintings by
several artists either one artist at a time or interleaved; "induction profited from spacing, even though massing
apparently created a sense of fluent learning: Participants rated massing as more effective than spacing, even after
their own test performance had demonstrated the opposite" ([Europe PMC][kor08]) (c, abstract). Rohrer and Taylor 2007,
by the university record's summary, found in two experiments with college students that practice spread over sessions
beat massed practice, and mixed problem types beat grouped ones, each on a test a week later ([record][rohrer]) (d,
paraphrase; the abstract itself was not read). **All four are about studying the same material again, or about
examples of the same categories.** None measured parts 1/3, 2/3 and 3/3 of one topic, where each part is new
material that builds on the one before. So they bear on where a *review* of a topic goes, and on whether two courses
should alternate, and they do not settle how far apart the parts of one topic should sit (m).

### E. "Force" and dense modes

| Product | What it is called | What gives way, in order | How the person is told | Source |
|---|---|---|---|---|
| Motion | Priority **ASAP**; **Hard deadline** on a task | ASAP ignores priority and due date. A hard deadline gives up the working hours: "Motion will schedule the task outside those hours to meet the deadline". If it still does not fit: "the task is flagged as unschedulable (State = Could not fit)" and "remains unscheduled until you adjust its parameters". | A warning on the task; "To prevent this… disable the hard deadline" | [auto-scheduling][mo-auto], [behind][mo-behind], [FAQ][mo-faq] (d) |
| SkedPal | No single name; the group "When there isn't enough time in the intended timeframe" | Four separate checkboxes: **Do not use buffer**; **Extend my Time Map(s) automatically**; **Ignore my time budgets**; **Ignore the Minimum Block Length**. Besides them: **Re-plan missed tasks** and **Postpone unschedulable time-bound plans**, which move the date instead. The page lists them in that order but does not say they apply in that order. | Tasks it cannot fit go to Suggestions: "a suggestion is made to reconsider your plans" | [advanced][sk-adv], [plan][sk-plan] (d) |
| FlowSavvy | **Front-load**; priority **Do ASAP** | Balanced gives way by itself "when they are close to missing their deadline or are overdue". A start date still holds for Do ASAP. | The page speaks of tasks that are orange or red | [not scheduled][fs-notsched], [prioritizing][fs-prio] (d) |
| Reclaim (1.0) | **Up Next** | Overrides priority; locked tasks and habits still hold | — | [tasks][re-tasks], [priorities][re-prio] (d) |
| Akiflow | **ASAP** | Nothing gives way: today only, greyed out when no slot exists | The option is greyed out | [optimizer][ak-opt] (d) |
| Trevor AI | Strategy **Simple (Sequential)** | Nothing: fills the scheduling hours in priority order | Suggestions to accept | [AI features][tr-ai] (d) |
| Morgen | Reschedule **ASAP**, or rearrange the plan | The current plan, on approval | "you will be shown the recommended rescheduled time so you can approve it" | [guide][mg-guide] (d) |
| Microsoft Project | Levelling with **Level only within available slack** off; **splits in remaining work** on | First delay, then split; the finish date moves unless slack-only is on, and then levelling may stop short | An error that it "can't level the entire schedule"; the Leveling Gantt view | [dialog][msp-dialog], [level][msp-level] (d) |
| Primavera P6 | **Max percent to over-allocate resources** | Float first, then availability raised by the stated percent | A log file | [dialog][p6-dialog] (d) |
| LiquidPlanner | The default: the top item "is scheduled to start on the current day" | Nothing; a deadline only alerts | An at-risk alert | [lp][lp-prio] (d) |
| Clock Panda (code) | "Personal tasks should be scheduled as soon as possible" | A soft aim under every hard and medium one | — | [repo][cpanda] (c) |
| Super Productivity (code) | The only mode: fill the day's budget, the rest flows on | Nothing | — | [dir][sp-dir] (c) |

"Compress" and "crash" (shortening work by adding resources) and "catch-up" as a named scheduling mode were **not
found** on any page read; OmniPlan's Catch Up button sets completion to a date and moves nothing. The words rivals
actually use are **ASAP**, **Front-load**, **Up Next**, **Hard deadline** and **Simple (Sequential)**.

**The pattern.** A force mode in these products is two separate things: an **aim** (earliest, in priority order) and a
**list of limits that may be broken, each its own switch** (hours, budget, block length, buffer, the finish date).
SkedPal and P6 are the two that expose the list. Nobody was found that documents the order in which several limits
give way together.

### Against docs/rebalancing.md

#### Gap 1: sessions are not spread uniformly

**What the program does today.** Evenness is built into the targets and is not an aim of its own. A session's target
`τ_i` comes from a rhythm counted in *sessions per study day* ("The rhythm", "The target of each session"); the second
aim keeps each session close to its target, `Σ len_i · |d − τ_i| · y_i_d`. Load appears only as two peaks: `Pw`, "the
heaviest week: everything that counts, this calendar included", and `Pd`, "the calendar's heaviest day" ("Variables",
"The order of aims"), both ranked below the rhythm. Three stated properties then allow an uneven result (m, my reading
of the doc):

- The rhythm counts sessions, not hours: a 2 h lab and a 1 h session are one step each, so equal steps give unequal
  weeks.
- After a stretch without room "the rhythm starts again from the day it lands on" and lost days are "never made up
  for" ("The rhythm", guarantee "No crunch to catch up"): an empty week stays empty by design.
- A minimised maximum shapes one week only, and that week is measured over all calendars: "the week counts every
  calendar, and other courses are rarely spread evenly" ("Why the week does not come first"). No row measures the
  course's own load per week against its mean, and no row forbids an empty week.

**Formulations others use**

| # | As rows and objective | Side effects | Who ships it, and under what name |
|---|---|---|---|
| 1a | **Deviation from a per-week share.** `h_w = Σ_(d ∈ w) L_d`. Share `m_w = H · room_w / Σ room`, with `room_w` the week's `left_w` or free hours, so a holiday week owes less. `h_w − m_w = p_w − n_w`, `p_w, n_w ≥ 0`, `D ≥ p_w + n_w`. A level "evenness": minimise `D`, then `Σ (p_w + n_w)`. | Needs a fixed set of weeks. Towards a deadline that is the weeks before it; at a rhythm the finish is free, so the set must come from the targets' finish, or the aim rewards finishing later. Ranked above the rhythm it undoes RB-no-crunch, since making up a lost week *is* evening the weeks. With `h_w` over the course alone it ignores a week other courses fill; over everything it reproduces the January problem the doc describes. | FlowSavvy **Workload distribution: Balanced** ("roughly the same amount of work every day") ([help][fs-notsched]). Anki **Easy Days**, where each weekday has a share of the load ([file][anki-lb]). |
| 1b | **Sum of squares, or leximax.** Minimise `Σ z_w` with `z_w ≥ a_k · h_w + b_k` for the tangents of `h²` at the half-hour values. Or leximax: after `Pw`, add a level for the second heaviest, and on. | One number hides which week is bad. Squares trade one peak for many bumps, so the heaviest week can end above its min-max value unless `Pw` stays a level above it. Leximax adds a solve per week of the horizon; the doc's 2 s per level makes that a time question. | Timefold **load balance** collector, `unfairness` ([docs][tf-fair], [file][tf-lb]). Anki's balancer in greedy form. No consumer product names it. |
| 1c | **A band per week.** `under_w ≥ lo − h_w`, `over_w ≥ h_w − hi`, both ≥ 0. Hard or a level: minimise `Σ under_w`, then `Σ over_w`. With `lo > 0` this is "no empty week between the first and the last session". | `lo` must give way in a week with no room (`left_w = 0`, days off), or the program is infeasible: make it soft, or set `lo_w = min(lo, room_w)`. A band is two more numbers for the person to choose. | SkedPal **budgets**: maximum per day and week on a zone, "minimum hours per day or per week for a project or task" ([zones][sk-zones]). Reclaim **cooldown**, "Once per day" ([announcement][re-cool]). OR-Tools `add_soft_sum_constraint`. ITC-2007 **Minimum Working Days**. |
| 1d | **Make the rhythm count hours.** No new rows: `targetDays` steps by `len_i` (a 2 h session takes two steps of a 1 h rhythm), so equal steps mean equal hours. | Changes every target and so every worked number in the doc. Sessions stop being evenly spaced by count, which the dialog's rhythm names ("one a day") promise. | LiquidPlanner and Super Productivity place by hours against a daily capacity, never by count ([lp][lp-prio], [dir][sp-dir]). |

#### Gap 2: connected sessions get split far apart (wanted as an option)

**What the program does today.** Parts of a topic are tied only by order: `order_i_d`, `Y_(i+1)_d ≤ Y_i_d` ("Rows").
The rhythm then puts each session `gap` study days after the one before it, whatever topic it belongs to, so at one
session every three study days the three parts of a topic span six study days, and a full week or a course of higher
priority between them widens that ("The rhythm", "Several courses"). The one place the program already keeps pieces
together is sittings: "in the rhythm they count as one session (RB-split-pace): a sitting after the first aims at the
day of the one before it and does not move the rhythm on" ("Sittings"). `docs/reschedule-research.md` has R8, "A topic
stays together", and its ruling 6 asks whether to "only count torn topics, or make keeping them together an aim"; I
read its heading and that ruling, not its body.

**Formulations others use**

| # | As rows and objective | Side effects | Who ships it, and under what name |
|---|---|---|---|
| 2a | **Parts aim at consecutive days.** No new rows: in `rhythmDays` a part after the first aims at the next study day after the part before it, and the rhythm steps once per topic. This is the sittings rule with "same day" replaced by "next day". | The course's pace is then per topic, so a rhythm of "one a day" with three-part topics is three sessions in three days, then a pause: the week's load becomes lumpy, against gap 1. Under a day limit or a full week the parts still drift, because a target is only an aim. | SkedPal **sequential** sub-tasks ("scheduled one after another") ([properties][sk-props]). Akiflow's replan to "the next slots of the same series or with the same project" ([slots][ak-slots]). |
| 2b | **A span limit per topic.** For topic `g` with first part `a` and last part `b`, and at most `S` study days between: `Y_b_(d+S) ≥ Y_a_d` for every `d`. It reads "once `a` is placed, `b` is placed within `S` days", and it has the shape of the existing `order` rows, which the doc chose because their relaxation is tight. As an aim: `torn_g ≥ Y_a_d − Y_b_(d+S)`, binary, minimise `Σ torn_g` (count torn topics); or `over_g ≥ t_b − t_a − S`, minimise `Σ over_g` (how far torn). | Hard, it can leave sessions out or late where a soft aim would not: a topic that cannot fit whole in a week waits for the next one and everything behind it waits too (`order`). `Y_b_(d+S) ≥ Y_a_d` also forces `b` to be placed if `a` is, which clashes with `tail` when the end of the course is left out: the last topic needs an exception. Counting uses one binary per topic; the `t`-based form reuses the day index the doc calls weak. | UniTime **Max Workdays Range**, **Next Day**, **Back-To-Back Day**, each as required or preferred ([file][ut-group]). In consumer schedulers: nobody. |
| 2c | **Penalise the isolated part.** Part `i` of a topic is isolated when no other part of its topic is on its day or the study day next to it. `iso_i ≥ y_i_d − Σ_(j ∈ topic, j ≠ i) (y_j_(d−1) + y_j_d + y_j_(d+1))` for every `d`, `iso_i ≥ 0`; minimise `Σ iso_i`. | A row per part and day: for 111 sessions over a year's reach that is tens of thousands of rows, where 2b needs one per topic and day. A three-part topic placed as two together and one apart costs 1, the same as any other single stray; it does not say how far the stray is. | ITC-2007 **Curriculum Compactness** (isolated lectures) ([survey][edutt], [code][op-course]). Timefold `teacherTimeEfficiency`, as a reward for adjacency ([quickstarts][tf-qs]). |
| 2d | **Reward closeness in the score.** A cost per pair of consecutive parts that grows with their distance: `Σ_g Σ_(parts) c · (t_(i+1) − t_i)`. | A weight to tune against the rhythm, which the doc avoids on principle ("there are no weights to tune"); as its own level it is 2b's `over_g` with `S = 0`. | fluid-calendar setting **`groupByProject`**: `exp(-distance / 4 h)` at weight 0.5 of 9.8 ([file][fluid]). |

**The evidence caveat.** The option is defensible as an option. The spacing papers in §D measured repeated study of
the same material, which in this planner is the reviews, and reviews are already outside re-balancing ("What moves").
What an option to keep parts together costs is measurable in the program's own terms: heavier days and a lumpier week.

**The opposite is the more common product feature.** Reclaim's cooldown, Anki's sibling dispersal, FSRS Helper's
"Disperse Siblings" and Timefold's subject-variety rule all keep related items *apart*. If the option ships, its
counterpart ("at least N days between parts") is the same rows with the inequality turned, which is how UniTime makes
one type serve both.

#### Gap 3: no "force" mode that packs denser and more predictably

**What the program does today.** Towards a deadline the aim is the opposite of dense: "the **slowest** rhythm that
still has every session before the deadline" ("The target of each session"). At a rhythm the densest offer is three a
day. "Earliest days, `Σ t_i`" is the last level, a tie-break ("The order of aims"). Limits give way in one place only:
`over_w`, when going over the budget is allowed. More room is offered as separate what-ifs, "one way at a time":
`over-budget`, `saturday`, `weekend`, `longer-days`, each "solved in full", never combined ("The options"). The doc
states the design intent plainly: "A greedy pass that puts each session in the first free place piles sessions up at
the start… That is exactly the result this feature must not give" ("Why three steps"). So a force mode is a new mode
beside the two, not a setting of either. The piece it needs exists: `earliestDays`, "the rhythm without a gap: each
session on the first day from the previous session's day where it fits", already proven to be the earliest any valid
placement can put each session.

**Formulations others use**

| # | As rows and objective | Side effects | Who ships it, and under what name |
|---|---|---|---|
| 3a | **Earliest as the aim.** A third target mode whose levels are: fewest left out; earliest finish, minimise `t_(n−1)`; then `Σ len_i · t_i`; then the peaks; then staying put. With one course, `earliestDays` is already the answer to the first three, so the mode needs no solve; with several courses the program decides who gets the early days, in priority order. | The crunch the feature was built to remove, now on purpose: days filled to `cap_d`, weeks to `left_w`. Predictable in the sense the owner asks for: the rule is one sentence ("each session on the first day it fits"), and the answer can be checked by eye. | Motion **ASAP**; Reclaim **Up Next**; FlowSavvy **Front-load** and **Do ASAP**; Akiflow **ASAP**; Trevor **Simple (Sequential)**: "Predictable slot-filling approach"; LiquidPlanner's default; Clock Panda's soft constraint; Super Productivity's only mode. |
| 3b | **Fewest study days used.** `use_d ≥ y_i_d` for all `i`, binary; minimise `Σ use_d` after the finish. Dense in the other sense: whole days left free, the used days full. | Works against the day peak `Pd` and against the "one window each first" rule of step 3. Needs a cap the person accepts as a full day, or it stacks to the day limit. | XHSTT **Cluster Busy Times**: the number of days with any work, between a minimum and a maximum ([docs][xhstt]). No consumer product. |
| 3c | **An ordered list of limits that may be broken.** One slack variable per limit: `over_w` (the week's budget, exists), `overd_d` (the day limit), `ext_d` (hours past the study window), `wk_d` (a weekend day used). Each sum is its own level, in an order the person sees, right after left-out and late. This turns the four what-ifs into one solve that uses the mildest break that suffices. | The order of the levels *is* the policy, and no source read documents one to copy. Each break needs its line in the report, or the result is less clear than today. A hard deadline that reaches outside the hours is what Motion's own FAQ fields as a complaint: "Motion scheduled one of my tasks outside the assigned schedule - what's going on?" | SkedPal's four checkboxes: **Do not use buffer**, **Extend my Time Map(s) automatically**, **Ignore my time budgets**, **Ignore the Minimum Block Length** ([advanced][sk-adv]). Motion **Hard deadline** ([FAQ][mo-faq]). P6 **Max percent to over-allocate resources**, used "after using up the activity's float limit" ([dialog][p6-dialog]). Microsoft Project **Level only within available slack**, off ([dialog][msp-dialog]). |
| 3d | **Pin the near part, move the rest.** Sessions in the first `K` study days, or ones the person locked, are fixed ground (`y_i_(own_i) = 1`); or a cost per move, `Σ (1 − y_i_(own_i))`, ranked above the pace so a session moves only for a reason that outranks staying. | A pin can make the rest late or leave it out, so the report must name the pin as the cause. A move cost above the pace makes a re-balance that changes the rhythm do very little. The doc already claims "asking the same again moves nothing"; a pin adds stability between *different* asks, which no guarantee there covers. | Microsoft Project priority **1000** ("do not level") and **Clear leveling values before leveling** off ([dialog][msp-dialog]). Reclaim **locked**; SkedPal pin and fixed-time plans; fluid-calendar `scheduleLocked`; Clock Panda's flat 30 per moved block ([repo][cpanda]). The measure itself: the number of changed assignments (Müller and Rudová, [PDF][mpp]); freezing part of a rolling horizon (Sridharan et al., [abstract][srid]). |

**How they tell the person.** A state on the item (Motion: "Could not fit"), an error on the run (Microsoft Project:
"can't level the entire schedule"), a log (P6), a list of proposals (SkedPal Suggestions), a colour (FlowSavvy), an
alert without action (LiquidPlanner). The repo's `reasons` and `options` already do more than any of these for the
cases it has; a force mode would add one reason per limit broken in 3c.

#### Where the three meet

They pull against each other, and the sources show it rather than resolve it: ITC-2007 carries spread and compactness
as two priced terms of one objective; FlowSavvy's Balanced silently becomes Front-load near a deadline; Timefold warns
that an unweighted fairness term "will dominate the score". In this program's terms, 2a and 3a both make weeks
lumpier, which is what gap 1 complains of, and 1a ranked high undoes "no crunch". Each therefore has to be a level
with a stated rank, and the rank is the decision (m).

[mo-auto]: https://www.usemotion.com/help/time-management/auto-scheduling
[mo-behind]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/how-auto-scheduling-works-behind-the-scenes
[mo-considers]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/what-auto-scheduling-considers
[mo-howto]: https://www.usemotion.com/help/time-management/auto-scheduling/auto-scheduling-how-to-guide
[mo-faq]: https://www.usemotion.com/help/project-management/task/task-scheduling-faq
[re-tasks]: https://help.reclaim.ai/en/articles/5108936
[re-prio]: https://help.reclaim.ai/en/articles/4292868
[re-cool]: https://updates.reclaim.ai/announcements/ann_Ou333QhXq2l0U
[re-2]: https://help.reclaim.ai/en/articles/16558552-reclaim-2-0-tasks-overview
[sk-toc]: https://docs.skedpal.com/
[sk-props]: https://docs.skedpal.com/understanding-task-properties
[sk-plan]: https://docs.skedpal.com/planning/setting-a-plan-for-a-task
[sk-prio]: https://docs.skedpal.com/board/how-prioritization-works-in-skedpal
[sk-maps]: https://docs.skedpal.com/introduction-to-time-maps
[sk-adv]: https://docs.skedpal.com/scheduling-preferences/advanced-options
[sk-dep]: https://docs.skedpal.com/planning/setting-dependencies-between-tasks
[sk-zones]: https://docs.skedpal.com/zones/introduction-to-zones-and-budgets
[fs-spread]: https://help.flowsavvy.app/en/articles/7953858-why-are-tasks-scheduled-right-after-each-other-instead-of-spread-out-throughout-the-day
[fs-notsched]: https://help.flowsavvy.app/en/articles/7065979-tasks-are-not-being-scheduled-but-there-is-plenty-of-space
[fs-prio]: https://help.flowsavvy.app/en/articles/8932012-how-to-prioritize-auto-scheduled-tasks
[fs-fields]: https://help.flowsavvy.app/en/articles/8054847-creating-or-editing-an-event-or-task
[fs-split]: https://help.flowsavvy.app/en/articles/7898385-how-to-split-up-large-tasks-projects
[mg-guide]: https://www.morgen.so/guides/plan-your-day-using-the-ai-planner
[ak-opt]: https://product.akiflow.com/help/articles/3161671-schedule-optimizer
[ak-slots]: https://product.akiflow.com/help/articles/3089241-time-slots
[tr-ai]: https://docs.trevorai.com/ai-features
[cw]: https://www.getclockwise.com/
[anki-lb]: https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/load_balancer.rs
[fsrs]: https://github.com/open-spaced-repetition/fsrs4anki-helper
[tf-fair]: https://docs.timefold.ai/timefold-solver/latest/constraints-and-score/load-balancing-and-fairness
[tf-lb]: https://github.com/TimefoldAI/timefold-solver/blob/main/core/src/main/java/ai/timefold/solver/core/impl/score/stream/collector/DefaultLoadBalance.java
[tf-qs]: https://github.com/TimefoldAI/timefold-quickstarts/tree/stable/use-cases
[op-course]: https://github.com/kiegroup/optaplanner/blob/main/optaplanner-examples/src/main/java/org/optaplanner/examples/curriculumcourse/score/CurriculumCourseConstraintProvider.java
[or-shift]: https://github.com/google/or-tools/blob/stable/examples/python/shift_scheduling_sat.py
[ut-group]: https://github.com/UniTime/cpsolver/blob/master/src/org/cpsolver/coursett/constraint/GroupConstraint.java
[fluid]: https://github.com/jjc6676/fluid-calendar/tree/HEAD/src/services/scheduling
[cpanda]: https://github.com/Djei/clockpanda/blob/HEAD/service-scheduling/src/main/kotlin/djei/clockpanda/scheduling/optimization/constraint/OptimizationConstraintsProvider.kt
[sp-dir]: https://github.com/johannesjo/super-productivity/tree/master/src/app/features/schedule/map-schedule-data
[tw-urg]: https://taskwarrior.org/docs/urgency/
[msp-dialog]: https://support.microsoft.com/en-us/office/resource-leveling-dialog-box-0d280b16-2753-4630-8cca-8c50915df9f5
[msp-level]: https://support.microsoft.com/en-US/project/distribute-project-work-evenly-level-resource-assignments
[p6-dialog]: https://docs.oracle.com/cd/F74771_01/client_help/en_US/level_resources_dialog_box.htm
[omni]: https://support.omnigroup.com/documentation/omniplan/mac/3.6/en/maintaining-your-project
[lp-prio]: https://help.tempo.io/liquidplannerclassic/latest/priority-based-scheduling-lp-classic-support
[lin-cycles]: https://linear.app/docs/use-cycles
[xhstt]: https://www.utwente.nl/en/eemcs/dmmp/hstt/documentation/Constraints.html
[mpp]: https://www.unitime.org/papers/patat04.pdf
[mpp05]: https://doi.org/10.1007/11593577_8
[edutt]: https://arxiv.org/abs/2201.07525
[itc07]: https://www.eeecs.qub.ac.uk/itc2007/curriculmcourse/report/curriculumtechreport.pdf
[itc19]: https://www.itc2019.org/format
[sakkout]: https://doi.org/10.1023/A:1009856210543
[rohrer]: https://digitalcommons.usf.edu/psy_facpub/1767/
[ogry]: https://doi.org/10.1155/2014/612018
[srid]: https://doi.org/10.1287/mnsc.33.9.1137
[cep06]: https://europepmc.org/article/MED/16719566
[cep08]: https://europepmc.org/article/MED/19076480
[kor08]: https://europepmc.org/article/MED/18578849

