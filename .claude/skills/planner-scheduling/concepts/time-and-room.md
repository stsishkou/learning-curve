# Time and room

Reviewed: 2026-12-24 at 4033d032. Source of truth:

- `packages/plan-domain/src/core/study-time.ts`, `packages/plan-domain/src/core/study-window.ts`, `packages/plan-domain/src/core/blocked-days.ts`, `packages/plan-domain/src/core/rules.ts`;
- `docs/rebalancing.md`, sections "What moves" and "Step 1: room".

**Room** means what the plan allows: the days, the half-hours and the hours a day and a week in which study may go. Every placer should read the same room. [Placers](../features/placement/README.md) tracks where they differ.

## Intent

- **14 Dec (D8):** "Offer to set the study windows to the hours really used; «Лучшие часы» are only shown until about 60 measured sessions." So the measured sittings propose study time, and no placer reads which hours go best.
- **4 Dec:** "Day could contain more than 1 course (probably from 1 to 3, but it is preliminary)". So the number of courses in a study day is a setting from 1 to 3, not a fixed 1; how many courses run at once is still open (`docs/growing-plan-research.md` §6, C7).
- **4 Dec:** asked whether review sessions count against the 12 h budget: "yes".
- **3 Dec:** "some learnign session is going to be started at the 23.00 of current day but finished at 01.00 (next day), it should not be an error, system has to let user to follow that approach". So a study window may run past midnight, and the hour after midnight is that evening's study.
- **3 Dec:** "in real life count of slots could be more than 1, for instance morning time, laucnh time, evening time. Because of nature of achieveing additional education". So a study day keeps several windows.
- **1 Dec:** "events should not put to the day offs, weekends after re-balancing".
- **24 Nov:** "set up days for possible other occupation and lock them for scheduling automatically". The days-off side of this is in [Time off](../features/time-off.md).

## Now

- **Half-hour grid.** Slots, windows and starts sit on :00 and :30.
- **Study time** is `meta.studyTime`, a list of `StudyWindow {day, from, to}`.
  - It is stored by the `plan.studyTime` change and set in Settings → Study days and hours. The Reschedule dialog can override it for one re-balance.
  - The editor is `modules/planner/src/shared/ui/StudyTimeEditor.tsx`.
  - `windowsByDay` gives each weekday's windows as minutes of the day, earliest first. An end before the start is on the next day, so a window past midnight closes after 1440 (`spanOf`).
- **Study day of a moment** is `studyDayOf(t, windowsByDay(...))`: after midnight inside a window that opened the evening before, it is that evening; otherwise the day it falls on. The re-balance room, the plan's warnings (`ruleWarnings`), the week's hours (`weeklyHours`) and the free slot all count by it. Warnings and the week's hours read the plan's own study time, not the default guess.
- **Where the person really studies** (15 Dec, D8): `studyHoursOffer` in `packages/plan-domain/src/insights/study-hours.ts` reads the measured sittings (done, not skipped, `measured` with `began`), makes up to three real-hour stretches of two sittings or more on the half-hour grid (a start before 05:00 is the night before's), and puts them on the plan's study days. Settings → Study days and hours offers them under the editor: Use these hours fills the editor, Save stores one `plan.studyTime`, and the price says that no session moves, how many open ones would start outside and when a week holds less than the budget (LOOP-hours-offer, LOOP-hours-price in `docs/specs/session-loop.md`). Progress shows the sittings on a 05:00–05:00 strip against the windows and «Лучшие часы» (three bands, named only from 60 sittings); no placer reads the bands (LOOP-best-shown-only).
- **With no study time set,** re-balance guesses one with `defaultStudyHours` (RB-default-time).
  - Free slot keeps a default of its own ([Free slot](../features/placement/free-slot.md)).
  - The owner's live plan sets no study time.
- **Blocked days** come from `blockedDays(plan)`: `meta.holidays` plus all-day events with "Count as busy time" on.
- **Busy time** is the timed busy events of the plan's other calendars, plus the connected personal calendar's busy time and the busy events of the account calendars a connection shows (SYNC-from-blocks). The personal calendar is read through the busy use case in `plan-service`, the account calendars through `others` and `otherBlocks`; neither is ever written to. A whole busy day of either is a blocked day for re-balance. On the server they reach placement untitled (SYNC-from-no-titles), and none counts toward the budget (SYNC-from-no-budget).
- **Day limit** is `meta.dayLimit`, stored by `plan.dayLimit`. `studyHoursOn` counts a day's study across all calendars. Re-balance, New course and free slot (since ruling 17, PL-slot-day-limit) hold a study session to it; free slot counts a move inside the session's own study day as adding nothing.
- **Weekly budget** is `meta.weeklyBudgetHours`, stored by `plan.budget`. Free events do not count toward it. Neither does a repeat, unless it is a routine with its switch on (`isCountedRoutine`, RTN-counts in `docs/specs/routines.md`): `countsToBudget` and `weeklyHours` are the one place planned hours are summed, so the gym (a repeat of kind `personal`) and the Saturday buffer (free) are the same rule, not special cases. A week with days off holds less: read `weekBudget(plan, monday)`, never the flat number, when judging a week (RB-budget). A week the person lowered (`meta.weekCapacity`, a share or hours) holds less again, through the same `weekBudget`: that is a week's **capacity**, and no placer takes a lowered week past it (CAP-week-one-place, CAP-week-hard in `docs/specs/capacity.md`).
- **Capacity that varies** (`docs/specs/capacity.md`): a light day or day off in one press (`focus/light.ts`), a week at a fraction (`week.capacity`; `insights/capacity.ts` `easeWeeks`, `fitWeeks`), and the weeks after sick leave (`returnOffer`, the card on Plan). The offer shows on Today too and hands over to Plan (CAP-return-today).

## Rules that hold

- **Study time:** RB-windows-gap, RB-windows-night, RB-windows-order, RB-default-time and RB-study-day-of in `docs/specs/rebalance-room.md`. The terms "study window", "study day", "study day of a moment", "day off" and "free slot" are defined there. Use them in the same sense here.
- **Outside re-balance, a session past midnight counts once, toward its study day:** `rules.test.ts` "a session past midnight counts toward the day it starts on, not toward both" and "after midnight, inside a study window that opened the evening before…"; `weekly-hours.test.ts` "a session counts toward the week of its study day…".
- **A session never spans the gap between two windows.** For re-balance this is RB-one-window. For free slot it is pinned by `free-slot.test.ts`: "a day with several windows offers each…".
- **A day's sessions take one window each first,** in re-balance (RB-spread-windows, ruling of 14 Dec): a window takes a second session only when the others are full, and a window another course holds never pushes a session out of a slot it keeps. Free slot offers each window but does not spread.

## Open

1. **Study time is still a guess for this owner.** Settings now offers the measured real hours (D8), but nothing points to it the first time a placer leans on the default (489f4c9b, "Not done"). Size S.
2. **The Progress chart draws one flat budget line** (Catch-up reads `weekBudget` now, lowered weeks included). Source: 6 Dec, stage E of [Time off](../features/time-off.md). Size S.
3. **Placers read the room differently.** See [Placers](../features/placement/README.md).
4. **The default guess cannot wrap a session that starts after midnight.** `defaultStudyHours` follows sessions that start before midnight and end after it; a session from 00:30 to 01:30 is read as a morning one on its own date. Source: 3 Dec, overnight sessions. Size S.
5. **Focus and the Mac app count a day by the date, not the study day.** `insights/progress.ts` puts a session on the date it starts on, and "today" turns at midnight, so a session from 00:00 inside a night window counts toward the new date. Source: 3 Dec, overnight sessions. Size S.
6. **No placer knows how many courses a day may hold.** The owner set it at 1 to 3 on 4 Dec; a setting, the week panel's count and the placers' respect for it are C7 in `docs/growing-plan-research.md`. Size S, then M.

## Trajectory

- **One room service** that every placer asks two questions: "is this slot allowed for this session?" and "what are the free slots on this day?". The re-balance room (`packages/plan-domain/src/rebalance/room.ts`) is the most complete start.

## Lessons

- **A lowered week must be read from the edits you are applying, not from the plan.** `easeWeeks` starts its edits from the weeks already lowered; an edit set built from nothing replaces them and a re-balance then fills the week back up.
- **`24:00` is a valid end for a window,** but a time input cannot show it. The editor shows and takes midnight as `00:00` and keeps `24:00` (`typed` and `untypedEnd` in `StudyTimeEditor.tsx`); until 3 Dec it showed 23:30, which read as a different end.
- **Build per-weekday structures from a set of weekdays.** Iterating over windows lists a weekday once per window. Once, that built overlapping windows, which the parser refused, and re-balance quietly fell back to the plan's windows.
