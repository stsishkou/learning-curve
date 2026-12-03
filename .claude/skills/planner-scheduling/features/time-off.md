# Time off

Reviewed: 2026-12-03 at 100d2ee. Source of truth:

- `docs/superpowers/specs/2026-11-29-time-off-design.md`. Its section "Review of 1 December" says what is built; its stages are A to H.
- The research behind it: `docs/time-off-research.md` and `docs/time-off-categories-research.md`.
- The code: `packages/plan-domain/src/core/blocked-days.ts`.

## Intent

- **24 Nov:** "need to set up days for possible other occupation and lock them for scheduling automatically (list and ask to accept days manually in such case)".
- **25 Nov:** "don't forget to add or let me know how to add day off / holiday / busy hours, ets and your thouhgts regarding how to manage them".
- **28 Nov:**
  - "days that must taken into account by rescheduling/re-balance processes, such as day of, holidays, vacations, ill, some of them could be just a labels … as corporation calendars has".
  - Rulings: approach 3 for time off; "regarding full day - count as busy time option".
- **1 Dec:** "from to also for range of busy time / vacation / ill / day off / etc".

## Now

- **Stage B is built:** all-day, multi-day and overnight events. An all-day event with "Count as busy time" on blocks study on its days.
- **The weekly part of stage C is built:** repeats for events.
- **Every placer skips blocked days.** See [Placers](placement/README.md).

## Rules that hold

- **A label never blocks a day.** In the design, labels get their own change and their own map, which never feeds `meta.holidays`.
- **Sessions on a new day off are never moved silently.** The preview lists them, and the person picks what happens to them (design stage D). Until stage D is built, only a warning is shown.

## Open

The design's build order:

1. **A, E and H:**
   - A list of days, each with a kind: holiday, day off or sick, set by `days.off`. Labels are set by `days.note`. The four days in the config migrate to the list.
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
