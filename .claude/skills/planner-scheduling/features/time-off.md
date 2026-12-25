# Time off

Reviewed: 2026-12-24 at 4033d032. Source of truth:

- `docs/superpowers/specs/2026-11-29-time-off-design.md`. Its section "Review of 1 December" says what is built; its stages are A to H.
- `docs/superpowers/specs/2026-12-14-v2-time-away-design.md`: the 14 Dec rulings on time away, and the calls made building them, accepted by the owner on 15 Dec.
- The research behind it: `docs/time-off-research.md`, `docs/time-off-categories-research.md` and, for the system calendar of time away, `docs/time-away-calendar-research.md`.
- The code: `packages/plan-domain/src/core/days.ts` (the entries) and `blocked-days.ts` (what they block).

## Intent

- **24 Nov:** "need to set up days for possible other occupation and lock them for scheduling automatically (list and ask to accept days manually in such case)".
- **25 Nov:** "don't forget to add or let me know how to add day off / holiday / busy hours, ets and your thouhgts regarding how to manage them".
- **28 Nov:**
  - "days that must taken into account by rescheduling/re-balance processes, such as day of, holidays, vacations, ill, some of them could be just a labels … as corporation calendars has".
  - Rulings: approach 3 for time off; "regarding full day - count as busy time option".
- **1 Dec:** "from to also for range of busy time / vacation / ill / day off / etc".
- **6 Dec:** asked what a slide past a deadline should do, the owner said "re-balance is fine": the form warned and offered "Re-balance <course> from that day…", which stored the days and opened Reschedule. The 14 Dec ruling 8 replaced it.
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
- **14 Dec, the v2 rulings** ("I would like to have a separate branch v2 with all mentioned features as recommended"), as the v2 index words them:
  1. "Time away goes to Google, Outlook and the feed as busy; a label goes as free. The planner's switches ("Counts as a day off", "Study may happen here") never change what another calendar sees."
  2. "«Личное» keeps going to the connected calendars; a connection that should not get it unticks it."
  3. "Time-away categories stay Russian and are never renamed."
  4. "31 Dec is a named label «Канун Нового года», not a day off: a working day in Belarus, one hour shorter."
  5. "8 Mar 2027 is a holiday («Международный женский день»): an official day off, a Monday."
  6. "A holiday lowers the week's budget, as today."
  7. "A busy whole day blocks study and keeps the budget, as today."
  8. "Sessions on a new day off: the planner asks, with "Re-balance from that day" first, beside sliding and leaving them (RB-ask-on-day-off)."
  9. "No "part of a day" kind of time off: a timed busy event already blocks those hours."
- **15 Dec, the calls of v2:** told "I recommend applying that to all of them", the calendar list's ruling "All decisions should follow best recommended option.", the owner answered "go ahead". So every call of the time-away design stands as recommended, among them that a day set apart earlier is not asked about again (TA-ask-new-days).
- **22 Dec, after opening 25 Dec for study on the live plan (four saves of one entry):** "Modifications of `Day off`
  looks not obvious, when I need to add or remove, or change availability for the mentioned day - is not clear, not
  user friendly, `edit` icon do some job, but which actually it is not clear"; "When user change availability how to
  start a new re-balance for being clear?"; "I've changed availability of some days, but it doesn't provide an
  ability to start re-balance procedure to occupy new free slots/days". My calls, not their words: the dialog is a
  list or a form, never both (TA-days-off-list-form); an opened day is said and offered, never filled unasked
  (TA-opened-offer).

## Now

- **Stage B is built:** all-day, multi-day and overnight events. An all-day event with "Count as busy time" on blocks study on its days.
- **The weekly part of stage C is built:** repeats for events.
- **The list of days is in the domain** (stage A, 6 Dec): an entry has a kind (holiday, off, sick, vacation, note), one day or a range, a name, and optionally the calendars it holds for. `day.save` and `day.remove` store it in `PlanEdits.days`; the plan's own holidays read as entries (`dayEntries`) and can be taken away. `meta.holidays` stays the flat list for every calendar, and `blockedDays(plan, calendar)` adds that calendar's own pause. The rule check, re-balance, free slot, a continued sitting, the reviews and one course's forecast read the pause. The forecast share stretches the work, not the days: a day off with nothing booked before the budget's date, or a pause that keeps its sessions, moves no date; a break whose sessions moved past it moves it by its length, once; a day off while the shortfall is paid puts it off (SC-forecast-worked-hours, third review of 15 Dec).
- **The Days off dialog** (stage H, 6 Dec) lists the entries by date, folds the past ones away (TA-days-off-order, 15 Dec), and adds, changes or removes one at a time, each as a history step: `DaysOffDialog` in `features/plan-settings`, opened from the ⋮ menu and the command palette. Under its title a row names the kind once and says what the entry does to study, «Можно учиться» or «Без учёбы», with Settings' kinds counted (TA-switch-row, 15 Dec). What it asks before saving is the next line.
- **A list or a form** (22 Dec; TA-days-off-list-form, TA-days-off-day): a row's press opens its entry alone under
  «Изменение: …», with Remove beside Save and «Все дни» back; «Отметить дни» in the footer opens the form of new
  days; a day's mark in the grid opens the entry that covers the day. Each switch says under it what it does
  (`AwaySwitchFields`, in the event form too). Not seen in a browser yet.
- **Days opened for study** (22 Dec; TA-opened-said, TA-opened-offer, TA-opened-ends): the form says which days a
  change opens before it is stored; after it the page (`useOpenedDays`, `openedOffer` in `features/reschedule`) and
  the head of the Days off list say which days opened and offer Reschedule from today, for the course whose next
  session is soonest, with nothing frozen. Measured on the live plan (25 Dec opened): from 25 Dec it moves nothing,
  from today 7 sessions, three of them onto 25 Dec. `planWithDay` now gives the plan with the entry whatever it
  does to study: before, an entry that stopped keeping study off left the plan as it was.
- **Asking on save** (stage D, 6 Dec; re-balance first since 14 Dec, ruling 8; RB-ask-on-day-off, TA-ask-event, TA-ask-new-days, TA-ask-fresh): when a change newly keeps study off days with open sessions (`sessionsNewlyBlocked` in `core/slide.ts`), the form asks, in this order: "Re-balance from that day", chosen, each course in turn in the queue order (SC-queue-reads); "Slide them past these days", with its result (how many move, the last end before and after); "Leave them". The re-balance is worked out before anything is stored (`shared/ui/day-off`: `rebalanceAround` asks the host's re-balance for each course with a session there, in the queue order, from the first such day, at the course's pace now, and again towards its deadline when the pace leaves more late than now; `useDayOffAsk` asks after a 300 ms pause and keeps the newest answer). Its cost shows in the hint: sessions moved, each course's end before and after, sessions late, and "What moves" with each move's reason. No room or an error disables it and slide is chosen; a host that cannot re-balance (no `rebalance`) shows only slide and leave. The entry goes as one change, `day.save` with `slide: true`, or `moves` and the `splits` of a session the re-balance put in sittings (TA-ask-sittings), so one Undo takes back the days and what they moved; `events.slide` stays for sliding past days already set. The event form asks the same for a new busy whole day under "Count as busy time" and sends `event.add` with `slide` or `moves`. Chat and MCP have no `moves` of their own to price: the guide tells a model to offer re-balancing first and do it as `day.save`, then `rebalance_calendar` per course. `slideMoves` in `core/slide.ts`: in each calendar with a session on a blocked day, that session and the later ones refill the course's own slots in order, and the days past its end repeat its last week. Reviews, repeats, done sessions and other calendars stay.
- **Asking everywhere else** (14 Dec, after the review of the branch; TA-ask-without-form, TA-ask-kept-day, TA-ask-import, TA-ask-moves): a change made without a form that newly keeps study off days with open sessions waits in `DayOffAskDialog` (`shared/ui/day-off`) with the same ask: a busy whole day or a day set apart dragged, resized or re-dated (opened on the drop, after the click that ends the drag), a repeat moved, «Можно учиться» turned off, a kind's default in Settings, and «Ещё болею», which no longer slides by itself. The page gates them in `askFirst` (`askedChanges`); a new busy whole day from the event form and the Days off form ask in place and skip it. A day kept from the connected calendar over open sessions opens its form filled in (`drafting.open`, or Days off with `preset`); over none it is kept at once. Import asks once over the picked days. `event.patch`, `event.detach`, `event.following` and `plan.away` carry `slide`, or `moves` and `splits`, when they newly keep study off a day; `withFollow` puts the choice on one change, as moves on the last that can carry it among several. What rides on the change is held by TA-ask-moves and TA-ask-sittings (`refuseMoves`), and a stored re-balance by RB-stays-off-days. A repeating busy whole day in the event form asks about every day of it.
- **Days named in the grids** (stage H, 6 Dec): `DayMarks` writes, in the week header and the month cell, what each day is set apart for (a pause with its course, a label as a note); the month hatches a day off like the week. The mark opens the Days off dialog at that day, and a free day's header in the week offers the same on hover (`onDayOff`). Checked in stories only, not in the running app.
- **A week's budget shrinks with its days off** (stage E, 6 Dec): `weekBudget(plan, monday)` in `core/weekly-hours.ts` takes a fifth off for each Monday-to-Friday day off for every course, down to the half hour (RB-budget). The update preview, re-balance and its report, free slot, New course, the forecast, the outlook, the week's progress, the budget panel and line, the plan map, the Progress table and `pnpm run plan` read it; the budget panel says when the number is lowered. The Progress chart still draws one budget line. On the live plan the weeks of 21 Dec and 4 Jan hold 9.5 h, and the week of 4 Jan, with 10 h planned, is now half an hour over.
- **One place for time away** (6 Dec, the owner's go-ahead on my recommendation): in a new event's form the Vacation, Day off and Sick leave presets open the Days off dialog with the kind and the days filled in (`preset` on `DaysOffDialog`), instead of naming an all-day event that only warns.
- **"Still sick?"** (6 Dec): the day after a sick leave ended, when that day is not set apart already, the planner page asks whether it goes on (`endedSickLeave`, `SickBar` among the notices). "Still sick: add today" makes the same entry last through today and, over open sessions, asks first what happens to them (since 14 Dec), as one change; "I'm back" is kept in the browser for that day. It asks on that one day only. In the two weeks after a sick leave Plan also shows one calm card (`returnOffer`, `ReturnCard`): the next two weeks at 50 % and 75 % unless the person changes them, shown in the change preview first and never stored unseen (CAP-return-offer, CAP-return-hard in `docs/specs/capacity.md`).
- **Days that come back** (stage C for days, 6 Dec): an entry may carry `repeat: { weeks, until }`, as every second Friday off: its days again every 1 to 8 weeks, the last time starting on or before `until`, within a year. `entryDays` gives every day it covers, so the blocked days, the marks in the grids, the sessions under it and the slide read a repeat with no code of their own. The Days off form has Repeats and Repeat until.
- **Every placer skips blocked days.** See [Placers](placement/README.md).
- **The streak counts weeks, and days off lower the bar** (15 Dec, W10): each weekday off takes a fifth off the week's
  budget and so off its bar, and a week with no budget neither adds to the run nor ends it (REW-week-bar,
  REW-week-empty).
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
- **Time away goes out busy, a label free** (14 Dec, ruling 1; TA-export-busy): `entryEvent` sets busy or free by the kind alone, so an entry where study may happen still goes out busy and a label switched to keep study off still goes free; the planner's blocking reads the switches as before. An entry whose `free` changes is written once more to a connected calendar (the written hash covers it): on the owner's data only 31 Dec, now a label.
- **The content's days** (14 Dec, rulings 4 and 5; TA-entry-names): `schedule.ts` declares 31 Dec as a label «Канун Нового года» (`labels`, kind `note`, id `holiday-2026-12-31` kept) and 8 Mar 2027 as the holiday «Международный женский день». The owner's next `pnpm run plan` frees 31 Dec (week of 28 Dec back to 9.5 h of budget), lowers the week of 8 Mar to 9.5 h, and moves the three pypy sessions of 8–9 Mar to 9–10 Mar; the plan ends a day later, 10 Mar.
- **Time away out to calendar apps** (9 Dec, stage 6; TA-export-category to TA-export-readback). `awayMarkOf` (`core/away.ts`) gives an event of time away its category (`AWAY_CATEGORIES`: the kind's Russian title, «Занято» for a busy whole day) and its switches. A file gets `CATEGORIES` and `X-LC-AWAY`, `X-LC-DAY-OFF`, `X-LC-STUDY`; Google gets `lcAway`, `lcDayOff`, `lcStudy` in private extended properties; Outlook gets `categories` and one extended property (`AWAY_PROPERTY`), `showAs` busy or free only. `readRemote` proposes a switch only when it differs from what was written. The mark is part of `writtenHash`, so time away already in a connected calendar is written once more.
- **Time away in from calendar apps** (9 Dec, stage 7; TA-import-busy, TA-import-file). `core/away-import.ts`: `awayOffers` turns the whole busy days of the connected feed that the plan does not keep (`keptAway`) into offers, and `parseAwayIcs` reads a file's whole days (kind from `X-LC-AWAY`, else a category, else a day off; repeats and timed events left out). `offerChange` keeps one: a busy day as a busy whole day of «Личное», a day kind as an entry with its name and switches. The week's all-day row makes a whole busy day of the feed a button; Days off has "Import from a file" (`ImportAwayDialog`).
- **Time away on the Mac** (9 Dec, stage 8; MAC-days-away in `docs/specs/desktop-app.md`). The focus snapshot carries `away` (today and the six days after, from `awayDays`; absent when empty), with its schema, parser and the `snapshot-away` fixture; FocusKit decodes it as `AwayDay` and the Today strip names today's time away under the date.
- **Pause course** (9 Dec, stage 9; TA-pause-course, TA-pause-old, TA-pause-not-day, TA-pause-screen). A pause is the course's own: `PlanCalendar.pauses` (`{ from, to }` runs), set whole with `calendar.pause` (`slide: true` slides its open sessions past them) and kept in `PlanEdits.pauses`; `daysOffFor` reads them. Entries from before that name calendars read as those courses' pauses and leave `meta.days`; pausing one of them takes it out of the entry. `day.save` refuses `calendars`; Days off lost its course picker and Calendars gained "Pause course" in each course row. An opened plan's pauses stand until the edits replace them. Labels for some calendars only, from before, block nothing and are dropped from view.

## Rules that hold

- **A label never blocks a day:** TA-switch-defaults. A label is an entry of kind `note`, and `blocksStudy` leaves it out of `meta.holidays` (`changes.test.ts`, "a label on a day never keeps study off it").
- **Busy time away is never study, in any calendar** (`study.test.ts`: "busy time away is never study, in any calendar", "nothing in «Личное» is study, whatever kind it was given", "a busy repeat is a habit, not study, in a course calendar too"; `changes.test.ts`: "an event added to «Личное» is time away, not a session").
- **Sessions on a new day off are never moved silently:** RB-ask-on-day-off, TA-ask-event, TA-ask-without-form, TA-ask-kept-day, TA-ask-import, TA-ask-sittings and, for a re-balance stored without the ask, RB-stays-off-days.

## Open

The design's build order:

1. **The rest of A, then E and H:**
   - The year view and the plan map still read only the flat list, without names.
   - The dialog offers one calendar or all; the model holds several.
   - Catch-up moves whole days of every course at once, so it reads only the days for every calendar, not one course's pause.
   - Size L.
2. **C:** monthly repeats, and taking one repeat of a day entry out (today the whole entry is changed or removed).
3. **The rest of D:**
   - The form does not offer "Catch up" for a sick spell in the past.
   - The late warning reads the deadline only, not a planned finish.
   - A chat or MCP client re-balances after the days are stored, in two steps of the history; only the planner sends `moves` and `splits` with the days.
   - A group of picked events moved together (`events.move`) never asks: its own `moves` field is the group's.
4. **What an opened day does not cover** (22 Dec): a course's pause ended or shortened, study hours widened, a
   higher budget or day limit in Settings offer nothing; the offer names one course, the rest are ticked by hand;
   it is kept in the page, so a reload forgets it. Size M.
5. **F:** sync and export of days off and multi-day events. See [Sync and export](sync-export.md).

## Trajectory

- **One system calendar of time away** (9 Dec direction and answers): the research's stages 1–9 (§6.1), with the two layers of §6.2. Stages 1–3 serve the runner-up too, so the store (A′ or B) can be chosen at stage 4.
- **D moves ahead of A when the owner's 24 Nov ask is the goal.** D works on the busy all-day events that exist today, and A's kinds can come after it.
- **Public holidays from a source, ticked by the person** (research, recommendation 5). This comes after A.

## Lessons

- **A helper that returns the plan unchanged "when nothing blocks" hides the opposite change.** `planWithDay` gave
  back the same plan for an entry that no longer kept study off, so the days it opened could not be read from it
  (22 Dec).

- **A follow-up that rides on a change must carry every field of the answer it stores.** The ask kept a re-balance's `moves` and dropped its `splits`, so a split session stayed on the new day off (final review, 15 Dec). A new field of `RebalanceResult` goes into the follow fields, the schema, the guide and `followOf` together.
- **Google can show a vacation only as an ordinary all-day busy event.** Its out-of-office type is only for the primary calendar and cannot be all-day through the API (google-compatibility research, section 4).
