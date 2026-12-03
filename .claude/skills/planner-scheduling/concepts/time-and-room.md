# Time and room

Reviewed: 2026-12-03 at 100d2ee. Source of truth:

- `packages/plan-domain/src/core/study-time.ts`, `packages/plan-domain/src/core/study-window.ts`, `packages/plan-domain/src/core/blocked-days.ts`, `packages/plan-domain/src/core/rules.ts`;
- `docs/rebalancing.md`, sections "What moves" and "Step 1: room".

**Room** means what the plan allows: the days, the half-hours and the hours a day and a week in which study may go. Every placer should read the same room. [Placers](../features/placement/README.md) tracks where they differ.

## Intent

- **3 Dec:** "in real life count of slots could be more than 1, for instance morning time, laucnh time, evening time. Because of nature of achieveing additional education". So a study day keeps several windows.
- **1 Dec:** "events should not put to the day offs, weekends after re-balancing".
- **24 Nov:** "set up days for possible other occupation and lock them for scheduling automatically". The days-off side of this is in [Time off](../features/time-off.md).

## Now

- **Half-hour grid.** Slots, windows and starts sit on :00 and :30.
- **Study time** is `meta.studyTime`, a list of `StudyWindow {day, from, to}`.
  - It is stored by the `plan.studyTime` change and set in Settings → Study days and hours. The Reschedule dialog can override it for one re-balance.
  - The editor is `modules/planner/src/shared/ui/StudyTimeEditor.tsx`.
  - `windowsByDay` gives each weekday's windows as minutes of the day, earliest first.
- **With no study time set,** re-balance uses `defaultStudyHours`, a guess. The guess is the smallest Monday–Friday window that holds at least nine in ten open weekday sessions, falling back to 10:00–18:00.
  - Free slot keeps a default of its own ([Free slot](../features/placement/free-slot.md)).
  - The owner's live plan sets no study time.
- **Blocked days** come from `blockedDays(plan)`: `meta.holidays` plus all-day events with "Count as busy time" on.
- **Busy time** is the timed busy events of other calendars, plus the connected personal calendar's busy time. The personal calendar is read through the busy use case in `plan-service` and never written to.
- **Day limit** is `meta.dayLimit`, stored by `plan.dayLimit`. `studyHoursOn` counts a day's study across all calendars.
- **Weekly budget** is `meta.weeklyBudgetHours`, stored by `plan.budget`. Free events do not count toward it.

## Rules that hold

- **Two windows of one weekday never overlap or touch.** A session across the point where they met would fit the free time but lie in neither window. Pinned by `changes.test.ts`: "a study day may keep several windows…".
- **A session never spans the gap between two windows.** A lab needs its 2 h inside one window. Pinned by `free-slot.test.ts` ("a day with several windows offers each…") and by `room.test.ts`.
- **Windows are kept sorted:** Monday first, then by start. `parseStudyTime` sorts them and `sameStudyTime` compares them.

## Open

1. **Study time is still a guess for this owner.** Offer to set it the first time a placer leans on the default (489f4c9b, "Not done"). Size S.
2. **The budget does not shrink with days off.** This is stage E in [Time off](../features/time-off.md).
3. **Placers read the room differently.** See [Placers](../features/placement/README.md).

## Trajectory

- **One room service** that every placer asks two questions: "is this slot allowed for this session?" and "what are the free slots on this day?". The re-balance room (`packages/plan-domain/src/rebalance/room.ts`) is the most complete start.

## Lessons

- **`24:00` is a valid end for a window,** but a time input cannot show it. The editor shows 23:30 there (`typed` in `StudyTimeEditor.tsx`).
- **Build per-weekday structures from a set of weekdays.** Iterating over windows lists a weekday once per window. Once, that built overlapping windows, which the parser refused, and re-balance quietly fell back to the plan's windows.
