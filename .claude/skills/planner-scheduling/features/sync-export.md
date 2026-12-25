# Sync and export

Reviewed: 2026-12-23 at a7a85a0c. Source of truth:

- `docs/google-compatibility-research.md` (defects D1–D7, absences and tasks);
- `docs/calendar-sync-research.md` and `docs/calendar-integration-research.md`;
- `docs/specs/share.md` (SHR) for addresses given to others, `docs/specs/calendar-sync.md` and `docs/specs/calendar-sync-from.md` for the connections' rules;
- the code in `packages/plan-domain/src/ics/` and `packages/plan-domain/src/sync/`, with the adapters in `packages/plan-data/src/google/` and `packages/plan-data/src/outlook/`.

## Intent

- **23 Nov:** "Looks like need to add Outlooks also. Review google calendar, make single point for calendar integrations".
- **23 Nov:** "What if I modified events and would like to update google calendar again from ics file, does all event will be replaced or just added?"
- **1 Dec:** "Review regarding google compatibility, looks like some events more similar to the tasks".
- **14 Dec, the v2 rulings on time away** (quoted in [Time off](time-off.md)): time away goes to Google, Outlook and the feed as busy and a label as free, and the planner's switches never change what another calendar sees (1); «Личное» keeps going to the connected calendars, and a connection that should not get it unticks it (2); the time-away categories stay Russian and are never renamed (3).
- **23 Dec:** "Research ability to show `Личное` because it more like system `calendar` or more like a state, that could be shared or exported"; to the note's recommendations: "All mentioned, follow most recommended until finished".
- **15 Dec, the calls of v2:** told "I recommend applying that to all of them", the calendar list's ruling "All decisions should follow best recommended option.", and named among others the call that an unanswered invitation blocks study until it is declined, the owner answered "go ahead". So the connections-from design's calls stand as recommended (SYNC-from-free).

## Now

- **The feed and the Google push write these correctly:**
  - timed, overnight and all-day events over one or several days;
  - weekly repeats with an end and skipped days;
  - busy or free. Time away is busy and a label free, by its kind alone; its switches go in private properties and never change it (TA-export-busy, 14 Dec).
- **D1–D3 are fixed** (360e6dc): an all-day repeat's skipped days and last day are written as dates.
- **D5 is fixed** (6 Dec): an event that changed between timed and whole-day in the app is never taken. `readRemote` answers `reset` and the plan's version is written back (`calendar-sync.test.ts`, `google.test.ts`); one repeat changed that way is ignored. `googleTime` sends the form it does not use as null, so the patch clears it.
- **D4, D6 and D7 are fixed** (25 Dec): a whole-day event resized in the app takes the new length (a deadline keeps none), one day of a whole-day series moved or stretched there leaves the series as an event of its own, and a repeat put back goes as bare dates (`repeatSlot`; SYNC-whole-day-length, SYNC-whole-day-repeat).
- **From the app is built** (15 Dec): a connection shows the account's own calendars beside the plan, read-only, read on the server every 10 minutes into `account-calendars.json`; Google needs a second sign-in for it. Rules: `docs/specs/calendar-sync-from.md`. What blocks and what does not: SYNC-from-blocks, over each placer's own search (PL-busy-reads, 15 Dec), SYNC-from-free and SYNC-from-no-budget. After review (15 Dec): SYNC-from-private, SYNC-from-disconnect, SYNC-from-read-only and SYNC-from-keep-name.
- **The feed and a synced calendar open a session's title with its calendar's short name** (`titleOutside`), and a title read back loses it (`titleInside`), so what Google and Outlook hold did not change when titles became topics (625c918). See [Event shapes](../concepts/event-shapes.md).
- **The calendar can be given to somebody else** (23 Dec): `/api/shared/<secret>.ics` says what its owner chose, busy only by default, with a preview (SHR). Built in `packages/plan-domain/src/ics/share.ts`; opened from ⚙ and from «Вне учёбы» in the calendars list.

## Rules that hold

- **Every plan item stays a calendar event.** No mirror in Google Tasks; `VTODO` reaches no calendar the owner uses.
- **The personal calendar is read for busy time and never written to.**
- **An account calendar shown under From is read, never written to,** and an agent never gets its titles (SYNC-from-never-plan, SYNC-from-no-titles).
- **A vacation or sick day goes to Google as an ordinary all-day busy event** (TA-export-busy).

## Open

1. **One repeat of a timed series made longer or shorter in the app, its start kept, is ignored:** `readRemote` compares only its start. Source: 25 Dec. Size S.
2. **A moved repeat is exported as a separate event plus a skipped day,** instead of an override of that one repeat. Size M.
3. **Stage F's privacy is not built.** Days off go out as all-day events of «Личное» (TA-entry-event, TA-export-busy), and a connection that should not get them unticks «Личное» (14 Dec, ruling 2). Stage F also asked that a sick leave go out with a neutral title and private, and that holidays not go out by default: today a sick leave goes out under its name, or its kind's title, with its category (TA-entry-event, TA-export-category), and the content's holidays go out with the other days set apart.
4. **An event's own reminder goes into the `.ics` alarm but not into the Google or Outlook push.** See [Creating events](event-creation.md), Open item 4. Source: 6 Dec. Size M.
5. **Nothing has been tried against a live Google calendar.** Section 6 of the research lists six requests to send to a throwaway calendar. The reset of D5 leans on one of them: that a patch with `date: null` clears the whole-day form, which only the fake Google confirms so far. Reading under From is likewise checked only against `FakeGoogle` and `FakeOutlook`: the calendar list's `accessRole` and `owner`, and Google's `insufficientPermissions` answer, are as the fakes say until a real account is signed in. Source: 15 Dec. Size S.
6. **One repeat of a timed series made a whole day in the app is ignored:** the app shows it, the plan does not, and nothing tells the person. Source: 6 Dec. Size S.

## Trajectory

- **Next:** a try against a live Google calendar (Open 5), then overrides for single repeats and stage F.

## Lessons

- **A fake that replaces a field hides what a patch leaves behind.** `FakeGoogle` overwrote `start` whole, so writing hours back over a whole-day event looked right; Google merges the fields of an object. The fake now merges and clears nulls as Google does (6 Dec).
