# Course life rules

Reviewed: 2026-12-24 at fdda502. Prefix: LIFE. Why: `docs/product-gaps-research.md` (§2, 17; §4, B11; §7, finding 16;
§9, "Most desired features", 13) and the owner's 2026-12-24 brief for B11. A course here is a calendar that is not «Личное». The finish card of a course is in
`docs/specs/rewards.md`, the queue order in `docs/specs/schedule.md`, the pages in `docs/specs/sections.md`.

A course has a life: upcoming, active, done, or set aside. Where a state can be read from the sessions it is read, never
stored; only what cannot be read, that the person stopped a course without finishing it, is kept.

## Terms

- **finished**: the rule of the finish card (REW-finish-card): each session that is not a review is done or skipped, and
  one at least is done.
- **set aside**: a course the person stopped without finishing; `edits.aside` keeps the day, by calendar id.
- **counts**: a course that is neither finished nor set aside.
- **logbook**: the finished courses, written down on the Courses page.

## State

- **LIFE-state** (holds) A course is *done* when it is finished, *aside* when the person set it aside, *upcoming* when no
  session of it is done and the first is still ahead or it has none (it waits in the queue), and *active* otherwise.
  Pin: `packages/plan-domain/src/core/course-life.test.ts` "state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today"
  Why: the brief for B11: "done when every session is done, upcoming when its first session is still ahead".

## Setting aside

- **LIFE-aside** (holds) `calendar.aside` with `aside: true` sets a course aside as one step: its sessions not done and
  its deadline leave the plan, the weekly budget, the forecast and every count of what is missed, and what it did stays in
  the calendar's past. A finished course, «Личное» and a course already aside are refused.
  Pin: `packages/plan-domain/src/core/course-life.test.ts` "state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today"
  Why: `docs/product-gaps-research.md` §2, 17: nothing says what stopped or was finished; stopping is not failing.
- **LIFE-pick-up** (holds) `aside: false` picks it up: the sessions it still had are placed again by the free-slot
  placer from now on, in their order, inside the study time, the day limit and the week's budget, and the course counts
  again.
  Pin: `packages/plan-domain/src/core/course-life.test.ts` "state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today"
- **LIFE-protocol** (holds) A chat or a tool may send `calendar.aside` when the person asks; the schema, the guide and
  `parseChange` say it together, and the guide lists a finished or set-aside course, with its state, so one can be
  picked up.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the guide lists every change an update may carry in its table"
  Why: `CLAUDE.md`: the three describe one protocol.

## What counts

- **LIFE-counts** (holds) The courses that count are `queueOrder`; the queue, the forecast, Reschedule's courses, the
  catch-up in queue order and the countdown's nearest deadline read it, so a finished or set-aside course is in none of
  them and its deadline is no deadline ahead.
  Pin: `packages/plan-domain/src/core/course-life.test.ts` "state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today"
- **LIFE-fold** (holds) A list of courses shows those that count first, in their order, and folds the finished and the
  set-aside under a disclosure that is shut, with their count: the calendar list's, and on the Courses page the courses
  set aside, each with the day and a way to pick it up. Nothing is deleted.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const OverCoursesAreFolded"
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const TheLogbookAndTheSetAside"

## Logbook

- **LIFE-logbook** (holds) The Courses page has a logbook headed «Пройдено», the finished courses newest first: its
  finish day, the days from the first session to the last, its sessions, the hours it was first planned with against the
  hours logged (the planned hours alone, said so, when a done session has no time), a link to the course's page when its
  sessions name one, and a link to the notes. No ranking, no score and no streak.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const TheLogbookAndTheSetAside"
  Pin: `packages/plan-domain/src/core/course-life.test.ts` "state is read from the sessions; a set-aside course leaves the budget and the queue and comes back placed from today"
- **LIFE-logbook-empty** (holds) With nothing finished the logbook says what will appear in it.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const Default"
