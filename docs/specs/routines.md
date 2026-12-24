# Routine rules

Reviewed: 2026-12-24 at 667ed288. Prefix: RTN. Why and how: `docs/product-gaps-research.md` (§4 row B9, §9 "Most
desired features" row 3, §4 group D). Intent and open items: `.claude/skills/planner-scheduling/features/repeats.md`.

A person keeps blocks next to the plan that are not a course: reading, a language drill, exercise. This spec covers what
such a block is, whether its hours count toward the week, how it is marked done, and what the placers do with it. The
week's capacity is in [capacity.md](capacity.md), a course's life in [course-life.md](course-life.md), time away in
[time-away.md](time-away.md), the streak in [rewards.md](rewards.md).

## Terms

- **routine**: a repeating, timed, busy event of kind `routine` in «Личное». It is stored as any repeat is, by `event.add`
  with an `rrule`; it has no modules, no deadline and no forecast.
- **count switch**: the routine's one switch, `counts` on the event, true when its hours are part of the week's planned hours.
- **the gym, the buffer**: the gym is a repeat of kind `personal`, the Saturday buffer a free event of kind `buffer`;
  neither is a routine, and neither is counted.

## What it is

- **RTN-not-a-course** (holds) A routine lives in «Личное», so it is never a calendar of the queue, the forecast or the
  logbook, and it is never a session: nothing in it can be late, carried, in Catch-up or Start again, or missed. A
  routine moved to another calendar is still not a session (`isStudy` refuses kind `routine`). `course.add` refuses one.
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"
  Why: `docs/product-gaps-research.md` §4 B9: the owner's two hand-made cases, the gym and the Saturday buffer, are blocks
  of the plan that are not a course; the general thing must not become one in `queueOrder` (LIFE-counts).
- **RTN-change-kinds** (holds) A routine is stored through the existing changes: `event.add` (or `events.add`) with
  `kind: "routine"`, an `rrule` of the one weekly form, `counts` when on, busy and timed, in `personal`; `event.patch`
  with `counts` turns the switch; ending, moving and deleting are those of any repeat (this one, the following, all).
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"

## Counts, or not

- **RTN-counts** (holds) With `counts` on, a routine's hours are planned hours: `countsToBudget` and `weeklyHours`, the
  one place every sum is made, add its occurrences, so the over-budget marking, the day limit, re-balance's room and
  every placer see them as taken. With it off, or absent, they add nothing, as the gym and the buffer never did: one rule,
  `isStudy` or `isCountedRoutine`, and nothing else is counted. A routine never makes a course late, and its hours are
  not part of a week's streak plan (REW-week-bar reads sessions).
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"
  Why: `docs/product-gaps-research.md` §4 B9: reading that is study counts, the gym does not, and the person says which.
- **RTN-form** (holds) A routine is made from `⋮` → «Новая рутина» in a few fields: its name, its days, its hour, its
  length and the one switch; the first repeat is the first chosen day from today on. It is edited and ended from its
  event card like any repeat, where the switch is also found.
  Pin: `modules/planner/src/features/manage-calendars/ui/Routines.stories.tsx` "export const ARoutineIsAddedAndMarked"

## Done or not, quietly

- **RTN-done** (holds) An occurrence of a routine is marked done as a session is, from its card or from the list of the
  week: a repeat's occurrence leaves its series on its day to carry `done` (`event.detach` with `fields.done`), and the
  mark is taken back with `done: false` on the event that carries it. Only a routine's repeat takes `done`.
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"
- **RTN-count** (holds) Where the week's routines are listed (the Week tab beside the calendar) each shows a plain count,
  «3 из 4 на этой неделе», and nothing else: no streak, no red, no overdue, no carry to the next day, nothing in
  Catch-up, Start again or the missed marks. An occurrence that passed unmarked simply passed.
  Pin: `modules/planner/src/features/manage-calendars/ui/Routines.stories.tsx` "export const ARoutineIsAddedAndMarked"
  Why: `docs/motivation-research.md` on habits and streak backfire; `docs/product-gaps-research.md` §4 group D: no daily
  streaks, no leagues.
- **RTN-time-away** (holds) Time away covers a routine as it covers a session: an occurrence on a day without study
  (`blockedDays`) is not expected, so it is left out of the week's count and of its hours.
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"

## Placers

- **RTN-placers** (holds) A routine's block is taken time to the free slot, re-balance, a light day, Start again and New
  course, as any busy occurrence of any repeat is, and no placer moves it: they move sessions, and a routine is none.
  Pin: `packages/plan-domain/src/core/routines.test.ts` "a counting routine takes room in the week and a non-counting one does not; neither is ever late, carried or in the queue"
- **RTN-protocol** (holds) A chat or tool adds a routine with the update protocol: the schema, the guide and `parseChange`
  say `kind: "routine"` and `counts` together, and the guide says to turn `counts` on only when the person says the block
  is study.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "every example of the guide fits the update schema, parses and applies"
- **RTN-mac** (holds) What the server sends the Mac app does not change: a routine's block is on today's list as the gym is,
  as an event that is no session.
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "through a day: the hour, the gym, the gap, the countdown, the start, and the day after"
