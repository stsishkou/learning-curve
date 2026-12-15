# Event shapes

Reviewed: 2026-12-15 at bc91cc01. Source of truth:

- `packages/plan-domain/src/core/types.ts` and `packages/plan-domain/src/core/kinds.ts`;
- `packages/plan-domain/src/core/sittings.ts` and `packages/plan-domain/src/core/recurrence.ts`;
- `docs/google-compatibility-research.md`, section 5 (tasks).

## Intent

- **30 Nov:** "Better to have addition set up for `lab` or better `milestone` (something common, becase not all cources has labs, but some quize or exams)".
- **28 Nov:** "event could be splitted between multiple sessions during day or week … need to see what is partially done, probably good to have a progress bar on event".
- **1 Dec:** "looks like some events more similar to the tasks". The ruling that followed is to keep every plan item a calendar event, with no mirror in Google Tasks (google-compatibility research, section 5.5).
- **3 Dec:** "Why names of events contains Cource name, but didn't display on the calendar? … calendar name already available, does it realle need to duplicate in the event name?" The ruling: a session's title is its topic alone, and the course is the calendar.

## Now

- **Session.** Its kind is study, lab, quiz or exam (`SESSION_KINDS`).
  - A lab keeps its own scheduling rules: re-balance needs 2 free hours in a row for it, inside one window.
  - A quiz or an exam only marks the session; it moves and splits like any other (ruling of 30 Nov, 9fd01147).
- **Sittings.** One session can be spread over linked sittings, made by `session.continue` and `event.split`.
  - A drafted goal stays on the part that keeps the uid; the other parts carry none (LOOP-goal-draft-split).
  - Re-balance makes them too, as a last resort, when no free run before the deadline holds a session whole (RB-split-sittings, 14 Dec); the split rides in its `events.move` as `splits`, one undo step, and on the change that sets a day off when the ask's re-balance found it (TA-ask-sittings). A stored part never lands on a day its course keeps off (RB-stays-off-days).
  - It counts once in the pace, in re-balance too (RB-split-pace).
  - It is drawn as one bar, with a thread between the sittings in the week and the month.
- **Personal event** (`kind: 'personal'`). It is busy or free and is never a session of a course. An all-day event added in the form is personal.
  - **«Личное» is the system calendar** (`system: true`, `isSystemCalendar`, 9 Dec): every plan has it; it cannot be removed or hidden, in the plan or the filter, and may be renamed and recoloured. Nothing in it is study. Rules: `docs/specs/time-away.md`, from TA-system-every-plan.
- **All-day events over several days, and overnight events.** A busy all-day event blocks study on its days. A session may run past midnight, 23:00 to 01:00, and so may a part of a split (`event.split` refuses only a part that ends at or before its start); RB-study-day-of says which day it counts toward.
- **Repeat.** A weekly rule, possibly every few weeks, possibly with an end. See [Repeats](../features/repeats.md).
- **Title.** A session is named by its topic. A calendar may carry a `short` name; `titleOutside` (`packages/plan-domain/src/core/course-title.ts`) opens the title with it in the feed and in a synced calendar, and `titleInside` takes it off a title read back.
- **Milestone.** The deadline is a free all-day event, and its countdown is set by `plan.countdown`.
- **Review.** Its spacing follows the module it reviews, so re-balance leaves it in place.

## Rules that hold

- **Lengths are the plan's estimate.** A resized or split session keeps the length it was first planned with (59118eb). Re-balance, shift and free slot keep a session's length; re-balance's sittings split one, and their lengths add up to it. Three placers set a length from the pace instead: New course (IN-pace-lengths), the rest of a session (PL-rest-pace), and catch-up's pace scenario, which resizes the sessions ahead and marks them `paced` (`atPace` in `insights/replan.ts`).
- **A session's own sittings never warn as overlaps** in its dialog (cb5217f).
- **No view cuts a title.** What is stored is what is shown; only `titleOutside` adds the course, and it leaves alone a title that names a course itself (`course-title.test.ts`).
- **Saving a calendar takes its own course off its sessions' titles,** exactly that lead and nothing else (`changes.test.ts`, "calendar.save takes the course off…"). This is how a plan with old titles is brought over.

## Open

1. **The Mac app still cuts a title at its first dash** (`FocusSession.topic`). Harmless for topic-only titles, wrong for a topic with a dash of its own and for a calendar of two courses. Source: 3 Dec. Size S, with `swift-test` and `xcode-build`.
2. **The content's `certs` calendar holds two courses,** so its titles keep `GE Agent Dev — …` and `GE Deployment — …`. Splitting it into two calendars is the owner's call. Source: 3 Dec.
3. **A calendar of the course content cannot have its short name cleared in the viewer:** an empty one falls back to the content's. Size S.

## Trajectory

- **Sittings in the other placers.** Re-balance splits a session to fit short windows (14 Dec); free slot, New course and catch-up place whole sessions only. See [Placers](../features/placement/README.md).

## Lessons

None yet.
