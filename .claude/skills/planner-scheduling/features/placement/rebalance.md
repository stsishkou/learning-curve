# Re-balance

Reviewed: 2026-12-06 at 39e6b00. Source of truth: `docs/rebalancing.md`. It covers:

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

## Now

Stages so far:

| Stage | What it added | Commits |
|---|---|---|
| 1 | An integer program solved by HiGHS: a rhythm or a deadline, for one calendar | 2026-11-23 to 24 |
| 2 | Never moves a course before its first session; aims at a rhythm or a day; shows the course's own pace | `f43b3eb`, `fcf0ee2` |
| 3 | Study days and hours, days off, the day limit, a reason for each move, and options for when the goal is missed | `9b96288`, `ea7f466`, `e0dd29b` |
| 4 | Several windows on one study day | `61e2632`, `c270039`, `100d2ee` |
| 4.1 | Windows past midnight; each session counts toward its study day | `6f35d9a`, `41343d0` |

- **Where it runs:** the Reschedule dialog (`modules/planner/src/features/reschedule/`), the server function `apps/web/src/server/reschedule.ts`, and the MCP tool (`apps/mcp/src/tools.ts`).
- **The rulings from stage 4** are rules now: RB-windows-gap, RB-option-windows and RB-mcp-hours.
- **The gain** (6 Dec): the report carries the heaviest week and the late sessions as they stand now, `gainOf` names what the re-balance buys, and the dialog leads with it as a sentence; a re-balance that buys nothing says so and Apply stops being the leading button.
- **On the calendar before Apply** (6 Dec, the first part of V1): "Show on the calendar" in the Reschedule dialog closes it and draws the change in every view as it would be. The week and day grids ring each moved session and leave a dashed outline at its old slot (`proposed` on `WeekGrid`); a bar over the calendar says nothing is stored and offers Discard and Apply (`ProposalBar`). Nothing can be edited while it shows. It works for a move and for a re-balance.
- **Whose hours** (6 Dec): the request's `intoHours` says the study hours are the person's, and then sessions outside them move in. The dialog sets it when the plan keeps a study time or the hours were changed in it, with a tick to keep such sessions and a tick to save the hours; the MCP tool has `keepOutside`. Settings stores a guessed study time only on a tick or a change.

## Rules that hold

Every rule with the prefix RB in `docs/specs/rebalance.md` and `docs/specs/rebalance-room.md`. Run `pnpm run test`: the domain tests use a fake solver and `packages/plan-data/src/highs/` uses the real one. Both must pass.

## Open

Ranked by what the owner has asked for, then by size:

1. **Several courses at once** (RB-several-calendars). Today a re-balance moves one calendar (489f4c9b), but the owner rearranges whole courses when their path changes (30 Nov). That means one program over the sessions of several calendars, with a priority or deadline for each course. It is the biggest step, and it will press on the 300-session limit and the 2 s per level. Size L.
2. **Done 14 Dec (v2, ruling 8): a re-balance from that day is offered first whenever new days off land on sessions** (RB-ask-on-day-off holds). The Days off form and the event form price it per course through the host's re-balance, before anything is stored, and send the moves with the days as one change. See [Time off](../time-off.md), Now.
3. **Spread a day's sessions over its windows, or fill one window first?** (RB-spread-windows.) Today `placeDay` fills one window first. Needs a ruling from the owner (asked 3 Dec, no answer yet). Size S.
4. **Split a session into sittings to fit short windows,** for example a 2 h session in two 1 h lunch breaks (RB-split-sittings). Today lengths never change; sittings exist already. Needs a ruling. Size L.
5. **Show the room.** For each week, show the hours needed against the hours available, and which rule binds. This is the transparency the owner asked for on 1 Dec. Size M.
6. **The timeline drops the reasons for each move.** Size S.
7. **Ask for the study time from where the person really studied.** A guess no longer faults a session (RB-guess-judges-none), but it is still drawn from the open sessions: on the live plan 11:00–14:00, while 5 of the owner's 10 done sessions began at 22:00–23:00 (`docs/reschedule-research.md` §2.1, R4). Suggest windows from done sessions too, and ask on the first re-balance. Size S.
8. **The MCP tool cannot take several windows for one re-balance** (`rebalance_calendar` has no `windows` argument). Size S.
9. **Lengths from reality.** Size the remaining sessions or the finish forecast by the course's real pace (`docs/feature-research.md` 1.1, `docs/estimate-accuracy-research.md`). Size L.
10. **The preview on the calendar is the first cut.** Left from `docs/rebalance-preview-research.md`: the dialog's state is lost when the change is shown, so going back means filling the form again (ties to item 13); an outline hides under a session that took its slot; no path from old to new for the focused session; the month shows no counts (V4); the change list is still capped and not linked to the grid (V3); each week's room (V2), reasons where they bind (V7), an Apply you can follow (V5). Stage 2 of `docs/competitive-direction.md`. Size M.
11. **A verdict before the form.** The dialog now says what a result buys, and when it buys nothing (RB-gain, RB-no-gain, RB-nothing-to-change), but only after a mode, a calendar and a rhythm are chosen. Say how the course stands first: on time or late against its deadline or planned finish, and whether the gentlest plan to the deadline moves anything (R1). Source: 6 Dec. Size S–M.
12. **The form asks for a rhythm, whose cost is known only after a click.** One step slower ends the same course 57 days later, 13 sessions past its deadline. Show worked-out plans priced against the plan as it is, and options that change the aim, not only the room (R2, R3). Source: 6 Dec. Size M.
13. **Nothing is remembered and nothing is named.** Every field is rebuilt on each open; the course's stored planned finish is not read. Keep the last choice with the course, and offer named starts (R6). Source: 6 Dec. Size S–M.
14. **Every re-balance re-flows the whole course.** The rhythm ranks above staying put (RB-aims-rhythm), so 24 of 24 moves read "to keep the pace". A repair aim, the fewest moves, is what a self-repairing plan proposes (R5). Needs a ruling and a rule. Source: 6 Dec. Size M.
15. **The solver does not know a topic,** so the parts of one can land weeks apart (R8, after the topic thread in [Calendar views](../calendar-views.md)). Needs a ruling. Size M.
16. **A finish typed part by part asks the solver for each date on the way.** Since the fields are React Aria's (9 Dec), typing `12` into the month sends January first, and the timeline's Finish by asks a re-balance for it. The older answers are dropped (`TimelinePage.stories.tsx`, "Stale answer is dropped"), but each still runs the solver. Ask once the field is left or after a pause. Size S.

## Trajectory

`docs/reschedule-research.md` §7 ranks the 6 Dec asks: items 7, 11 and the benefit sentence first, then the preview (item 10), then 12, 13, 14, and item 1 as "this course first" (R7).

The proposed stages after stage 4:

- **Stage 5, bend to life:** open items 2, 7 and 3, then taking a session ahead offers a re-balance of the rest of the course.
- **Stage 6, many courses:** open items 1 and 6.
- **Stage 7, reality-fed:** open items 9 and 4.
- **Stage 8, explain and coach:** open item 5, and comparing what-ifs side by side.

## Lessons

- **Step 2 counts hours, not shapes.** Free time in pieces can refuse a session the day's hours would hold; step 3 reports it and the program runs again, at most three rounds. A room rule that decides where a session fits must change `rhythmDays` as well ("Changing it safely").
- **To check in the live app,** the re-balance POST computes without storing, and only Apply writes. Block every other non-GET request ([lessons.md](../../lessons.md)).
