# Trajectory

Reviewed: 2026-12-24 at 667ed288.

This is the plan across areas. Each leaf keeps its own trajectory; this file orders them against each other.

## How to rank

1. **What the owner asked for** comes first, oldest first, unless they set an order themselves.
2. **What can corrupt the owner's data** comes next: a wrong length, a lost edit, a session on a blocked day.
3. **What blocks a goal the owner stated:** re-balance as the heart of the app; the plan bending to real life.
4. **Polish** comes last.

Inside a rank, take the smaller item first when it unblocks a bigger one.

## Next

0. **Re-balance made repeatable, explained and chosen in shapes,** the order the owner set on 22 Dec: stages R1 to
   R6 in [re-balance](features/placement/rebalance.md), Trajectory. R1 first: a counted stop in the solver and a
   true reason per move. Size S–M a stage.
1. **Sync tried against a live Google calendar** ([sync](features/sync-export.md), Open 4): D1 to D7 are fixed, but only the fakes confirm it. Size S.
2. **The rest of time off** ([time off](features/time-off.md)): the days in the update protocol, a pause read by every placer. The list of days, repeating entries, "Still sick?", one undo step for an entry and its slide, its dialog, the slide on save, the protocol, the pause in every placer, the day marks and the budget are built (6 Dec). Size M.
3. **One room for every placer.** Free slot gets course order (the day limit it reads since ruling 17); New course and catch-up have the study windows since 25 Dec ([placers](features/placement/README.md)). Size S.
4. **The rest of the time field** ([calendar views](features/calendar-views.md), Open item 1): the end's list with durations. Size S.

## Soon

- **Practice in the plan** (`docs/put-off-loop-research.md` §3, 26 Dec): mark a session as practice, show its share per
  course, offer one after a module without any. The put-off that grows is built (26 Dec, MAC-mark-grows); it replaces
  "lay out the next days".
- **The rest of the lateness vocabulary** (`docs/specs/schedule.md`): the New course form shows the planned finish it sets; the timeline legend names the planned finish and says "to the target" for its bands; a cleared planned finish on an opened plan file comes back, because clearing only drops the edit.
- **The growing plan,** ranked in `docs/growing-plan-research.md` §5: course tags, the course lifecycle with a queue (built: SC-queue-order, 15 Dec; the states, set aside and the Пройдено logbook, 24 Dec, `docs/specs/course-life.md`), courses per day (1 to 3), the Progress hero, the Past / Now / Next timeline, course reviews, month reviews, a streak of weeks that met a minimum, and spaced reviews of finished courses inside the budget (both answered on 4 Dec, §6). The streak of weeks is built (15 Dec, W10 of v2, `docs/specs/rewards.md`): half of a week's plan, never more than half its budget, with a spare week in 8; with it the finish card of a course and the close of the day. Left of W10: the finish card's **Запланировать повторения** (C6) and **Взять следующий** (C9), and the close and the card in the Mac app.
- **The competitive direction** (`docs/competitive-direction.md`) orders the experience review's X1–X12 with the growing plan's C items into stages by competitive value: fix what is broken and reach the phone, show the edge (re-balance drawn on the calendar), the pipeline (course states, courses at once, the queue forecast, intake from any provider), the session loop, then beyond the laptop. Its §6 lists the twelve owner decisions that gate the stages. F1–F8 are done. Stage 1 items 7–9 are built (14 Dec, W9 of v2): the phone reaches the Mac over Tailscale Serve (`docs/phone.md`), opens the Plan page on **Сейчас** and **Сегодня** (`docs/specs/phone.md`), and a course's date and range take one pace, **по плану** below 6 logged sessions (SC-forecast-one-pool, SC-forecast-plan). After review: the phone reaches the built server only, never `pnpm dev` (PH-built-only); the pace shown beside a forecast reads the same 183 days as the forecast (SC-forecast-horizon); a finished course names no pace (SC-forecast-finished). The rest of D12 is recorded as planned rules: a queue order of its own (SC-queue-order) and worked hours after four full weeks (SC-forecast-worked-hours).
- **A deadline that is an exam** is built (B7, 24 Dec, `docs/specs/exam.md`): kind and margin, three recall reviews, every forecast to the material-by day. Left: recall sessions per module group, not three; the New course form with an exam date; a re-balance that moves recall sessions with the material.
- **Time off A, E and H:** the list of days with kinds, the pro-rata budget, the streak, the Days off dialog, and the menu on day headers.
- **Re-balance of several courses, finished:** options told which course is late, and the reasons shown on the timeline ([re-balance](features/placement/rebalance.md), Open 2, 4). The program, the dialog with a rhythm per course row and the MCP tool are built (14 Dec).
- **Monthly repeats.** Turning an event into a repeat and back is built (25 Dec); "make this a routine" on the owner's gym (a repeat of kind `personal`) is its natural next use.
- **Questions for the owner:** the time-off questions in [time off](features/time-off.md). Spreading over windows,
  sittings and several courses were answered on 14 Dec and are built.

## Later

- **Lengths from reality:** real pace in re-balance. The forecast takes the pace (SC-forecast-one-pool) and, from four worked weeks, the share of its plan a week gets done, stretching the budget's dates over the forecast days so a share of 1 leaves them as they are (SC-forecast-worked-hours, built 15 Dec, reworked after its review the same day; SC-forecast-plan-last, SC-forecast-no-date). After the third review the share stretches the work, not the days: the hours a share leaves undone are paid by the days after the budget's date, so no day off brings a date earlier; a date without a range or without a date says why once (SC-forecast-no-range). After the fourth, the courses catch up in one pass, in the queue order, and the plan ends with its last course (SC-forecast-plan-last).
- **Sittings in the other placers.** Re-balance splits a session as a last resort (14 Dec); free slot, New course and
  catch-up still never do.
- **Explain and coach:** the room shown per week. What-ifs side by side are built, against now and against each other ([what-if](features/placement/what-if.md)).
- **Public holidays from a source;** sync and export of days off; overrides for single repeats.

The 7-day carousel is off the list: the owner ruled against it on 14 Dec (ruling 22).

## Harvest mark

Sessions read up to **2026-12-03T07:01Z** (session `abace12f`), which covers all 18 transcripts of this repository. Read from this mark next: `node .claude/skills/planner-scheduling/scripts/session-digest.mjs --since 2026-12-03T07:01Z`.
