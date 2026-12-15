# Creating events and courses

Reviewed: 2026-12-15 at e81120ed. Source of truth:

- `modules/planner/src/features/edit-event/` and `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.tsx`;
- `packages/plan-domain/src/core/quick-event.ts` and `packages/plan-domain/src/core/course-plan.ts`;
- `docs/superpowers/specs/2026-11-29-time-off-design.md`, stage B.
- `docs/superpowers/specs/2026-12-14-v2-intake-design.md` and `docs/specs/intake.md` (IN) for a course read from its
  page.

## Intent

- **25 Nov:** a pasted list of course modules: "I would expect to add a new calendar and schedule events from 25 November to the 25 December".
- **28 Nov:**
  - "NOt clear how to add specific events for the all day, for partial day, for some period. Time selectors are weird".
  - "00.00 - 00.00 even caused `The end must be after the start.` but how to occupy full day?". The ruling was a whole-day option, with "count as busy time" as its own option.
  - "When goal is not met and spend just some time, it would expect to have possibility to record a new session to continue work on planned event".
- **30 Nov:** "specific keywords should be described during user creating a course (some controls, keywords/lables)".
- **3 Dec:** "some learnign session is going to be started at the 23.00 of current day but finished at 01.00 (next day), it should not be an error, system has to let user to follow that approach". The ruling: an end time before the start is the next day; an end equal to the start stays an error.
- **4 Dec:** "course should have some finish deate, probably, not deadline, but ~planned date to be finished". So New course gives a course a planned finish, the day of its last session; the person can change or clear it, and a re-plan does not move it (`docs/growing-plan-research.md` §6, answer 3).
- **6 Dec:** "Looks like I don't see a setting for the reminders, it is expected to have for events set up". So an event sets its own reminder in its form, and reminders are switched on in Settings, not only in the ⋮ menu.
- **14 Dec (D7):** a session's brief comes from its stored text, and a new course asks for a goal; agents draft goals as proposals the person accepts, never stored silently.
- **14 Dec (D11):** "Course pages are read only where robots and terms both allow; short lessons pack into one-hour sessions; the learned pace corrects lengths".
- **1 Dec:** "improve edit event and new event window (wider and align controls). Add option to handle full day instead of selecting it by time. And from to also for range of busy time / vacation / ill / day off".

## Now

- **The event form** sets:
  - all day, several days or overnight;
  - a repeat;
  - "Count as busy time";
  - a session's kind, or "Busy, not study" for time away with hours (9 Dec, `isStudy`; see [Time off](time-off.md)).
  Its date and time fields are the kit's, on React Aria (9 Dec): typed part by part, with a calendar and a list of times.
  With All day on, Vacation, Day off and Sick leave close the form and open Days off as that kind on the chosen days (`onTimeOff`), so time away from study is in one list; Busy still names an event.
  An end time before the start moves the end date to the next day and says so with the length; a new start keeps the length (`moveFrom` and `moveTo` in `EventForm.tsx`). Move to and the time arrows step over midnight too.
- **An event's own reminder** (6 Dec): the form of a timed event has a Reminder field: as usual, none, at the start, or 5 min to a day before. It is `PlanEvent.reminder` (minutes or `off`; absent takes the usual lead), set by `event.add` and `event.patch` (`"usual"` gives it up) and in the update protocol. `reminderLead` in `core/reminder.ts` is the one reader: the browser notifications (`useReminders`) and the `.ics` alarm, which goes out for an event with its own reminder whatever the export's tick says. On a repeat it holds for the whole series and is stored without the this-or-all question. Settings switches the notifications on and sets the usual lead; both stay per browser.
- **Drag on empty time** in the week grid to draw a new event.
- **Quick add** reads a typed phrase (`parseQuickEvent`).
- **New course** is opened from the ⋮ menu, the command search or the Calendars dialog.
  - It takes a pasted Google Skills path, or one module per line (`Title — 2h 30m`). Buttons mark lines as Lab, Quiz or Exam.
  - A preview shows the rules each session breaks before anything is added.
  - The whole course is stored as one undoable step and placed by `planCourse`, around the busy time of the
    person's calendars from its first day as far as its sessions reach (PL-busy-reads, 15 Dec); Add waits for that
    read.
  - Each module of the list gets «Готово, когда» and a link (15 Dec, D7). They are kept by module title and written into every session of the module as `Module: <link>` after `Course:`, and `Done: <goal>` after the generated line (LOOP-new-course-goal in `docs/specs/session-loop.md`). The count of modules without a goal is shown; none is required.
  - It gets a planned finish, the day of its last session (SC-finish-on-add). The Timeline's course panel changes or clears it (SC-finish-edit); the New course form does not show it yet.
  - **Заполнить по ссылке** (15 Dec, D11, W12) reads the course's address through the host's `abilities.intake`: DeepLearning.AI, Hugging Face Learn, Microsoft Learn paths and Google Skills, where robots allows it. Modules and their lessons go into **Модули** as text, lessons indented, links at the line's end; the name and module links fill empty fields; a list with text is replaced only after **Заменить**. One line says where the list came from, or why nothing was read (IN-fill, IN-source-line, IN-refusal-line).
  - Short lessons of one module pack into the fewest one-hour sessions; a long lesson is hours of its own; a lab keeps its two hours (IN-pack-hour, IN-pack-module, IN-pack-long). **Часов на модуль** writes a length into each module line without one, starting at a rate the page states.
  - **Темп** offers every course's pace (×1 by plan below six logged sessions); stated lengths are multiplied by it, and those sessions are `paced`; each session keeps the stated minutes it covers (`stated`), against which the pool measures and the forecast needs (IN-pace-pool, IN-pace-lengths, IN-pace-once).
- **Continue a session.** An unfinished session gets a linked sitting, booked from its dialog or from Focus (`session.continue`).
- **Take ahead.** Focus and the Mac app pull a later session to now (`session.pull`, `packages/plan-domain/src/focus/pull.ts`).

## Rules that hold

- **An all-day event from the form is personal,** busy or free; it is never a session.
- **An end before the start ends the next day; an end at the start is refused.** Pinned by the `EventDialog` stories `AnEndTimeBeforeTheStartEndsTheNextDay`, `AnEndTimeAfterTheStartIsTheSameDay`, `TheEndTimeFollowsTheStartTime`, `AnEndEqualToTheStartIsRefused`, `MovePastMidnightEndsTheNextDay` and `TheTimeArrowsStepOverMidnight`.
- **A course page is read only on a press, only from a provider, only where robots allows it, and nothing is stored until Добавить курс.** Pinned in `docs/specs/intake.md`: IN-press, IN-sites-list, IN-robots, IN-nothing-stored.
- **A new course never goes on a blocked day,** never over the weekly budget and never over the day limit. Pinned by `course-plan.test.ts`: "sessions take only free time, skip holidays…" and "the weekly budget and the day limit hold".

## Open

1. **New course ignores the study windows.** `planCourse` reads the budget, the day limit, the blocked days and the busy time of the person's calendars, but not `meta.studyTime`. See [Placers](placement/README.md). Size S.
2. **No question when a busy all-day event lands on open sessions.** Vacation, Day off and Sick leave go to Days off, which asks (6 Dec); a busy all-day event typed by hand over open sessions warns of each overlap and moves nothing (time-off design, stage D). See [Time off](time-off.md).
3. **The time field.** See [Calendar views](calendar-views.md), Open item 1.
4. **No way to turn a single event into a repeat, or a repeat back into a single event.** See [Repeats](repeats.md).
5. **A reminder reaches a phone only through an `.ics` file.** The Google and Outlook push send no reminder, so a synced event rings by that calendar's default; the browser notification needs the planner open in a tab. One repeat cannot have a reminder of its own, a moved repeat does not take its series' reminder along, and New course and quick add set none. Source: 6 Dec. Size M for the push, S each for the rest.
6. **A catch-up keeps no stated length.** A session catch-up lengthens is `paced` and still measured and forecast by its planned hours; New course's sessions keep `stated` minutes instead (IN-pace-once). Size S.
7. **A Google Skills path is read as one course with even shares per part.** Reading each part (I8) would give real lengths. Size M.
8. **The usual lead and the on/off switch live in the browser,** not in the plan: another browser or the Mac app does not know them. Source: 6 Dec. Size S.

## Trajectory

- **After stage D,** creating an absence asks what happens to the sessions on those days: slide them, re-balance, or leave them. Each choice shows its result before Save.

## Lessons

- **A module's goal is keyed by its title, not its row.** Editing the pasted list re-parses it; keyed by index, a goal would move to whichever module now stands in that row.
