# Time off

Reviewed: 2026-12-06 at 66a7ae9. Source of truth:

- `docs/superpowers/specs/2026-11-29-time-off-design.md`. Its section "Review of 1 December" says what is built; its stages are A to H.
- The research behind it: `docs/time-off-research.md` and `docs/time-off-categories-research.md`.
- The code: `packages/plan-domain/src/core/days.ts` (the entries) and `blocked-days.ts` (what they block).

## Intent

- **24 Nov:** "need to set up days for possible other occupation and lock them for scheduling automatically (list and ask to accept days manually in such case)".
- **25 Nov:** "don't forget to add or let me know how to add day off / holiday / busy hours, ets and your thouhgts regarding how to manage them".
- **28 Nov:**
  - "days that must taken into account by rescheduling/re-balance processes, such as day of, holidays, vacations, ill, some of them could be just a labels … as corporation calendars has".
  - Rulings: approach 3 for time off; "regarding full day - count as busy time option".
- **1 Dec:** "from to also for range of busy time / vacation / ill / day off / etc".
- **5 Dec:** "adding specific days, such as ill/vacation/busy days etc, should not related to the specific cource calendar … what about add some specific to calendar `rest` day (specific slot for the full day, or part of day, that could related to all calendars and to specific calendar". On 6 Dec the owner said to go on with the recommendations made for it, so these are calls, not their words: the days live in their own list beside the calendars; an entry for one calendar pauses that calendar alone; saving one asks what to do with the sessions under it, with "slide" preselected; a part of a day is drawn as shading and blocks no day.

## Now

- **Stage B is built:** all-day, multi-day and overnight events. An all-day event with "Count as busy time" on blocks study on its days.
- **The weekly part of stage C is built:** repeats for events.
- **The list of days is in the domain** (stage A, 6 Dec): an entry has a kind (holiday, off, sick, vacation, note), one day or a range, a name, and optionally the calendars it holds for. `day.save` and `day.remove` store it in `PlanEdits.days`; the plan's own holidays read as entries (`dayEntries`) and can be taken away. `meta.holidays` stays the flat list for every calendar, and `blockedDays(plan, calendar)` adds that calendar's own pause.
- **The Days off dialog** (stage H, 6 Dec) lists the entries, folds the past ones away, and adds, changes or removes one at a time, each as a history step: `DaysOffDialog` in `features/plan-settings`, opened from the ⋮ menu and the command palette. Before saving it says how many open sessions sit on the chosen days (`sessionsUnder`); it moves none.
- **Every placer skips blocked days.** See [Placers](placement/README.md).

## Rules that hold

- **A label never blocks a day.** A label is an entry of kind `note`, and `blocksStudy` leaves it out of `meta.holidays` (`changes.test.ts`, "a label on a day never keeps study off it").
- **Sessions on a new day off are never moved silently.** The preview lists them, and the person picks what happens to them (design stage D). Until stage D is built, only a warning is shown.

## Open

The design's build order:

1. **The rest of A, then E and H:**
   - The menu on day headers, and a day's name and kind shown in the grids: the dialog is the only way in.
   - The dialog offers one calendar or all; the model holds several.
   - Only the rule check and re-balance read a calendar's own pause. Free slot, New course, catch-up, the forecast and the reviews still read the days for every calendar.
   - `day.save` and `day.remove` are not in the update protocol, so a chat or the MCP server cannot send them.
   - A part of a day, a repeating entry, and "Still sick?" for a spell that grows.
   - The plan's four holidays have no names: they are read as entries from `meta.holidays`, not declared in the content.
   - The budget shrinks pro rata with the days off.
   - The streak skips blocked days.
   - A Days off dialog, and a menu on day headers.
   - Size L.
2. **C:** repeating days off, and monthly repeats.
3. **D:** ask on save, with a new `events.slide` change. When an entry lands on open sessions, the person picks one of three choices, each shown with its result:
   - slide them past those days;
   - re-balance a course from that day;
   - leave them.
   This is what the owner asked for on 24 Nov. Size M.
4. **F:** sync and export of days off and multi-day events. See [Sync and export](sync-export.md).

**Questions only the owner can answer** (time-off research, section 9):

- Is 31 Dec a day off of their own?
- Do they study on 8 Mar 2027?
- Should the pro-rata budget divide by the five weekdays, or by the days the plan studies?
- Should an all-day busy block in their own calendar lower the budget by itself?
- What should happen by default to sessions on a new day off?

## Trajectory

- **D moves ahead of A when the owner's 24 Nov ask is the goal.** D works on the busy all-day events that exist today, and A's kinds can come after it.
- **Public holidays from a source, ticked by the person** (research, recommendation 5). This comes after A.

## Lessons

- **Google can show a vacation only as an ordinary all-day busy event.** Its out-of-office type is only for the primary calendar and cannot be all-day through the API (google-compatibility research, section 4).
