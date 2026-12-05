# Re-balance

Reviewed: 2026-12-03 at 41343d0. Source of truth: `docs/rebalancing.md`. It covers:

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

## Rules that hold

Every rule with the prefix RB in `docs/specs/rebalance.md` and `docs/specs/rebalance-room.md`. Run `pnpm run test`: the domain tests use a fake solver and `packages/plan-data/src/highs/` uses the real one. Both must pass.

## Open

Ranked by what the owner has asked for, then by size:

1. **Several courses at once** (RB-several-calendars). Today a re-balance moves one calendar (489f4c9b), but the owner rearranges whole courses when their path changes (30 Nov). That means one program over the sessions of several calendars, with a priority or deadline for each course. It is the biggest step, and it will press on the 300-session limit and the 2 s per level. Size L.
2. **Ask on save, then re-balance from that day** when a day off lands on sessions (RB-ask-on-day-off, time-off stage D). Size M.
3. **Spread a day's sessions over its windows, or fill one window first?** (RB-spread-windows.) Today `placeDay` fills one window first. Needs a ruling from the owner (asked 3 Dec, no answer yet). Size S.
4. **Split a session into sittings to fit short windows,** for example a 2 h session in two 1 h lunch breaks (RB-split-sittings). Today lengths never change; sittings exist already. Needs a ruling. Size L.
5. **Show the room.** For each week, show the hours needed against the hours available, and which rule binds. This is the transparency the owner asked for on 1 Dec. Size M.
6. **The timeline drops the reasons for each move.** Size S.
7. **Study time is a guess until the owner sets theirs.** Ask on the first re-balance. Size S.
8. **The MCP tool cannot take several windows for one re-balance** (`rebalance_calendar` has no `windows` argument). Size S.
9. **Lengths from reality.** Size the remaining sessions or the finish forecast by the course's real pace (`docs/feature-research.md` 1.1, `docs/estimate-accuracy-research.md`). Size L.
10. **The preview is a list, not the calendar.** The Reschedule dialog lists the moves as text (`PlanDiffList`); the week and month grids never show where sessions will land before Apply. Researched in `docs/rebalance-preview-research.md` (V1–V7: a complete linked list, a ghost and a ringed block on the grid, each week's room, reasons, an Apply you can follow); stage 2 of `docs/competitive-direction.md`. Size M.

## Trajectory

The proposed stages after stage 4:

- **Stage 5, bend to life:** open items 2, 7 and 3, then taking a session ahead offers a re-balance of the rest of the course.
- **Stage 6, many courses:** open items 1 and 6.
- **Stage 7, reality-fed:** open items 9 and 4.
- **Stage 8, explain and coach:** open item 5, and comparing what-ifs side by side.

## Lessons

- **Step 2 counts hours, not shapes.** Free time in pieces can refuse a session the day's hours would hold; step 3 reports it and the program runs again, at most three rounds. A room rule that decides where a session fits must change `rhythmDays` as well ("Changing it safely").
- **To check in the live app,** the re-balance POST computes without storing, and only Apply writes. Block every other non-GET request ([lessons.md](../../lessons.md)).
