# Re-balance: the creative approaches that are not strange

Written 2026-12-22 at `d1d0bb80`. It follows `docs/rebalance-rivals-research.md` of the same day, which measured the
owner's three complaints on the live plan and read what rivals' users ask for. The owner's next ask, the same day:
"What if to avoid too strange options and research regarding the most interesting and creative approaches regarding
re-balancing, do it".

So this note looks outside the auto-scheduler crowd: endurance-training planners, learning apps, project tools,
scheduling research and solver documentation, and research on how people steer an optimiser. Every idea was graded
**fits as is**, **fits with a twist** or **too strange** for one person's study calendar. The dropped ones are listed
with the reason, so the owner sees what was thrown away.

§1 is the answer. §2 is the shortlist, thirteen picks. §3 says what each pick is and where it comes from. §4 says what
the picks change in the first note's ideas N1 to N7. §5 has the new rulings, §6 an order, §7 what was dropped, §8 the
holes. The evidence stands below as three sweeps: §9 products (18 mechanisms), §10 algorithms (16 approaches, with a
measurement on the installed solver), §11 interaction (16 designs, with the user studies).

Short keys: **D 4** is mechanism 4 of the products sweep (§9), **E 3** approach 3 of the algorithms sweep (§10),
**F 2** design 2 of the interaction sweep (§11). **N1** to **N7** and "ruling 1" to "ruling 5" are the first note's.
The defects are the first note's, lettered as the algorithms sweep letters them: **(a)** the same request gives two
answers, **(b)** days inside a week are uneven, **(c)** the parts of a topic are torn apart, **(d)** no dense mode
asked for on purpose, **(e)** every move says "pace".

## 1. Short answer

1. **The most interesting ideas are not a cleverer placement. They make the solver the third row of a short list.**
   The products that handle a slip best do three things before they re-place anything (D, "What the kept items say
   together"). They show the distance: a finish date per pace, spare days before the date. They offer small named
   repairs that need no solver, so they are instant and the same every time: slide the course's content along its own
   slots, catch up over three named weeks, slide the course by six days. And they build slack in ahead: a frozen near
   week, an hour left free. A full re-place is what is left when those do not do.
2. **The instability has a root fix, and it is small.** HiGHS is deterministic; the clock is the only moving part
   (E 1). Stopping a level after a counted number of nodes, with the clock kept only as a guard, gave the identical
   plan on every repeat on the solver build this repository installs; a clock limit gave no plan, one plan or another
   depending on where it cut. This removes the hedge in N1. The adapter must learn two statuses it rejects today.
3. **One backward pass buys four things** (E 2). The mirror of `earliestDays`, run from the deadline, gives each
   session a latest day. That removes most of the program's columns with a proof, shows float as a number ("can slip
   6 study days"), knows a date cannot be met before any solve, and gives the sentence for it: "by 6 February the
   three courses need 61 h and the plan has 54 h free" (E 8).
4. **Even days have an exact form with no weights** (E 3): count the days that hold three sessions and minimise that
   count, then the days that hold two. It replaces the tangent rows N2 proposed. Positions inside the week (`1.1.1`
   against `111..`) come from an apportionment rule with no solve (E 12).
5. **"Why is it there?" is the wrong question to answer.** In a study of 168 questions put to a planner, 89.9% were
   "why this and not that" (F 2). So the reason for a move is what breaks first if the move is undone (E 4), which
   is checkable and needs no solve; and the person asks about one session by dragging it in the preview and getting
   a price or the limit that forbids it.
6. **Two or three named answers, never one and never a gallery** (F 1). Three user studies agree: an acceptable
   schedule was "usually in the first three presented"; most people found two side by side enough; a gallery scored
   3 of 5. The natural three here are Even, Soonest and Fewest moves, and "Fewest moves" gives the word "stable" a
   number the person can see (F 4, E 6).
7. **The topic and the even week can be priced together** (E 10): laying a chain of sessions into weeks is the
   problem TeX solves when it breaks a paragraph into lines, with a break inside a topic priced like a hyphen. It is
   exact, tiny and has no time limit. The learning research adds one guard: together should mean neighbouring study
   days, never three parts in one sitting (E 16).
8. **User evidence is thinner here than in the first note, and that is said per pick.** The strong evidence is for
   few alternatives, contrastive reasons and correcting a result by hand (user studies of 10 to 64 people), and for
   a frozen near part (a 20-post thread, split both ways). Most product mechanisms have vendor text only.

## 2. The shortlist

Ranked by: fixes a measured defect, needs no ruling, small. "Evidence" is what users or studies say, not whether the
mechanism is documented.

| # | Pick | Defect | From | Grade | Size | Evidence |
|---|---|---|---|---|---|---|
| K1 | Stop a level by work done, the clock only as a guard | (a) | E 1 | as is | S | Measured here on a synthetic model |
| K2 | A reason per move: what breaks if it is put back | (e) | E 4, F 6, F 7 | as is | S | Strong for the need (F 2), guidelines |
| K3 | Latest-day windows: float, spare days, "why the date cannot be met" | (a), (d), (e) | E 2, E 8, F 8, D 6 | as is | S–M | A product built on the number (Beeminder); none measured |
| K4 | Even days by counting levels, even positions by apportionment | (b) | E 3, E 12 | as is / twist | S | First note: evenness is the best-supported gap |
| K5 | A frozen near part, and a repair that rejoins the old plan | stability | D 5, F 5, E 5 | as is | S, then M | Good: 20-post thread, both sides; shipped by Reclaim |
| K6 | Small named repairs before the solver | stability, (e) | D 1, D 4, D 8, D 9, D 14, F 13 | as is / twist | S each | Mixed to none; one vendor concedes a cost |
| K7 | Two or three named answers, one of them Fewest moves | (d), (e), stability | F 1, F 4, E 6, E 13, D 10 | twist | M | Strong: three user studies |
| K8 | The finish at several paces, before any choice | (d) | D 3, F 10 | as is | S | Moderate: named praise, one forum post |
| K9 | A share each for several courses in a Dense plan | (d) | E 7 | as is | S | None; a stated error bound |
| K10 | The topic as a priced break; together means neighbouring days | (c), (b) | E 10, E 16 | twist | M | None from users; abstracts only for the guard |
| K11 | "Why not there?" and a correction made in the preview | (e) | F 2, F 3, F 12 | twist | M | Strong for the need; no product ships the gesture |
| K12 | Planned slack: an hour left free, a light week, a ramp limit | stability | E 15, D 12, D 7, D 17 | twist | S | One vendor experiment (+0.38%); else none |
| K13 | The finish as a range from the person's own record | (e) | F 9, D 13, E 14 | twist | S | Weak; two sources warn against percentages |

## 3. The picks

### K1. Stop a level by work done

A branch-and-bound run is a fixed sequence of steps. A wall-clock limit cuts it wherever the machine happened to be;
a counted limit cuts it at the same step every time. HiGHS has `mip_max_nodes` and, in the installed build, a
`mipInterrupt` callback that carries the node and LP-iteration counts. Measured on `highs` 1.15.4 (the build this
repository installs) with a synthetic model in the planner's shape: every counted stop gave the identical plan on
every repeat; a clock limit gave no plan at 2 s, one plan at 17 to 25 s and another at 60 s (§10, Measurements).

- The manual does not promise repeatable runs. The promise is a maintainer's forum answer of 2023: "The HiGHS
  solvers are entirely deterministic, so runs are entirely repeatable". The installed build is single-threaded.
- A node limit returns model status 16 and an interrupt 17. `packages/plan-data/src/highs/solver.ts` accepts only
  `optimal` and `timeLimit` today, so it would report both as errors.
- A node count does not bound time, so the clock stays as a guard, and when the guard fires the answer is replaced
  by the rule-made placement, which is the same every time (ruling 5).
- The sweep guessed that the first solve in a fresh process loses time to warming the WebAssembly module, and that
  this explains the first note's C1 against C2. It does not fit: C1 was the third request of one process, after runs
  A and B. The cause stays "the cut fell near a change of incumbent"; the fix is the same.

Not measured: the live plan, the planner's own model, a loaded machine. The count has to be tuned on the real model.

### K2. A reason per move: what breaks if it is put back

For each moved session, put it back on its old day, leave the rest of the new plan alone, and report the first thing
that goes wrong. A hard row first ("Tuesday is full", "the week of 8 Feb has no hours left"), else the first level
that gets worse ("on its old day it would be after the date"). No solve, 90 evaluations, a closed set of message
keys, and the sentence is true by construction (E 4, after Čyras et al. 2019). When undoing one move only breaks the
order of its course, walk up the chain to the first session with another reason and give that one for the run.

Two designs go with it. An inspector on one session, moved or not, with one or two causes and the option that would
lift each (F 6): the RB-options are those links. And one line above the answer that says the request back and what
gave way (F 7): "Python and SQL, both by 28 Feb, this week untouched. Gave way: nothing. Not possible: SQL by
28 Feb, earliest 6 Mar". Both guides say to keep it short: "The best explanation is likely a partial one".

### K3. Latest-day windows

`latestDays` is `earliestDays` run backwards from the deadline: the last day a session can take and still leave room
for every session after it. With it:

- **Fewer columns, with a proof.** Towards a date every session can meet, no best answer puts a session after its
  latest day. For 35 sessions with about 15 days of float that is about 525 day columns in place of 1,750. A
  smaller program is proven best inside its limit more often, and a proven answer is repeatable.
- **Float as a number.** "This session can slip 6 study days before the date is at risk." Per course it is the
  spare-days number Beeminder is built on (F 8) and the buffer of critical chain (D 6): a slip that only eats spare
  days needs no re-balance at all. The fever chart itself was dropped as a manager's chart.
- **An unmeetable date known before any solve**, and the reason as one subtraction (E 8): the first deadline where
  the hours due exceed the hours free, and by how much. HiGHS's own tool for this (an IIS) works for LPs only.

The backward bound is exact for one course and only safe for several. It does not apply at a rhythm without a date.
Floats along a chain are shared, so the text must say "if nothing else slips". The validity argument is the sweep's
own inference from the one written for `earliestDays`; it needs a test before it removes columns.

### K4. Even days by counting, even positions by apportionment

With `z_d_k` = "day `d` holds at least `k` sessions", minimise the number of days at three, then the number at two
(E 3, Ogryczak's lexicographic min-max for few values). About 300 binaries for 100 days, no weights, no tangent
rows. Run G of the first note, `1223.`, loses to `22211` at the first count. It ranks where `Pd` is, below the
rhythm, or it would undo RB-no-crunch. The same columns weighted 1, 3, 5 give the sum of squares exactly, so N2's
tangent rows are not needed for one-hour sessions.

Counting cannot tell `111..` from `1.1.1`. For positions, the ideal place of the `j`-th of `k` sessions among `n`
available days is `(2j − 1)·n / (2k)` (E 12). Used as the targets inside a week when no rhythm meets the date, it
keeps each week's count, so the finish week does not change, and it gives the same weekdays every week when the
count is the same. The formula's owning paper was not read; the rule is easy to check by hand.

A ramp limit between neighbouring weeks (D 17, TrainingPeaks) is the same family: 6, 6, 14, 14 hours is legal under
a weekly cap and still feels like a wall.

### K5. A frozen near part, and a repair that rejoins the old plan

One line in the dialog: "Do not touch: nothing / today / this week", remembered (F 5; Reclaim's "Auto-lock one week
ahead"; Beeminder's rule that an easier plan starts in seven days, D 5). It needs nothing from the solver: the
frozen sessions are fixed ground, as done sessions are. When the frozen days are what makes a course late, the
answer says so and offers the same answer without the freeze. This is the first note's lock (N7) in its time form,
and it needs no click per session. The Beeminder thread is split: "my personal akrasia horizon is waaay less than
7 days" (2 likes) against "If everyone's is the same, 7 days, then there's no chance of us making mistakes"
(4 likes). So it is a setting, not a rule.

The far end can be held too (E 5, match-up scheduling): re-plan only a stretch and require the plan to rejoin the
old one at a day `T`, pushing `T` later only when the repair costs a late session. The person reads the guarantee
off the calendar: "nothing after 14 February changed". It suits "I missed a few sessions" and is wrong for a new
deadline or rhythm, where there is no old plan to rejoin.

### K6. Small named repairs before the solver

Each is one sentence, instant, and the same every time:

- **Triage first** (D 8, Structured): for each open session in the past, Done / Later / A day I pick / Drop. Half of
  a backlog is "I did it and did not tick it". Re-balance then runs on fewer sessions.
- **Slide the content, not the days** (D 4, after TrainAsONE and Garmin): the missed session joins the back of its
  course's own slots. No calendar day moves; the titles step along and the course ends one session later. TrainAsONE
  concedes that its users want the missed session back, and here the content is kept, only its place changes.
- **A stated catch-up period** (D 1, RemNote): "You are 5 sessions behind. Catch up over 3 weeks at 13 h 40 m? Only
  those weeks change." The debt becomes one object with a start, an end and a price.
- **Slide the course** (D 9, Open edX): "slide the rest by 6 days; it then ends 20 Mar, 3 days after its date". The
  placer exists; the new part is offering it, with the date shown as the thing that does not move.
- **Only this one** (D 14): one session to the next free slot, with the promise "nothing else changes".

A scope in the dialog holds them together (F 13): missed sessions only, from a date on, everything open.

### K7. Two or three named answers

For the same request and the same limits, up to three plans, each with the same three numbers (finish, heaviest
week, sessions moved) and one marked as the default (F 1). A card equal to another is not shown.

- **Even** and **Soonest** are the two shapes of N3.
- **Fewest moves** is new (F 4): the plan that meets the request while moving as few sessions as it can, by one row
  over columns that already exist, `Σ(1 − y_i_own) ≤ k`, or a level that counts moves (E 6). "7 moved, 61 stay"
  can be read; 85 moves can only be trusted or refused.
- The small repairs of K6 can stand as rows of the same list (D 10), which is how the solver becomes the third row.

The cheapest way to make distinct plans is the same levels in a different order; HiGHS has no solution pool (E 13).
Three solves are three chances to hit a limit, so this stands on K1.

### K8. The finish at several paces

A small table before any choice (D 3, Math Academy; F 10, Anki's simulator): for the course asked about, the finish
at 2, 3, 4 and 5 sessions a week, the heaviest week of each, and the row that meets the date marked. For one course
`earliestDays` and the rhythm give each row without a solve. It gives Even and Dense a number each, and it shows
where one more session a week stops buying anything. A continuous spread-to-dense slider was looked for and no
documented scheduler has one; a handful of labelled points is the form with a precedent.

### K9. A share each for several courses

Stride scheduling (E 7, Waldspurger and Weihl 1995): each course has a stride in inverse proportion to its share,
and each free slot goes to the course whose turn is nearest. With shares 35 : 26 : 30 the days read A, C, B, A, C,
B, and no two courses are ever more than one session out of proportion. It is about ninety steps, no solver, and
answers ruling 3 ("strict queue or a share each") with a mechanism for the second. It is greedy, so the levels
stay the judge when a date is at stake, and a course that cannot fit a slot must not lose its turn.

### K10. The topic as a priced break

Sessions are words, weeks are lines, a week's free hours are the line width, and a break inside a topic carries a
penalty, as a hyphen does (E 10, after Knuth and Plass). A dynamic program over (sessions placed, week) is under
6,000 steps for one course, exact, with no time limit; the cost is a tuple compared in order, not a weighted sum.
"Never split a topic over a weekend" is an infinite penalty. The sweep proposes it first as the maker of the
targets `τ_i` for the existing program. It is exact for one chain only, and the analogy is the sweep's own; the
paper was read from a summary.

The guard (E 16): keeping parts close is not what the spacing studies forbid, but three parts in one sitting is the
one shape they are clear about. So "together" means neighbouring study days, at most one part of a topic a day
unless Dense is asked. Only the abstracts were read.

### K11. "Why not there?" and a correction made in the preview

In the preview the person drags a session to the day they expected. It does not move yet; a card says "Possible.
Python ends 2 days later and the week of 8 Feb goes to 12 h" with **Use this**, or "Not possible: Thursday is at its
day limit" (F 2). A first step needs no solve: on drag, each day lights as possible or names the limit that closes
it. The full form is one more solve with that session held.

Used and kept, the same drag is a correction (F 3): the held sessions are fixed and the rest is worked out again
around them. "I feel like I do not need to modify the solution again after re-optimisation" (a study of 10, SUS
91). An unticked row in the change list is the same machinery (F 12). The hold lives only in the preview; kept past
it, it is N7's lock. No product was found that ships the drag on a calendar: the evidence is for the question.

### K12. Planned slack

Plan a week at 11 h of 12 (E 15, recoverable robustness; D 12, Duolingo's freeze), so that one missed session moves
inside its own week and nothing else moves. It costs about 8% of pace, and towards a tight date it is the first
limit to give way (N4). A light week every so often (D 7, Linear's cooldown) is the same slack as a whole week.
The repository already has a Saturday buffer of this kind.

### K13. The finish as a range

"Ends 14 Feb; at your pace of the last four weeks, 14 to 24 Feb" (F 9, Linear's ±40%). It is exact arithmetic, not
a simulation (E 14). Two sources warn against percentages, so two dates and no curve. Most of it is already in
`docs/queue-forecast-research.md`; what it adds here is how much slack K12 should leave.

## 4. What this changes in the first note

| First note | Change |
|---|---|
| N1, same question same answer | K1 replaces "bound a level by work, to be checked": the option exists, counted stops repeat, the adapter needs two statuses. K3 shrinks the program so that fewer levels stop at all. |
| N2, even days | K4's counting levels replace the tangent rows; apportionment gives the regular weekday without a level. |
| N3, Even and Dense | K7 adds a third shape, Fewest moves. K8 shows what each shape buys before it is asked for. K9 is the mechanism for several courses in Dense. |
| N4, limits that give way | K12's reserve is the first in the order. |
| N5, the topic | K10 gives a way to price it against the even week, and a default: neighbouring days, one part a day. |
| N6, a reason per move | K2 is the method. "Name the level that decided the move" is not well defined, since the levels share one solution; "what breaks if it is undone" is. |
| N7, lock and partial accept | K5's frozen window is the lock without clicks; K11's hold in the preview is the partial accept. |
| Not in the first note | K6: small named repairs before the solver, and the scope of a re-plan. K3: float and spare days. |

## 5. Rulings these picks need

These add to the five of the first note; none replaces one.

6. **How many answers.** One answer with "show me another" on request, or two to three cards every time?
   Recommended: cards only when they differ, at most three, one marked as the default.
7. **The frozen part.** Nothing, today or this week by default? Recommended: this week, remembered, with the answer
   saying when the freeze is what makes a course late.
8. **A miss slides the content.** May a missed session's content step along the course's own slots, so that no day
   moves and titles do? It changes what a calendar event is: a slot of a course, not a fixed module. Feeds and
   synced calendars would see titles change, not times. Recommended: offer it as one named repair, never by itself.
9. **Courses that move only to make room.** Today a course not named in the request does not move
   (RB-named-courses). "Fewest moves" works without changing that; letting unnamed courses give way is a separate
   ruling. Recommended: keep the rule.
10. **A reserve.** Plan at an hour under the budget so that a miss stays inside its week? Recommended: not by
    default; offer it once K13's range shows how often a week is missed.

## 6. Order

1. **K1 and K2.** No ruling, small, and they answer "not stable" and "not clear" directly.
2. **K3.** One pre-pass; it feeds the reason for a missed date, the spare days and a smaller program.
3. **K4.** Even days, at `Pd`'s place.
4. **K5's frozen window and K6's repairs**, after rulings 7 and 8. Neither needs the solver.
5. **K7 with K8 and K9**, after rulings 1, 3 and 6 of the two notes.
6. **K10, K11.** The topic and the drag in the preview; each is a design of its own.
7. **K12, K13.** After ruling 10.

## 7. Dropped as too strange

Each sweep lists its own with sources. Together, by kind:

- **Moves the person did not ask for.** A re-plan overnight with no look first; times learned from deferrals;
  auto-postpone; moves at a fixed hour each day; questions about readiness that re-plan by themselves.
- **Punishment and game currency.** Money at stake on the plan; sessions that expire and lock; a paid streak repair;
  cancelling a course that misses its date.
- **Dropping content.** Fine for a tempo run, wrong for module 4 of a course.
- **A team's tools.** A gallery of answers to browse; named, coloured scenarios; a fever chart; a mobility set by
  hand on every session; a wizard that ranks what matters; a Git-style branch of the plan.
- **Chat as the only way to steer.** "Using words to express constraints can get tiring". Kept only as a typed line
  that turns into removable chips beside the form (F 11).
- **Odds as percentages or a curve**, and sixty simulated futures: a pair of dates says enough.
- **Search machinery for a problem small enough to solve exactly.** Squeaky-wheel optimisation, iterative
  flattening, a solution pool with a diversity measure, anchor-robust optimisation in full, ordered weighted
  averages with weights to tune, argumentation frameworks as the explanation engine.
- **A second model.** The program as a flow network (E 11) is the principled end of K1 and is kept, graded "with a
  twist, large": worth a spike only if K1 and K3 leave levels unproven.
- **A spread-to-dense slider with a live preview.** No documented scheduler has one.

## 8. What could not be read, and what is the sweeps' own

- **Reddit** refused on the single try in two sweeps; not retried, not routed around.
- **Publishers.** Springer, INFORMS and HAL refused, so Fischetti and Lodi, Miltenburg, Bean et al., Cepeda et al.
  and others are read as abstracts only, and the `spread` and `deviation` constraints are not in the note at all.
  Each source in §10 is marked read, abstract only or unverified.
- **Help centres.** Xert, edX support, Zwift support, Sciforma and Clockwise (closed 27 Mar 2026) did not load;
  wording from search snippets is marked "(s)" in place.
- **Counts.** Like and vote counts were not shown on the Zwift, TrainerRoad and Xert forum pages.
- **Readers.** Quotes from help centres and from two papers (MeetMate, Liu et al. 2020) came through a page reader
  that shortens; they were not checked line by line.
- **The sweeps' own inference, marked in place:** the validity of the backward pass (K3), the paragraph analogy
  (K10), the order-keeping and reduced-cost claims of the flow network (E 11), and the convolution for odds (E 14).
- **The measurement** is on a synthetic model, not the live plan or the planner's own program.
- **Not checked in the planner:** whether the runway already shows spare days, and how the catch-up placer is
  reached today.

## 9. Sweep D: creative ways shipping products re-plan a schedule, outside the auto-scheduler crowd

Read on 22 Dec 2026. The question: which re-planning ideas from training planners, learning apps, unusual planners
and project tools would plausibly fit one person's study calendar (sessions of about an hour, a weekly budget, a day
limit, study windows, optional course dates, a re-balance button with a preview).

**How to read it.**

- Quotes are as the page-reading tool returned them from the vendor's own page. It shortens long sentences; where a
  quote stops mid-sentence, that is where the tool stopped. "(s)" marks wording that came from a search-result
  snippet because the page itself refused to load; treat those as less certain.
- "Evidence" means what users say, with the counts the page showed. Many forums (Zwift, TrainerRoad, Xert) did not
  show like counts to the reader; that is stated per item, not guessed.
- The common thread of the best items: **they do not answer a miss by moving everything.** They show how far behind
  the person is, or change one small thing, or ask one small question.
- Overlap with other notes in the repository, found by search and not re-read: a ship date from one's own history
  (FogBugz) is already in `docs/queue-forecast-research.md`; the streak freeze is in `docs/motivation-research.md`;
  Structured's Replan is named in `docs/session-loop-research.md`. They are kept here only for what they add to
  re-balance.

### Ranked table

Rank is fit to this planner first, user evidence second.

| # | Mechanism | Product | Grade | User evidence |
|---|---|---|---|---|
| 1 | A stated catch-up period instead of a silent re-lay | RemNote exam scheduler | Fits as is | None found (board unreadable) |
| 2 | A pace gauge over a rolling 7 days, with no debt carried | Xert Training Pacer | Fits with a twist | Moderate: one clear praise, several confused threads |
| 3 | The finish date at several paces, side by side | Math Academy | Fits as is | Moderate: named praise from a known reviewer |
| 4 | A miss is not a debt: the slot is dropped, the rest re-derived | TrainAsONE, Garmin DSW, Athletica | Fits with a twist | Mixed: vendor admits users want the missed one back |
| 5 | Easier takes a week to start; harder is immediate | Beeminder akrasia horizon | Fits with a twist | Good: 20-post thread, posts with 3 to 5 likes on both sides |
| 6 | One buffer at the end, drawn as a fever chart | Critical chain (Lucent patent, Sciforma) | Fits with a twist | None found |
| 7 | An empty cooldown week, and no extension by default | Linear cycles, Shape Up | Cooldown fits as is; breaker with a twist | Mixed, from team write-ups |
| 8 | Triage of misses one by one, four answers | Structured Replan | Fits as is | None found |
| 9 | Dates kept as offsets; one press starts the count again from today | Open edX, Coursera | Fits as is | In the earlier note (lost work on Coursera) |
| 10 | Two or three alternatives offered, each with what it buys | United app, Jira plan scenarios | Fits as is | Thin: a usage figure and one feature request |
| 11 | Tell it what today allows; only the near days change | JOIN cycling | Fits with a twist | Mixed, four dated forum quotes |
| 12 | Planned slack that protects the streak | Duolingo Streak Freeze | Fits as is | Vendor experiment: +0.38% daily learners |
| 13 | A finish date as odds, from one's own record | FogBugz EBS, LiquidPlanner | Fits with a twist | Thin |
| 14 | Defer one session: "make time for it later" | Google Calendar Goals (removed 2022) | Fits as is | Removed by the vendor; no user counts read |
| 15 | Postpone by priority, with a cap per item | SuperMemo Postpone | Fits with a twist | None sought beyond the manual |
| 16 | A weekly window with expiry | Zwift training plans | Window fits with a twist; expiry is a warning | Disliked: three threads |
| 17 | A ramp guard and planned easy weeks | TrainingPeaks ATP | Fits with a twist | None found |
| 18 | Two dates per item: may start, must finish | Things | Fits with a twist | None read |

---

### 1. A stated catch-up period instead of a silent re-lay (RemNote exam scheduler)

1. **What it does.** When a learner is behind, the scheduler does not rearrange the calendar. It offers a named
   period with a raised daily goal, which the person accepts or not. RemNote: the scheduler "proposes an explicit
   Catch Up Period (a temporary increase to your daily goal)" instead of quietly rearranging the schedule; it
   "computes a daily goal for your exam from the practice you have coming up this week"; with the option on, "we add
   one last review of every card just before your exam."
   https://help.remnote.com/en/articles/9102040-understanding-the-exam-scheduler
2. **Why it is clever.** The debt becomes one visible object with a start, an end and a price ("two weeks at 14 h
   instead of 12 h"), not eighty moved sessions. It can be judged in one look and ended early. The plan outside the
   period does not move at all, which removes instability by construction.
3. **Evidence.** None found. RemNote's feedback board draws its results in the browser and could not be read
   (same as in the earlier sweep).
4. **Mapping.** Re-balance already has "weeks over the budget" as a what-if. This turns it into the main answer for
   a backlog: "You are 5 sessions behind. Catch up over 3 weeks at 13 h 40 m? Only those weeks change." Cost: no new
   input beyond a yes; one new rule (the raised budget ends by itself); the preview shows the period as a band on
   the calendar. The "final review before the exam" half maps to a last session kept free before a course date,
   which is item 6's buffer under another name.
5. **Grade.** Fits as is.

### 2. A pace gauge over a rolling 7 days, with no debt carried (Xert Training Pacer)

1. **What it does.** One dial says whether the last seven days are above or below the pace the person chose; the
   day's suggestion grows or shrinks a little to steer the needle back. Xert help centre (s): surplus and deficit
   show whether "you are training above or below the amount needed for your chosen Improvement Rate (IR), calculated
   over a rolling 7-day window"; "When the pacer needle points near 12 o'clock, you are on track. If it points to
   the left, you are falling behind."; "The goal is not to necessarily close the deficit to exactly 0 XSS every day.
   Instead, aim to keep the pacer generally centered over time."; "surplus and deficit do not carry over
   week-to-week."
   https://baronbiosys.zendesk.com/hc/en-us/articles/43642281371149 (the page answered 403; wording from the search
   snippet)
2. **Why it is clever.** It replaces "the plan is broken, re-lay it" with "you are a little left of centre". A
   shortfall older than a week falls out of the window, so there is never a wall of old debt, and the correction is
   spread thin without anyone solving anything.
3. **Evidence.** Mixed. Praise: ManofSteele, 15 Mar 2022: "The pacer works really, really well for me and helps me
   to avoid large swings in training." https://forum.xertonline.com/t/even-more-training-pacer-questions/39817
   (20 posts; like counts not shown). Confusion: Sbenzie, Dec 2024, 1 like: "Im sure its a timing thing - but
   confusing …"; narkose: "Not sure which one to believe."
   https://forum.xertonline.com/t/training-surplus-or-deficit/46386 (4 posts). The confusion is all about the dial
   and another screen disagreeing at different times of day, so one number in one place is the lesson.
4. **Mapping.** Display only, plus one small rule. A dial or bar per course and for the whole plan: hours done in
   the last 7 days against the pace its date (or its rhythm) needs. Re-balance then has a gentle mode: "steer back
   over the next two weeks" instead of "re-place everything". The twist: study sessions are specific content, not
   interchangeable load, so the gauge informs and the sessions still have to be placed. No new input.
5. **Grade.** Fits with a twist.

### 3. The finish date at several paces, side by side (Math Academy)

1. **What it does.** There is no calendar to break. The learner has a daily goal in minutes and the product shows
   when the course ends at that pace and at others. Math Academy: "Students have a daily XP goal, with each XP being
   roughly equivalent to 1-minute of focused effort."; the report includes "estimated course completion dates with a
   variety of daily XP goals"; "The daily XP goal and expected work days per week can be adjusted for each student
   according to needs, expectations, and schedules."; "The courses are completely self-paced."
   https://mathacademy.com/how-it-works and https://www.mathacademy.com/faq
2. **Why it is clever.** The person chooses with the consequence in view: "20 a day ends in June, 40 a day in
   March". A miss needs no repair; the date just reads later. It answers "what do I get for more effort" before any
   solve.
3. **Evidence.** Andy Matuschak lists under "Things I admire": "Displays predicted completion time for course based
   on current pace", and praises "XP mechanisms—a standardized representation of "pace" (1 XP is meant to
   approximate 1 min of work)." He also warns that the "“Algorithmic lesson queue” conceptual design has same
   “black-box” difficulty we had with Khan Academy’s mastery system."
   https://notes.andymatuschak.org/Math_Academy . A long-running user diary shows the pace being lived with, not
   fought: "There were only 4 days when I did less than 30 XP, and just 1 day when I did no Math Academy work at
   all." https://frankhecker.com/2025/11/03/math-academy-update-4/ . No vote counts exist for this.
4. **Mapping.** A small table in the re-balance dialog before any choice: for the course asked about, the finish
   date at 2, 3, 4 and 5 sessions a week, with the row that meets its date marked. The program can already compute
   each (`earliestDays` and the rhythm). Cost: display and a few cheap computations; no new input. It also gives the
   earlier note's Even and Dense a number each.
5. **Grade.** Fits as is.

### 4. A miss is not a debt: the slot is dropped, the rest re-derived (TrainAsONE, Garmin, Athletica)

1. **What it does.** A missed session is not moved to tomorrow. It vanishes, and the coming days are worked out
   again from what was really done. TrainAsONE: the missed workout goes because it "is no longer considered the most
   beneficial session"; the advice is to "follow the newly updated plan."
   https://taow.trainasone.com/faqs/2025/i-missed-a-workout-and-now-it-has-disappeared-how-can-i-do-it-today .
   Garmin's suggested workouts update "automatically to changes in training habits, recovery time, and VO2 max" (s,
   device manual). Athletica "Accounts for missed or modified sessions" and "Adjusts future training load
   accordingly." https://athletica.ai/frequently-asked-questions ; its help centre (s): "you never have to 'catch
   up.'"
2. **Why it is clever.** It refuses the pile-up. Yesterday's session never lands on top of today's, so the day
   after a miss looks like a normal day.
3. **Evidence.** Mixed, and the vendor concedes the cost: TrainAsONE's own FAQ says it is looking at more
   flexibility for people who want to complete a missed session. Garmin forum, "over 5 years ago": "I missed my
   tempo run yesterday and now instead of catching up today as I planned, I am told to do a base training."; top
   reply (+1): "That workout is simply lost and you continue with the workout schedule for the next day."
   https://forums.garmin.com/sports-fitness/running-multisport/f/forerunner-945/251132/daily-suggested-workout-skipping-missing-a-training .
   Athletica, 14 Mar 2026, 20 posts: a user asks whether the coach is "no longer dynamic" after a week of flu
   changed nothing.
   https://forum.athletica.ai/t/is-athletica-ai-coach-no-longer-dynamic-in-modifying-workouts-and-has-become-a-passive-platform-like-trainingpeaks/4829
4. **Mapping.** Course content cannot be dropped, so only half transfers: **the missed session joins the back of
   its own course's queue of slots, not the front of tomorrow.** Each remaining slot keeps its day; the content
   steps along them (module 4 is done in the slot module 5 had), and one slot is added at the end. Calendar days do
   not move at all; only titles do, and the finish slips by one session. Cost: one rule and a line in the preview
   ("nothing moves; the course ends one session later, on 14 Mar"). It needs no solver, so it is the same every
   time.
5. **Grade.** Fits with a twist (slide the content, not the days).

### 5. Easier takes a week to start; harder is immediate (Beeminder)

1. **What it does.** Any change that lightens the commitment starts seven days out; today's plan is safe from
   today's mood. Beeminder: "At the most practical level, the akrasia horizon means you can't make your goal easier
   any earlier than 7 days from today"; "changing a goal's rate, adding breaks, quitting/archiving the goal, and
   lowering the amount of money at stake are all changes that don't happen immediately."
   https://help.beeminder.com/article/45-what-is-the-akrasia-horizon . Breaks: "you'll need to schedule breaks at
   least 7 days in advance."; for a real emergency, "please contact support".
   https://help.beeminder.com/article/98-can-i-put-my-goal-on-pause-for-a-little-bit
2. **Why it is clever.** It gives the plan a **frozen near part**. A re-plan can only touch what is beyond the
   horizon, so this week never jumps, which is exactly the stability that "minimise and move everything" lacks.
3. **Evidence.** Good, and split. Thread "Should we have a chooseable akrasia horizon?", 7 Mar 2022, 20 posts on
   the first page. Against a fixed week: alltom (3 likes): "the 7-day akrasia horizon is in conflict with the way
   vacation and sick days work"; lancemcdoogal (2 likes): "my personal akrasia horizon is waaay less than 7 days".
   For: shanaqui (4 likes): "If everyone’s is the same, 7 days, then there’s no chance of us making mistakes.";
   zzq (3 likes): "As a practical matter though, I think that 7 days works pretty well".
   https://forum.beeminder.com/t/should-we-have-a-chooseable-akrasia-horizon/10217 . A newcomer caught by it, 6 Aug
   2020: "didn’t realise I needed to schedule breaks a week in advance, help!" and yet "Totally makes sense why that
   feature exists".
   https://forum.beeminder.com/t/forgetting-to-schedule-a-break-for-a-vacation/7095
4. **Mapping.** Take the frozen window, leave the punishment. Re-balance gets a default "this week stays": sessions
   in the next N days (a setting, 0 to 7) are fixed ground unless they are already in the past. Lowering the weekly
   budget in Settings could likewise offer "from next week". Cost: one setting and one rule; the report must name
   the frozen week when it is what makes a date late. The earlier note's lock (N7) is the per-session form of the
   same idea; this is the per-time form and needs no clicking.
5. **Grade.** Fits with a twist (a frozen window, with no stake and no lock on the person).

### 6. One buffer at the end, drawn as a fever chart (critical chain)

1. **What it does.** Padding is taken out of each task and pooled as one buffer before the due date. A single chart
   plots work done against buffer used, in three zones that say do nothing, plan, act. Lucent patent US6501473B1
   (filed 1999): "the y-axis 20 represents the amount of buffer remaining"; "when the buffer level stays above the
   minimum acceptable buffer consumption line" the work is "being developed at an adequate pace."; "If points begin
   to fall below the minimum line," people "need to seek solutions that speed up development."; "If the buffer level
   nears and/or falls below the alarm level line" then "more extensive action is required".
   https://patents.google.com/patent/US6501473 . A shipping product, Sciforma (s): "the X-axis representing the
   percentage of the Critical Chain completed, and the Y-axis representing the percentage of the Project buffer
   consumed (incursion)." https://success.sciforma.com/en/node/220370 (404 on direct read)
2. **Why it is clever.** It says **when not to re-plan**. A miss that only eats buffer in the green zone needs no
   action at all. Re-balance stops being the reflex after every slip and becomes the yellow-zone action.
3. **Evidence.** None found from users. A practitioner page says zone borders are set from experience, not a
   formula (s, TOCICO).
4. **Mapping.** A course with a date is planned to finish some days early (for example 10% of its length, at least
   one week); that gap is its buffer. A miss slides the content (item 4) and eats buffer; the course card shows
   "buffer 9 of 14 days, green". Re-balance is suggested only in yellow. Cost: one new input per dated course (or a
   default), one display. No effect on a course without a date. The Saturday buffer the planner already has is a
   weekly buffer of the same kind; this is the course-level one.
5. **Grade.** Fits with a twist (one person, one chain per course, so the chart is a bar, not a chart).

### 7. An empty cooldown week, and no extension by default (Linear, Shape Up)

1. **What it does.** A fixed stretch of work is followed by a stretch where nothing can be scheduled; unfinished
   work does not automatically get more time. Linear: "Add a cooldown period after each cycle to give your team a
   break and time to work through technical debt and planning."; "Issues cannot be assigned to a cooldown."
   https://linear.app/docs/use-cycles . Shape Up: "Therefore, after each six-week cycle, we schedule two weeks for
   cool-down."; "If they don’t finish, by default the project doesn’t get an extension."; "We think of this like a
   circuit breaker that ensures one project doesn’t overload the system."; "The key to managing capacity is giving
   ourselves a clean slate with every cycle." https://basecamp.com/shapeup/2.2-chapter-08 . Linear also draws the
   target as "an even distribution of the total estimated points within the cycle over the remaining days", which
   "flattens over weekends".
2. **Why it is clever.** Slack is placed on the calendar in advance, as a whole week, instead of being found by a
   solver after the fact. A slip has somewhere to go that is not on top of other work.
3. **Evidence.** Mixed, from team write-ups, none about Linear itself. One lead found the cool-down harder than the
   cycle because it "seemed like an unknown" (s, https://alexdebecker.substack.com/p/the-uncomfortable-shape-up-cool-down);
   a summary warns it "becomes overflow time for unfinished cycle work" (s); one team "switched back" after two
   years and calls cooldown double-edged (s, https://scalex.dev/blog/2-years-with-shape-up/). For a study plan,
   overflow is the intended use, so the main complaint is the feature.
4. **Mapping.** "Every Nth week is light" as a plan setting: the placers put no new session there (or half the
   budget), and catch-up and slid content may use it. Cost: one setting, one rule for every placer. The circuit
   breaker half maps to a question at a course's date, not an automatic slide: "Not finished by 1 Mar. Extend by 2
   weeks, drop the optional modules, or stop?" That needs sessions marked optional, a new input, hence the twist.
5. **Grade.** Cooldown fits as is; the breaker fits with a twist.

### 8. Triage of misses one by one, four answers (Structured Replan)

1. **What it does.** A prompt, at a time the person picks, walks through each unfinished item of the past and asks
   for one of four answers. Structured: "Replan is a feature that allows you to revisit your unfinished tasks from
   the past"; "You can check off, delete, reschedule or push unfinished tasks to your inbox by using a quick
   swipe."; "You can choose between prompts appearing in the morning, evening or at a custom set time."
   https://structured.app/blog/replan (2 Jun 2025); https://help.structured.app/en/articles/4511874
2. **Why it is clever.** It separates "what happened" from "where does it go". Half of a backlog is usually "I did
   it and did not tick it" or "I no longer need it"; a solver that re-places all of it is solving the wrong
   problem.
3. **Evidence.** None found with counts. (The earlier sweep read Structured's App Store reviews for other pains.)
4. **Mapping.** A step before re-balance when open sessions lie in the past: per session, Done / Later (back of the
   course, item 4) / A day I pick / Drop. Only then does re-balance run, on fewer sessions, and its answer is
   smaller and easier to read. Cost: one screen; no rule change. `docs/session-loop-research.md` already names
   Replan; the new point is its place as the door to re-balance.
5. **Grade.** Fits as is.

### 9. Dates kept as offsets; one press starts the count again from today (Open edX, Coursera)

1. **What it does.** A self-paced course stores each due date as "N weeks after the learner began". Falling behind
   offers one button that restarts the count; finished work stays finished. Open edX: the Personalized Learning
   Schedule "creates a personalized schedule for learners by assigning suggested due dates to graded assignments.";
   authors "Type the number of weeks you would like the assignment to be due in starting from the learner's
   enrollment date."
   https://docs.openedx.org/en/open-release-sumac.master/educators/references/setting_course_pacing.html . edX
   support (s): "the Shift due dates button appears only after a suggested due date is missed"; "The final end date
   is not part of the suggested schedule and cannot be shifted." Coursera's blog on its cohort form: learners "have
   the option to switch to a later cohort if they fall behind," and "They never need to re-do any coursework, even
   if they switch to a later cohort."; the aim was to "show some tough love" yet "back off when learners were truly
   unable to keep up."
   https://blog.coursera.org/life-gets-way-coursera-solving-biggest-challenge-online-learning (17 Jan 2017)
2. **Why it is clever.** The shape of the plan (its rhythm and order) is kept whole and only its origin moves, so
   the result is predictable to the day before pressing. And the button is absent until it is needed.
3. **Evidence.** In the earlier note: Coursera's reset moved learners to a newer course version and lost finished
   work, with forum threads. Nothing new with counts was found.
4. **Mapping.** The planner has "move by days". The new part is the offer: when a course is behind, propose "slide
   the rest of this course by 6 days; it then ends 20 Mar, 3 days after its date" as one of the alternatives (item
   10), with the hard end shown as the thing that does not move. Cost: display and a trigger; the placer exists.
5. **Grade.** Fits as is.

### 10. Two or three alternatives offered, each with what it buys (United app, Jira plan scenarios)

1. **What it does.** After a disruption the product has already made one choice and shows a short list of others to
   pick from. United: customers "will automatically see options for delays and cancellations on the home screen",
   can "see if you've been re-booked", and can "look at other flight options and book based on their preference.";
   "nearly 50% of its customers already turn to the app" in a disruption.
   https://united.mediaroom.com/2023-06-22-Uniteds-New-App-Feature-Helps-Customers-Re-book-and-Receive-Meal-and-Hotel-Vouchers-Automatically .
   Jira plans: scenarios help "to plan for and assess the impact of possible outcomes"; edits "won't be committed
   back to your Jira work items until you choose to do so."
   https://support.atlassian.com/jira-software-cloud/docs/what-are-scenarios-in-advanced-roadmaps
2. **Why it is clever.** A single optimum hides the trade it made. Three named answers show it: the person picks a
   trade, not a set of weights, and no settings form is needed.
3. **Evidence.** Thin. United's figure is about using the app, not about the list. Atlassian has an open request to
   compare two scenarios side by side, JPOSERVER-4366 (s; vote count not read), which says the list is wanted with
   its differences shown, not just as tabs.
4. **Mapping.** Re-balance returns up to three answers in one dialog, each one line: "Slide the course: 0 days
   moved, ends 20 Mar (3 days late)"; "Catch up: 3 weeks at 13 h 40 m, ends on time"; "Re-place all: 31 sessions
   move, ends on time, no week over 12 h". The first two need no solver, so they are instant and always the same.
   Cost: display; the earlier note's Even and Dense become two of the rows.
5. **Grade.** Fits as is.

### 11. Tell it what today allows; only the near days change (JOIN cycling)

1. **What it does.** The person sets the time they have for a day or a week, and optionally how ready they feel;
   the plan changes around that. JOIN: the plan updates "Based on the workout data, your RPE and your daily
   readiness score and your availability"; it "asks you how ready you feel after completing your previous workout"
   and "automatically adapts your training plan when you are not up for your next training activity."
   https://join.cc/why-join
2. **Why it is clever.** The input is a fact the person knows ("no time on Thursday"), not a parameter of a solver.
3. **Evidence.** Mixed; TrainerRoad forum, Aug 2023, like counts not shown. For: rkoswald: "In JOIN I just set
   availability to 0, like you did, and let the plan adapt on a daily basis." Against, and directly about
   instability: Pbase: "As a result, it’s moved the rest of my plan to lower hours in the future too."; splash:
   "the plan changed again, and no recovery week!". A wish: jcolp, for "being able to tell JOIN a list of dates that
   I’ll be unavailable for". https://www.trainerroad.com/forum/t/join-cycling-app/62908?page=42
4. **Mapping.** Days off exist already. What is new is a rule taken from the complaints: **a change to one day may
   move sessions only inside a stated reach** (that week, or up to the next light week of item 7), and the dialog
   says so. Cost: one rule. The readiness question is left out (too strange below).
5. **Grade.** Fits with a twist.

### 12. Planned slack that protects the streak (Duolingo)

1. **What it does.** A day off, taken from a small stock, does not break the streak. Duolingo: "The Streak Freeze,
   which allows you to hit pause on your streak for a day" "is designed to grant this type of flexibility when you
   need a day off."; "everyone has valid reasons for occasionally missing a day or two of practice"; "having this
   type of leeway actually helps people stay persistent."
   https://blog.duolingo.com/how-duolingo-streak-builds-habit
2. **Why it is clever.** It prices slack before the miss instead of repairing after it: a known, small number of
   misses is part of the plan.
3. **Evidence.** The vendor's own experiment: allowing two freezes at once "increased the relative number of active
   learners on Duolingo every day by" +0.38%. Same page. The earlier sweep recorded the opposite feeling about
   streaks as shame (YouVersion reviews).
4. **Mapping.** For re-balance, not for motivation (that is in `docs/motivation-research.md`): each week may carry
   one "floating" session's worth of slack, so a week planned at 11 of 12 h absorbs one miss with no re-plan, and
   the week streak counts it as kept. Cost: one rule in the placers (leave an hour), one in the streak.
5. **Grade.** Fits as is.

### 13. A finish date as odds, from one's own record (FogBugz EBS, LiquidPlanner)

1. **What it does.** Past estimate-against-actual ratios are replayed over the remaining work to give a date with a
   chance, not a date. Spolsky: "When you divide estimate by actual, you get velocity"; "you can make a chart of the
   probability that you will ship by any given date."; on interruptions, "keep the clock running"; "If you see ship
   date getting later and later (rising curves), you're in trouble."
   https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/ . FogBugz help: "The first time you use EBS,
   it will probably come up with a ship date that seems much later than you were hoping for."; it runs 60 simulated
   futures and fills a thin record with poor velocities.
   https://fogbugz.kayako.com/article/52556-evidence-based-scheduling-ebs . LiquidPlanner draws it on the bar:
   "Expected Finish: the date you're working toward, the likely finish date"; "Latest Finish: how long it could take
   if worst case estimates comes into play"; "you'll see red whenever Predictive Scheduling calculates that work is
   expected to finish after a Target Finish deadline."
   https://help.tempo.io/portfoliomanager/latest/introduction-to-schedule-bars
2. **Why it is clever.** It admits that misses will happen again. A plan that is "on time" only if every future
   session happens is not on time; odds say so before the first miss.
3. **Evidence.** Thin. A Hacker News thread asks whether any other product does it (s,
   https://news.ycombinator.com/item?id=720426); the vendor's follow-up post carries only praise. No counts.
4. **Mapping.** The Focus stopwatch gives actuals; the plan gives planned sessions per week. The simplest honest
   form: "you keep about 8 of 10 planned sessions; at that rate this course ends 2 to 9 Apr". Re-balance could then
   aim at the date with that rate, which is item 6's buffer sized from data. Already explored in
   `docs/queue-forecast-research.md`; listed here because it tells re-balance how much slack to leave.
5. **Grade.** Fits with a twist (a range from a kept-rate, no simulation).

### 14. Defer one session: "make time for it later" (Google Calendar Goals, removed)

1. **What it does.** One button on one session asks for another time; a clash with a new event moves only the
   session it hits. Google: "Calendar will automatically reschedule if you add another event that's a direct
   conflict with a goal."; "You can also defer a goal at any time, and Calendar will make time for it later."
   https://blog.google/products/calendar/find-time-goals-google-calendar/ (Apr 2016)
2. **Why it is clever.** The smallest possible re-plan: one session, one move, at the moment the person knows they
   cannot do it.
3. **Evidence.** Google removed Goals in late 2022; the notice said existing goals "will stay on your calendar but
   won't repeat" (s, press: https://9to5google.com/2022/11/03/google-calendar-goals-official/). No official reason
   and no user counts were read. A removal is weak evidence against the feature and none about this button.
4. **Mapping.** The planner has a free-slot placer. The addition is the promise beside the button: "only this
   session moves, to the next free slot in its course's rhythm; nothing else changes", with the new time shown
   before pressing. Cost: display.
5. **Grade.** Fits as is.

### 15. Postpone by priority, with a cap per item (SuperMemo Postpone)

1. **What it does.** Under overload, low-priority items are pushed out by a factor, high-priority ones are left,
   and nothing can be pushed forever. SuperMemo: "SuperMemo 2002 introduced Postpone to make it possible to
   reschedule lower priority material with a keystroke."; "Delay factor determines how much elements should be
   delayed."; "items will only be postponed 6 times."; "With auto-postpone, you only need to define the priority of
   your elements."; "Each time you use Postpone you depart from your chosen level of knowledge retention!"
   https://help.supermemo.org/wiki/Postpone (Mercy, on the same family of tools, is in the earlier note.)
2. **Why it is clever.** The overload is answered by choosing **what** gives way, in an order set beforehand, and
   the cap keeps the same item from always being the victim. The manual states the price in the same breath.
3. **Evidence.** None sought beyond the manual.
4. **Mapping.** Calendars already have an order. In a week over budget, re-balance moves sessions of the
   lowest-ranked course first, and a session already pushed twice is not pushed again; the report says "pushed:
   3 sessions of course C (lowest in your order)". Cost: one counter per session and one rule.
5. **Grade.** Fits with a twist (per course, by the existing order).

### 16. A weekly window with expiry (Zwift), kept mainly as a warning

1. **What it does.** Sessions belong to a week and may be done on any day of it; past the window they lock.
   Zwift: "Zwift training plans are flexible, giving you recommended workouts and smartly reshuffling the plan based
   on your activities."; "Running training plans must be completed within the set timeframe," and "you'll have a
   specific window of time to finish each workout."; cycling plans get "an extra two weeks of 'wiggle room'".
   https://zwift.com/news/14254-how-to-be-successful-in-a-zwift-training-plan
2. **Why it is clever.** "This week, any day" removes most re-planning: moving Tuesday's session to Thursday is not
   a change of plan. The wiggle room is item 6's buffer.
3. **Evidence.** The expiry is disliked. Feature request "Please improve Training Plan schedule flexibility", 28
   Oct 2018, 19+ replies: Lee_H: "By all means recommend when I should undertake the session, but dont force me to
   miss them."; Ben_Pilkington: "As they are currently deployed its having the opposite effect to what was
   intended." https://forums.zwift.com/t/please-improve-training-plan-schedule-flexibility/14036 . 12 Jul 2020:
   "due to illness I missed two sessions in week 3, both have expired"; reply: "The current problem with Zwift
   training is it doesn’t allow flexibility." https://forums.zwift.com/t/training-plans-missed-sessions/500030 .
   Like counts were not shown.
4. **Mapping.** A display rule: a session not done on its day but still inside its week is drawn as "this week",
   not as missed, and does not trigger a re-balance prompt until Monday. Cost: one rule in what counts as behind.
   Nothing expires.
5. **Grade.** The window fits with a twist; the expiry is too strange.

### 17. A ramp guard and planned easy weeks (TrainingPeaks ATP)

1. **What it does.** Weekly load targets are set for the whole plan with a limit on how fast they rise, and easy
   weeks are put in beforehand. TrainingPeaks: automatic planning "will set all the weekly TSS targets and ensure
   you don’t go over the recommended ramp rates."; the plan "will even warn you if you put the ramp rate too high";
   columns "allow you to compare planned values against actual values."; "Some adjustment will be needed as the
   athlete progresses through the plan."
   https://www.trainingpeaks.com/learn/articles/a-look-at-planning-by-tss-with-the-new-atp/ . The help centre
   offers 3- and 4-week cycles with a recovery week (s).
2. **Why it is clever.** A re-plan that lands as 6 h, 6 h, 14 h, 14 h is legal under a weekly cap and still feels
   like a wall. A limit on the step between neighbouring weeks removes that shape, which a cap alone cannot.
3. **Evidence.** None found; the earlier sweep read 693 TrainingPeaks reviews and found almost nothing on
   re-laying.
4. **Mapping.** One rule in re-balance: a week may exceed the one before it by at most 2 h (or the average of the
   last three done weeks by 3 h). The catch-up period of item 1 then ramps in instead of jumping. Cost: one rule,
   one line in the report when it binds. The easy week is item 7.
5. **Grade.** Fits with a twist.

### 18. Two dates per item: may start, must finish (Things)

1. **What it does.** The date a person plans for is not a deadline. Things: the When date answers "When can I
   start working on this?"; a start date "merely indicates the day on which you want to begin work on a to-do.";
   deadlines "define the date by which you must finish the to-do."
   https://culturedcode.com/things/support/articles/2803579/ . An App Store feature says such an item appears in
   Today on its date and stays until finished (s); Cultured Code's own page does not state that in what was read.
2. **Why it is clever.** A passed plan date is not a failure and creates no red state, so most "misses" need no
   answer. Only a real deadline can be late.
3. **Evidence.** None read.
4. **Mapping.** The planner has both already: a session's day and a course's date. The idea is in wording and
   colour: a session past its day is "open since Tuesday", and "late" is kept for a course past its date or out of
   buffer. Cost: display and copy.
5. **Grade.** Fits with a twist.

---

### What the kept items say together

Three plain moves cover most of them, and none needs the integer program:

1. **Before re-placing anything, show the distance** (items 2, 3, 6, 13, 18): a gauge, a finish date per pace, a
   buffer. Many slips then need no action.
2. **Offer the small repairs first, by name** (items 1, 4, 8, 9, 10, 14): triage, slide the content along its own
   slots, slide the course, a catch-up period. Each is one sentence, instant and the same every time. The solver
   becomes the third row of a list, not the only answer.
3. **Build the slack in ahead** (items 5, 7, 12, 16, 17): a frozen near week, a light week, an hour left free, a
   ramp limit. These are what make the solver's answer stable when it does run.

### Too strange, dropped

- **Money at stake on the plan** (Beeminder): a pledge charged on a miss; out of place in a private study tool.
- **Expired sessions that lock** (Zwift): disliked by its own users, and study content cannot be skipped.
- **Readiness and effort questions that re-plan by themselves** (JOIN): the sport measures the body; a study plan
  has no such signal, and users report the plan changing "again".
- **A re-plan overnight with no look first** (TrainAsONE): against the earlier finding that the praised form is a
  press and a preview.
- **Dropping missed content for good** (Garmin, TrainAsONE): fine for a tempo run, wrong for module 4 of a course.
- **Cancel the course if it misses its date** (Shape Up's breaker taken literally): kept only as a question.
- **Sixty simulated futures per estimator** (FogBugz): one person and hour-long sessions do not have the data; a
  kept-rate does the same job.
- **Times learned from deferrals** (Google Goals: "gets better at scheduling the more you use it"): unexplainable
  moves, the opposite of clear.
- **Auto-postpone without asking** (SuperMemo): silent, and its own manual warns about it.
- **A paid or earned streak repair after the fact** (Duolingo, read only in third-party pages): a game currency.

### What could not be read

- **Reddit**: refused on the first try ("unable to fetch from www.reddit.com"). Not retried, not routed around.
- **Xert help centre** (baronbiosys.zendesk.com): 403. The pacer wording is from search snippets.
- **TrainAsONE** `trainasone.com/ufaq/...`: 403. The second FAQ page loaded but the tool paraphrased most of it.
- **Zwift support** Training Plan FAQ: one URL 404, the other came back truncated to its title. Zwift's rules are
  from its news article and forum posts.
- **Sciforma** fever chart pages: 404 on three URLs. Axes are from search snippets; the patent is the read source.
  No help page of ProChain, Exepron, Lynx or Aurora was found.
- **edX support** (support.edx.org): 403. The "Shift due dates" rules are snippets; the Open edX author docs were
  read. The Open edX source file with the banner text was not found at the path tried.
- **Coursera Learner Help Centre**: the "Reset deadlines" article did not come up; only the 2017 blog was read.
- **Athletica help centre**: redirects to a short FAQ; the "never have to catch up" line is a snippet. One forum
  thread (t/4211) 404.
- **Garmin manual** page for Daily Suggested Workouts: loaded, but the tool summarised it; one sentence is from a
  snippet. No official statement on a missed suggested workout was found.
- **Todoist Smart Schedule**: no official statement on its removal found (same as the earlier sweep); the only
  stated reason is a Reddit comment, not read.
- **Google's own notice** on removing Goals: not found; the 2022 removal is from press pages.
- **Intend/Complice "no rollover"**, **Readwise backlog behaviour**, **OmniPlan Monte Carlo manual**, **Humango**:
  searched once each, nothing primary found; nothing is claimed about them.
- **Like and vote counts**: not shown to the reader on the Zwift, TrainerRoad and Xert forum pages, and not read
  for JPOSERVER-4366.
- **Not attempted**: Khan Academy (its help community refused in the earlier sweep), Runna and TrainerRoad (covered
  before), intervals.icu, 80/20, Brilliant, Amazing Marvin's strategies beyond the earlier note, Tiimo, Llama Life,
  Akiflow, Morgen, Amie, Notion Calendar, Fantastical, OmniFocus, Sorted³, Daybridge, Vimcal, Routine, Rise, Timeful,
  Asana workload, public-transport delay displays, calendar "find a time" pickers.

## 10. Sweep E: creative, not strange, algorithms for re-balancing

22 Dec 2026. Scope: algorithmic ideas from the research literature and from solver documentation for repairing or
re-balancing an existing schedule, kept only where they could be built into the planner described in
`docs/rebalancing.md`. The defects they are judged against, from `docs/rebalance-rivals-research.md` §2:

- **(a)** the same request asked twice gave two answers when a level hit its 2-second limit;
- **(b)** days inside a week are uneven, because only the maximum is minimised;
- **(c)** parts of one topic end up four or more days apart;
- **(d)** there is no deliberate dense, as-early-as-possible mode;
- **(e)** every move carries the same reason, "pace".

Already covered by the earlier note and not repeated here: Timefold's fairness constraint, OR-Tools soft bands,
UniTime distribution preferences, ITC-2007 compactness, minimal perturbation (Müller and Rudová 2004), Anki's load
weights, Microsoft Project and Primavera levelling, the sum of squares by tangent rows.

How to read the marks: **read** means the source itself was opened and the statement comes from it. **abstract
only** means only the abstract or a bibliographic record was read. **unverified** means the statement is from
general knowledge and the owning source was not opened. **measured** means it was run here, on the solver build the
repository installs (`highs` 1.15.4 from npm, WebAssembly, single-threaded), on a synthetic model in the planner's
shape (three chains of 30 one-hour sessions, 40 study days, 3 h a day, 12 h a week; not the live plan).
**inference** marks a step of my own that no source states.

### Ranked table

| # | Approach | Defect | Grade | Effort |
|---|---|---|---|---|
| 1 | Stop a level by work done, not by the clock (`mip_max_nodes`, or an LP-iteration count in a callback) | (a) | fits as is | small |
| 2 | Windows from a forward and a backward pass: earliest and latest day, float as a number | (a), (d), (e) | fits as is | small to medium |
| 3 | Exact even days by counting levels (lexicographic min-max, Ogryczak) | (b) | fits as is | small |
| 4 | A reason per move from a single-exchange test, and "why not Tuesday?" by a restricted re-solve | (e) | fits as is | small, then medium |
| 5 | Freeze, repair, match up: re-plan only a stretch and rejoin the old plan (Bean et al.) | (a), stability | fits as is | medium |
| 6 | A change budget: "at most k sessions move" (the local-branching row), offered as three plans | (a), (e) | fits as is | small |
| 7 | Stride scheduling for several courses in a Dense plan | (d) | fits as is | small |
| 8 | Why the date cannot be met: the tightest window, with IIS as the general tool | (e) | fits as is | small |
| 9 | Monotone re-ask: start from the plan on screen, accept only a strictly better one (proximity search) | (a) after Apply | fits with a twist | small to medium |
| 10 | Weeks as lines of a paragraph: line-breaking dynamic programming with topic penalties (Knuth and Plass) | (b), (c), (a) | fits with a twist | medium |
| 11 | The program as a flow network: integer answers from a linear program, no search (Kubiak and Sethi) | (a), (b) | fits with a twist | large |
| 12 | Even positions inside a week by apportionment (product rate variation) | (b) | fits with a twist | small |
| 13 | Two or three named plans instead of one (lexicographic orders, HSJ alternatives) | (d), (e) | fits with a twist | medium |
| 14 | Odds of finishing by a date from the person's own weeks | (e), (d) | fits with a twist | small to medium |
| 15 | A planned reserve: recoverable robustness as one free hour a week | stability | fits with a twist | small |
| 16 | The spacing guard: when "together" is worse than "apart" (Cepeda et al.; Rohrer) | (c) | fits as a rule, not an algorithm | small |

Recommended order to build: 1, 2, 3 and 4 first (they remove (a), (b) and (e) without any ruling on the plan's
shape), then 7 and 8 with the Dense mode, then 5 and 6. Approach 11 is the principled long-term answer to (a) but is
a rewrite; 1 and 2 buy most of it for little.

---

### 1. Stop a level by work done, not by the clock

**1. The idea.** A branch-and-bound run is a fixed sequence of steps; a wall-clock limit cuts that sequence at a
point that depends on how fast the machine happened to be. Cut it instead at a counted step: "stop after N nodes" or
"stop after N LP iterations". Then a stopped level stops at the same incumbent every time. The clock stays only as a
safety net, and when the safety net is what fired, the answer is replaced by the rule-made start (the targets or
`earliestDays`), which is the same every time.

**2. The source.**

- HiGHS option definitions, <https://ergo-code.github.io/HiGHS/dev/options/definitions/> (**read**). Exact entries:
  `random_seed` "Random seed used in HiGHS", integer, default 0; `threads` "Maximum number of threads used by HiGHS
  (0: automatic)", default 0; `parallel` "off", "choose" or "on", default "choose"; `time_limit` "Time limit
  (seconds)", default inf; `mip_max_nodes` "MIP solver max number of nodes"; `mip_max_leaves` "MIP solver max number
  of leaf nodes"; `mip_max_stall_nodes` "MIP solver max number of nodes where estimate is above cutoff bound";
  `mip_max_improving_sols` "Limit on the number of improving solutions found to stop the MIP solver prematurely";
  `mip_rel_gap` default 0.0001; `mip_abs_gap` default 1e-06; `simplex_iteration_limit` "Iteration limit for simplex
  solver when solving LPs, but not subproblems in the MIP solver". **No option on the page has "deterministic" in
  its name, and there is no work limit** of the kind Gurobi has.
- What HiGHS promises about repeatable runs. The documentation pages read (options, parallel, "further" guide) say
  **nothing** about whether the MIP solver is repeatable; the parallel page speaks of determinism only for the HiPO
  interior-point solver. The promise is in a maintainer's answer, HiGHS discussion 1462, J. Hall, 16 Oct 2023
  (**read**): "The HiGHS solvers are entirely deterministic, so runs are entirely repeatable", and with
  `random_seed` "the MIP solver will run differently, but always the same for each seed value". Neither threads nor
  time limits are discussed there.
- The contrast that shows what is missing: Gurobi's `WorkLimit`, parameter reference (**read**): "In contrast to the
  TimeLimit, work limits are deterministic", it "will stop the optimization of a given model at the exact same
  point every time".
- The installed build, `highs` 1.15.4 `types.d.ts` and README (**read**): "This WebAssembly build is
  single-threaded"; `random_seed`: "Equal seeds improve reproducibility but do not override differences in solver
  version or execution order". So `threads` and `parallel` cannot matter here; the only moving part is the clock.
  The build also exposes a `mipInterrupt` callback whose data carries `mip_node_count` and
  `mip_total_lp_iterations`, and `event.interrupt()`.
- **Measured** here (table under "Measurements"): the test model was not solved in 60 s (gap 0.04%). With
  `mip_max_nodes` 1, 20 and 60, with `mip_max_improving_sols` 3, and with an interrupt at a count of LP iterations,
  every repeat gave the identical solution (same hash of all columns). A different `random_seed` gave a different
  solution, again identical across its repeats. Under clock limits the same model gave no plan at 2 s, one plan
  at 17 to 25 s and another at 60 s.

**3. What it fixes, and why it is cleverer.** (a) at its root. The obvious fixes are "raise the limit" (moves the
cliff, does not remove it) and "fall back to the greedy plan whenever unproven" (throws away a good half-solved
answer). A counted limit keeps the half-solved answer and still makes it a function of the question alone.

**4. In the planner.** In `packages/plan-data/src/highs/solver.ts` only: pass `mip_max_nodes` (or an iteration count
checked in the `mipInterrupt` callback) beside a long safety `time_limit`, set `random_seed: 0` and `threads: 1`
explicitly so the settings are written down, and accept the status the node limit returns. **Measured**: this build
answers a node limit with model status 16, `solutionLimit`, not 13; today's adapter returns `failed('error')` for
any status other than `optimal` and `timeLimit`, so it must learn 16 (and 17, `interrupted`, for the callback). No
new rows or columns. Deterministic on one build and one machine type; a new solver version can change the path, so
the pin is "same build, same answer".

**5. Risks.** A node count does not bound time: a root node can itself take long (15 s on the test model, whose
order rows are much denser than the planner's running sums). So the counted limit decides, and the clock only
guards; when the guard fires the result must be marked and replaced by the rule-made plan. The count has to be
tuned once on the live plan (how many nodes fit in about 2 s on the slowest machine it runs on). On a faster
machine it stops just as early: repeatability is bought with unused speed.

**6. Grade.** Fits as is.

Two more items from the same source, one line each. HiGHS has lexicographic objectives built in
(`blend_multi_objectives` false, `addLinearObjective` with distinct priorities and an absolute and relative
tolerance; "further" guide, **read**): it does what `solveInOrder` does in one loaded model, but nothing read says a
limit can be set per objective, so it is not a drop-in. And `mip_heuristic_run_rins` is on by default: RINS (Danna,
Rothberg and Le Pape 2005) is already running inside every solve and is not something to add.

---

### 2. Windows from a forward and a backward pass

**1. The idea.** Project scheduling computes for every activity an earliest start by a forward pass and a latest
start by a backward pass from the due date; the difference is its float. The planner has the forward pass
(`earliestDays`). Its mirror, run backwards from the deadline with the same "fits" rule, gives each session a
**latest day** `l_i`: the last day it can take and still leave room for every session after it before the deadline.
Then `float_i = l_i − e_i` in study days, and a session can only ever be on a day in `[e_i, l_i]`.

**2. The source.** The critical path method, Kelley and Walker 1959 (**unverified**, not opened). The forward and
backward shifting of a whole resource-feasible schedule is "justification": Valls, Ballestín and Quintanilla,
"Justification and RCPSP: a technique that pays", European Journal of Operational Research 165(2), 2005, 375 to
386, DOI 10.1016/j.ejor.2004.04.008 (**abstract only**: adding it to 22 algorithms improved them, 15 of the
justified ones beat 7 of the best unjustified). The validity argument for the planner is the induction already
written in `docs/rebalancing.md` for `earliestDays`, run in reverse (**inference**).

**3. What it fixes, and why it is cleverer.**

- (a): towards a date every session can meet, no best answer puts a session after `l_i` (late ranks right after
  left out). So the program needs no `y_i_d` beyond `l_i`. For 35 sessions with a float of about 15 days that is
  about 525 binaries instead of 35 × 50. A smaller program is proven best inside its limit far more often, and a
  proven answer is repeatable. This attacks the cause of the time-outs, where approach 1 only tames them.
- (d): the two passes are the two extreme plans, Dense (everything at `e_i`) and "as late as is safe" (everything at
  `l_i`); every valid plan lies between them. Dense needs no solve for one course, as the earlier note says; the
  float says what Dense buys.
- (e): float is a number a person understands. "This session can slip 6 study days before the date is at risk";
  float 0 marks the sessions that hold the date. When `e_i > l_i` for some session, the date cannot be met, known
  before any solve, and the first such session names where (approach 8).

It is cleverer than the obvious fix (a longer time limit, or a coarser model) because it removes variables with a
proof that no best answer used them.

**4. In the planner.** A pre-pass: `latestDays`, the mirror of `earliestDays`, per course in the room the courses
above leave (the same "alone in its room" bound the earliest days use, so it stays valid with several courses).
In the program: drop `y_i_d`, `Y_i_d` and `order_i_d` for `d > l_i`, only in the case `reachOf` already recognises
("towards a deadline every session can meet"). In the report: `float` per session and per course. Size for 90
sessions by 100 days: from up to 9,000 `y` to roughly 90 × (float + 1). Deterministic: two greedy passes.

**5. Risks.** The backward bound is exact for one course and only safe (looser) for several. It does not apply at a
rhythm without a date, nor when the date cannot be met, which is exactly run C of the earlier note, the case that
timed out; there the help is the infeasibility being known at once, not the pruning. A float shown per session
invites reading it as independent slack; floats along a chain are shared, and the text must say "if nothing else
slips".

**6. Grade.** Fits as is.

---

### 3. Exact even days by counting levels

**1. The idea.** "Minimise the maximum" looks only at the worst day. Lexicographic min-max looks at the worst, then
the second worst, and so on: among all plans, take those whose heaviest day is lightest; among those, the ones
whose second heaviest day is lightest; and so on down. When loads can take only a few values there is a direct
way to do it: count the days at each level and minimise the counts from the top. With `h_k` = number of days
holding `k` or more sessions:

`lex min ( h_K, h_(K−1), …, h_2 )`

**2. The source.** W. Ogryczak, M. Pióro and A. Tomaszewski, "Telecommunications network design and max-min
optimization problem", Report 04-12, Institute of Control and Computation Engineering, Warsaw University of
Technology, December 2004, §4.3 "Distribution approach" (**read**; later in Journal of Telecommunications and
Information Technology 3/2005, **unverified**). It proves that for outcomes from a finite set of values the
lexicographic max-min solution is exactly the lexicographic minimum of the cumulative counts (their Proposition 9,
formulation 4.34 and 4.35). The same method is called the "Ordered Values" algorithm in the summary of Ogryczak and
Śliwiński, "On direct methods for lexicographic min-max optimization", ICCSA 2006, LNCS 3982, 802 to 811 (**abstract
only**; the Springer page did not open).

**3. What it fixes, and why it is cleverer.** (b). Run G of the earlier note, `1223.`, has `h_3 = 1, h_2 = 2`;
`22211` has `h_3 = 0, h_2 = 3` and wins at the first count. It is cleverer than a sum of squares in this program
for three reasons. It has no weights, like every other aim here. It is exact with no tangent rows. And it never
trades one day of three for several days of two the way a single squared score can; that trade is a ruling the
owner would otherwise have to make.

A useful side fact (**inference**, easy to check by hand): the same columns with weights 1, 3, 5 on `z_d_1`,
`z_d_2`, `z_d_3` give exactly `Σ L_d²`, since `1 + 3 + … + (2k − 1) = k²`. So one set of columns serves both
readings, and the tangent rows of the earlier note are not needed for one-hour sessions.

**4. In the planner.** Extra columns and rows, for a day limit of `K` sessions (here 3):

- `z_d_k` binary for `k = 1 … K`: day `d` holds at least `k` sessions;
- `stair_d`: `Σ_i y_i_d = Σ_k z_d_k`, and `z_d_(k+1) ≤ z_d_k`;
- levels, in place of `Pd` or right under it: minimise `Σ_d z_d_K`, then `Σ_d z_d_(K−1)`, down to `k = 2`.

Size: 100 days × 3 = 300 binaries, 300 short rows, two more levels (most skipped by the "level at its floor" rule
when no day holds three). "Even inside each week" rather than across the whole plan needs nothing more once the
weeks' hours are settled by the levels above. Deterministic when proven. For loads in half hours the values are no
longer few; then count in sessions, not hours, or keep the tangent rows.

**5. Risks.** It counts sessions of the moving courses; a day already heavy with a fixed course looks empty unless
the fixed load is added into the stair (then `K` grows). Ranked above the rhythm it would undo RB-no-crunch, as the
earlier note warns for any evenness aim; it belongs where `Pd` is. It evens loads, not positions: `11100` and
`10101` score the same. Positions are approach 12.

**6. Grade.** Fits as is.

---

### 4. A reason per move from a single-exchange test

**1. The idea.** To explain why a session is where it is, ask the smallest counter-question and answer it by
checking, not by talking. For each moved session: put it back on its old day, leave everything else as the new plan
has it, and look at what breaks first. If a hard row breaks, that row is the reason ("Tuesday is full", "the week
of 8 Feb has no hours left", "it would come before part 1"). If none breaks, compare the two plans level by level;
the first level that gets worse is the reason ("on its old day it would be after the date", "the week would be the
heaviest"). For a question the person asks ("why not Tuesday?"), fix that choice in the program, solve again, and
show the two plans side by side with the first level that differs.

**2. The source.**

- K. Čyras, D. Letsios, R. Misener and F. Toni, "Argumentation for explainable scheduling", AAAI 2019, full version
  arXiv:1811.05437 (**read**). It explains why a schedule is or is not feasible, efficient, or in line with fixed
  user decisions, and it defines "efficient" by two exchange tests, the Single Exchange Property (moving one job
  alone does not help) and the Pairwise Exchange Property (swapping two does not help). Its generated sentences
  have the shape "S is not efficient because … shows that S can be improved by swapping jobs 3 and 2".
- B. Krarup, S. Krivic, D. Magazzeni, D. Long, M. Cashmore and D. E. Smith, "Contrastive explanations of plans
  through model restrictions", arXiv:2103.15575, 2021, published in JAIR 72 (**abstract read; the journal reference
  is unverified**). A user question "why A rather than B?" is compiled into a constraint on the model; the planner
  solves the restricted problem and the user compares the two plans.

**3. What it fixes, and why it is cleverer.** (e): 85 of 85 moves read "pace". The obvious fix is to label a move by
the level that was being solved when it moved, which is not well defined (levels share one solution). The exchange
test needs no bookkeeping inside the solver, gives one checkable sentence per move, and is true by construction: the
sentence is the first thing that actually goes wrong if the move is undone.

**4. In the planner.** A post-pass in `plan-domain/src/rebalance` beside `binding.ts`: for each move, evaluate the
rows of the model at the old day (`room_d`, `week_w`, `labs_d`, `order`) and, if all hold, the level vector of the
swapped plan. No solve; 90 evaluations of a few hundred rows; deterministic. The reasons become a small closed set
of message keys (day full, week full, day off, order, date, rhythm, heaviest week, heaviest day, room for a course
above). "Why not Tuesday?" is one extra solve with `y_i_d = 1` as a bound, reusing the levels; under approach 1 it
is repeatable.

**5. Risks.** A move can be part of a chain, where undoing one alone breaks "order" although the true cause is
upstream: the reason then reads "it must follow part 2", true but shallow. The fix is to walk the chain to the
first session whose reason is not "order" and report that one for the whole run. A pairwise test (swap two) is the
next step if single reasons prove too shallow; it is 90 × 90 evaluations, still cheap. The paper's argumentation
frameworks themselves are not needed (see "Too strange").

**6. Grade.** Fits as is.

---

### 5. Freeze, repair, match up

**1. The idea.** After a disruption, do not re-plan everything. Keep the near days frozen, re-plan a middle stretch,
and require the new plan to **rejoin the old plan** at a match-up day `T`: every session planned after `T` stays
exactly where it was. Start with a near `T`; if the repair inside `[today, T]` costs too much (something late,
something left out), push `T` later and try again.

**2. The source.**

- J. C. Bean, J. R. Birge, J. Mittenthal and C. E. Noon, "Matchup scheduling with multiple resources, release dates
  and disruptions", Operations Research 39(3), 1991, 470 to 483, DOI 10.1287/opre.39.3.470 (**abstract only**):
  "After a disruption, part of the schedule is reconstructed to match up with the preschedule at some future time.
  Conditions are given for the optimality of this approach."
- G. E. Vieira, J. W. Herrmann and E. Lin, "Rescheduling manufacturing systems: a framework of strategies, policies,
  and methods", Journal of Scheduling 6(1), 2003, 39 to 62, DOI 10.1023/A:1022235519958 (**read**, authors'
  preprint). It gives the procedure in words: resequence what lies before a matchup point; "If the tardiness cost
  is too large, the matchup point is increased"; and it ranks the repair methods: complete regeneration gives the
  most nervousness, partial rescheduling less, right-shift the least. Its stability measures: the count of
  revisions, and after Wu, Storer and Chang (1993) the deviation of start times between the new and the old
  schedule and a measure of sequence difference.
- The frozen head is the MRP "freeze interval": V. Sridharan, W. L. Berry and V. Udayabhanu, "Freezing the master
  production schedule under rolling planning horizons", Management Science 33(9), 1987, 1137 to 1149 (**abstract
  only**: freezing up to half the horizon cost little under a wide range of conditions).
- M. S. Akturk and E. Gorgulu's match-up paper is cited by the survey; not opened (**unverified**).

**3. What it fixes, and why it is cleverer.** Stability, and (a) by size: a repair over three weeks is a program of
a few hundred binaries that is proven best at once. The obvious stability fix, a price per moved session, still
lets a small slip ripple through ten weeks at a small price each. Match-up gives a guarantee a person can read off
the calendar: "nothing after 14 February changed".

**4. In the planner.** No new rows: bounds only. Sessions planned after `T` get `y_i_own = 1` fixed (or are simply
not in the program, as fixed load in `left_w` and `cap_d`); sessions inside the freeze window likewise. A loop over
`T` = end of this week, +1 week, +2, … stops at the first `T` where the levels "left out" and "late" (or "rhythm")
equal what the full re-plan would give, which is known from the cheap bounds of approach 2, or at the full
horizon. Each step is a tiny solve. Deterministic. The report gains one sentence: the match-up date.

**5. Risks.** It suits the common case, "I missed a few sessions", and is wrong for a changed aim (a new deadline, a
new rhythm), where the old plan is no longer what to rejoin; there the full re-plan is right and the dialog knows
which case it is in. A match-up plan can be locally dense: the stretch before `T` absorbs the whole slip. A cap
("no day above the day limit, no week above budget") already holds; the evenness levels apply inside the stretch.

**6. Grade.** Fits as is.

---

### 6. A change budget: at most k sessions move

**1. The idea.** Local branching limits a search to the solutions within Hamming distance `k` of a reference
solution, by one linear row. Read as a feature instead of a search trick, the row is "at most `k` sessions change
their day":

`Σ_i (1 − y_i_(own_i)) ≤ k`

Solve for a small `k`, a medium `k` and no limit, and show what each buys.

**2. The source.** M. Fischetti and A. Lodi, "Local branching", Mathematical Programming 98, 2003, 23 to 47,
DOI 10.1007/s10107-003-0395-5 (the authors' PDF opened but its text could not be extracted; the constraint is quoted
from Fischetti and Monaci below, who state it as `Δ(x, x̃) ≤ k` and use `k = 10` as "a small k"; **read at second
hand**). The stability measure "start time deviation" as the alternative to a count: S. D. Wu, R. H. Storer and
P.-C. Chang, "One-machine rescheduling heuristics with efficiency and stability as criteria", Computers and
Operations Research 20(1), 1993, 1 to 14 (**abstract only**, measure as reported by Vieira et al.).

**3. What it fixes, and why it is cleverer.** (e) and stability: it turns the vague wish "do not move too much" into
a number the person sets and sees, where minimal perturbation (already covered) hides it inside the order of aims.
It also helps (a): Fischetti and Monaci note that for small `k` the row pulls the LP relaxation close to the
reference solution, so such programs solve fast. The three answers form a small stability-against-quality table:
"5 moves: 3 late. 15 moves: none late. 41 moves: none late and even weeks."

**4. In the planner.** One row, over the `y` columns that already exist. Three solves of the level stack, the
smaller two very fast. Offered as a choice in the preview: Few changes, Balanced, Best. Deterministic under
approach 1.

**5. Risks.** A count treats a move of one day like a move of one month; the Wu, Storer and Chang measure
(`Σ_i |d − own_i| · y_i_d` as a cost or a budget) prices distance instead, and may read better. Three plans are
three things to compare; if the middle one is rarely chosen, drop it.

**6. Grade.** Fits as is.

---

### 7. Stride scheduling for several courses in a Dense plan

**1. The idea.** A deterministic way to share one resource among clients in fixed proportions. Each course gets
`tickets` (its share), a `stride = S / tickets` and a `pass` that starts at its stride. Each free slot goes to the
course with the smallest pass; that course's pass then grows by its stride. A course with twice the share is served
twice as often, and the turns interleave instead of running in blocks.

**2. The source.** C. A. Waldspurger and W. E. Weihl, "Stride scheduling: deterministic proportional-share resource
management", MIT Laboratory for Computer Science, Technical Memorandum MIT/LCS/TM-528, June 1995 (**read**). Stated
guarantees: "the relative error for any pair of clients is never greater than one", independent of the number of
allocations; a single client can still be off by up to the number of clients when shares are very skewed (their
example: 100 : 1 : … : 1), and the hierarchical variant bounds each client's error by `O(lg n)`. For three courses
neither caveat bites. The manufacturing form of the same rule, earliest "ideal due date" first, is R. R. Inman and
R. L. Bulfin, "Sequencing JIT mixed-model assembly lines", Management Science 37(7), 1991, 901 to 904 (**abstract
only**: a polynomial algorithm, as good as others and far faster; the due-date formula `(2k − 1) / (2 r_i)` is
**unverified**).

**3. What it fixes, and why it is cleverer.** (d), and the measured complaint "a lower course gets what is left":
in run C one course waited five weeks and then ran three a day. Strict queue order is one extreme, a joint integer
program is the other; stride is the middle that a person can predict and check by eye: with shares 35 : 26 : 30 the
days read A, C, B, A, C, B, A … and no pair of courses is ever more than one session out of proportion. It answers
ruling 3 of the earlier note (strict order or a share each) with a mechanism for "a share each".

**4. In the planner.** A replacement placer for the Dense shape with several courses, no solver: walk the free
slots in date order (the "fits" rule of `earliestDays`), give each to the course with the smallest pass among those
that fit there, break ties by queue order. Shares default to hours left, or to hours left divided by days to each
course's date, which makes it earliest-deadline-first with a load cap. About 90 steps. Deterministic by
construction. It is also a good MIP start for the Even shape.

**5. Risks.** It is greedy: it never looks ahead, so it can leave a course late that a joint program would save;
the report must still say late and left out, and the levels remain the judge when a date is at stake. Labs (one a
day) and sessions that do not fit a slot make a course skip a turn; the pass must not advance on a skipped turn or
the course falls behind for good.

**6. Grade.** Fits as is.

---

### 8. Why the date cannot be met: the tightest window

**1. The idea.** When a set of rows cannot all hold, an irreducible infeasible subsystem (IIS) is a smallest subset
that still cannot: remove any one and the rest can. It is the solver's own way to say why. For this planner a
simpler certificate exists, because the rows are all "work due by a day against hours free by that day": for each
deadline `D_k`, in date order, compare the hours of every session that must be done by `D_k` with the hours free
up to `D_k`. The first window where need exceeds room is the reason, and the difference is the sentence:
"by 6 February the three courses need 61 h and the plan has 54 h free: 7 h short".

**2. The source.** HiGHS, "Advanced features" guide, <https://ergo-code.github.io/HiGHS/dev/guide/advanced/>
(**read**): the IIS facility is described as under development, "Currently it can only be used for LPs"; strategy
bit 2 builds an infeasible set by repeatedly solving an elasticity LP, bit 4 tries to reduce it to irreducible,
bit 1 (from a dual ray) is "currently unavailable". The option list (**read**) defines `iis_strategy` as "0 =>
Light test; 1 => Try dual ray; 2 => Try elastic LP; 4 => Find true IIS; 8 => Prioritise columns; 16 => Find
relaxation IIS for MIP", and `iis_time_limit`. So for an integer program HiGHS offers the IIS **of the LP
relaxation** only. The installed npm build exposes `getIis()`, `getIisLp()` and `feasibilityRelaxation()`
(`types.d.ts`, **read**; its comment warns that results "may be candidates rather than proved irreducible"). The
window test is the processor-demand test of deadline scheduling (**unverified** as to its owning paper; the
arithmetic is elementary).

**3. What it fixes, and why it is cleverer.** (e), for the case users care about most according to the earlier
note: "meet this date, and tell me when you cannot". Today the program never becomes infeasible (the `late` and `u`
columns absorb it), so it reports how many are late but not why. The window is cleverer than an IIS here: an IIS is
a list of row names to translate, may be one of many, and for a MIP only speaks about the relaxation; the window is
one subtraction, the same every time, and gives the size of the gap, which is what the options ("an hour more a
day", "Saturday") are measured against.

**4. In the planner.** A pre-pass on step 1's room and the courses' deadlines, no solver. With approach 2 it is
sharper: the first session with `e_i > l_i` names the day from which the plan is short. Keep `getIis` in reserve for
limits that are not hours (labs, windows of single days): build the LP with the date made hard, ask for strategy
2 + 4, map row names (`week_w`, `room_d`) back to dates. Deterministic.

**5. Risks.** Hours can suffice while shapes do not (the doc's own "Step 2 counts hours, not shapes"); then the
window says "enough room" and the plan is still late, and the text must fall back to the generic reason. An IIS of
the relaxation can be empty when only integrality makes the date impossible.

**6. Grade.** Fits as is (the window); the IIS route fits with a twist.

---

### 9. Monotone re-ask: start from the plan on screen

**1. The idea.** Proximity search improves a known solution `x̃` by asking the solver for anything at least `θ`
better, while steering it to stay near `x̃`: add the cutoff `f(x) ≤ f(x̃) − θ` and replace the objective by the
Hamming distance `Δ(x, x̃) = Σ_(j: x̃_j = 0) x_j + Σ_(j: x̃_j = 1) (1 − x_j)`. Read as a rule for re-asking: the
plan on screen is the incumbent; a new plan is accepted only if it is strictly better in the stated order of aims,
and among such plans the nearest one is preferred. If the solver cannot show a strictly better plan, the answer is
"nothing to change".

**2. The source.** M. Fischetti and M. Monaci, "Proximity search for 0-1 mixed-integer convex programming", Journal
of Heuristics 20, 2014, 709 to 731, DOI 10.1007/s10732-014-9266-x; authors' version dated 31 July 2013 (**read**).
The formulas above are its (4) and (5); its Figure 1 is the loop. On starting points, HiGHS "further" guide
(**read**): "If a (partial) feasible assignment of the integer variables is known, this can be passed to HiGHS via
setSolution", giving the search its first bound.

**3. What it fixes, and why it is cleverer.** The drift after Apply. Today "asking again moves nothing" holds only
when every level is proven. With this rule it holds always: a re-ask returns either the same plan or one that is
better at a named level, so repeated asks can only climb and must stop. It is cleverer than "cache the last answer"
because it is a property of the result, not of the session.

It does **not** fix the measured C1 against C2 by itself: those were two asks from the same stored plan, nothing
applied in between, and both improved on it differently. That case needs approach 1. The two together give: the
same question, the same answer; and the next question never undoes the last answer.

**4. In the planner.** In `solveInOrder`: evaluate the level vector of the current placement when it is valid in the
model; start level 1 from it whenever it is no worse than the rule-made start; after the last result level, compare
vectors and return "no change" unless the new one is smaller by more than the level tolerance. No new rows. The
full proximity form (a `Δ` objective under a cutoff row) is one more level at the end, replacing "most sessions on
their own day", which is already `−Σ y_i_own`: the program has had half of proximity search all along.

**5. Risks.** A plan placed by hand that is valid but poor becomes the start; the solver must still be free to leave
it, which the strict-improvement test allows. "Nothing to change" can hide that a better plan exists but was not
found in the limit; the dialog should offer "look longer".

**6. Grade.** Fits with a twist (used as an acceptance rule, not as the paper's heuristic loop).

---

### 10. Weeks as lines of a paragraph

**1. The idea.** Breaking a paragraph into lines and laying a chain of sessions into weeks are the same problem: an
ordered sequence of items, containers of fixed width, a cost for how badly each container is filled, and extra
penalties for breaking at bad places. TeX solves it exactly by dynamic programming over "the best way to end a line
after item `j`": `best(j) = min over i < j of best(i) + badness(i+1 … j) + penalty(break after j)`, with badness
the squared leftover space. For the planner: items are sessions, lines are weeks, width is the week's free hours,
badness is the squared distance from the week's target hours, and **a break inside a topic carries a penalty**, as a
hyphen does.

**2. The source.** D. E. Knuth and M. F. Plass, "Breaking paragraphs into lines", Software: Practice and Experience
11(11), 1981, 1119 to 1184, DOI 10.1002/spe.4380111102 (**the paper itself was not opened; read from the
encyclopedia summary**: boxes, glue and penalties; dynamic programming, `O(n²)` worst case, near linear in
practice). The planner analogy is **inference**. The two-level split it implies, a coarse plan of families to
periods and then a fine plan inside each period, is hierarchical production planning (Hax and Meal 1975,
**unverified**).

**3. What it fixes, and why it is cleverer.** (c) and (b) together, which the earlier note found pull against each
other: the paragraph model prices both in one exact, tiny computation, so the trade is visible as two numbers
(raggedness and broken topics) and a single penalty a person can set ("never split a topic over a weekend" is an
infinite penalty, exactly TeX's forbidden break). And (a): a dynamic program with a fixed tie-break has no time
limit and no search; the same input gives the same output on any machine.

**4. In the planner.** A replacement placer for one course's "which week", or the generator of targets `τ_i` for the
existing program. State: (sessions placed, week). 35 sessions × 14 weeks × at most 12 sessions a week is under
6,000 transitions; all three courses in queue order, under 20,000. Days inside the week then come from approach 12
or from the existing program restricted to the week. Lexicographic aims are kept by making the cost a tuple compared
in order (late, rhythm distance, broken topics, squared slack) instead of a weighted sum.

**5. Risks.** It is exact for one chain. Several courses sharing the weeks' hours need either the queue order (one
course after another, which is the "lower course gets what is left" complaint) or a joint state that grows as the
product of the courses' progress: 35 × 26 × 30 states a week is still only about 27,000, fine for three courses, not
for six. Blocked days and labs live at the day level, so a week the paragraph model thinks is fine can fail inside;
the day step must be able to report back "this week holds one less".

**6. Grade.** Fits with a twist (as the targets generator first; as the placer only if the program is retired for
single-course requests).

---

### 11. The program as a flow network

**1. The idea.** When every session is one hour, which session sits on which day does not matter for any load: only
**how many** sessions of each course each day holds. Sorting them back into order is free. Then the whole program
is a flow: one unit from each session to a day (cost `|d − τ_i|`), days into weeks (capacity `cap_d`), weeks into
the sink (capacity `left_w`). A flow network's matrix is totally unimodular, so the plain linear program already
has whole-number answers: no branching, hence no time limit to hit. A convex cost on a day's load is exact too:
give the arc out of day `d` three parallel unit lanes costing 1, 3 and 5, and the cheapest way to send `k` units
costs `k²`.

**2. The source.** W. Kubiak and S. Sethi, "A note on 'Level schedules for mixed-model assembly lines in
just-in-time production systems'", Management Science 37(1), 1991, 121 to 122 (**abstract only**): they recast
Miltenburg's quadratic integer program for even sequencing as an assignment problem, and note the formulation
extends to more general objectives. That is the precedent for "an evenness problem with squares is really an
assignment problem". Total unimodularity of network matrices and convex costs by parallel arcs: Ahuja, Magnanti
and Orlin, "Network Flows", 1993 (**unverified**, not opened). That an order-keeping assignment is optimal when the
costs are `|d − τ_i|` with `τ` in order (the Monge property) and that an optimal face can be kept by fixing the
columns with non-zero reduced cost, so levels stay networks: **inference**, to be proven or tested before any
build.

**3. What it fixes, and why it is cleverer.** (a) by removing the search, where approach 1 only makes the search
repeatable; and (b) for free, since the squared day load costs three arcs a day. The `order_i_d` rows, the bulk of
today's program and the reason `docs/rebalancing.md` gives for the first formulation timing out, disappear.

**4. In the planner.** A different model builder behind the same `Solve` port, used when its conditions hold: all
moving sessions the same length, no sittings. Columns: 90 × (window) session-to-day arcs plus 300 day lanes plus
14 week arcs; rows: 90 + 100 + 14. HiGHS solves it as an LP (`solver` left to choose, no integrality declared, or
declared and solved at the root). Levels: solve, read reduced costs, fix every column whose reduced cost is not
zero at its bound, solve the next objective; the model stays a network. Labs fit as a side lane of capacity one a
day. A lower-bound check of late and left-out counts also falls out as a max-flow, and its min cut is the "tightest
window" of approach 8.

**5. Risks.** It is a second model to keep in step with the first, against the repository's rule that the rhythm
and the program share one set of rules. The moment lengths differ (a 1.5 h lab, a split sitting), total
unimodularity is gone and the LP can answer in halves. "Most sessions on their own day" and the order of two
courses on one day depend on which session, not how many, and need a sort step after the flow that is proven not to
lose the level. An LP has many optimal vertices; which one HiGHS returns is deterministic for a build but not
canonical, so a fixed final tie-break level stays necessary.

**6. Grade.** Fits with a twist; large. Worth a spike on the live plan's run C before any decision: if the LP
relaxation of **today's** model is already whole at the root once windows (approach 2) are in, most of the gain is
had without a second model.

---

### 12. Even positions inside a week by apportionment

**1. The idea.** Just-in-time assembly lines ask how to order a mix of models so that each is produced at an even
rate; it is "spread `k` items evenly along a line of `n` places". The ideal place of the `j`-th of `k` items is
`(2j − 1) · n / (2k)`, the middle of its fair share, and the evenness objective is the total squared distance
between actual and ideal cumulative production. It was shown to be the same problem as apportioning seats to
parties, so divisor and largest-remainder rules solve it. The planner's `rhythmDays` already does this along the
whole course (the fraction that "carries over" is Bresenham's line rule). It is not done **inside a week**, and it
is not done at all when the date cannot be met and the targets fall back to the earliest placement.

**2. The source.** J. Miltenburg, "Level schedules for mixed-model assembly lines in just-in-time production
systems", Management Science 35(2), 1989, 192 to 207, DOI 10.1287/mnsc.35.2.192 (the page refused; **unverified**,
objective as reported by Kubiak and Sethi's abstract: a quadratic integer program). J. Bautista, R. Companys and
A. Corominas, "A note on the relation between the product rate variation (PRV) problem and the apportionment
problem", Journal of the Operational Research Society 47, 1996, 1410 to 1414 (**abstract only**: the link lets
apportionment procedures be applied to PRV). The ideal-position formula is the Inman and Bulfin due date
(**unverified**, see approach 7). W. Kubiak, "Minimizing variation of production rates in just-in-time systems: a
survey", European Journal of Operational Research 66, 1993, 259 to 271 (**unverified**, not opened).

**3. What it fixes, and why it is cleverer.** (b) in its second form, positions: `111..` against `1.1.1`. Counting
levels (approach 3) cannot tell these apart. The earlier note proposed a lower level preferring the weekdays a
course already uses; apportionment gives the pattern itself with no solve, and gives the same weekdays every week
whenever the count is the same, which is the "regular weekday" people asked for.

**4. In the planner.** Two uses. As the fallback targets when no rhythm meets the date: keep each week's count from
`earliestDays` (so the finish week is unchanged) and set `τ_i` inside the week to the ideal positions over that
week's available days, instead of filling from Monday. And as a last level of the program, a cost
`Σ |d − ideal_i| · y_i_d` under everything else. For several courses in one week, offset the courses by a fraction
of a stride so they interleave (A on Mon, Wed, Fri; B on Tue, Thu) instead of colliding. No new columns.
Deterministic.

**5. Risks.** Spreading inside the last week moves the finish from Wednesday to Friday of the same week; if the
date is that Wednesday, the spread must yield, which it does when it ranks below late. With blocked days the "line"
is the list of available days, so an even pattern in available days can look uneven on the calendar (Mon, Tue, Fri
when Wed and Thu are off).

**6. Grade.** Fits with a twist.

---

### 13. Two or three named plans instead of one

**1. The idea.** One answer hides the trade. Offer a few plans that are each best at something and say what each
gives up. Two ways to make them. Permute the order of aims: the same levels, in a different order, give a different
corner of the trade (date first; fewest changes first; lightest weeks first). Or "modelling to generate
alternatives": hold the top aims within a stated slack of their best and ask for the plan that differs most from
the first one, by minimising the columns the first plan used.

**2. The source.** E. D. Brill, S.-Y. Chang and L. D. Hopkins, "Modeling to generate alternatives: the HSJ approach
and an illustration using a problem in land use planning", Management Science 28(3), 1982, 221 to 235,
DOI 10.1287/mnsc.28.3.221 (**abstract only**: solutions "good" on the modelled aims and "different" in their
decisions, to help the person see the problem). E. Danna, M. Fenelon, Z. Gu and R. Wunderling, "Generating multiple
solutions for mixed integer programming problems", IPCO 2007, LNCS 4513, 280 to 294 (**abstract only**; the Springer
page did not open) is the solver-side version, a solution pool. HiGHS has **no solution pool**: nothing in its
option list (**read**) offers one; `mip_improving_solution_save` only keeps the improving incumbents of one search,
which are stepping stones, not alternatives.

**3. What it fixes, and why it is cleverer.** (d) and (e): Dense stops being a side effect and becomes a named
plan beside Even and Few changes, each with its finish date, its heaviest week and its count of moves. The users'
evidence in the earlier note is for seeing and choosing, not for a cleverer single answer. Permuting levels is
cleverer than sampling a Pareto front because each plan has a one-line meaning and the machinery exists.

**4. In the planner.** Three calls of the existing level stack with three orders, sharing step 1 and the model;
Dense for one course is no solve at all. The preview shows a row per plan. The HSJ form, if wanted, is one more
solve: bounds on the top levels at best × (1 + slack), objective `Σ y_i_d` over the pairs the first plan chose.
Deterministic under approach 1.

**5. Risks.** Three solves are three chances to hit a limit. Plans that differ in 80 sessions are hard to compare;
show the differences as numbers first. HSJ answers are "different", not "meaningful": a maximally different plan
may differ in ways nobody cares about, which is why the named orders come first.

**6. Grade.** Fits with a twist.

---

### 14. Odds of finishing by a date

**1. The idea.** A plan says when the course ends if every session happens. History says how often sessions
happen. Take the hours the person actually studied in each past week, treat them as the possible outcomes of a
future week, and compute the distribution of the week in which the remaining hours run out. Report it as odds:
"at your pace of the last 10 weeks: 55% by 6 Feb, 85% by 20 Feb".

**2. The source.** R. M. Van Slyke, "Monte Carlo methods and the PERT problem", Operations Research 11(5), 1963,
839 to 860, DOI 10.1287/opre.11.5.839 (**abstract only**): the first simulation of project networks to get the
distribution of completion, and "the probability that the activity will be on the critical path". Resampling a
person's own past weeks instead of assumed distributions is common practice in software delivery forecasting; no
owning paper was read (**unverified**).

**3. What it fixes, and why it is cleverer.** (e) and the force mode's real question, "will I make it". It is
cleverer than the usual Monte Carlo in one way that matters for this planner: with a single chain of hours there is
nothing to sample. The distribution of a sum of independent weekly amounts is an exact convolution, a dynamic
program over (week, hours done): `P_w(h) = Σ_x p(x) · P_(w−1)(h − x)`. No random numbers, so the same history gives
the same odds, to the digit (**inference**; standard probability).

**4. In the planner.** A pure function in `plan-domain` (insights area): input the done hours per past week (the
`weekPlans` and finished sessions already kept), the hours left, the weeks to the date with their budgets; output a
few percentiles. 14 weeks × 90 half-hours × a dozen outcomes: a few thousand additions. Shown beside the deadline
field and beside each plan of approach 13.

**5. Risks.** Ten weeks of history is a thin sample and weeks are not independent (a bad week follows a bad week;
holidays cluster); the odds will look more exact than they are, so show them rounded to 5% and say how many weeks
they rest on. With no history there is nothing to show. A number like "40%" can discourage; the earlier note's
evidence says people want to be told when a date cannot be met, which supports showing it.

**6. Grade.** Fits with a twist (exact convolution instead of simulation).

---

### 15. A planned reserve

**1. The idea.** A robust plan survives every disturbance unchanged, which costs too much. A recoverable-robust
plan is one that "can be recovered by limited means in all likely scenarios": decide the allowed repair first (here:
a missed session may move only inside its own week, and nothing else moves), decide the disturbances to survive
(here: any one missed session a week), then plan so that the repair always exists.

**2. The source.** C. Liebchen, M. Lübbecke, R. H. Möhring and S. Stiller, "The concept of recoverable robustness,
linear programming recovery, and railway applications", in Robust and Online Large-Scale Optimization, LNCS 5868,
2009, 1 to 27, DOI 10.1007/978-3-642-05465-5_1 (**read**, authors' copy): "A solution is recovery robust if it can
be recovered by limited means in all likely scenarios", with the limits on the recovery part of the model. The
anchored variants: P. Bendotti, P. Chrétienne, P. Fouilhoux and A. Quilliot, "Anchored reactive and proactive
solutions to the CPM-scheduling problem", European Journal of Operational Research 261(1), 2017, 67 to 74
(**abstract only**, via a search record; the archive page refused), and Bendotti, Chrétienne, Fouilhoux and
Pass-Lanneau, "Dominance-based linear formulation for the anchor-robust project scheduling problem",
arXiv:2106.12055 (**abstract read**): find a baseline plan and a largest set of jobs whose start times are
guaranteed under bounded disturbance.

**3. What it fixes, and why it is cleverer.** Stability at its source: most re-balances are triggered by one missed
session. If each week keeps one free hour on a later day than its last session, a miss is absorbed by a move inside
the week, the rest of the plan is anchored, and no re-balance is asked at all. It is cleverer than a faster or
calmer re-balance because the best re-balance is the one that is not needed.

**4. In the planner.** One number and one row family: `Σ_(d ∈ w) L_d ≤ left_w − reserve` (a planned budget of 11 h
under a real one of 12), plus, if wanted, "the week's last study day is not full". The repository already has a
Saturday buffer that does not count; this is the same thought inside the working week. The catch-up placer then
tries "same week" before anything else. Deterministic.

**5. Risks.** The reserve costs about 8% of pace: a course ends a week or so later. Towards a tight date the
reserve is the first thing to give way, so it belongs in the list of limits that may break (the earlier note's N4),
first in line. If the person never misses, it is pure loss; the odds of approach 14 can set it.

**6. Grade.** Fits with a twist. The full anchor-robust optimisation (choose which sessions to guarantee) is too
much machinery for the gain; see "Too strange".

---

### 16. The spacing guard

**1. The idea.** Before building "keep a topic together", know when together is worse. Two findings bound it. For
**repeating the same material**, the best gap between two study sessions grows with how long the memory must last,
and a gap of zero is the worst case. For **telling similar things apart**, mixing them beats studying each in a
block.

**2. The source.** N. J. Cepeda, E. Vul, D. Rohrer, J. T. Wixted and H. Pashler, "Spacing effects in learning: a
temporal ridgeline of optimal retention", Psychological Science 19(11), 2008, 1095 to 1102 (**abstract only**, via
the PubMed record: over 1,350 people; the best gap was about 20 to 40% of a one-week test delay and about 5 to 10%
of a one-year delay, and the best gap in absolute terms grows with the delay). D. Rohrer, "Interleaving helps
students distinguish among similar concepts", Educational Psychology Review 24(3), 2012, 355 to 367,
DOI 10.1007/s10648-012-9201-3 (**abstract only**: confusions are more frequent when all exposures to one concept
are grouped; at least some exposures should be interleaved; the author calls the evidence limited).

**3. What it means for (c).** The earlier note already said these studies measured repetition, not consecutive
parts of new material, so they do not forbid keeping parts 1/3, 2/3, 3/3 close. What they add as a guard:

- "Together" should mean **adjacent study days, not the same day**. Three parts in one sitting is massing, the one
  shape the spacing work is clear about (**inference** from a zero gap being worst).
- The **reviews** of a topic are where the gap matters, and it should scale with the horizon: for an exam in ten
  weeks, a first review after roughly one to two weeks (10 to 20% of the delay), not the next day.
- Across courses, alternating days between two courses is not a defect to remove: it is interleaving, and it costs
  nothing against "together inside a topic".

**4. In the planner.** A default for the topic switch of the earlier note (span of a topic: number of parts, in
study days, give or take one), and one hard rule beside it: at most one part of a topic a day unless Dense is
asked. No new machinery.

**5. Risks.** Over-reading: none of this was measured on programming courses taken by one adult, and the abstracts
are the only parts read. It is a default, to be overridden by the person.

**6. Grade.** Fits as a rule, not an algorithm.

---

### Measurements

Run on 22 Dec 2026 with `highs` 1.15.4 (npm, WebAssembly) under Node, one process, the model loaded afresh for each
run. The model is synthetic, in the planner's shape (270 × 40 day binaries, order rows written on prefix sums,
which is much denser than the planner's running-sum form, so its root node alone takes about 15 s; the planner's
model is far quicker per node). It shows how the limits behave, not how long the planner takes. The "plan" column
is a hash of every column value.

| Stop rule | Runs | Status returned | Nodes | Objective | Plan | Same across repeats |
|---|---|---|---|---|---|---|
| `time_limit` 1 s | 4 | 13 `timeLimit` | 0 | none found | none | yes (no answer) |
| `time_limit` 2 s | 3 | 13 | 0 | none found | none | yes (no answer) |
| `time_limit` 17 s | 3 | 13 | 2 | 18632 | d3ddbde1 | yes |
| `time_limit` 20 s | 3 | 13 | 3 | 18632 | d3ddbde1 | yes |
| `time_limit` 25 s | 3 | 13 | 8 | 18632 | d3ddbde1 | yes |
| `time_limit` 60 s | 1 | 13 | 594 | 18617 | ba6f4556 | one run |
| `mip_max_nodes` 1 | 3 | 16 `solutionLimit` | 1 | 18632 | d3ddbde1 | yes |
| `mip_max_nodes` 20 | 3 | 16 | 20 | 18632 | d3ddbde1 | yes |
| `mip_max_nodes` 60 | 2 | 16 | 60 | 18631 | 62118e37 | yes |
| `mip_max_nodes` 20, `random_seed` 1 | 2 | 16 | 20 | 18641 | f5f6455f | yes |
| `mip_max_improving_sols` 3 | 3 | 16 | 1 | 18632 | d3ddbde1 | yes |
| `mipInterrupt` callback, stop at 20,000 LP iterations | 3 | 17 `interrupted` | 5 | 18632 | d3ddbde1 | yes; the callback fired 568 times in every run |

What this shows, and what it does not:

- **Counted limits repeat exactly**, and so does a different seed. The node count at the stop is the count asked
  for. This agrees with the maintainer's statement that the solver is deterministic.
- **A clock limit decides which answer comes out.** The same model gives no plan at 2 s, one plan at 17 to 25 s and
  another at 60 s. On an idle machine, repeats under the same clock limit agreed here (9 of 9), because between 17
  and 25 s the incumbent did not change. The answer changes whenever the cut falls near the moment an incumbent
  improves, and that moment moves with machine load. The live measurement (C1 in 3.3 s, C2 in 7.3 s, a third ask
  equal to C2) fits one particular cause: the first solve in a fresh process also pays for compiling and warming
  the WebAssembly module, so it gets less search done inside the same 2 s than every later solve (**inference**,
  not tested; a warm-up solve at server start would test it in a minute).
- **The time a node count takes is not bounded.** Twenty nodes took 23 to 27 s here. The count must be chosen on
  the real model, and the clock kept as a guard.
- **The status codes matter.** A node limit and an improving-solution limit both return 16 (`solutionLimit`), an
  interrupt returns 17; the adapter today accepts only 7 and 13.
- **The interrupt callback is a usable work limit.** It fired the same number of times in each run and stopped at
  the same node, so "stop when `mip_total_lp_iterations` passes N" is repeatable on this build. Its checkpoints are
  coarse during the root node (both 20,000 and 60,000 stopped at the same place), so it does not bound the root
  either.
- Not measured: the live plan, the planner's own model, other machines, a loaded machine.

### Too strange, dropped

- **Squeaky wheel optimisation** (Joslin and Clements, JAIR 10, 1999, 353 to 373; abstract read): build greedily,
  blame the trouble spots, raise their priority, rebuild. A search loop with tuning knobs, for a problem small
  enough to solve exactly.
- **Iterative flattening** (Cesta, Oddi and Smith, AAAI 2000; unverified): the same objection, and it is built for
  minimising a project's length, which is not the aim here.
- **Pinwheel scheduling** (Holte et al. 1989; unverified): "course `i` at least once every `a_i` days" for ever. A
  guarantee about an endless schedule; these courses end.
- **Ordered weighted averages with general weights** (Ogryczak and Śliwiński, EJOR 148, 2003; unverified): a family
  of weights to tune, where the counting levels of approach 3 need none.
- **Argumentation frameworks as the explanation engine** (Čyras et al. 2019; read): the exchange tests are worth
  taking (approach 4); the stable-extension machinery around them explains a makespan model and adds nothing a
  direct check does not.
- **Anchor-robust optimisation in full** (Bendotti et al.; abstracts read): choosing a maximum set of guaranteed
  sessions under an uncertainty budget is NP-hard and answers a question nobody asked; the one-hour reserve of
  approach 15 is its affordable shadow.
- **Local branching and RINS as search heuristics** (Fischetti and Lodi 2003; Danna, Rothberg and Le Pape 2005):
  the solver's business, and HiGHS already runs RINS and RENS by default. Only the local-branching row is kept, as
  a feature (approach 6).
- **A solution pool with a diversity measure** (Danna et al. 2007; abstract read): HiGHS has none, and named plans
  (approach 13) are easier to read than diverse ones.
- **Low-discrepancy sequences** (van der Corput and kin; unverified): elegant for spreading points on a line, but
  for `k` items in `n` slots the apportionment rule of approach 12 is exactly optimal and simpler.
- **Weighted fair queueing with virtual finish times** (unverified): stride scheduling is the same idea in a form
  with a stated error bound and ten lines of code.
- **Time-cost crashing** (unverified): trades money for time; the planner's only currency is the person's hours,
  and "which limit may break" is already the earlier note's N4.
- **A deterministic parallel branch and bound for HiGHS** (Zhang et al., arXiv:2604.09556, 2026; abstract read): a
  research build for many threads; this solver runs on one.

### What could not be read

- **Springer** (link.springer.com): every article or chapter page redirected to a sign-in handshake and was not
  followed. Affected: Fischetti and Lodi 2003; Danna et al. 2007; Ogryczak and Śliwiński 2006; Pesant and Régin,
  "SPREAD", CP 2005; Schaus et al., "The deviation constraint", CPAIOR 2007. The `spread` and `deviation`
  constraints are therefore not in this sweep at all; an author-hosted copy of a related paper returned 404.
- **Fischetti and Lodi, "Local branching"**: the authors' PDF downloaded but its text is not extractable (font
  encoding). The constraint is cited from Fischetti and Monaci, who restate it.
- **HAL** (hal.archives-ouvertes.fr): refused automated reading with a bot check. Affected: both Bendotti et al.
  HAL records; the anchored work is cited from an arXiv abstract and a search record.
- **INFORMS** (pubsonline.informs.org): 403. Affected: Miltenburg 1989; by extension Kubiak and Sethi 1991, Inman
  and Bulfin 1991, Bean et al. 1991, Sridharan et al. 1987, Brill et al. 1982, Van Slyke 1963, all read only as
  abstracts on RePEc or in search records.
- **core.ac.uk**: 403 on a PDF about product rate variation and apportionment.
- **Cepeda et al. 2008**: the lab-hosted PDF returned 404; read as the PubMed abstract through a search record.
- **Not opened at all, cited from general knowledge and marked unverified in place**: Kelley and Walker 1959;
  Ahuja, Magnanti and Orlin 1993; Hax and Meal 1975; Kubiak 1993; Wu, Storer and Chang 1993 (measure taken from
  Vieira et al.); Akturk and Gorgulu; Knuth and Plass 1981 (read from an encyclopedia summary); Ouelhadj and
  Petrovic 2009; Holte et al. 1989; Cesta et al. 2000.
- **HiGHS**: no documentation page read states whether the MIP solver is repeatable, or how a time limit interacts
  with repeatability. The statement of determinism comes from a maintainer's forum answer of 2023, not from the
  manual. The HiGHS source code was not read.

## 11. Sweep F: creative interaction designs for asking for, steering, understanding and accepting a re-plan

Read on 22 Dec 2026. Scope: how a person asks for a re-plan, steers it, understands it and accepts it. Not redone
here, because the earlier note has them: preview before apply, undo, a lock on one event, TrainerRoad's
accept/reject list, Motion's "could not fit", FlowSavvy's Balanced / Front-load, SkedPal's ticks.

How to read the marks on a source:

- **(r)** read first-hand on the page that owns it, quotes are exact.
- **(s)** seen only in a search engine's summary of the page; the page itself did not load or was not opened.
  Treat the wording as close, not exact.
- **(m)** from memory, not checked. Used only where said.

What the planner already has, checked in `docs/specs/rebalance.md` and `docs/specs/change-preview.md` so that
nothing below is proposed twice: a ghost at each moved session's old slot and a tab saying where it came from
(PV-from-tab, PV-ghost-cause), the same picture for a past move from History (PV-from-history), a price with each
course's finish before and after (PV-price), one named binding per week (PV-binding), a cause per moved session out
of six (RB-why-moved), a leading line on what the re-plan buys (RB-gain), and what-if options solved one at a time on
request (RB-options, RB-options-asked).

### Ranked table

| # | Design | Where seen | Grade | Evidence |
|---|---|---|---|---|
| 1 | Two or three whole answers side by side, each named by its trade-off | PTIME (SRI), MeetMate (Microsoft Research), Google Maps, Liu et al. 2020 | Fits with a twist | **Strong**: three user studies, one with a number |
| 2 | "Why not there?": drag a previewed session to another day and get the price of it | Krarup et al. 2021, Miller 2019, Fox et al. 2017, MeetMate | Fits with a twist | **Strong** for the need (89.9% of 168 questions); none for this exact gesture |
| 3 | Correct the preview by hand, the rest is solved again around it | Liu et al. 2020 (R3, R5), HuGS (MERL), Final Cut Pro | Fits with a twist | **Medium**: one study, SUS 91, n=10 |
| 4 | "Fewest moves" as an answer of its own, and courses that move only to make room | HuGS (MERL), minimal-perturbation literature | Fits with a twist | **Medium**: a case study and a stated reason, no numbers |
| 5 | A freeze window: "leave the next N days as they are" | Reclaim "Auto-lock one day / one week ahead" | Fits as is | **Medium**: shipped and documented; votes not shown |
| 6 | An inspector for one session: what holds it here, with a link that fixes it | Microsoft Project Task Inspector, OmniPlan Violations window | Fits with a twist | **Medium**: two vendors, guidelines; no user numbers |
| 7 | The request said back, and what gave way, in one line above the answer | PTIME "You entered:", MeetMate, PAIR, Amershi G11 | Fits as is | **Medium**: participant quotes |
| 8 | Spare room in days, per course, before and after | Beeminder "safety buffer", Microsoft Project slack line | Fits as is | **Medium**: a product built on it; no numbers read |
| 9 | A finish shown as a range drawn from the person's own record | Linear project graph, FogBugz EBS | Fits with a twist | **Weak to medium**: vendors only; one guideline warns against percentages |
| 10 | A trade-off curve to pick from: finish date against hours a week | Anki FSRS simulator and "Help Me Decide" | Fits with a twist | **Weak**: documented, one forum post |
| 11 | A sentence typed, turned into visible chips that can be removed | MeetMate, PTIME, Clockwise Prism, Gemini in Calendar | Fits with a twist | **Medium**: n=10 quotes on both the gain and the fatigue |
| 12 | A review list where an unticked change stays in the draft | Jira Plans "Review changes" | Fits with a twist | **Weak** here (vendor docs); the need has votes in the earlier note |
| 13 | A scope for the re-plan: only what is behind, the future untouched | OmniPlan Reschedule, Todoist Reschedule, Horvitz 1999 (8), Amershi G10 | Fits as is | **Weak**: vendor docs and two guidelines |
| 14 | "A good answer now, keep looking": progress said, stop allowed | Liu et al. 2020 (R8), HuGS, Horvitz 1999 (6) | Fits as is | **Weak to medium**: one mixed finding |
| 15 | One draft kept beside the plan, to come back to and compare | Jira Plans scenarios, Liu et al. 2020 (R6, R9) | Fits with a twist | **Weak to medium**: two side by side felt enough |
| 16 | A push with a stated rule for the gap: use it up, or keep it | Asana Timeline, Final Cut Pro magnetic timeline | Fits with a twist | **Weak**: 10 likes on the vendor's post |

Two findings cut across the table and bound it:

- **Few, not many.** PTIME: "Experiments found that an acceptable schedule was usually in the first three presented"
  (r). Liu et al.: side-by-side comparison was found useful, though most participants felt two solutions were enough (a paraphrase, not a quote), and the gallery of
  many solutions was rated 3 of 5 (r, through a reader's summary of the paper's HTML). So: two or three answers,
  never a gallery.
- **People ask "why this and not that", not "why this".** Krarup et al.: "89.9% of the 168 questions are contrastive
  and local in nature", 15 participants (r). Miller: "people do not ask why event P happened, but rather why event P
  happened instead of some event Q" and "Humans are adept at selecting one or two causes from a sometimes infinite
  number of causes to be the explanation" (r). So an explanation is one or two causes against a named alternative,
  not a full account.

---

### 1. Two or three whole answers side by side, each named by its trade-off

**1. What the person sees and does.** Instead of one result, the request comes back as two or three complete plans,
each with a short name and one line saying what it costs against the others. The person picks one and looks at it on
the calendar. PTIME showed "candidate scheduling options with explanations", and with "each option that relaxes the
meeting request, we provide an explanation in the form of a simplified, natural language summary of the relaxed
constraints" (Berry, Gervasio, Peintner and Yorke-Smith 2007, (r),
https://cdn.aaai.org/Workshops/2007/WS-07-10/WS07-10-002.pdf). MeetMate returns diverse time suggestions with a
one-sentence summary of pros and cons for each (Lawless et al., §4.3, (r), https://arxiv.org/html/2312.06908v3).
Google Maps shows the fastest route and "the one that's the most fuel-efficient, if it doesn't happen to also be the
fastest", with "the relative fuel savings and ETA difference between the two routes" (r,
https://blog.google/products/maps/3-new-ways-navigate-more-sustainably-maps/).

**2. Why it is clever.** A single answer hides what it gave up, so the person cannot tell a good plan from an
arbitrary one. A second answer is the cheapest explanation there is: it shows by contrast what the first one chose.
PTIME's authors add a second reason: the system's idea of what the person wants is "an imperfect approximation", so
it should also present "additional solutions that are not necessarily rated highly but that are qualitatively
different" (r).

**3. Evidence.**
- PTIME: "an acceptable schedule was usually in the first three presented"; users "may have simply selected the first
  acceptable option, rather than the 'best' option"; scheduling "is often more about 'satisficing' instead of
  'optimizing'" (r). The same paper's interviews list **perturbation** ("effect on other meetings") and **stability**
  ("number of times the meeting has been rescheduled") among the seven factors people weigh.
- MeetMate user study, n=10 (§6.4.1, (r)): "It's in some way more efficient. You're given multiple at once" (P6);
  "Maybe none of them are perfect, but maybe they're close. Is there a compromise?" (P6); contrasted suggestions give
  "a sense of agency" (§1). Its diary study, n=64, 114 meetings, 211 stated preferences: "Users value temporal
  diversity", one participant calling suggestions "back to back on the same day ... not helpful" (§3.2.4).
- Liu, Dwyer, Tack, Gratzl and Marriott 2020 (vehicle routing, n=10, SUS 91): recommendation R7 "Generate diverse
  solutions", R6 "Support comparison of solutions"; most participants felt two side by side was enough and the
  gallery scored 3 of 5 (r, https://ar5iv.labs.arxiv.org/html/2009.03163).
- Microsoft's guideline G10: "Scope services when in doubt. Engage in disambiguation or gracefully degrade the AI
  system's services when uncertain about a user's goals", with the example "It usually provides 3-4 suggestions
  instead of directly auto completing it for you" (Amershi et al. 2019, Table 1, (r),
  https://www.microsoft.com/en-us/research/uploads/prod/2019/01/Guidelines-for-Human-AI-Interaction-camera-ready.pdf).
- No vote counts: no feature board asking for this in a personal planner was found.

**4. Mapping.** Today the dialog gives one answer and, on request, options that widen the room one at a time
(RB-options). The change is to return up to three plans for the same request and the same limits, named by shape:
for example **Even** (the gentlest that is in time), **Soonest** (earliest finish inside the limits) and **Fewest
moves** (design 4). Each card carries the same three numbers (finish, heaviest week, sessions moved), and a card that
equals another is not shown. *Needs from the solver:* several distinct answers on purpose, each from a different
aim, each repeatable; a measure of difference so that near-twins are merged.

**5. Grade: fits with a twist.** The twist: three at most, named by what they favour, and one of them marked as the
default so that a person who does not care still has a single button.

### 2. "Why not there?": drag a previewed session and get the price of it

**1. What the person sees and does.** While the preview is on the calendar the person drags one session to the day
they expected. The session does not move yet; a small card answers: "Possible. Python ends 2 days later and week 8
Feb goes to 12 h" with **Use this**, or "Not possible: Thursday is at its day limit". In the planning research this
is done by turning the person's question into a constraint, solving again and showing the two plans against each
other: "This approach generates hypothetical problems and contrastive plans by restricting the model through
constraints implied by user questions" (Krarup et al. 2021, abstract, (r), https://arxiv.org/abs/2103.15575).

**2. Why it is clever.** It answers the question people really have. A list of causes ("pace") says why the solver
did something; it does not say why it did not do what the person would have done. Here the person names the
alternative by pointing at it, and the answer is a price, which also makes the alternative one click away.

**3. Evidence.**
- Krarup et al., first study, 15 participants: "89.9% of the 168 questions are contrastive and local in nature".
  The largest kinds: "Why is action A used in the plan, rather than not being used?" (75), "Why is action A used in
  state S, rather than action B?" (35), and for time, "Why is action A used at time T, rather than at least some time
  T' after/before T?" (6) (r, https://ar5iv.labs.arxiv.org/html/2103.15575). The second study's numbers were not read.
- Miller 2019, "Major Findings" 1 and 2, quoted above (r, https://arxiv.org/pdf/1706.07269).
- Fox, Long and Magazzeni 2017 list what a planner should answer: "Why did you do that?", "And why didn't you do
  something else (that I would have done)?", "Why can't you do that?", "Why do I need to replan at this point?",
  "Why do I not need to replan at this point?" (r, https://ar5iv.labs.arxiv.org/html/1709.10256).
- MeetMate, P6: "it's not really telling me why it won't put [the meeting] on the 6th" (§6.4.1, (r)).
- No product was found that ships this gesture on a calendar. The evidence is for the question, not the widget.

**4. Mapping.** It lives in the preview, on the blocks that are already drawn. *Needs from the solver:* a second
solve with one session held to a day, and the difference of the two answers as three numbers. A cheaper first step
needs no solve: on drag, each day lights as possible or names the limit that closes it (the planner already names a
binding per week).

**5. Grade: fits with a twist.** The twist: a drag, not a typed question, and the answer is a price with a button.
A free-text "why?" box would be too strange for one person and their calendar.

### 3. Correct the preview by hand, the rest is solved again around it

**1. What the person sees and does.** In the preview the person moves one or two sessions to where they want them.
Those become fixed, and the rest of the plan is worked out again around them; the preview shows the new answer.
Liu et al. recommend exactly this pair: R3 "Allow direct manipulation of solutions" and R5 "Allow user controlled
re-optimisation", "allowing them to 'lock' the values of variables in the good part of the solution" (r,
https://ar5iv.labs.arxiv.org/html/2009.03163). Final Cut Pro is the everyday model of the motion: "surrounding clips
automatically move out of the way or snap together to avoid unwanted gaps and collisions", with a second tool that
lets you "temporarily suspend the magnetic behavior" (r, https://support.apple.com/guide/final-cut-pro/verb8fcfc133/mac).

**2. Why it is clever.** Today a nearly right answer can only be accepted whole and fixed by hand afterwards, or sent
back through the form. Correcting inside the preview keeps the person's fix and the solver's consistency in one
step, and it teaches what the solver can and cannot do faster than any explanation.

**3. Evidence.**
- Liu et al. 2020, n=10, average SUS 91 (lowest 77.5): on re-optimising after a manual fix, "This is extremely
  useful because I feel like I do not need to modify the solution again after re-optimisation" (r, as above).
- Liu, Marriott, Dwyer and Tack, "Increasing User Trust in Optimisation through Feedback and Interaction", two
  controlled studies: "showing intermediate solutions can lead to over-trust while interactive exploration leads to
  more accurately calibrated trust" (abstract, (r), https://ialab.it.monash.edu/~dwyer/papers/trust.pdf).
  Participant numbers were not read.
- Chimani, Lesh, Mitzenmacher, Sidner and Tanaka 2004 (airlift scheduling): "A previous fully automatic system was
  rejected because the customer wanted more control"; "Users can employ powerful optimization algorithms while
  manually editing and refining the current schedule to respect their real-world knowledge" (r,
  https://www.merl.com/publications/docs/TR2004-113.pdf).
- Horvitz 1999, principle 9: "We should design agents with the assumption that users may often wish to complete or
  refine an analysis provided by an agent" (r, https://erichorvitz.com/chi99horvitz.pdf).
- The earlier note already has the votes for a lock (Sunsama 63). This design is the lock used inside the preview.

**4. Mapping.** PV-back-keeps reopens the form; this adds a drag on a previewed block. *Needs from the solver:* a
set of held sessions in the request; and, so that one fix does not reshuffle everything, the second answer should
stay close to the first (design 4's move count, measured against the preview and not against the stored plan).
A hold made in the preview should end with the preview unless the person keeps it as a lock.

**5. Grade: fits with a twist.** The twist: holds live only in the preview. Without that it becomes the full lock
feature of the earlier note.

### 4. "Fewest moves" as an answer of its own, and courses that move only to make room

**1. What the person sees and does.** One of the offered answers is the plan that meets the request while moving as
few sessions as possible, with the count on its card ("7 moved, 61 stay"). Separately, each course is in one of
three states, without a control per session: the named courses may move freely, the other courses move only when
that makes room, finished and near sessions do not move. The Human-Guided Search toolkit gives every element one of
three "mobilities": the algorithms "are only allowed to apply transformations ... that alter at least one
high-mobility element and do not alter any low-mobility elements", while medium ones "can be adjusted, but only in
service of adjusting the high-mobility elements" (Chimani et al. 2004, §2, (r)).

**2. Why it is clever.** It gives "stable" a number the person can see and choose. The same paper says why it
matters to the person and not only to the mathematics: the user "wishes to minimize the number of changes made by
the optimization algorithm ... Minimizing changes frees the user from re-inspecting much of the schedule" (N3, (r)).
A plan that moves 7 sessions can be read; one that moves 85 can only be trusted or refused.

**3. Evidence.**
- Chimani et al., quoted above: a case study with expert schedulers, no numbers.
- PTIME's interviews: perturbation and stability are two of seven factors people weigh (r).
- Amershi et al. G14: "Update and adapt cautiously. Limit disruptive changes when updating and adapting the AI
  system's behaviors" (r). That guideline is about a system changing over time; it is used here by analogy.
- In the planner's own runs a re-plan moved 13 sessions for nothing (RB-no-gain's reason) and 85 with one cause.
- The method is already in the earlier note (minimal perturbation, Müller and Rudová). No study was found that
  measures whether people prefer fewer moves; the support is reasoning and one case study.

**4. Mapping.** A card in design 1, and a count on every card. The three states map onto what Reschedule already
knows: the ticked courses, the other courses (today they do not move at all, RB-named-courses), and RB-what-stays.
*Needs from the solver:* a level that counts moved sessions, ranked just under "in time"; optionally a cap ("at most
N") as an option that widens or narrows. Allowing unnamed courses to move "only to make room" is a ruling, since it
breaks RB-named-courses.

**5. Grade: fits with a twist.** The twist: no number field and no per-session mobility. The person sees the count
and picks the card; three states are derived, not set by hand.

### 5. A freeze window: "leave the next N days as they are"

**1. What the person sees and does.** One setting: events inside a near window never move by themselves. Reclaim:
"Set your events to auto-lock so your schedule doesn't change at the last minute", with the options "Off",
"Auto-lock one day ahead" and "Auto-lock one week ahead" (the last "locks on the starting day of the week");
"Locked events won't reschedule automatically when booked over" (r,
https://help.reclaim.ai/en/articles/6750250-auto-lock-your-reclaim-created-events).

**2. Why it is clever.** The near days are the ones the person has already arranged life around. A re-plan that
leaves them alone is felt as stable even when the far weeks change a lot, and the rule is one sentence that needs no
explanation per move.

**3. Evidence.** Reclaim built it as its own roadmap item ("Complete", Q4 2022); the page shows no vote count and no
comments (r, https://updates.reclaim.ai/board/auto-locking-for-reclaim-events). The earlier note carries the
production-planning result that freezing up to half the horizon costs little. No user study was found.

**4. Mapping.** A line in the Reschedule dialog, "Do not touch: today / this week / nothing", remembered between
uses. When the frozen days make a course late, the result says so and offers the same answer without the freeze as
one of the cards. *Needs from the solver:* nothing new; the frozen sessions are fixed ground, as done sessions are.

**5. Grade: fits as is.**

### 6. An inspector for one session: what holds it here, with a link that fixes it

**1. What the person sees and does.** Click any session, moved or not, and a small pane lists the few things that
decide its place. In Microsoft Project: "To open the task inspector, click a task. Then, on the Task tab, in the
Tasks group, click Inspect Task"; the pane shows, "as applicable", "Predecessor Tasks", "Constraint Type and Date",
"Leveling Delay", "Calendars", "Actual Start and Assignments" and others (r,
https://support.microsoft.com/en-us/project/view-and-track-scheduling-factors). OmniPlan's Violations window goes one
step further: "Most violation explanations include links you can click to immediately resolve the problem", with
"tips at the bottom of the window" when the automatic fix does not suit (r,
https://support.omnigroup.com/documentation/omniplan/mac/3.6/en/maintaining-your-project).

**2. Why it is clever.** The cause is asked for where the doubt is, on one session, and only when wanted, so the
preview is not buried in reasons. A link beside the cause ("Thursday is at its limit of 2 h: allow 3 h this week")
turns an explanation into the next step.

**3. Evidence.**
- Amershi et al. G11: "Make clear why the system did what it did. Enable the user to access an explanation of why
  the AI system behaved as it did"; G9: "Support efficient correction" (r).
- Google's People + AI Guidebook: "the perfect time to show explanations is in response to a user's action"; "The
  best explanation is likely a partial one"; "Don't say 'what' without saying 'why' in a high stakes scenario" (r,
  https://pair.withgoogle.com/chapter/explainability-trust/).
- PTIME: "even when people are confident in the behavior and the decisions of a (semi-)automated system, they seek
  transparency into its reasoning" (r).
- A search for a per-task "why is this here" in Motion, SkedPal, Reclaim, FlowSavvy and Morgen found none; Motion has
  a help page of usual reasons and status labels only (s). So no rival evidence either way.

**4. Mapping.** The planner has a cause per moved session (RB-why-moved) and a binding per week. The inspector adds
the sessions that did **not** move ("stays: its day and slot still fit") and the one or two limits that decided the
day, each with the option that would lift it (the RB-options are those links). *Needs from the solver:* the binding
limit per session, which the earlier note's N6 already asks for.

**5. Grade: fits with a twist.** The twist: one or two causes, never the full list of factors Project shows.

### 7. The request said back, and what gave way, in one line above the answer

**1. What the person sees and does.** Above the result stands one sentence that repeats the request as the program
understood it, then what it could not keep: "Python and SQL, both by 28 Feb, this week untouched. Kept: day limit,
budget. Gave way: nothing. Not possible: SQL by 28 Feb, earliest 6 Mar." PTIME did this for a typed request:
"Transparency and predictability are enhanced by the system reporting what it understood ('You entered:')" (r).

**2. Why it is clever.** Much distrust of an answer is doubt about the question: did it take my date, did it count
Saturday? Saying the request back removes that doubt before the person reads a single move, and naming what gave way
is the difference between a broken promise and a stated one.

**3. Evidence.**
- MeetMate, n=10: "because I don't see a lot about what the system understood and how they interpret things" (P1);
  "I may have asked it wrong. Maybe if I ask it a different way" (P10); praise for being "upfront when it couldn't do
  something" (P6) (§6.4, (r)). The authors' first design implication is "System transparency" (§7.1).
- Amershi et al. G1 and G2: "Make clear what the system can do", "Make clear how well the system can do what it can
  do" (r).
- The earlier note has the cautionary case (Motion's hard deadline that slid "without notifying me").

**4. Mapping.** RB-gain already leads with what is bought. This adds the request and the limits, and, with design 1,
it is the line that differs between cards. It is also where "the same as last time" can be said, which answers "not
stable" directly. *Needs from the solver:* nothing; the request and the slack of each limit are known.

**5. Grade: fits as is.**

### 8. Spare room in days, per course, before and after

**1. What the person sees and does.** Each course with a deadline shows one number: how many days could be lost
before the date is missed. Beeminder calls it the safety buffer: it "refers to the time left before you derail on
your goal, assuming no extra data is added between now and then", shown as "the number of days left in the countdown
above your goal" (r, https://help.beeminder.com/article/55-what-is-safety-buffer). Microsoft Project draws the same
idea on the chart: a "Black line after a task - Slack ... the amount of time that a task can be delayed without
causing its successor tasks to slip" (r, https://learn.microsoft.com/en-us/archive/blogs/project/the-many-gantt-chart-views).

**2. Why it is clever.** "Finishes 14 Feb, deadline 28 Feb" makes the person subtract and still does not say how
safe that is. "9 spare study days" does, and a re-plan can then be judged by one before-and-after: "spare days 9 to
4". It also tells the person when not to re-plan at all.

**3. Evidence.** Beeminder is built around the number and colours goals by it (7 or more days a darker green; the
colour steps are (s), from the vendor's blog and glossary as a search summary gave them). Its forum has requests to
see and manage the buffer (titles seen in search, threads not read). No numbers were read. Critical-chain
management uses the same quantity as a "fever chart" (s).

**4. Mapping.** A number on each course's card in the dialog and on the runway's line. *Needs from the solver:* the
latest finish that is still in time, or more cheaply the count of free study days between the planned finish and
the deadline. Whether the runway already shows this was not checked beyond `docs/specs/runway.md`'s first rules.

**5. Grade: fits as is.**

### 9. A finish shown as a range drawn from the person's own record

**1. What the person sees and does.** Beside the planned finish stands a range that reflects how plans have gone so
far. Linear: "The projected completion date(s) are calculated by how long it will take to complete the remaining
issues based on the current weekly project velocity", and "we offer an optimistic and pessimistic completion date
that includes a buffer of about ±40%", drawn "as dotted lines starting from the Completed line at the current date"
(r, https://linear.app/docs/project-graph). FogBugz went further with a curve: "the top one is the 95% probability
date, the middle is 50% and the bottom is 5%"; "The steeper the curve, the more confident you are that the ship date
is real" (r, https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/).

**2. Why it is clever.** A single date looks like a promise and is broken by the first missed evening, after which
the plan "is wrong" and a re-plan feels like a repair. A range says in advance that a slip of a week is inside the
plan, so fewer re-plans are needed and each is calmer.

**3. Evidence.** Vendor pages only; no user study or vote count was found. One guideline pulls the other way:
"Numeric confidence indicators are risky because they presume your users have a good baseline understanding of
probability" (People + AI Guidebook, (r)). Miller's third finding agrees: "referring to probabilities or statistical
relationships in explanation is not as effective as referring to causes" (r).

**4. Mapping.** On the course card: "ends 14 Feb; at your pace of the last four weeks, 14 to 24 Feb". The planner
keeps each week's planned hours and what was done, so the ratio exists. *Needs from the solver:* nothing; it is the
same plan stretched by the person's own ratio of done to planned.

**5. Grade: fits with a twist.** The twist: two dates and the words "at your recent pace", no percentages and no
curve.

### 10. A trade-off curve to pick from: finish date against hours a week

**1. What the person sees and does.** Before choosing a pace the person sees a small curve: the finish date for each
weekly load, and picks a point on it. Anki does this for its one big dial: the simulator takes "Days to simulate",
"New cards/day" and "Maximum reviews/day" and estimates the daily workload, and "Help Me Decide (Experimental)"
"allows you to simulate workload at different levels of retention"; the manual prints the curve, "an exponential
increase in workload as desired retention nears one" (r, https://docs.ankiweb.net/deck-options.html).

**2. Why it is clever.** Today the person guesses a pace or a date, looks, and guesses again. The curve shows every
guess at once, including where one more hour a week stops buying anything, and where a date becomes impossible.

**3. Evidence.** Anki's manual, and one forum post: "I've enjoyed playing with the FSRS simulator in the latest
Ankidroid build" (10 Jul 2025, likes not shown, (r), https://forums.ankiweb.net/t/playing-with-fsrs-simulator/63768).
The same thread shows the risk: the simulator suggested a value outside what the settings allowed, and a developer
had to explain it. No study was found.

**4. Mapping.** Inside the dialog, in place of the pace picker's blind choice: five or six points (the rhythms the
planner allows are already a short list), each with its finish and heaviest week. *Needs from the solver:* one cheap
answer per point. For one course the earliest-days rule already gives it without a solve; for several courses it is
several solves, so on request only.

**5. Grade: fits with a twist.** The twist: a handful of labelled points, not a continuous slider. No scheduler with
a spread-to-dense slider was found documented anywhere, so that lead stays an idea without a precedent.

### 11. A sentence typed, turned into visible chips that can be removed

**1. What the person sees and does.** The person types "keep Fridays light, finish Python before February". The
dialog shows what it took from that as chips ("Fri: at most 1 h", "Python by 31 Jan") beside the ordinary controls;
any chip can be removed or edited, and the answer follows. PTIME paired the two from the start: a typed request, the
system's reading of it shown back, and "an option to 'Switch to Form View'" (r). Clockwise's assistant returned "a
proposal of the actions it would take" to "confirm or cancel" ((s); the vendor's help site no longer resolves, and
its own page now says "Our product will no longer be available starting on March 27, 2026", (r),
https://getclockwise.com/blog/introducing-prism). Gemini in Google Calendar offers "Suggested times" and "More
suggestions" in the event editor, with no reason shown per suggestion (r,
https://support.google.com/calendar/answer/16690875).

**2. Why it is clever.** A sentence is the fastest way to say a rare wish that has no control. The chips remove the
two known costs of chat: not knowing what was understood, and having to retype to change it.

**3. Evidence.**
- MeetMate diary study, n=64: 211 preferences, 54% about time, 16% about the existing calendar; preferences surface
  when a concrete suggestion is seen (§3, (r)).
- MeetMate user study, n=10: "using words to express constraints can get tiring" (P1); the restart needed after a
  misunderstanding would be "a hard stop for a lot of people" (P4); priority among stated wishes "remains too opaque
  to the end user" (§7.1.1) (r).
- PTIME: free text "can leave the user unsure of what to enter, especially once the illusion that the system really
  understands everything entered is (inevitably) broken"; a form "varies from restrictive ... to intimidating" (r).
- Nielsen Norman Group: intent-based interaction "completely reverses the locus of control"; "When users don't know
  how something was done, it can be harder for them to identify or correct the problem"; "Future AI systems will
  likely have a hybrid user interface" (r, https://www.nngroup.com/articles/ai-paradigm/).

**4. Mapping.** One text line in the Reschedule dialog; the planner already has an AI chat tab and a re-balance tool
behind it, so the reading of the sentence exists. *Needs from the solver:* each chip must be a limit it knows. A
light weekday is not one today (the earlier note: a share per weekday does not exist), so the first chips are the
existing ones: a date per course, a day left out, the freeze, the budget for this request.

**5. Grade: fits with a twist.** The twist: text in, chips out, the form stays. Chat as the only way to steer is in
the dropped list.

### 12. A review list where an unticked change stays in the draft

**1. What the person sees and does.** Edits collect as a draft. "Review changes" opens a list; "By default, all
changes will be selected"; a "What changed" column expands to the detail; a far-left column carries warnings; then
"Save selected changes in Jira" or "Discard selected changes". The point that is new against the known accept/reject
list: those "that you deselect won't be saved ... but will remain in your plan" (r,
https://confluence.atlassian.com/jirasoftwareserver/save-changes-to-jira-software-1044784213.html; the Cloud page
calls the same list "Unsaved changes" and says "Changes are listed by title", (r),
https://support.atlassian.com/jira-software-cloud/docs/save-changes-made-in-advanced-roadmaps).

**2. Why it is clever.** Not accepting is not the same as refusing. A person can apply the eight moves they are sure
of and leave three in the draft to look at tomorrow. Jira also shows the catch honestly: a change that depends on
another cannot be saved alone (a child issue needs its parent, (s)).

**3. Evidence.** Vendor documentation only for this form. The need itself has numbers in the earlier note
(TrainerRoad, 23 likes). OmniPlan has the same for shared projects, "accept or reject the changes of others" with
"Accept All and Reject All" (s).

**4. Mapping.** Ticks on the preview's rows. The hard part is the dependency: a re-plan's moves lean on each other
(one session leaves a slot, another takes it). *Needs from the solver:* either a re-solve with the unticked sessions
held where they are (design 3 in list form), or a check that marks the rows that cannot be applied without the
unticked ones. Without one of the two this cannot be offered.

**5. Grade: fits with a twist.** The twist: unticking means "hold this where it is and work the rest out again",
which is the same machinery as design 3. A lasting draft of leftover moves is one step too many for one person.

### 13. A scope for the re-plan: only what is behind, the future untouched

**1. What the person sees and does.** The dialog asks how far the re-plan may reach before it asks anything else.
OmniPlan's Reschedule: "Note that this only moves tasks with incomplete work that was scheduled for before the date
you specify; tasks in the future aren't affected" (r, OmniPlan 3.6 manual, as above). Todoist puts the same scope on
one button: "Overdue tasks: Click Reschedule to the right of the Overdue section" (r,
https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO).

**2. Why it is clever.** Most re-plans start from a few missed sessions. If the smallest repair is the first thing
offered, the common case moves three sessions and nobody needs an explanation.

**3. Evidence.** Horvitz 1999, principle 8: "A preference for 'doing less' but doing it correctly under uncertainty
can provide user's with a valuable advance towards a solution and minimize the need for costly undoing or
backtracking" (r). Amershi G10, quoted in design 1. No user numbers.

**4. Mapping.** Three scopes in the dialog: missed sessions only, from a chosen date on, everything open. The
planner has a catch-up placer already; this makes it the smallest scope of the same dialog. *Needs from the solver:*
nothing beyond a set of sessions allowed to move. How the existing catch-up is reached today was not checked.

**5. Grade: fits as is.**

### 14. "A good answer now, keep looking": progress said, stop allowed

**1. What the person sees and does.** The dialog shows a usable answer at once and says plainly whether a better one
is still being looked for, with a way to stop or to look longer. Liu et al. R8: "Provide feedback on the solving
process"; in the Human-Guided Search toolkit "Users can invoke, monitor, and halt optimizations ... They can also
backtrack to previous solutions" (r).

**2. Why it is clever.** A plan that differs between two presses looks random. If the dialog says "this is the
rule-made plan; a better one may exist", a later, different answer has a reason.

**3. Evidence.** Mixed, and said so by the source: participants were divided on solver feedback; one called it "a
must-have. It is rather a psychological effect telling me that the re-optimisation is still running" (Liu et al.,
(r)). The same group's trust study warns that "showing intermediate solutions can lead to over-trust" (r). Horvitz,
principle 6: "Allowing efficient direct invocation and termination" (r).

**4. Mapping.** This is ruling 5 of the earlier note given a face. *Needs from the solver:* a repeatable first
answer, and a flag saying whether the answer is proven.

**5. Grade: fits as is.** Keep it to one line of text; no stream of half-finished plans.

### 15. One draft kept beside the plan, to come back to and compare

**1. What the person sees and does.** A previewed plan can be kept as a named draft without applying it, opened
again later and set against the plan as it then stands. Jira Plans: "A scenario is essentially a separate version of
your existing plan"; one can "create a blank scenario or iterate on an existing scenario by copying it"; "the changes
in your scenarios won't apply across Jira until you review, select, and save" (r,
https://community.atlassian.com/learning/course/jira-plans-tutorial/lesson/jira-plan-scenarios).

**2. Why it is clever.** A decision about the next two months does not have to be made in the minute the dialog is
open. Sleeping on it is a real way people decide.

**3. Evidence.** Liu et al. R9 "Record solution provenance": "It is really useful because you may make a mistake,
and you may also not remember the previous solution"; on comparison, most felt two was enough (r). No votes.

**4. Mapping.** The planner's history already keeps the roads not taken and can show a past move on the calendar,
so most of this is built. What is missing is small: "Keep as a draft" on a preview that was never applied, and the
draft marked stale when the plan changes under it (PV-stale has the rule). *Needs from the solver:* nothing.

**5. Grade: fits with a twist.** The twist: one draft, not a list of coloured scenarios.

### 16. A push with a stated rule for the gap

**1. What the person sees and does.** When one session is moved by hand and others must follow, the program follows
one named rule about the free days between them. Asana names the choices "Maintain buffer", "Consume buffer" and
"None": keep the gap between dependent tasks, or use the gap up first and move the next task only on a clash ((s) for
the option names: the help article's body did not load). The vendor's own post names the two as "slack shifting",
which "prevent[s] dependency conflicts when moving tasks", and "lag shifting", which shifts "dependent tasks in your
Timeline while maintaining some buffer" (2 Jan 2023, (r),
https://forum.asana.com/t/introducing-a-new-option-to-shift-dependent-tasks-in-your-timeline/215172).

**2. Why it is clever.** "The rest follows" has two honest meanings and people expect different ones. Using the gap
up first is the stable reading: a session moved by one day usually moves nothing else.

**3. Evidence.** The announcement has 10 likes; replies include "Nice add. Any plans to add more functionality
around weekend dates?" (5 likes) and "Such a great feature!!" (1 like) (r). The earlier note has the large number
for moving a block by hand (TrainerRoad, 339).

**4. Mapping.** Outside the dialog, on an ordinary drag that breaks a course's order or overfills a day: "Move only
this" or "Make room", where "Make room" uses free days first and moves the fewest later sessions. The planner has
"move by days" already. *Needs from the solver:* nothing; it is a rule over one course's order.

**5. Grade: fits with a twist.** The twist: one default (use the gap up) and one alternative, not three modes.

---

### Too strange, dropped

- **A gallery of many answers to sort and browse** (Liu et al. R4): rated 3 of 5 by its own participants; two or
  three cards do the work.
- **Odds as percentages or a probability curve** (FogBugz 5% / 50% / 95%): the People + AI Guidebook calls numeric
  confidence "risky"; a pair of dates says enough.
- **A fever chart of buffer used against work done** (critical chain): a manager's chart for many projects; the one
  number in design 8 carries it.
- **A mobility set by hand on every session** (HuGS high / medium / low): too much upkeep for one person; derived
  states in design 4 instead.
- **Chat as the only way to steer** (Clockwise Prism, MeetMate as built): "using words to express constraints can
  get tiring"; kept as a text line beside the form (design 11).
- **Named, coloured scenarios** (Jira Plans): a team's tool for arguing a plan; one draft is enough (design 15).
- **Learning the person's preferences from which answer they pick** (PTIME): the authors could not show it works:
  "a weak correlation between elicited and 'true' preferences", learning that could not be shown to converge "in
  practical settings".
- **A wizard that ranks what matters into importance buckets** (PTIME's preference panel): setup work before any
  value, and the same paper found people "reluctant to invest" in it.
- **Moves made by the program at a fixed hour each day** (Clockwise's flexible meetings, weekdays at 4 pm, (s)):
  re-planning without a press is already ruled out in the earlier note, and the vendor has closed.
- **Editing the constraints as formulas** (MeetMate §7.1.2, "akin to scripting in Excel"): the authors' idea for
  expert users, not a participant's wish.
- **A spread-to-dense slider with a live preview**: no documented scheduler with one was found; design 10 is the
  nearest thing with a precedent.
- **Airline rebooking screens**: only press coverage was found (American shows "up to three standby options", (s));
  no documented screen or study, and the lesson is already design 1.
- **A Git-style branch of the plan**: the same as design 15 with a developer's vocabulary.

### What could not be read

- **Reddit**: refused on the one attempt ("unable to fetch from www.reddit.com"). Not retried, not routed around.
- **Clockwise help centre** (`support.getclockwise.com`): the name no longer resolves. Clockwise's own site says the
  product stops on 27 March 2026. Every Clockwise detail above is (s).
- **Asana's help article** on auto-shifting dates: the page loads as navigation only, the body is cut off. The three
  option names are (s); the vendor's forum post is (r).
- **PTIME's main paper** (Berry et al., ACM TIST 2011, doi 10.1145/1989734.1989744) and the technical note with the
  full evaluation: not open. The 2007 workshop paper was read in full instead.
- **Meignan et al. 2015**, the survey of interactive optimisation (doi 10.1145/2808234): behind the publisher's
  wall; only its citation was confirmed. Nothing above rests on it.
- **Krarup et al.'s second user study** and **Liu et al.'s trust study** beyond its abstract: the long pages were
  read only in part; no numbers from them are given.
- **MeetMate**: read through a summarising reader in two passes; participant quotes are as that reader returned
  them and were not checked against the PDF line by line.
- **OmniPlan's current manual**: the contents page loaded without body text; the quotes are from the 3.6 manual.
- **Microsoft Project's "change highlighting"**: only the VBA property page loaded, which says nothing about what
  it looks like; the description found was third-party, so it is not used above.
- **Beeminder's colour steps and forum threads**: seen in search summaries only.
- **Nielsen Norman Group on automation**: no article specific to automatic scheduling was found; the one quoted is
  about AI interfaces in general.
- **Google Calendar's "Suggested times"**: the help page does not say how many suggestions are shown or why each
  was chosen; nothing is claimed about that.
- **Not pursued for lack of a documented design**: Outlook Scheduling Assistant and FindTime, Calendly, Figma and
  Notion version compare, TeamGantt, Monday, GanttPRO, Things, Dola, Toki, Microsoft Copilot scheduling, CMRadar,
  Motion's and Reclaim's AI assistants (the one search returned nothing on them).
