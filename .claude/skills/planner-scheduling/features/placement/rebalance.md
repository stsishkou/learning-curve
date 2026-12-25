# Re-balance

Reviewed: 2026-12-24 at 30a0e73f. Source of truth: `docs/rebalancing.md`. It covers:

- the three steps;
- every row of the program;
- the order of aims;
- the guarantees, each with its test;
- the worked example;
- "Changing it safely".

Read that doc before changing anything here. This leaf keeps the owner's intent, the rulings and what is still open.

## Intent

- **23 Nov:**
  - "a feature to squuze the plan … adding more than one events on some days, also … to put less then 1 event to the working day (1 for 2 days for instance). MUST be very strong balanced algoright with great documentation".
  - "deadline also should be not hardcoded and would expect way to provide each calendar deadline during its shift (optionallly)".
- **24 Nov:** "Rebalance doesn't work propertly, the result is not expected, Pace is not clear, events are moved even before start date".
- **1 Dec:** "Need deep research approach with rescheduling and re-balancing, algo looks too odd, need extend it and make it clear to use … add transparency how user could orginize his time to achieve the goals".
- **3 Dec:** "re-balance should provide additional slots for the week mentioned days". This means several study windows a day.
- **3 Dec:** a session from 23:00 to 01:00 "should not be an error" ([Time and room](../../concepts/time-and-room.md), Intent). So re-balance places sessions in a window past midnight.
- **6 Dec:**
  - "it works unclear, unprecise, too much gap and ambiguity, but it should be a pretty clear and a kill-app feature. Usage is weird, because visually it is unclear what the result and what the difference, and what the benefits user gets".
  - "It is also hard to provide a new schedule from scratch without presets, or without using previous used preset, or config".
  - Asked what one press should do, the owner chose a plan that repairs itself by proposing, and one course made clear, "also taking the best we can achieve from" comparing variants side by side.
  - "review how user provides slots are worked, looks like rebalancing ignore user settings". The cause: every session outside changed hours kept its slot as "put there by hand" (RB-own-slot). The ruling, asked the same day: "My hours win" (RB-my-hours-win, RB-guess-judges-none, RB-guess-to-mine).
  - What these mean: say whether anything is worth changing before offering a change; price every result against the plan as it is; ask for an outcome, not a rhythm; remember the last choice. `docs/reschedule-research.md` has the measured runs and the concepts R1–R9.
- **14 Dec, rulings 14 to 16 of v2, "as recommended"** (`docs/superpowers/specs/2026-12-14-v2-rebalance-design.md`), and "the brave and great feature you have, then more effort give it":
  - 14: a day's sessions go one per study window first (RB-spread-windows).
  - 15: a session may be split into linked sittings only as a last resort, when no whole slot fits before the deadline (RB-split-sittings).
  - 16: several courses at once in one shared room, each with its own priority and deadline (RB-several-calendars).
- **14 Dec, D12:** "a queue order apart from the Calendars list"; **15 Dec**, "go ahead" on the recommended design: the
  queue order is set in Calendars, and a re-balance of several courses starts from the nearest deadline, then the
  queue order (SC-queue-order, SC-queue-reads, RB-dialog-several).

- **22 Dec:** "the work of the current implemented algo is not clear and stable: events doesn't have uniform
  distribution, connected events splitted by days, instead of being keeped together (optional), also there is no force
  mode that helps to balance in more clear and dence approach". Measured the same day on the live plan, and set
  against rivals' users and algorithms, in `docs/rebalance-rivals-research.md`: its ideas N1–N7 and five rulings wait
  for the owner. No ruling was made yet.
- **22 Dec, next:** "avoid too strange options and research regarding the most interesting and creative approaches
  regarding re-balancing". `docs/rebalance-creative-approaches-research.md`: thirteen picks K1–K13, each graded for
  strangeness, and rulings 6–10. What it means: the solver becomes the last row of a short list of named repairs.
- **22 Dec, the order:** "Let choose the most recommended trajectory of building". Read as: the stages R1–R6 under
  Trajectory, and the recommended answer to each of rulings 1–10. That second half is the agent's reading, so each
  ruling is confirmed with the owner when its stage is designed, and becomes a spec rule then.
- **22 Dec, R3:** "yes to both rulings, proceed with R3". Ruling 7: the near part is frozen, "this week" by default
  and remembered (RB-frozen-part, RB-frozen-default). Ruling 8: a missed session's content may slide along the
  course's own slots, offered as a named repair and never done by itself.

## Now

- **Nothing moves while a part is left as it is** (22 Dec; RB-frozen-held): the dialog says so and one press asks
  again with nothing frozen; an opening from days just opened (TA-opened-offer) starts that way (`freeze` on
  `ReschedulePreset`, `useFreeze(opening)`).

Stages so far:

| Stage | What it added | Commits |
|---|---|---|
| 1 | An integer program solved by HiGHS: a rhythm or a deadline, for one calendar | 2026-11-23 to 24 |
| 2 | Never moves a course before its first session; aims at a rhythm or a day; shows the course's own pace | `f43b3eb`, `fcf0ee2` |
| 3 | Study days and hours, days off, the day limit, a reason for each move, and options for when the goal is missed | `9b96288`, `ea7f466`, `e0dd29b` |
| 4 | Several windows on one study day | `61e2632`, `c270039`, `100d2ee` |
| 4.1 | Windows past midnight; each session counts toward its study day | `6f35d9a`, `41343d0` |
| 5 (v2) | One window each first; sittings as a last resort; several courses in one program, priority inside each aim; the dialog's priority list and a card per course; `also` in the MCP tool | `1c6153a`, `7291769`, `e366e37`, `c931fc9`, `de6a4bd` |

- **Where it runs:** the Reschedule dialog (`modules/planner/src/features/reschedule/`), the server function `apps/web/src/server/reschedule.ts`, and the MCP tool (`apps/mcp/src/tools.ts`).
- **The rulings from stage 4** are rules now: RB-windows-gap, RB-option-windows and RB-mcp-hours.
- **The gain** (6 Dec): the report carries the heaviest week and the late sessions as they stand now, `gainOf` names what the re-balance buys, and the dialog leads with it as a sentence; a re-balance that buys nothing says so and Apply stops being the leading button.
- **On the calendar before Apply** (6 Dec; 15 Dec, stage 2 of `docs/competitive-direction.md`): **Показать в календаре** in Reschedule, the Days off form and the ask after a drop hands the change and its price (`ChangePrice`: each course's finish and lateness, the reasons, the causes, the reports) to the page, which parks the form (`parked`: closed, every field kept, so **Изменить** opens it as it was). The preview (`widgets/change-preview`) stands in the side column, a sheet on a phone: the price, the weeks of the change with their hours, room and binding (`weekRows`, `changeWeeks`, `weekBindings` over `RebalanceReport.weeks`), and every move under its week (`changeGroups`, no cap). Rows and blocks light each other (`lit`, `onLight`); a lit pair is joined by a dashed line; a ghost says why it left; a day's header names the day limit, a day off or a deadline (`dayBindings`). Applied, the old slots fade out and the rings fade (`landing`); stored from the form without a preview, the sessions travel in (motion tokens, `motionDuration`). Rules: `docs/specs/change-preview.md` (PV). Design: `docs/superpowers/specs/2026-12-14-v2-edge-design.md`.
- **Several courses** (14 Dec): `RebalanceRequest.also`; `courseModels` lays each course out in the room the ones above leave; `buildCourses` makes one program with a level per course inside each aim; a level at its floor is bound without a solve. All four of the owner's courses solve in about 0.3 s, proven best (`docs/rebalancing.md`, Several courses). One `events.move` names them all in `calendars`.
- **Sittings** (14 Dec): `split.ts`; the whole answer first, then the sessions out or late that are longer than any free run before their deadline go in sittings, kept only when that answer is better; `splits` ride in the same `events.move`.
- **Stored as it was worked out** (15 Dec, final review of v2): storing refuses a move or a sitting onto a session
  done since (RB-stays-stored) or onto a day its course keeps off by then, an earlier change of the same update
  included (RB-stays-off-days); the moves and sittings riding on a day off are held to the same days (TA-ask-moves).
  A day is the study day of the start, so the hour after midnight of a night window is the evening's.
- **Under way stays** (15 Dec, review of W6): the session under way at the time of the request is fixed ground, so
  the offer after a take ahead (PL-pull-offer) re-balances the rest of the course from today without moving the
  session just started, and its count is what moves (RB-under-way-stays).
- **The queue order** (15 Dec, D12): the dialog's first order of several courses and the day-off ask's turn of
  courses read the queue order set in Calendars, not the Calendars list (SC-queue-reads); ↑ and ↓ in the dialog change
  one request, «Порядок этого перепланирования», unless its tick keeps the order as the course priority, and the
  hint's words for the priority open Calendars there (SC-queue-from-reschedule, after the review of 15 Dec). Until a
  row is moved the list follows the deadlines and the priority as they stand, so a priority changed through the link
  shows on return; the tick shows while the order differs from the dialog's default, so a row moved and moved back
  offers nothing, and the summary says the order will be kept (second and third reviews, 15 Dec).
- **Whose hours** (6 Dec): the request's `intoHours` says the study hours are the person's, and then sessions outside them move in. The dialog sets it when the plan keeps a study time or the hours were changed in it, with a tick to keep such sessions and a tick to save the hours; the MCP tool has `keepOutside`. Settings stores a guessed study time only on a tick or a change.
- **Limits that repeat** (22 Dec, R1): a level stops at 1,000 nodes and keeps its best (RB-work-limit); the clock,
  10 s, is a guard, and a level it stops is dropped with those after it (RB-clock-guard). The request that gave two
  answers is now proven best, the same on every ask.
- **A cause found by undoing the move** (22 Dec, R1): `why.ts` puts each moved session with a sound slot back on
  its day alone and names what breaks first (RB-why-put-back); rows and ghosts leave out the rhythm and the order.
- **Even weeks when a date cannot be met** (22 Dec, R2): the targets are the earliest placement with each week's
  sessions spread over its days, the last week as it is (RB-even-when-late, `spreadInWeeks`).
- **A frozen near part** (22 Dec, R3): `freeze: 'today' | 'week'` on the request holds each course's head run
  (`withoutFrozen` in `plan.ts`); the report counts `kept` and `loose`; the dialog's "Leave as it is" opens on this
  week (`use-freeze.ts`); the option `unfrozen` says what the freeze costs. A tool freezes nothing unless asked.
- **The slide, a repair without a search** (22 Dec, R3): `repair: 'slide'` (`slide.ts`, RB-slide); a searched answer
  offers it in `repairs`, the dialog under `How` (RB-slide-offered).
- **A table of rhythms** (22 Dec, R4): `paces` on a one-course answer, without a solve (`paces.ts`, RB-paces); the
  dialog's `PaceTable` under the rhythms.
- **Three plans to choose from** (25 Dec, R4; RB-shapes, RB-soonest-share): `repair` takes `soonest` (`soonest.ts`, by
  rule, instant, carried by every answer in `repairs` with its moves) and `fewest-moves` (the program with `stay` right
  after the date and the budget, started from where the sessions stand, `standingDays`). The dialog's `ShapeCards` shows
  them; it asks for the fewest moves once the answer is on screen, as four courses together take 4 to 5 s. Taking a
  card asks nothing. A session kept outside the hours no longer leaves its slot for a free window.
- **What if** (23 Dec): an answer can be put aside and compared with the next one and the plan as it stands
  (`ui/Compare.tsx`, `model/aside.ts`, `lateNights` in `insights/study-hours.ts`; RB-compare to RB-compare-nights). It
  asks the solver nothing new. Not built: the comparison on the calendar, where **Показать в календаре** shows one.
- **A deadline that is an exam** (24 Dec, B7): the aim of a re-balance is `aimOf` (`core/exam.ts`), an exam's material-by day,
  its own day once the margin is gone, and a day typed that is not the exam's as typed (`aimDayOf`, EXAM-rebalance); its
  alternatives never move the exam. Recall sessions are reviews: re-balance leaves them where they are and they take room
  from the week like any session. Not built: a re-balance that moves the recall sessions with the material it moves.
- **Torn topics counted** (22 Dec, R3): a report line says how many topics have parts four days or more apart, now
  and after (RB-torn-topics, `tornTopics` in `report.ts`). Nothing keeps a topic together yet (stage R5).

## Rules that hold

Every rule with the prefix RB in `docs/specs/rebalance.md` and `docs/specs/rebalance-room.md`. Run `pnpm run test`: the domain tests use a fake solver and `packages/plan-data/src/highs/` uses the real one. Both must pass.

## Open

Ranked by what the owner has asked for, then by size. Items A to G come from the ask of 22 Dec
(`docs/rebalance-rivals-research.md`, §2 for the measurements, §5 for each idea) and rank above the numbered ones.
K1–K13 are the picks of `docs/rebalance-creative-approaches-research.md`, which sharpen them:

- **A. Fewer levels that stop at all.** The counted stop is built (Now); left of the 22 Dec ask: drop the day
  columns past each session's latest day (K3), so the hardest request takes less than its 9.5 s, and a way to
  look longer when a limit stopped a level (ruling 5). Size S–M.
- **B. A follower does not name what it follows.** Each move now has a true cause (Now), but most moves of a big
  re-balance say `order`. Name the session a run follows; say the request back above the answer, with what gave way
  (K2's second half, N6); an inspector for a session that did not move (F 6). Size S–M.
- **C. Even days where a date is met.** A date that cannot be met is spread week by week (Now). Not built:
  K4's counting levels. Measured 22 Dec: three courses that meet one date hold 0 or 1 session a day each, already
  even, so the levels wait for a plan that shows uneven days there. Size S–M.
- **D. The limits as ticks of one request.** The shapes are built (Now). Left: an hour more a day, Saturday, the week's
  budget and Sunday as ticks in that order, the mildest that suffices used and named, not four what-ifs (N4, ruling 2).
  Size M.
- **F. A lock on a session, and a change accepted in part.** The top voted fix among rivals' users (63 votes; 23
  likes). The second half is item 8's "a row cannot be dropped". A frozen near part is the lock without clicks, and
  a hold made by dragging in the preview is the partial accept (K5, K11; ruling 7). Size M.
- **G. The solver is the only repair.** Offer the small named ones first, each instant and the same every time:
  triage of past sessions, slide the content along the course's own slots, a stated catch-up period, slide the
  course; (K6; ruling 8). Size S each.
  The slide and the named answers are built (Now). The rest of K6 already exists outside the dialog: `How to catch up`
  (`catchUpScenarios` in `insights/replan.ts`: keep, push the whole plan, make it up in the coming weeks, re-plan
  to the deadline), `Find a free slot` for one session, `Skip` and the done mark. Left, and the owner's to rule:
  one list for both dialogs, since the push there and the slide here are two placers for one idea
  ([Placers](README.md)), and a scope line (not marked only, from a date, everything open).

1. **No link from the day-off ask into Reschedule.** The ask (RB-ask-on-day-off) re-balances one course at a time, each on the plan with the moves and sittings before it, not one request with `also` (call 24 of `docs/superpowers/specs/2026-12-14-v2-time-away-design.md`); `ReschedulePreset.also` stays ready for a link from the ask into the dialog on every course a day off touches. See [Time off](../time-off.md), Now. Size S.
2. **Options for several courses.** "What would finish sooner?" re-solves the whole request with more room; it is not yet told which course is late. Size S.
3. **The room outside a preview.** The preview of a change shows each week's hours, room and binding rule (PV-weeks, PV-binding). Left: the room of a week no change touches, and naming every binding rule of a week, not the first. Size S.
4. **The timeline drops the reasons for each move.** Size S.
5. **Ask for the study time from where the person really studied.** A guess no longer faults a session (RB-guess-judges-none), but it is still drawn from the open sessions: on the live plan 11:00–14:00, while 5 of the owner's 10 done sessions began at 22:00–23:00 (`docs/reschedule-research.md` §2.1, R4). Suggest windows from done sessions too, and ask on the first re-balance. Size S.
6. **The MCP tool cannot take several windows for one re-balance** (`rebalance_calendar` has no `windows` argument). Size S.
7. **Lengths from reality.** Size the remaining sessions by the course's real pace (`docs/feature-research.md` 1.1, `docs/estimate-accuracy-research.md`); the forecast already takes the pace and the share of its plan a week gets done (SC-forecast-one-pool, SC-forecast-worked-hours). Size L.
8. **The preview on the calendar: stage 2 done 15 Dec** (V1, V2, V3, V5, V7; PV in `docs/specs/change-preview.md`). Left: the month shows no counts (V4); a timeline draft is reviewed in its dialog, with the complete list and the weeks, but is not shown on the week grid; an outline still hides under a session that took its slot; the Undo bar has no **Показать** to bring the ghosts back after Apply; a row cannot be dropped from the change one by one. Size M.
9. **A verdict before the form.** The dialog now says what a result buys, and when it buys nothing (RB-gain, RB-no-gain, RB-nothing-to-change), but only after a mode, a calendar and a rhythm are chosen. Say how the course stands first: on time or late against its deadline or planned finish, and whether the gentlest plan to the deadline moves anything (R1). Source: 6 Dec. Size S–M.
10. **The form asks for a rhythm, whose cost is known only after a click.** One step slower ends the same course 57 days later, 13 sessions past its deadline. Show worked-out plans priced against the plan as it is, and options that change the aim, not only the room (R2, R3). Source: 6 Dec. Size M.
11. **Nothing is remembered and nothing is named.** Every field is rebuilt on each open; the course's stored planned finish is not read. Keep the last choice with the course, and offer named starts (R6). Source: 6 Dec. Size S–M.
12. **The fewest moves is a card, not the default.** The answer asked for still re-lays the whole course (RB-aims-rhythm). Built as a named answer 25 Dec (RB-shapes); making it what the dialog opens with needs a ruling. Size S.
13. **The solver does not know a topic,** so the parts of one can land weeks apart (R8, after the topic thread in [Calendar views](../calendar-views.md)). Asked for as an option on 22 Dec; measured then: three courses spread to one date tear 15 of 26 topics, none of HF Agents' seven as the plan stands. Count first, then the sittings rule with "next day" for a part after the first, then a level (N5). Needs ruling 4. Size S, then M.
14. **A finish typed part by part asks the solver for each date on the way.** Since the fields are React Aria's (9 Dec), typing `12` into the month sends January first, and the timeline's Finish by asks a re-balance for it. The older answers are dropped (`TimelinePage.stories.tsx`, "Stale answer is dropped"), but each still runs the solver. Ask once the field is left or after a pause. The deadline of each course row in a re-balance of several does the same. Size S.
15. **A sitting is cut only by shape.** A session late only because other sessions took the long windows stays whole and late (design call, 14 Dec). Size S once asked for.

## Trajectory

`docs/reschedule-research.md` §7 ranks the 6 Dec asks: items 5, 9 and the benefit sentence first, then the preview (item 8, its stage 2 done 15 Dec), then 10, 11, 12.

**Chosen 22 Dec, ahead of the stages below** (K and N as in the two research notes of that day; a ruling in
brackets is taken as recommended there):

- **R1, repeatable and explained:** K1 with the rule-made plan when the guard fires (ruling 5), then K2 and the
  request said back. No change to any plan's shape. Closes Open A and B.
- **R2, the room known before the solve:** K3 (latest days, spare days, "why the date cannot be met"), then K4 at
  `Pd`'s place. Closes Open C.
- **R3, small repairs first:** K5's frozen part (ruling 7: this week), K6's repairs and scope (ruling 8: offered,
  never by itself), and the count of torn topics. None needs the solver. Opens Open G.
- **R4, shapes to choose:** built 25 Dec but for the limits as ticks (ruling 2, Open D).
- **R5, the topic and steering by hand:** K10 (ruling 4), K11's drag and hold, the lock (N7). Closes Open F and 13.
- **R6, slack:** K12 and K13 (ruling 10: not by default; ruling 9: unnamed courses stay).

The stages after stage 5, from before 22 Dec:

- **Stage 6, bend to life:** open items 1 and 5, then taking a session ahead offers a re-balance of the rest of the course.
- **Stage 7, many courses, finished:** open items 2 and 4, then the course queue beyond its order (C1, C7); the
  order is built (SC-queue-order).
- **Stage 8, reality-fed:** open item 7.
- **Stage 9, explain and coach:** open item 3, and comparing what-ifs side by side.

## Lessons

- **A default that leaves sessions in place needs its dead end said.** With this week frozen, a course that ends
  next week moved nothing: Apply went off and the summary said the plan already did this. The owner read it as
  "`Finish by` is disabled" (22 Dec). RB-frozen-held says why and gives the way out; measure a new default on a
  course that lives inside the frozen span, not only on long ones.
- **To measure the solver on the live plan without storing,** call `services.rebalance.rebalance` from a script run
  with `tsx` from `apps/mcp`, with `localPorts` and `requestFromTool`; the MCP tool itself answers the same but drops
  an ask when a newer one comes, so several asks in parallel lose all but one (22 Dec).
- **Step 2 counts hours, not shapes.** Free time in pieces can refuse a session the day's hours would hold; step 3 reports it and the program runs again, at most three rounds. A room rule that decides where a session fits must change `rhythmDays` as well ("Changing it safely").
- **To check in the live app,** the re-balance POST computes without storing, and only Apply writes. Block every other non-GET request ([lessons.md](../../lessons.md)).
- **Sittings must count as one session when asked again.** The first cut split a session, then on the second ask saw two short sessions and spread them on two days. Sittings in the plan linked by `from` are joined before the solve (`linkedSittings`), and the HiGHS test asks twice.
- **Order is per course, inside a day too.** Step 3 first kept every session of a day after the one before it in priority order, so a course named second lost its 07:00 slot to the first course's evening and all 20 sessions slid four weeks. Step 2 already ordered only within a course (`model.test.ts`); `placeDay` now keeps one end per calendar. A several-course test must put the courses in different windows of one day, or it cannot see this (review, 14 Dec).
- **A held window steers a moving session, never pushes a staying one.** Counting windows other sessions hold moved a lone 21:00 session to 07:00 because a staying 20:00 session held the evening. The spread now counts only the day's own sessions for a session that would keep its slot.
- **A pace is not an offered rhythm.** Rounding Practical Python's 0.65 a study day to the nearest offered rhythm, one in two, ended it 27 days later in a re-balance of all four. A course without a deadline now aims at its finish of now, as Finish by does, and its row picks a rhythm when asked (review, 14 Dec).
- **A row that never shrinks scrolls a phone sideways.** The moved list's slot text was `flex-none`; a long title pushed the dialog to 379 px at 375. Measure `scrollWidth` of the dialog's scroller in the story, not of the `<dialog>`.
- **A parked dialog must not hear its own close.** A native `<dialog>` closed by `open={false}` fires `close`, and a `Modal` passes it to `onClose`, which ends the form. While it is parked, `onClose` is a no-op; the page ends it on Discard or Apply.
- **A message about re-balance says «перепланировать», "reschedule", «reprogramar», and a rhythm «ритм», "rhythm",
  «cadencia».** `packages/i18n/src/words.test.ts` fails on «перераспредел», "re-balanc" and «reequilibr», and on
  темп, pace or ritmo outside the pace (SC-one-pace); the queue's hint first said «перераспределении» (15 Dec).
- **Pass the price with the change, not after.** The preview reads the report the form worked out; working it out again on the page would run the solver twice and could answer differently on a plan that moved.
