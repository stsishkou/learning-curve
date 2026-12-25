# Creating events and courses

Reviewed: 2026-12-15 at ae6cafb8. Source of truth:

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
- **1 Dec:** "improve edit event and new event window (wider and align controls). Add option to handle full day instead of selecting it by time. And from to also for range of busy time / vacation / ill / day off".
- **3 Dec:** "some learnign session is going to be started at the 23.00 of current day but finished at 01.00 (next day), it should not be an error, system has to let user to follow that approach". The ruling: an end time before the start is the next day; an end equal to the start stays an error.
- **4 Dec:** "course should have some finish deate, probably, not deadline, but ~planned date to be finished". So New course gives a course a planned finish, the day of its last session; the person can change or clear it, and a re-plan does not move it (`docs/growing-plan-research.md` §6, answer 3).
- **6 Dec:** "Looks like I don't see a setting for the reminders, it is expected to have for events set up". So an event sets its own reminder in its form, and reminders are switched on in Settings, not only in the ⋮ menu.
- **14 Dec (D7):** a session's brief comes from its stored text, and a new course asks for a goal; agents draft goals as proposals the person accepts, never stored silently.
- **14 Dec (D11):** "Course pages are read only where robots and terms both allow; short lessons pack into one-hour sessions; the learned pace corrects lengths".
- **15 Dec, the calls of v2:** told "I recommend applying that to all of them", the calendar list's ruling "All decisions should follow best recommended option.", and named among others the call that agents cannot set goals, the owner answered "go ahead". So the intake and session-loop designs' calls stand as recommended: a goal is kept by the person only (LOOP-goal-person-only).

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
- **Quick add** reads a typed phrase (`parseQuickEvent`). In the palette it opens the event form; `POST /api/plan-quick` (`quickUpdate` in `packages/plan-domain/src/protocol/quick.ts`) adds it at once, into the `personal` calendar unless the body names one, as the person's own step.
- **New course** is opened from the ⋮ menu, the command search or the Calendars dialog.
  - It takes a pasted Google Skills path, or one module per line (`Title — 2h 30m`). Buttons mark lines as Lab, Quiz or Exam.
  - A preview shows the rules each session breaks before anything is added.
  - The whole course is stored as one undoable step and placed by `planCourse`, around the busy time of the
    person's calendars from its first day as far as its sessions reach (PL-busy-reads, 15 Dec); Add waits for that
    read.
  - Each module of the list gets «Готово, когда» and a link (15 Dec, D7; LOOP-new-course-goal in `docs/specs/session-loop.md`): `Module: <link>` goes after `Course:`, and `Done: <goal>` after the generated line. The count of modules without a goal is shown; none is required.
  - It gets a planned finish, the day of its last session (SC-finish-on-add). The Timeline's course panel changes or clears it (SC-finish-edit); the New course form does not show it yet.
  - **Заполнить по ссылке** (15 Dec, D11, W12) reads the course's address through the host's `abilities.intake`: DeepLearning.AI, Hugging Face Learn, Microsoft Learn paths and Google Skills, where robots allows it. Modules and their lessons go into **Модули** as text, lessons indented, links at the line's end; the name and module links fill empty fields; a list with text is replaced only after **Заменить**. One line says where the list came from, or why nothing was read (IN-fill, IN-source-line, IN-refusal-line).
  - **Вставить программу** (24 Dec, B6) reads text pasted from a syllabus, a table of contents or a school programme into the same module list and review, with a default length for lines that give none; a refused site offers it, and **У меня фото или PDF** copies a request for the person's own chat (IN-paste-reader, IN-paste-default, IN-paste-dialog, IN-paste-refused, IN-paste-chat). Placement is unchanged.
  - Short lessons of one module pack into the fewest one-hour sessions; a long lesson is hours of its own; a lab keeps its two hours (IN-pack-hour, IN-pack-module, IN-pack-long). **Часов на модуль** writes a length into each module line without one, starting at a rate the page states.
  - **Поправка длин**, the length factor, comes from every course's records (×1 by plan below six logged sessions, SC-one-pace); stated lengths are multiplied by it, and those sessions are `paced`; each session keeps the stated minutes it covers (`stated`), against which the pool measures and the forecast needs (IN-pace-pool, IN-pace-lengths, IN-pace-once).
- **Continue a session.** An unfinished session gets a linked sitting, booked from its dialog or from Focus (`session.continue`), as long as its course's forecast takes the rest to be (PL-rest-pace, `restRatio` in `insights/forecast.ts`).
- **Take ahead.** Focus and the Mac app pull a later session to now (`session.pull`, `packages/plan-domain/src/focus/pull.ts`).

## Rules that hold

- **An all-day event from the form is personal,** busy or free; it is never a session.
- **An end before the start ends the next day; an end at the start is refused.** Pinned by the `EventDialog` stories `AnEndTimeBeforeTheStartEndsTheNextDay`, `AnEndTimeAfterTheStartIsTheSameDay`, `TheEndTimeFollowsTheStartTime`, `AnEndEqualToTheStartIsRefused`, `MovePastMidnightEndsTheNextDay` and `TheTimeArrowsStepOverMidnight`.
- **Reading a course page:** IN-press, IN-sites-list, IN-robots and IN-nothing-stored in `docs/specs/intake.md`.
- **A new course never goes on a blocked day,** never over the weekly budget and never over the day limit. Pinned by `course-plan.test.ts`: "sessions take only free time, skip holidays…" and "the weekly budget and the day limit hold".

## Open

1. **New course ignores the study windows.** `planCourse` reads the budget, the day limit, the blocked days and the busy time of the person's calendars, but not `meta.studyTime`. See [Placers](placement/README.md). Size S.
2. **The time field.** See [Calendar views](calendar-views.md), Open item 1.
3. **No way to turn a single event into a repeat, or a repeat back into a single event.** See [Repeats](repeats.md).
4. **A reminder reaches a phone only through an `.ics` file.** The Google and Outlook push send no reminder, so a synced event rings by that calendar's default; the browser notification needs the planner open in a tab. One repeat cannot have a reminder of its own, a moved repeat does not take its series' reminder along, and New course and quick add set none. Source: 6 Dec. Size M for the push, S each for the rest.
5. **A catch-up keeps no stated length.** A session catch-up lengthens is `paced` and still measured and forecast by its planned hours; New course's sessions keep `stated` minutes instead (IN-pace-once). Size S.
6. **A Google Skills path is read as one course with even shares per part.** Reading each part (I8) would give real lengths. Size M.
7. **The usual lead and the on/off switch live in the browser,** not in the plan: another browser or the Mac app does not know them. Source: 6 Dec. Size S.

## Trajectory

None yet. The ask that stage D put here is built: a busy whole day from the form asks about the sessions under it (TA-ask-event).

## Lessons

- **A module's goal is keyed by its title, not its row.** Editing the pasted list re-parses it; keyed by index, a goal would move to whichever module now stands in that row.
