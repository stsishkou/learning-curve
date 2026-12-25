# Repeats

Reviewed: 2026-12-24 at 667ed288. Source of truth:

- `packages/plan-domain/src/core/recurrence.ts` and `packages/plan-domain/src/core/occurrence-changes.ts`;
- `modules/planner/src/features/edit-event/model/scoped-save.ts`;
- `docs/specs/event-selection.md` (SEL) for a repeat in a group move, and `docs/specs/calendar-sync.md` (SYNC) for a series sent to an app;
- `docs/superpowers/specs/2026-11-29-time-off-design.md`, stage C.

## Intent

- **28 Nov:**
  - "Extend with ability to set up recurrent event (from to when) ask each time with all options list and explanation of affected result".
  - "mounthly, weekly from–to is enough for repeats". This is a ruling: no daily or yearly repeats are needed yet.
- **1 Dec:** "Research recurrent events (repeat events), it might be improved to follow great google/outlook approaches".

## Now

- **Routines** (24 Dec, B9): a repeat of kind `routine` in «Личное» with a `counts` switch, made from `⋮` → New routine, marked done per occurrence and listed with a count on the Week tab; the rules are `docs/specs/routines.md` (RTN). They did not need monthly repeats, which stay open below.
- **The rule:** weekly on chosen days, every N weeks, ending on a day, after N times, or never. The dialog describes the rule in words.
- **Which repeats a change is for.** Dragging, saving or deleting a repeat asks: this one, this one and the following, or all. A new rule is offered only for the following ones or all.
  - Skipping one repeat is Delete → "This one".
- **A moved repeat stays tied to its series.** Its dialog names the series and the day it came from, and it goes to the trash with the series.
- **An all-day repeat writes its skipped days and its last day as dates** (360e6dc).
- **A repeat in a group move** (9 Dec) moves only that day's occurrence, without the question (SEL-repeat-alone); several occurrences moved by one shift are one change (`occurrence-changes.ts`, 81c9bb7d), and a Mac shift is one step too (MAC-mark-shift-step).
- **Moved to an earlier day with "this and the following"** (25 Dec), a series has each day once: the new series skips the days before the repeat that the old one still has, and takes the day it lands on from the old one, as it does in every later week. A counted series keeps all its repeats (`withoutRepeatsOf` in `recurrence.ts`; `changes.test.ts`).
- **An event starts to repeat, and a repeat becomes one event** (25 Dec), in the Repeat field of the form. An event may repeat when `canRepeat` says so: no session, deadline, done event or repeat already moved out of its series.
  - "Does not repeat" asks no question: the repeat that is open stays as one event, the later ones go with the open repeats moved from them, and the earlier ones stay as they were (`event.following` with `rrule: null`; on the first repeat, `event.patch`).
  - The one event left is never a session: a series in a course calendar leaves busy time away, and the Type field can make it a session.

## Rules that hold

- **The scope prompt stays open after a drag** (2d6b4cc).

## Open

From the 489f4c9b report, most valuable first:

1. **Monthly repeats.** This is the one the owner asked for. Size M.
2. **No "put back into the series" for a moved repeat.** Size S.
3. **Export and sync send a moved repeat as a separate event plus a skipped day,** instead of an override of that one repeat (a `RECURRENCE-ID`). See [Sync and export](sync-export.md).
4. **The guide in `apps/docs` tells only how a drag of one repeat becomes `event.detach`** (part 2), not the rule, its words, or the question of this one, the following or all.

## Trajectory

- **Next:** monthly repeats.
- **Then:** repeating days off, when the list of days (time-off stage A) exists.

## Lessons

None yet.
