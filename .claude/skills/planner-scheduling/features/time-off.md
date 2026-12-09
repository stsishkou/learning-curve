# Time off

Reviewed: 2026-12-09 at 7f3368b. Source of truth:

- `docs/superpowers/specs/2026-11-29-time-off-design.md`. Its section "Review of 1 December" says what is built; its stages are A to H.
- The research behind it: `docs/time-off-research.md`, `docs/time-off-categories-research.md` and, for the system calendar of time away, `docs/time-away-calendar-research.md`.
- The code: `packages/plan-domain/src/core/days.ts` (the entries) and `blocked-days.ts` (what they block).

## Intent

- **24 Nov:** "need to set up days for possible other occupation and lock them for scheduling automatically (list and ask to accept days manually in such case)".
- **25 Nov:** "don't forget to add or let me know how to add day off / holiday / busy hours, ets and your thouhgts regarding how to manage them".
- **28 Nov:**
  - "days that must taken into account by rescheduling/re-balance processes, such as day of, holidays, vacations, ill, some of them could be just a labels … as corporation calendars has".
  - Rulings: approach 3 for time off; "regarding full day - count as busy time option".
- **1 Dec:** "from to also for range of busy time / vacation / ill / day off / etc".
- **6 Dec:** asked what a slide past a deadline should do, the owner said "re-balance is fine": the form warns and offers "Re-balance <course> from that day…", which stores the days and opens Reschedule (`DaysOffDialog.stories.tsx`, "Offers a re-balance when the slide is late").
- **6 Dec:** asked whether a week's budget should divide by the five weekdays (two days off leave 7 h of 12) or by the days the plan studies, with weekdays recommended, the owner said "your decisions are awesome, continue with all of that". So RB-budget divides by the weekdays. Two calls of mine ride on it: the plan's public holidays lower the budget like any other day off, and a busy all-day event does not.
- **5 Dec:** "adding specific days, such as ill/vacation/busy days etc, should not related to the specific cource calendar … what about add some specific to calendar `rest` day (specific slot for the full day, or part of day, that could related to all calendars and to specific calendar". On 6 Dec the owner said to go on with the recommendations made for it, so these are calls, not their words: the days live in their own list beside the calendars; an entry for one calendar pauses that calendar alone; saving one asks what to do with the sessions under it, with "slide" preselected; a part of a day is drawn as shading and blocks no day.
- **9 Dec:** "to have a specific days ONLY in somespecific calendar is a missconception, I belieave that there is should be `shadow`/`shared`/`common` (undelettable, non-hidable) calendar (for ability to add a day-offs, vacations, sicks, busy hours...) … to have ability to see busy days for all possible calendars, because it is important to not loose such kind of activity and dot not calculate them in a workload stats".
- **9 Dec, the direction:** "real system calendar, days off drawn as an always-visible layer (colored a little, but it is possible manually or by force setting to include specific types of personal busy days in the learning schedule)"; "Better to follow some giant in the industry to be able for import/export, hence comptibility is a very important". The research (`docs/time-away-calendar-research.md` §6) answers with «Личное» as that calendar.
- **9 Dec, the answers** to the research's questions (§7, quoted there in full; what they change: §6.2):
  - «Личное» may be renamed and recoloured: "it can be modified with all its events".
  - A busy timed event never lowers the budget ("no, as recommended").
  - A busy whole day: "should be a specific flag to has impact or not to scheduling/re-balancing". It becomes the switch "Counts as a day off", off by default for busy days.
  - A per-course pause leaves time away and becomes "Pause course" on the course ("great"). This ends the 6 Dec call that an entry may pause one calendar alone.
  - Connected-calendar busy time is drawn in the layer and never stored, with "Keep as time away" ("yes").
  - A vacation or sick leave allows study only "with additional flag". Such settings must "not impact on export import", and an import dialog should "help to setup such settings". The owner floated a shadow calendar for this but doubted it. My call: the switches go in each giant's private properties for an app instead.
  - No out of office: "it is all about self-education, self-improvement, personal growth, and I alwasy able to lock some time as busy hours".
  - The gym: "keep, it will be decided later".

## Now

- **Stage B is built:** all-day, multi-day and overnight events. An all-day event with "Count as busy time" on blocks study on its days.
- **The weekly part of stage C is built:** repeats for events.
- **The list of days is in the domain** (stage A, 6 Dec): an entry has a kind (holiday, off, sick, vacation, note), one day or a range, a name, and optionally the calendars it holds for. `day.save` and `day.remove` store it in `PlanEdits.days`; the plan's own holidays read as entries (`dayEntries`) and can be taken away. `meta.holidays` stays the flat list for every calendar, and `blockedDays(plan, calendar)` adds that calendar's own pause. The rule check, re-balance, free slot, a continued sitting, the reviews and one course's forecast read the pause.
- **The Days off dialog** (stage H, 6 Dec) lists the entries, folds the past ones away, and adds, changes or removes one at a time, each as a history step: `DaysOffDialog` in `features/plan-settings`, opened from the ⋮ menu and the command palette. Before saving it says how many open sessions sit on the chosen days (`sessionsUnder`); it moves none.
- **Asking on save** (stage D, 6 Dec): when the chosen days hold open sessions, the Days off form asks what to do, with "Slide them past these days" chosen and its result shown (how many move, the last end before and after), or "Leave them". The entry goes as one change, `day.save` with `slide: true`, so one Undo takes back the days and the slide together; `events.slide` stays for sliding past days already set. `slideMoves` in `core/slide.ts`: in each calendar with a session on a blocked day, that session and the later ones refill the course's own slots in order, and the days past its end repeat its last week. Reviews, repeats, done sessions and other calendars stay. On the live plan a vacation on 8–11 Dec moves 25 sessions of one course and ends it on 30 Dec instead of 24 Dec.
- **Days named in the grids** (stage H, 6 Dec): `DayMarks` writes, in the week header and the month cell, what each day is set apart for (a pause with its course, a label as a note); the month hatches a day off like the week. The mark opens the Days off dialog at that day, and a free day's header in the week offers the same on hover (`onDayOff`). Checked in stories only, not in the running app.
- **A week's budget shrinks with its days off** (stage E, 6 Dec): `weekBudget(plan, monday)` in `core/weekly-hours.ts` takes a fifth off for each Monday-to-Friday day off for every course, down to the half hour (RB-budget). The update preview, re-balance and its report, free slot, New course, the forecast, the outlook, the week's progress, the budget panel and line, the plan map, the Progress table and `pnpm run plan` read it; the budget panel says when the number is lowered. The Progress chart still draws one budget line. On the live plan the weeks of 21 Dec and 4 Jan hold 9.5 h, and the week of 4 Jan, with 10 h planned, is now half an hour over.
- **One place for time away** (6 Dec, the owner's go-ahead on my recommendation): in a new event's form the Vacation, Day off and Sick leave presets open the Days off dialog with the kind and the days filled in (`preset` on `DaysOffDialog`), instead of naming an all-day event that only warns.
- **"Still sick?"** (6 Dec): the day after a sick leave ended, when that day is not set apart already, the planner page asks whether it goes on (`endedSickLeave`, `SickBar` among the notices). "Still sick: add today" makes the same entry last through today and slides today's sessions, as one change; "I'm back" is kept in the browser for that day. It asks on that one day only.
- **Days that come back** (stage C for days, 6 Dec): an entry may carry `repeat: { weeks, until }`, as every second Friday off: its days again every 1 to 8 weeks, the last time starting on or before `until`, within a year. `entryDays` gives every day it covers, so the blocked days, the marks in the grids, the sessions under it and the slide read a repeat with no code of their own. The Days off form has Repeats and Repeat until.
- **Every placer skips blocked days.** See [Placers](placement/README.md).
- **Busy time away is never study** (9 Dec, stage 1 of the research's build order). The rule is one predicate, `isStudy` in `core/kinds.ts`: a session is busy, has hours and does not repeat, and is not time away. Time away is kind `personal`, or anything in «Личное» (`PERSONAL_CALENDAR`).
  - `isSession`, `weeklyHours` and `countsToBudget` all read it. So the week's hours, the budget panel, the day limit, Progress, the forecast, the streak, catch-up and the Focus queue agree, and a busy repeat in a course's calendar no longer counts toward the budget.
  - A new event in «Личное» is `personal`. In a course's calendar the event form offers the type "Busy, not study"; in «Личное» it shows no type.
  - `event.add` and `event.patch` take `kind: 'personal'`, with the schema and the guide in step. A one-off block with hours may switch between a session kind and `personal` (`takesKind`).
  - Measured on the owner's plan: nothing changes. They have no busy repeat in a course's calendar, and no timed busy event in «Личное».
- **«Личное» is the system calendar** (9 Dec, stage 2; rules in `docs/specs/time-away.md`, from TA-system-every-plan). Every plan has it: `applyEdits` marks it `system: true` and adds it when a plan lacks it. `calendar.remove` and `calendar.hide` on it fail, `label.hide` skips it, the browser's filter never switches it off, and an old edit that hid or removed it is ignored, so the owner's hidden «Личное» and the gym in it show again. It may be renamed and recoloured. The Calendars dialog lists it first with a lock in place of hide, remove and the move handle. A new event drawn on the grid still goes to the first course shown; the Busy preset of a whole day moves it to «Личное».
- **Time away is a layer** (9 Dec, stage 3): every view tints a day away in «Личное»'s colour, whatever is shown. See [Calendar views](calendar-views.md).
- **Days set apart are events of «Личное»** (9 Dec, stage 4; TA-entry-event). The entries stay the one store; `applyEdits` draws each entry for every calendar as an all-day event of «Личное» (`entryEvent` in `core/away-events.ts`): uid `away-<id>@learning-curve`, `away: <kind>`, the kind's title when it has no name, busy unless it is a label, and a weekly rule when it repeats. So a feed, a sync and a chat see it as any event. `event.patch` (title, start, end, a rule with a last day) and `event.remove` on that uid become `day.save` and `day.remove`; anything else is refused with a pointer to `day.save`. The content's four holidays have names and keep their `holiday-<day>` ids, so an edit that took one back still does. The grids do not draw these events as chips (their days are named and tinted by the layer), the list opens Days off at them, and overlap warnings leave them out. An entry for some calendars only (a pause) is not drawn: stage 9 moves it to the course.
- **Time away kept in a course** (9 Dec, stage 4; TA-entry-elsewhere). `awayElsewhere` lists a course's busy all-day events and personal events that do not repeat; the page offers to move them to «Личное» in one notice and moves nothing unasked; "Keep" is remembered in the browser for those events.
- **Two switches on time away** (9 Dec, stage 5; TA-switch-defaults to TA-switch-screens). "Counts as a day off" lowers the week's budget (`budgetDaysOff` in `core/away.ts`, read by `weekBudget`); "study may happen here" unblocks the day (`blockedDays`, and an entry's days leave `meta.holidays`). Defaults per kind (`AWAY_DEFAULTS` in `core/days.ts`): a day set apart is a day off without study, a label neither, a busy whole day blocks without lowering the budget. Settings change a kind (`plan.away`, stored as `edits.away`, shown as `meta.away`); an entry keeps its own `dayOff`/`study`, and an event of time away takes them by `event.patch`. They never leave the planner as fields of their own (stage 6 puts them in private properties).
- **Time away out to calendar apps** (9 Dec, stage 6; TA-export-category to TA-export-readback). `awayMarkOf` (`core/away.ts`) gives an event of time away its category (`AWAY_CATEGORIES`: the kind's Russian title, «Занято» for a busy whole day) and its switches. A file gets `CATEGORIES` and `X-LC-AWAY`, `X-LC-DAY-OFF`, `X-LC-STUDY`; Google gets `lcAway`, `lcDayOff`, `lcStudy` in private extended properties; Outlook gets `categories` and one extended property (`AWAY_PROPERTY`), `showAs` busy or free only. `readRemote` proposes a switch only when it differs from what was written. The mark is part of `writtenHash`, so time away already in a connected calendar is written once more.
- **Time away in from calendar apps** (9 Dec, stage 7; TA-import-busy, TA-import-file). `core/away-import.ts`: `awayOffers` turns the whole busy days of the connected feed that the plan does not keep (`keptAway`) into offers, and `parseAwayIcs` reads a file's whole days (kind from `X-LC-AWAY`, else a category, else a day off; repeats and timed events left out). `offerChange` keeps one: a busy day as a busy whole day of «Личное», a day kind as an entry with its name and switches. The week's all-day row makes a whole busy day of the feed a button; Days off has "Import from a file" (`ImportAwayDialog`).
- **Time away on the Mac** (9 Dec, stage 8; MAC-days-away in `docs/specs/desktop-app.md`). The focus snapshot carries `away` (today and the six days after, from `awayDays`; absent when empty), with its schema, parser and the `snapshot-away` fixture; FocusKit decodes it as `AwayDay` and the Today strip names today's time away under the date.
- **Pause course** (9 Dec, stage 9; TA-pause-course, TA-pause-old, TA-pause-not-day, TA-pause-screen). A pause is the course's own: `PlanCalendar.pauses` (`{ from, to }` runs), set whole with `calendar.pause` (`slide: true` slides its open sessions past them) and kept in `PlanEdits.pauses`; `daysOffFor` reads them. Entries from before that name calendars read as those courses' pauses and leave `meta.days`; pausing one of them takes it out of the entry. `day.save` refuses `calendars`; Days off lost its course picker and Calendars gained "Pause course" in each course row. An opened plan's pauses stand until the edits replace them. Labels for some calendars only, from before, block nothing and are dropped from view.

## Rules that hold

- **A label never blocks a day.** A label is an entry of kind `note`, and `blocksStudy` leaves it out of `meta.holidays` (`changes.test.ts`, "a label on a day never keeps study off it").
- **Busy time away is never study, in any calendar** (`study.test.ts`: "busy time away is never study, in any calendar", "nothing in «Личное» is study, whatever kind it was given", "a busy repeat is a habit, not study, in a course calendar too"; `changes.test.ts`: "an event added to «Личное» is time away, not a session").
- **Sessions on a new day off are never moved silently.** The preview lists them, and the person picks what happens to them (design stage D). The Days off form asks.

## Open

The design's build order:

1. **The rest of A, then E and H:**
   - The year view and the plan map still read only the flat list, without names.
   - The dialog offers one calendar or all; the model holds several.
   - Catch-up moves whole days of every course at once, so it reads only the days for every calendar, not one course's pause.
   - A part of a day. It may not earn its place: a timed busy event already blocks hours (my doubt, 6 Dec; the owner has not ruled).
   - The plan's four holidays have no names: they are read as entries from `meta.holidays`, not declared in the content.
   - The streak skips blocked days.
   - Size L.
2. **C:** monthly repeats, and taking one repeat of a day entry out (today the whole entry is changed or removed).
3. **The rest of D:**
   - The form does not offer "Catch up" for a sick spell in the past.
   - The late warning reads the deadline only, not a planned finish.
   - A busy all-day event typed by hand in the event form does not ask; the three presets go to Days off, which does.
4. **F:** sync and export of days off and multi-day events. See [Sync and export](sync-export.md).

**Questions only the owner can answer** (time-off research, section 9):

- Is 31 Dec a day off of their own?
- Do they study on 8 Mar 2027?
- Should a public holiday lower the budget? Today it does (my call, 6 Dec): it costs the week of 4 Jan 2.5 h.
- What should happen by default to sessions on a new day off?

## Trajectory

- **One system calendar of time away** (9 Dec direction and answers): the research's stages 1–9 (§6.1), with the two layers of §6.2. Stages 1–3 serve the runner-up too, so the store (A′ or B) can be chosen at stage 4.
- **D moves ahead of A when the owner's 24 Nov ask is the goal.** D works on the busy all-day events that exist today, and A's kinds can come after it.
- **Public holidays from a source, ticked by the person** (research, recommendation 5). This comes after A.

## Lessons

- **Google can show a vacation only as an ordinary all-day busy event.** Its out-of-office type is only for the primary calendar and cannot be all-day through the API (google-compatibility research, section 4).
