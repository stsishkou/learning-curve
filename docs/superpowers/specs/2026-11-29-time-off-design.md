# Time off and whole-day events

Status: approach picked by the owner (3), 2026-11-29, with repeats and "count as busy time" decided; this design
awaits approval.

Research behind it: `docs/time-off-research.md` (25 Nov: #1 days off as plan data, #2 slide, #3 busy time, #4
capacity, #5 holiday import) and `docs/time-off-categories-research.md` (categories, what each one changes, sync
mapping). Line references there are from those dates; check them before relying on them.

## Review of 1 December: what changed and what is built

The owner asked again for repeats set up in the form, a wider form with aligned controls, a whole-day option and
from–to ranges for busy time, vacation, sick leave and days off. The design below was read against the code as it
stands, and these calls were made:

- **Repeats moved forward.** The form had no way to create a repeat at all, so the weekly repeat with an optional
  last day (C) is built with the form (stage 1), not after the list of days. A series edits its days and its last day
  in the same place. Monthly repeats stay in stage 3.
- **One window for an absence, for now.** With All day on, the form offers Vacation, Day off, Sick leave and Busy as
  one-press names, and "Count as busy time" keeps study off the range. This covers a range of days before the list
  of days (A) exists; what it does not do is A's part: kinds, the pro-rata budget, the streak, the open-ended sick
  spell.
- **The rule's end** is written as `UNTIL=YYYYMMDDT205959Z`, the last second of the day in Minsk as a UTC instant,
  which calendars expect beside a timed start.
- **An all-day event added in the form is `personal`**, busy or free: days away are never a session of a course.
- **The time field (G) is not built**: the form keeps the browser's time inputs. It is the next thing to do in this
  form.
- **Asking on save (D) is not built**: a busy all-day event over open sessions warns of each overlap and moves
  nothing.

Built: B (model, the rule that blocks study, the form, the grids) and the weekly part of C for events. Not built:
A, D, E, F, G, H, and monthly repeats.

## Why

In the owner's words: "a days that must taken into account by rescheduling/re-balance processes, such as day of,
holidays, vacations, ill, some of them could be just a labels", researched "as corporation calendars has"; "Extend
with ability to set up recurrent event (from to when)"; "ask each time with all options list and explanation of
affected result". And on events: "NOt clear how to add specific events for the all day, for partial day, for some
period. Time selectors are weird"; "00.00 - 00.00 even caused `The end must be after the start.` but how to occupy
full day? … full days activities, from to, recurrent".

Today a day without study exists only as `meta.holidays`, set in the content (`packages/plan-content/src/schedule.ts`,
four days); nothing in the app can add one. An event is one day long at most, cannot cross midnight, and an all-day
event shows on its first day only.

## Goals

1. Mark whole days without study, as a list the person keeps: **holiday**, **day off** (a vacation is a day off named
   "Отпуск"), **sick** (recorded on the day or after it; the end may be unknown and is extended), and **label**, which
   blocks nothing.
2. Events that last **all day, several days, or across midnight**. An all-day event either **counts as busy time** —
   no study on its days, the week's budget stays as it is — or is a free marker.
3. **Repeats**, weekly or monthly, from a start to an optional end, for events and for days off and labels.
4. **Ask every time** an entry lands on open sessions: the options, each with what it does to the plan.
5. Time entry that is quick with a keyboard and a pointer.

## Non-goals

- Half days: part of a day is a busy event with its hours.
- Repeats every N weeks, on the nth weekday, or yearly.
- Importing public holidays from a source (25 Nov #5); the person enters them, and the four in the content become
  entries.
- Balances, a yearly count of vacation days, approvals.

## Anti-goals

- A label that blocks study, by any path.
- Sessions moved without the person choosing it.
- The plan claiming the person's availability to others: days off go out as free markers, never as out of office.
- One day lowering the budget twice (a day off and a busy all-day event on it).

## Approaches

1. **Days only:** widen `meta.holidays` into named, typed days. Cannot hold hours; a whole-day activity would still
   have no way in.
2. **Events only:** every absence is an all-day busy event. No pro-rata budget, no open-ended sick spell, labels and
   absences muddled, and exported as busy time.
3. **A list of whole days, plus events for anything with hours (picked).** The days feed the readers `meta.holidays`
   already has; events get all-day, multi-day and overnight; an all-day busy event blocks its days without the
   budget effect a day off has.

## Design

### A. The list of days

- **Entry:** `{ id, kind: 'holiday' | 'off' | 'sick' | 'note', from, to?, name?, repeat? }`, days as `YYYY-MM-DD`
  in Europe/Minsk. `to` is inclusive; without it the entry is one day. Every entry has a stable `id`; content entries
  get readable ones (`holiday-2027-01-01`).
- **Sick, with an end that grows:** the stored entry always has a `to`, so nothing changes without an edit. Recorded
  on the day, `to` is today; when the plan opens on a later day with a sick spell that ended yesterday, it asks
  "Still sick?" — Still sick (a `day.save` that extends `to` to today) / I'm back (nothing to store). Recorded after
  the fact, the person gives the range. (Builder's call on where the question sits; it must not be a modal on load.)
- **Repeat** (`off` and `note` only): as in C. Holidays and sick spells do not repeat.
- **Stored** in `PlanEdits.days`: `id` → entry, or `null` (written only by `plan-data/src/fs`, like every edit). The
  content declares its own entries with the same shape. The edits win by `id`, as event patches do by uid: saving a
  content entry overrides it, removing one stores `null` (a tombstone), and a new entry gets a fresh `id`. A repeating
  entry is edited as a whole; there are no per-occurrence exceptions for days.
- **Derived:** `meta.holidays` stays the flat, sorted list of blocked days (holiday, off, sick), so every reader of it
  works unchanged. `meta.days` carries the entries, expanded, for display and the guide. Labels never enter
  `meta.holidays`.
- **Changes:** `day.save` (adds an entry, or replaces the one with its `id`) and `day.remove` (by `id`). Both may be
  sent by a chat or a tool ("I am away 11–15 January"), so both join `UPDATE_CHANGE_TYPES`; the guide tells the model
  to ask the person what to do with the sessions (D) before sending anything else.
- **Migration:** the four content holidays become content entries: 25 Dec and 7 Jan holidays named "Рождество",
  1 Jan a holiday named "Новый год", 31 Dec a day off named "Канун Нового года". `schedule.ts` reads the blocked days
  from the entries; `pnpm run plan` regenerates `plan.json`.

### B. Events: all day, several days, across midnight

- **The form:** an **All day** switch.
  - Off: From [date] [time] → To [date] [time]. The end date starts equal to the start date and follows it when the
    start moves; an end before the start is the only error. 22:00 → 01:00 the next day is valid.
  - On: From [date] → To [date], both inclusive. "00:00–00:00" can no longer be typed.
  - An all-day event shows **Count as busy time** (on by default), the existing free/busy choice in the words the
    owner used. Busy: no study on those days. Off: a marker only.
- **Model:** an all-day event keeps `start` at `T00:00` of its first day and gets `end` at `T00:00` of the day after
  its last (exclusive, as iCalendar does). Existing all-day events (milestones and deadlines, `end == start`) are
  normalised on read to that form, so every reader handles one form; the `.ics` writer, the drag code and the display
  follow it. The edits reader keeps added all-day events (it drops them today).
- **The rule:** an event blocks study on a day when it is `allDay`, `availability: 'busy'` and covers that day. Today
  every all-day event in the plan and the edits is free (3 generated, 2 added, checked 29 Nov), so nothing in the
  current schedule changes when the rule lands.
- **Effect of a busy all-day event:** its days are skipped by every scheduling reader (next free slot, re-balance
  room and pace count, catch-up targets, new course placement and reviews) and a session on them warns. It does
  **not** lower the budget and does not keep the streak. A timed event keeps today's rules.
- **Display:** an all-day event spans its days in the week grid's all-day lane and in the month view; an overnight
  event is drawn on both days.

### C. Repeats

- **Choices:** Does not repeat · Weekly on [weekday chips, default the start's weekday] · Monthly on day N (N = the
  start's date; a month without that date is skipped, so the 31st repeats seven times a year). **Ends:** Never · On
  [date].
- **Rules:** `FREQ=WEEKLY;BYDAY=…` and `FREQ=MONTHLY;BYMONTHDAY=N`, each with an optional `UNTIL`. `recurrence.ts`
  widens from the plain weekly rule; the schema, the guide and `parseChange` change together.
- A day-list entry repeats the same way; its occurrences are expanded into `meta.holidays` / `meta.days` for the
  plan's whole range.
- Any event may repeat: timed, overnight, all-day, and multi-day as long as one occurrence is shorter than the
  period (no overlapping occurrences).
- One occurrence of a repeating event still moves alone (`event.detach`, as today). Moving a monthly series to
  another date rewrites `BYMONTHDAY`, as moving a weekly one rewrites `BYDAY`. The parser stays a superset of what
  it accepts today (`INTERVAL` and `COUNT` from imports keep reading); the form offers only the choices above.

### D. Asking when entries land on sessions

When a save would block days that hold open sessions — a holiday, day off or sick entry, or a busy all-day event —
the dialog shows, before Save, how many open sessions sit there and these choices, each with its result computed by
the preview (plan end before and after, sessions moved, warnings, the week's budget):

- **Slide them past those days**, with every later session of the same calendars — a new change, `events.slide`
  (25 Nov #2, §1.3): the open sessions on blocked days and every later session of their calendars refill, in order,
  the days that hold sessions, skipping blocked days, keeping each day's hours; the end grows in the rhythm of the
  last week. Fixed events, reviews and other calendars do not move. Default for entries set ahead.
- **Catch up** — the existing push of missed sessions. Default for a sick spell in the past.
- **Re-balance a course from that day…** — opens Reschedule with the range preset.
- **Leave them** — each shows a warning.

No choice is remembered: the question comes every time. A label never asks.

The dialog sends the entry and the chosen change as one update, as the AI chat does, so they are previewed and
undone together. A chat or a tool does the same by itself: the guide tells the model to send `day.save`, read the
`holiday` warnings that `preview_update` returns for the sessions on those days, ask the person, and send the entry
with the chosen change (`events.slide`, a re-balance, or nothing) in one update.

### E. Budget, streak, forecast

- `weekBudget(plan, monday)` = weekly budget × weekdays of that week not blocked by holiday, off or sick ÷ 5,
  rounded down to the half hour, read wherever the budget is read — the readers are listed in 25 Nov #4 (preview,
  re-balance room, free slot, forecast, catch-up outlook, guide, `pnpm run plan`, the budget panel, the dashboard).
  A blocked Saturday or Sunday changes nothing. Busy all-day events and labels do not lower it.
- The streak skips days blocked by the day list. The forecast pours work only into study days.

### F. Sync and export

- Day-list entries go out as **free all-day markers** in the plan's own calendars (Google `transparent`, Outlook
  `showAs: free`, the feed `TRANSP:TRANSPARENT`), multi-day as one event per run. Sick goes out with a neutral title
  and private. Holidays are not exported by default (the person's own holiday calendar shows them).
- Events go out with their own availability, as today: a busy all-day event is busy there too.
- The `.ics` writer gives a multi-day all-day event its real `DTEND`; repeats go out as their `RRULE`. Google and
  Outlook get repeats the way the sync sends weekly repeats today; a repeating day-list entry goes out the same way
  as an event with that rule.

### G. The time field

A new time field in `@lc/ui`, used for every time in the event form: typing works (`21` is 21:00, `930` is 9:30,
`9:30`, `0930`); with the list closed ↑/↓ step 15 minutes, with it open they move in the list, as a combobox does;
the list opens at the current value in 15-minute steps, and the end's list shows each choice's duration ("10:30 ·
1 h"); it is a labelled combobox for screen readers and a 44 px target on a phone.

### H. Where the person reaches it

- A **Days off** dialog (⋮ menu and command palette, where History and Trash already are): the list of entries, add,
  edit, remove, in the shared dialog frame.
- A new day header menu in the week and month grids (neither has one today): "Day off…", "Sick…", "Label…",
  prefilled with that day.
- A blocked day shows its name and kind in the header and a tint in the month cell; a label shows its name only.

## Building it

A project; five plans, in this order, each shippable alone:

1. Events: All day, multi-day, overnight, Count as busy time, and the time field (B, G).
2. The list of days, the Days off dialog, migration, budget and streak (A, E, H).
3. Repeats for events and days (C).
4. Asking on save, with `events.slide` (D).
5. Sync and export of days and multi-day events (F).

## Tests that prove it

- Domain: blocked days from entries (one day, range, open sick through today, weekly and monthly repeats, a 31st
  skipping short months, labels never blocked); `day.save` / `day.remove` round trips and history lines; the budget
  of a week with two days off is 7 h, with a busy all-day event 12 h; the streak survives a sick day; an overnight
  and a multi-day event are valid and occupy both days; the drift test passes.
- Stories: All day switch and both forms; 22:00 → 01:00 saves; the time field by typing, arrows and the list; the
  Days off dialog; the question on save with each choice's numbers; phone targets ≥ 44 px.

## Calls made without the owner

- A sick spell always has a stored end; "Still sick?" extends it a day at a time.
- Edits override content entries by `id`; repeating day entries have no per-occurrence exceptions.
- Existing all-day events are normalised on read to an exclusive end.
- Any event may repeat, multi-day ones too when shorter than the period.
- The entry and the chosen change are one update, so one undo.
- Names and kinds of the four migrated days (31 Dec as a day off).
- Holidays are not exported by default; a busy all-day event is exported as busy.
- Labels and timed events never ask on save.
- 15-minute steps in the time field.

## Left to the builder

The exact place of the "Still sick?" question, the visual treatment of blocked days, message wording in ru, en and
es, and where each reader takes the busy all-day days from (one helper beside `meta.holidays` is expected).
