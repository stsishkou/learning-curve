# Reschedule that says what you get, and a thread through a topic and a course

Written 2026-12-06 (Europe/Minsk), at `5c15ed8`. The owner's ask, 6 Dec:

> "Research reschedule … it works unclear, unprecise, too much gap and ambiguity, but it should be a pretty clear and
> a kill-app feature. Usage is weird, because visually it is unclear what the result and what the difference, and what
> the benefits user gets. There is also feature on hover to connect splitted events, what about to expose and improve
> by changing visual part to apply it to the long course that splitted by name (looks weird, need better approach), and
> connect them visually on all previous."

Asked which gaps hurt, the owner chose all four (cannot see the result, cannot see the benefit, inputs are unclear,
moves feel arbitrary) and added: "It is also hard to provide a new schedule from scratch without presets, or without
using previous used preset, or config". Asked what one press should do: a plan that repairs itself, and one course made
clear, "also taking the best we can achieve from" comparing variants. For the thread: "Topic and course both", shown as
a "Thread on hover/select".

This note builds on `docs/rebalance-preview-research.md` (**rb V1–V7**: the ghost and the block on the grid, the weeks
with their room, the linked change list, Apply you can follow) and does not repeat it. That note answers "where do the
sessions go". This one answers what comes before and after it: **what to ask for, whether anything is worth changing,
what the change buys, and why the result looks arbitrary today**. Its second half is the thread.

Legend: **(m)** = measured today on the live plan or by a live re-balance; **(c)** = read in the code at `5c15ed8`;
**(d)** = read on the linked first-party page; **(d\*)** = the page was opened, but the quote came back through the
fetch tool's own summary, so check the wording before reusing it; **(s)** = from a search excerpt or a page that could
not be opened. Treat (s) as a lead. The outside sources are in §6.

## 1. Short answer

1. **The dialog asks for the solver's input and hides the person's outcome.** A person wants "done by this day" or
   "lighter weeks". The dialog asks for a rhythm, one of six fractions of sessions per study day, and the only way to
   learn what a rhythm costs is to click it. On the live plan, the rhythm the dialog opens with moves 13 sessions and
   changes neither the finish nor the load. One step slower ends the course 57 days later and 13 sessions past the
   deadline (m, §2). Nothing in the form warns of either.
2. **Four of the moves that feel arbitrary are the app's guess, not the person's rule.** The plan has no study time
   set, so the solver guesses 11:00–14:00 on weekdays. Half of the sessions the owner has done began at 22:00 or 23:00
   (m). The solver then calls the owner's evening sessions "outside the study hours" and moves them (m, §2.1).
3. **Every re-balance re-flows the whole course.** "Closest to the rhythm" ranks above "most sessions staying on their
   own day" (RB-aims-rhythm), so 24 of 24 moves on the Agents course carry the same reason, "to keep the pace" (m).
   There is no way to ask for the smallest fix.
4. **So split the feature in two, and put a verdict in front of both** (§4):
   - **Repair**: fix what is broken, with the fewest moves. This is what the plan proposes by itself after a missed
     session, a day off or an overloaded week.
   - **Re-plan**: change the goal. The person picks among two to four worked-out plans, each priced against the plan
     as it is: the finish, the heaviest week, the number of moves, what is late.
   - **The verdict** comes first: "ends 24 Dec, a day before the deadline, nothing to fix" is an answer, and today the
     dialog cannot give it.
5. **Remember the answer.** A course keeps its goal (the planned finish it already stores, and a priority), the plan
   keeps the real study time, and the dialog reopens on the last choice. Named presets cover a start from scratch (§4,
   R6).
6. **The thread exists, but the live plan has nothing for it to join.** It links the sittings of one session, and the
   plan has none. Meanwhile 122 of its 128 sessions are parts of 36 topics, told apart only by a counter at the end of
   a title that the week grid cuts off (m, §3). Draw the same thread through the parts of a topic on hover, focus and
   selection, fade other courses, and mark where the course came from and goes next (§5).
7. **The topic is also a unit the solver should know.** It is the link between the two halves of the ask: a preview
   that shows a topic torn across a month-long hole explains a bad plan better than any number (§4, R8).

## 2. What the feature does today, measured

All runs are on the live plan on 6 Dec through the MCP tool `rebalance_calendar`, which stores nothing. The plan was
read once with `GET /api/plan`.

**The plan.** The budget is 12 h a week. Four courses: the Gemini certificate (27 open sessions, 7–24 Dec, deadline
25 Dec), then from 4 Jan three at once: HF LLM, HF Agents and Practical Python. The weeks of 11 Jan to 1 Feb hold 12 h
of 12 already (m).

| Run | Request | Ends (was) | Heaviest week | Moves | Late | Reasons given |
|---|---|---|---|---|---|---|
| A | Gemini, **to its deadline** | 24 Dec (24 Dec) | 12 h | **0** | 0 | none |
| B | Gemini, rhythm **2 a day**, the rhythm the dialog opens with | 24 Dec (24 Dec) | 12 h | **13** | 0 | none; causes: 9 pace, 4 outside hours |
| C | Gemini, rhythm **1 a day** | **19 Feb** (24 Dec) | 12 h | 26 | **13** | weeks 11 Jan–7 Feb full; days off |
| C′ | C plus its options | weekend → 8 Jan, 9 late; over budget → 28 Jan, 13 late; Saturday → 15 Feb, 11 late | | | | |
| D | HF Agents from 4 Jan, rhythm **3 in 2 days** | 4 Feb (9 Feb) | 12 h | 24 | – | one day off; causes: 24 pace |

### 2.1 What each run shows

- **A and B contradict each other, and the dialog opens on B.** By the deadline aim the plan is already right and
  nothing moves. By the rhythm aim, at the rhythm nearest to the course's own (27 sessions over 14 study days is 1.93;
  `rhythmNow` rounds to 2), 13 sessions move for no gain. The summary would read "Ends Thu 24 Dec (was Thu 24 Dec) ·
  heaviest week 12 h · 13 sessions move". It never says "nothing is gained". (m; `RescheduleDialog.tsx` `Summary`)
- **The four "outside the study hours" moves are a false charge.** `meta.studyTime` is not set, so `studyTimeOf` falls
  back to `defaultStudyHours`: 11:00–14:00, Monday to Friday. The owner placed sessions at 21:30 and 23:30 by hand. Of
  the 10 sessions done so far, 5 began at 22:00 or 23:00 and none at 11:00 (m). The solver moves the evening sessions
  into the guessed window and names the person's choice as the fault. This is Open item 7 of the re-balance leaf
  ("Study time is a guess until the owner sets theirs"), now with a cost: it corrupts the reasons.
- **C is the gap the owner sees.** At one a day the course runs to 30 Dec, places two sessions on 5 and 8 Jan, then
  nothing until 9 Feb: a hole of 32 days. The other three courses start on 4 Jan, fill the weeks, and never move
  (one calendar a re-balance, as then). The course with a deadline in December waits behind three courses with none. RB-no-crunch then
  keeps it at one a day in February. Each rule is sound; together, with no priority between courses, they give a plan
  no person would write.
- **The options answer the wrong question.** For C the dialog offers the weekend, Saturday and weeks over the budget.
  All three still end after the deadline. The answer that ends on 24 Dec with nothing late is "2 a day", one click away
  in the same dialog. Options only widen the room (RB-options); none changes the aim. And the real lever, letting this
  course go before the January ones, does not exist (RB-several-calendars is an open question).
- **D is a good result told badly.** Five days sooner for 24 moves and no heavier week. The list shows 8 rows of 24
  (`PlanDiffList`, `SHOWN = 8`), and every row has the same note.
- **The solver does not know a topic.** In C, "Evaluate Agents on Gemini platform" has part 4/5 on 30 Dec and part 5/5
  on 5 Jan. The 32-day hole fell between two topics by luck, not by rule.

### 2.2 The form

- **Seven decisions before any result** (c): Move or Re-balance, the calendar, the first day, the deadline, Rhythm or
  Finish by, the rhythm or the day, the study days and hours, and "May go over 12 h a week". Each has a hint under it;
  the opening hint is 40 words.
- **Nothing is remembered** (c). Every field is `useState` inside `RescheduleForm`, which is made anew on each open
  (`key={kept.generation}`). The study time changed in the dialog "holds for this re-balance only". An option taken
  with **Use** is gone on the next open. The dialog opens on **Move**, by 7 days, unless the caller passes a preset.
  The toolbar button, the week's own action and catch-up's shift pass none (`PlannerPage.tsx`).
- **The result is one line of facts joined by dots**, in the order the report holds them. There is no sentence that
  says whether this is better, and nothing compares it with staying as it is.
- **A course already stores a goal the dialog ignores.** A calendar keeps a planned finish
  (`finish` in `packages/plan-domain/src/core/types.ts`, changed by `calendar.finish`; set in the Timeline's course
  panel), and `scheduleStatus`
  (`@lc/plan-domain/insights`) already counts how late a course is against it. On the live plan no course has one
  set (m). The dialog reads only the milestone.

### 2.3 Causes, in one table

| What the owner said | Cause | Evidence |
|---|---|---|
| "unclear what the result and what the difference" | The result is a text list of 8 rows over an inert grid | `rebalance-preview-research.md` §2.6; rb V1–V7 not built yet |
| "what the benefits user gets" | No comparison with staying as is; no verdict; "no gain" is never said | Run B |
| "unprecise … ambiguity" | Two aims disagree on the same plan; the default aim is the one that moves more | Runs A, B |
| "too much gap" | One calendar at a time, others are walls; no priority; no crunch | Run C |
| moves feel arbitrary | Guessed study hours; rhythm ranked above staying put | Runs B, D |
| inputs are unclear | The form asks for `perDay`; its cost is known only after a click | Runs B, C |
| "hard … without presets, or … previous used preset" | Nothing is stored; no named starting points | §2.2 |

## 3. The thread today, measured

- **What exists** (c). `linkedGroups` keeps the session groups that are `linked`: a session split into sittings or
  continued (`from` links, `packages/plan-domain/src/core/sittings.ts`). The week grid draws `SittingThread` for the
  group under the pointer, the focus or the selection: a dashed line through the sittings, a number on each, and a
  marker at the edge for those in other weeks. The group's other sittings get a ring (`SISTER`), everything else fades
  to 35% (`FADED`). Month has `MonthThread`; the List marks the parts.
- **The live plan has no linked group.** No event carries `from` (m). The owner has no place to see the thread today.
- **The live plan is made of topics.**

  | Course | Sessions | With a counter | Topics | Parts per topic | Topics that cross a week |
  |---|---|---|---|---|---|
  | Gemini certificate | 37 | 34 | 10 | 2–8 | 1 |
  | HF LLM | 35 | 33 | 10 | 2–5 | 5 |
  | HF Agents | 26 | 25 | 7 | 2–6 | 3 |
  | Practical Python | 30 | 30 | 9 | 2–5 | 6 |

  122 of 128 sessions are a part of one of 36 topics. The parts of a topic are always next to each other in the
  course; none is interleaved with another topic (m). A topic spans up to 14 days.
- **Why it "looks weird".** The parts differ only in the counter at the end of the title, `(3/8)`. Titles run to 68
  characters, with a median of 29 (m). A day column can be as narrow as 101 px (`MIN_COLUMN`), and a one-hour block has
  room for two short lines. The week block writes `{o.title}` whole (`WeekGrid.tsx`), so the cut falls on the counter:
  eight blocks in a row read "Craft ADK Agents with Per…". **Сегодня** already solves this for its rows: "Parts of one
  long topic differ only in their counter, so it is kept whole and the topic is cut" (`NowNext.tsx`, `splitCounter`).
  The grids do not.
- **The topic is already a domain idea, twice.** `const moduleOf = (e) => splitCounter(e.title).topic` is written in
  both `core/goals.ts` and `insights/reviews.ts` (c). Reviews are spaced by it. No function returns "the parts of this
  topic".
- **The counter can lie.** HF LLM's "Ch 2: Using Transformers" has parts 2/4, 3/4 and 4/4 and no 1/4 (m). A chain read
  from titles must take what it finds and not trust the denominator.

## 4. Reschedule: concepts

Each concept names what it replaces, what backs it, its size, and the ruling it needs. **R** is for reschedule, **T**
for the thread. The preview itself stays as rb V1–V7.

### R1. The verdict first

Before any field, the dialog (and later a pill on the course) says how the course stands from the chosen day, from
checks that need no solver:

- **on time, late by N days, or no goal set**: `scheduleStatus` against the deadline or the planned finish;
- **sessions in the past and still open**;
- **sessions on a day off or outside the study time**, counted only once the study time is the person's own (R4);
- **weeks over the budget, days over the day limit**: `weekLoads`, and the room from rb V2.

Then one solve to the deadline, in the background. When it moves nothing, the verdict says so:

```
Gemini Agent Development · from Sun 6 Dec
✓ On time: ends Thu 24 Dec, a day before the deadline.
✓ Nothing to fix: every week within 12 h, every session on a study day.
  [ Change the goal… ]                                     [ Close ]
```

| | |
|---|---|
| **Replaces** | A form that always offers a change, and a summary that cannot say "no gain" |
| **Backing** | Runs A and B; `scheduleStatus`, `weekLoads`, `report.causes` |
| **Size** | S–M |
| **Rules** | New: a result with the same finish, the same heaviest week and nothing late is reported as "no gain", and Apply is not the primary button |
| **Ruling** | None needed to start |

### R2. Ask for the outcome: plans, not a rhythm

The six rhythms stay in the solver (RB-rhythms). The person no longer picks one blind. The dialog solves the deadline
aim and each rhythm, drops the ones that are worse on every count than another, and shows what is left as rows of one
table, each priced against **the plan as it is**:

```
Choose a plan                     ends            heaviest week   moves   late
● Keep as it is                   Thu 24 Dec      12 h              0      –
○ Sooner · 3 a day                Mon 21 Dec −3d  12 h             27      –     3 h on a day, was 2
○ Lighter · 1 a day               Fri 19 Feb +57d 12 h             26     13     ✗ 11 Jan – 7 Feb are full
```

The numbers are the live runs of §2 and a sixth, at 3 a day (m).

- The first row is always the plan as it is. It is the baseline every other row is measured from, and choosing it
  closes the dialog.
- A row that ends later **and** is no lighter, or moves sessions for no change (run B), is not offered. It is listed
  under "not worth it", with the reason, so the person sees it was tried.
- A row that fails says why, in the words of the binding reason, and offers the lever (R3, R7).
- **Finish by** stays as a date field beside the table, for a day none of the rows gives.
- Choosing a row draws it on the grid (rb V1) and in the weeks strip (rb V2).

| | |
|---|---|
| **Replaces** | The Rhythm / Finish by switch, the six-button rhythm control and its hint; the "What would finish sooner?" button |
| **Backing** | Runs B, C, D: the cost of a rhythm is only known after a solve |
| **Size** | M |
| **Risk** | Seven solves in place of one. The server solves one at a time and drops a waiting request (RB-one-at-a-time), and options are "worked out only when asked for" because each costs a solve (RB-options-asked). Solve the chosen row and its two neighbours first, the rest after; measure before building |
| **Rules** | RB-options-asked changes or gains an exception; a new rule for which rows are dropped |
| **Ruling** | How many rows at most: three (sooner, as is, lighter) or every row that is not worse than another? |

### R3. Options that change the aim, not only the room

Today an option widens the room: the weekend, Saturday, an hour more, over the budget. Add the options run C needed:

- **another rhythm** that meets the deadline, when the chosen one does not ("2 a day ends Thu 24 Dec, nothing late");
- **a later deadline**, the earliest day the chosen rhythm does meet;
- **this course first** (R7), when other courses fill the weeks named in `full-weeks`.

Each option still shows its own finish and what is late, best first.

| | |
|---|---|
| **Replaces** | Three options that all end after the deadline, beside an unmentioned fourth that meets it |
| **Backing** | Run C′; RB-options |
| **Size** | S for the first two; the third waits for R7 |
| **Rules** | RB-options gains kinds |
| **Ruling** | None |

### R4. The study time is the person's before the solver judges by it

- **Ask once, from the facts.** On the first re-balance with no study time set: "You have studied at 22:00–01:00 and
  11:00–14:00. Use these as your study hours?" The windows come from the done sessions' `began` or start, and from
  where the open sessions stand. The answer is stored as the plan's study time (`plan.studyTime`, which exists).
- **Until it is set, no session is moved for being outside it.** `outside-hours` and `not-study-day` are not causes
  while the windows are a guess.
- **A session the person placed stays.** A session outside the windows that the person moved there by hand is their
  choice. It is kept unless the person ticks "also bring sessions into my study hours".

| | |
|---|---|
| **Replaces** | A guessed 11:00–14:00 that names the owner's evenings as a fault (run B) |
| **Backing** | 5 of 10 done sessions began at 22:00–23:00; re-balance Open item 7; several windows a day and windows past midnight already exist (stages 4 and 4.1) |
| **Size** | S for asking; M for keeping what the person placed |
| **Rules** | New rules in `rebalance-room.md` |
| **Ruling** | Does a session placed by hand outside the study time stay by default? How is "by hand" known: any session moved by a change that was not a re-balance? |

### R5. Repair: the smallest fix, proposed by the plan

A second aim beside rhythm and deadline. Its order of aims:

1. the fewest sessions left out;
2. the fewest late;
3. the least over the budget;
4. **the most sessions staying where they are**;
5. the lightest week, then the lightest day;
6. the earliest days.

The rhythm is not an aim here. Only the sessions that are broken move (in the past, on a day off, without room), and
the ones that must give way to them.

This is what the scheduling literature calls partial rescheduling, as against the regeneration a re-balance does
today (§6.3). The plan runs it by itself, without storing, when one of R1's checks turns bad: a session passes undone, a day off
lands on sessions (RB-ask-on-day-off), a week goes over the budget. It then proposes, in the place the person is
already looking:

```
⚠ HF Agents: 2 sessions fell on your day off, Thu 7 Jan.
  Fix moves 2 sessions to Fri 8 Jan · the course still ends Tue 9 Feb.       [ Show ]  [ Fix ]  [ Not now ]
```

**Show** draws it on the grid (rb V1). **Fix** stores one step, which one Undo takes back (RB-one-step). **Not now**
keeps quiet until the plan changes again. There is one proposal per cause, it is never repeated, and it is withdrawn
when the plan changes under it (§6.3). Nothing moves without the press: the north star says the plan "asks before
moving the person's sessions".

| | |
|---|---|
| **Replaces** | A re-flow of the whole course for any change (run D: 24 of 24 "to keep the pace"); catch-up, shift and re-balance as three separate answers to "I fell behind" |
| **Backing** | RB-aims-rhythm puts the rhythm above staying put; RB-levels makes a new order of aims a change of order, not of the program |
| **Size** | M for the aim; M for the proposals |
| **Rules** | A new rule for the order of the repair aims; RB-ask-on-day-off moves from planned to built; the catch-up dialog's offers become one proposal |
| **Ruling** | Where does a proposal live: the overdue bar that exists, a pill on the course, or both? May a repair change the finish day without asking twice? |

### R6. Remember, and start from a name

- **The course keeps its goal.** The planned finish is stored already; add how firm it is (a wish or a deadline) and
  the course's place in the order (R7). Reschedule opens on that goal, not on **Move** by 7 days.
- **The dialog reopens where it was left.** The last choice for each course (plan row, over the budget or not) is
  stored with the course as a `PlanChange`, so it follows the plan to another device and into the MCP tool.
- **Named starts for a plan from scratch**, three or four, each one press:
  - **Steady**: the course's own pace, inside the budget;
  - **By the deadline**: the gentlest pace that ends in time (RB-gentlest);
  - **Sprint**: as soon as the room allows, the weekend included;
  - **Light**: half the weekly budget.
- **The person's own presets**: "Save as…" on any solved plan keeps its goal, study time and limits under a name.

| | |
|---|---|
| **Replaces** | A form rebuilt from nothing on every open |
| **Backing** | §2.2; the owner's words on presets, 6 Dec |
| **Size** | S for remembering; M for presets |
| **Rules** | A new kind of `PlanChange` (CLAUDE.md: "add a new kind of edit there, not as a new server function") |
| **Ruling** | Are presets per plan or per person? Which four names? |

### R7. This course first

The smallest form of "several courses at once": a strict order of courses. Re-balancing a course may move the
sessions of the courses below it out of its way, by repair (R5), and reports them in the same preview, grouped by
course. It is one solve per course in order, not one program over all of them, so it stays inside the 300-session
limit and the 2 s per level that Open item 1 worries about.

Run C with it: the Gemini course, deadline 25 Dec, goes first; HF LLM, HF Agents and Practical Python slide. Whether
that is wanted is the person's call, and the preview prices it for each course.

| | |
|---|---|
| **Replaces** | Other courses as walls (run C) |
| **Backing** | RB-several-calendars, option (b); `growing-plan-research.md` C7 |
| **Size** | L |
| **Rules** | RB-named-courses and RB-several-calendars |
| **Ruling** | Is the order by deadline, by a priority the person drags, or both? |

### R8. A topic stays together

A soft aim, below the rhythm: the parts of a topic land on study days next to each other when the room allows. The
preview counts "topics pulled apart" as a cost, and the thread (T2) shows the tear on the grid.

| | |
|---|---|
| **Replaces** | A solver that knows sessions but not topics (run C: 4/5 on 30 Dec, 5/5 on 5 Jan) |
| **Backing** | §3: every topic's parts are consecutive today |
| **Size** | M, after T1 |
| **Rules** | A new aim in RB-aims-rhythm and RB-aims-deadline |
| **Ruling** | Is a topic torn over a holiday worse than a later finish? Recommended: count and show it first, add the aim only if the count bothers |

### R9. The benefit, in a sentence

Above the numbers, one sentence the report can already build, with the gain first and the cost second:

- "Ends **5 days sooner**, Thu 4 Feb. No week gets heavier. 24 sessions move."
- "**Nothing gained**: the same finish and the same weeks. 13 sessions would move only to even out the pace."
- "Ends **57 days later** and 13 sessions miss the deadline, because 11 Jan – 7 Feb are full."

The same sentence is the Undo bar's label after Apply (rb V5) and the history step's name.

| | |
|---|---|
| **Replaces** | "Ends … (was …) · heaviest week … · N sessions move" |
| **Backing** | Runs B, C, D |
| **Size** | S |
| **Ruling** | None |

## 5. The thread: concepts

### T1. Topics in the domain

`topicGroups(plan)` in `@lc/plan-domain` core, beside `sittingGroups`: for each calendar, the runs of sessions next to
each other whose titles share a topic by `splitCounter`. A group gives its parts in order, each part's state (done,
skipped, missed, next, later) and its place. The counter in the title is not trusted: a part's number is its place
among the parts found. `goals.ts` and `reviews.ts` drop their two copies of `moduleOf` for it.

Reading the chain from titles is the "better approach" for now, because the titles are the only record. A renamed part
leaves its chain. If that happens in use, the fix is a stored link on the event, written when a course is created.

Size S. No ruling.

### T2. One thread, three reaches

The same mechanism (`threadPoints`, `SittingThread`, `MonthThread`, `ThreadMarks`) at three reaches. On hover, focus
or selection of a session:

| Reach | What joins | How it looks |
|---|---|---|
| **Sittings** of one session | as today | dashed line, numbered spots |
| **Parts of the topic** | every part, past ones included | solid line in the course colour through the parts; a ring on each; edge markers for parts in other weeks ("← 1–2", "5–8 →") |
| **The course** | the topic before and the topic after | a hairline from the previous topic's last part and to the next topic's first part; the rest of the course stays at full strength; other courses fade to 35% |

```
at rest                                    pointer on part 2
┌─────────┐ ┌─────────┐ ┌─────────┐        ┏━━━━━━━━━┓ ┏━━━━━━━━━┓ ┏━━━━━━━━━┓
│Craft AD…│ │Craft AD…│ │Craft AD…│        ┃Craft AD…┃━┃Craft AD…┃━┃Craft AD…┃━ ▸ 4–8
│1/8      │ │2/8      │ │3/8      │        ┃1/8 done ┃ ┃2/8      ┃ ┃3/8 next ┃
└─────────┘ └─────────┘ └─────────┘        ┗━━━━━━━━━┛ ┗━━━━━━━━━┛ ┗━━━━━━━━━┛
┌─────────┐                                ┌╌╌╌╌╌╌╌╌╌┐
│HF LLM … │                                ┊ faded   ┊
└─────────┘                                └╌╌╌╌╌╌╌╌╌┘
```

The course reach is a hairline to the neighbours and a fade of everything else, not a line through every session. The
Gemini course has ten sessions in a week; a line through all ten would cross itself and the topic's line. The Timeline
already draws the whole course as one lane.

**Not only on hover.** The thread is drawn for focus and selection as today, so keys and touch reach it. Hover
previews and selection keeps, one chain at a time, as Workfront and Microsoft Project do (§6.4). A selected session
keeps its thread while its card is open. The fade never carries meaning alone: the ring and the line do.

Size M. Ruling: should the thread of a selected session stay on screen while the week is changed, so the person can
walk a topic across weeks?

### T3. The part is never cut

In the week block, the month chip and the list row, the title is drawn as `NowNext` draws it: the topic may be cut,
the part mark may not. The mark is "2/8" at rest; under the thread it adds the state ("done", "next"). For a topic of
up to five parts the mark can be pips, one per part, filled when done, which reads without the title.

A session's card names the chain: "Part 2 of 8 · 1 done · next Tue 8 Dec" with the previous and next part one press
away.

Size S. Ruling: digits everywhere, or pips up to five parts?

### T4. The thread in the preview

While a re-balance is previewed (rb V1), the thread joins the parts at their **new** places, and a ghost thread their
old ones. A topic the plan pulls apart shows as a long line across the hole. This is where R8's count becomes visible.

Size S, after T2 and rb V1.

## 6. What others do

Read on 6 Dec by a background agent, web only. Products that preview a computed change (Motion, Reclaim, Sunsama,
Morgen, Akiflow, Jira) are in `docs/rebalance-preview-research.md` §2.1 and are not repeated.

### 6.1 Starting from a named outcome, and remembering

| Source | What it says | Mark | What it means here |
|---|---|---|---|
| [Runna, Plan Realignment][runna-realign] | After missed workouts it offers named outcomes: "Skip missed workouts", "Rearrange missed workouts", "Extend your plan", "Rebuild your plan with your current end date", "Continue your plan unchanged". The set changes with the size of the gap | d* | R2, R6: two to four outcomes, no parameters, and "unchanged" is always one of them |
| [Anki, deck options][anki-deck] | "If you change an option in a preset, the change is applied to all decks that use the same preset." "The default is 90%, which offers a good balance of retention and workload." | d* | R6: a named preset shared by courses; one dial with a stated default and a stated cost |
| [Reclaim, Habit priorities][reclaim-prio] | "Reclaim will schedule Critical Habits before all other Habits." | d* | R7: named levels of priority in place of weights |
| [Duolingo, improving the streak][duo-streak] | "learners with higher daily goals were less likely to be on a streak" | d* | R6: the fastest named start is never the default |
| [Apple HIG, Entering data][hig-data] | "You can also prefill fields with reasonable default values, which can minimize decision making and speed data entry." "Get information from the system whenever possible." | d | R4, R6: do not ask for what the plan knows |
| [NN/g, The Power of Defaults][nng-defaults] | "if you consistently pick the most expensive option as the default, you'll lose credibility" | d* | R2: the default is the honest choice |
| [GOV.UK, Radios][govuk-radios] | "Do not pre-select radio options as this makes it more likely that users will" not notice the question, or submit the wrong answer | d* | R2: the only safe preselection is "Keep as it is", which changes nothing |

### 6.2 Showing the trade-off

| Source | What it says | Mark | What it means here |
|---|---|---|---|
| [Google Maps, fuel-efficient routes][maps-eco] | "Maps recommends the most fuel or energy-efficient route when it has roughly the same arrival time as the fastest route." "Maps shows relative fuel or energy savings between routes to help you compare." | d* | R2: recommend by a rule that can be said aloud; price each alternative relative to another |
| [Google Flights][flights] | "These flights are ranked based on the best trade-off between price and convenience." "We use a green font to highlight the most affordable flights" | d* | R2: a balanced row and an extreme; one mark for the best value on an axis, never colour alone |
| [Anki, deck options][anki-deck] | "You can use the simulator to get an estimate of your workload" | d* | R2: the cost in the person's own unit, before committing |
| [Miller 2019][miller] | "people do not ask why event P happened, but rather why event P happened instead of some event Q"; "people rarely, if ever, expect an explanation that consists of an actual and complete cause of an event" | d* | R9, R3: one contrast with the plan as it is, and one or two causes, not the solver's list |
| [Iyengar and Lepper 2000][iyengar] | People chose more often "when offered a limited array of 6 choices rather than a more extensive array of 24 or 30 choices" | d | A short list helps; it compared 6 with 24–30, so it does not say three beats five |
| [Scheibehenne et al. 2010][scheibehenne] | A meta-analysis found "a mean effect size of virtually zero but considerable variance between studies" | d* (abstract) | The number of rows in R2 is set by what compares side by side, not by a law |

### 6.3 Repair by proposing

| Source | What it says | Mark | What it means here |
|---|---|---|---|
| [Vieira, Herrmann and Lin 2003][vieira] | "Scheduling stability measures the number of revisions or changes that a schedule undergoes during execution". "Partial rescheduling reschedules only the operations affected directly or indirectly by the disruption… This method preserves the initial schedule as much as possible". "Regeneration reschedules the entire set of operations (jobs) not processed before the rescheduling point, including those not affected by the disruption". A "nervous" system "presents little predictability" | d | R5 is partial rescheduling; today's re-balance is regeneration. The number of moves is a measure of its own, beside the finish |
| [FSRS Helper][fsrs-helper] | Its reschedule keeps "the deviation from the original review schedule … minimal while meeting the number of cards you set" | d* | R5: the fewest changes as the stated aim |
| [Anki, deck options][anki-deck] | "Changing your Easy Days configuration doesn't retroactively change existing intervals" | d* | R4: changing the study time moves nothing by itself |
| [Runna, skipping and missed sessions][runna-skip] | "Skip is for runs you've decided you won't do." "Rearrange is for runs you still intend to complete." "No point cramming a session in just to hit a number." | d* | R5: two verbs for a miss, and no crunch, as RB-no-crunch already holds |
| [Apple HIG, Notifications][hig-notif] | "Avoid sending multiple notifications for the same thing, even if someone hasn't responded." "Prefer nondestructive actions." | d | R5: one proposal per cause, never repeated |
| [Android, notifications][android-notif] | "When an unimportant notification is disguised as urgent, it can produce unnecessary alarm." A stale notification is to be dismissed | d | R5: a proposal is calm, and is withdrawn when the plan changes under it |

### 6.4 One chain of separate blocks

| Source | What it says | Mark | What it means here |
|---|---|---|---|
| [Microsoft Project, task path][msp-path] | "To sort this out visually, you can display a task path to highlight how tasks link to each other." | d* | T2: the highlight follows selection and stays until cleared |
| [Adobe Workfront, Gantt][workfront] | "To highlight an individual predecessor line, hover over it." "Click it to keep it highlighted." "You can only highlight one predecessor line at a time." | d* | T2: hover previews, a click keeps, one chain at a time |
| [Linear, project dependencies][linear-dep] | "The blue line depicts a dependency that has not been violated." "The red line is a dependency that has been violated." | d* | T4, R8: the line can say that a topic is torn |
| [Palmer 2002][palmer] | "The principle of element connectedness is that elements that share a common border tend to be grouped together" | d | T2: a drawn line groups blocks that hue alone does not |
| [WCAG 2.2, Keyboard][wcag-211] and [Content on Hover or Focus][wcag-1413] | "All functionality of the content is operable through a keyboard interface". "Content which can be triggered via pointer hover should also be able to be triggered by keyboard focus." | d* | T2: focus and selection draw the same thread; touch has no hover |
| [WCAG 2.2, Use of Color][wcag-141] and [Non-text Contrast][wcag-1411] | "Color is not used as the only visual means of conveying information". Contrast is required for "Visual information required to identify user interface components and states" | d* | T2: the ring, the line and the part mark carry the chain; a faded block is still a control and must stay readable |
| [Apple HIG, Page controls][hig-pages] | "More than about 10 dots are hard to count at a glance." | d | T3: pips for a short topic only; digits for eight parts |

**Not found.** No first-party page says that Google Calendar or Outlook marks the days of a multi-day event as
"(Day 2/3)" or draws an arrow where it wraps, so neither is cited. TrainerRoad's "Adaptations Pending" with one Accept
is known only from a snippet (s). No source read ranks connectedness above proximity or similarity.

## 7. Order of work

Ranked as `.claude/skills/planner-scheduling/trajectory.md` ranks: the owner's asks first, then what corrupts, then
what blocks a goal; inside a rank, the small item that unblocks a larger one first.

| Rank | Concept | Size | Depends on | Why here |
|---|---|---|---|---|
| 1 | R4 ask for the study time; no "outside hours" on a guess | S | – | It makes today's reasons false; every later step shows those reasons larger |
| 2 | R9 the benefit sentence, R1 the verdict | S–M | – | "what the benefits user gets"; ends moves for no gain |
| 3 | T1 topics in the domain, T3 the part never cut | S | – | Fixes "looks weird" in every view at once |
| 4 | T2 the thread on topics and the course | M | T1 | The owner's pick: thread on hover and select |
| 5 | rb V3 → V1 → V2 the preview on the grid | M | – | Already ranked; R2 needs a place to draw the chosen row |
| 6 | R2 plans in place of a rhythm, R3 options that change the aim | M | R1, rb V1 | "inputs are unclear" |
| 7 | R6 remember; presets | S–M | R2 | The owner's words on presets |
| 8 | R5 repair and proposals | M+M | R1, R4 | The self-repairing plan |
| 9 | T4 the thread in the preview; R8 count torn topics | S | T2, rb V1 | Joins the two halves |
| 10 | R7 this course first | L | R5 | Ends run C's hole; the largest step |

Ranks 1 to 4 need no ruling and no new solver work.

## 8. Rulings needed from the owner

1. **R2:** three plan rows at most, or every row that is not worse than another?
2. **R4:** does a session placed by hand outside the study time stay by default?
3. **R5:** where a proposal lives, and whether a repair may change the finish day.
4. **R6:** presets per plan or per person, and their names.
5. **R7:** courses ordered by deadline, by a priority the person sets, or both.
6. **R8:** only count torn topics, or make keeping them together an aim.
7. **T2:** does a selected session's thread stay while the week changes?
8. **T3:** digits or pips for the part mark.

## 9. Method and limits

- **Live runs.** Six calls of `rebalance_calendar` on 6 Dec, with the answers in §2 and in R2. The tool stores nothing, and
  nothing was applied. The plan was read once from `GET http://localhost:3000/api/plan`.
- **Code read at `5c15ed8`:** `modules/planner/src/features/reschedule/`, `shared/lib/linked-groups.ts`,
  `widgets/week-grid/ui/WeekGrid.tsx` and `SittingThread.tsx`, `widgets/now-next/ui/NowNext.tsx`,
  `packages/plan-domain/src/core/sittings.ts`, `course-title.ts`, `study-time.ts`, `rebalance/request.ts`,
  `insights/schedule.ts`, `docs/specs/rebalance.md`.
- **Outside sources.** §6 was read by a background agent on 6 Dec; its marks are kept as it gave them. What it could
  not open: Ouelhadj and Petrovic 2009 and Palmer and Rock 1994 (paywalled), Todoist's reason for removing Smart
  Schedule, Garmin and TrainingPeaks first-party pages, the Duolingo goal tiers, the body of Fox, Long and Magazzeni
  2017.
- **Not done.** The dialog was not opened in a browser, so the summary lines in §2.1 are built from the message
  texts and the reports, not read off the screen. No solve was timed: R2's cost in seconds is unknown. The counts in §3
  come from titles, with the counter pattern `splitCounter` uses.
- **The plan is one person's.** A plan with one course, or with no topics, would show none of run C or §3.

## Sources

[runna-realign]: https://support.runna.com/en/articles/10026375-how-to-use-the-plan-realignment-feature
[runna-skip]: https://support.runna.com/en/articles/15012850-how-and-when-to-skip-a-run-managing-missed-sessions-in-your-training-plan
[anki-deck]: https://docs.ankiweb.net/deck-options.html
[reclaim-prio]: https://help.reclaim.ai/en/articles/4129286
[duo-streak]: https://blog.duolingo.com/improving-the-streak
[hig-data]: https://developer.apple.com/design/human-interface-guidelines/entering-data
[nng-defaults]: https://www.nngroup.com/articles/the-power-of-defaults/
[govuk-radios]: https://design-system.service.gov.uk/components/radios/
[maps-eco]: https://support.google.com/maps/answer/11470237
[flights]: https://support.google.com/travel/answer/7664728
[miller]: https://arxiv.org/abs/1706.07269
[iyengar]: https://faculty.washington.edu/jdb/345/345%20Articles/Iyengar%20&%20Lepper%20(2000).pdf
[scheibehenne]: https://econpapers.repec.org/RePEc:oup:jconrs:v:37:y:2010:i:3:p:409-425
[vieira]: https://isr.umd.edu/Labs/CIM/projects/jos-rescheduling.pdf
[fsrs-helper]: https://github.com/open-spaced-repetition/fsrs4anki-helper
[hig-notif]: https://developer.apple.com/design/human-interface-guidelines/notifications
[android-notif]: https://developer.android.com/design/ui/mobile/guides/home-screen/notifications
[msp-path]: https://support.microsoft.com/en-us/project/highlight-how-tasks-link-to-other-tasks
[workfront]: https://experienceleague.adobe.com/en/docs/workfront/using/manage-work/the-gantt-chart/gantt-chart-overview/configure-info-on-gantt-chart
[linear-dep]: https://linear.app/docs/project-dependencies
[palmer]: https://palmerlab.berkeley.edu/pdf/Palmer.pdf
[wcag-211]: https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html
[wcag-1413]: https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html
[wcag-141]: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
[wcag-1411]: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
[hig-pages]: https://developer.apple.com/design/human-interface-guidelines/page-controls
