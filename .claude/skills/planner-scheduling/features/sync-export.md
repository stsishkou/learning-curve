# Sync and export

Reviewed: 2026-12-03 at 41343d0. Source of truth:

- `docs/google-compatibility-research.md` (defects D1–D7, absences and tasks);
- `docs/calendar-sync-research.md` and `docs/calendar-integration-research.md`;
- the code in `packages/plan-domain/src/ics/` and `packages/plan-domain/src/sync/`, with the adapters in `packages/plan-data/src/google/` and `packages/plan-data/src/outlook/`.

## Intent

- **23 Nov:** "Looks like need to add Outlooks also. Review google calendar, make single point for calendar integrations".
- **23 Nov:** "What if I modified events and would like to update google calendar again from ics file, does all event will be replaced or just added?"
- **1 Dec:** "Review regarding google compatibility, looks like some events more similar to the tasks".

## Now

- **The feed and the Google push write these correctly:**
  - timed, overnight and all-day events over one or several days;
  - weekly repeats with an end and skipped days;
  - busy or free.
- **D1–D3 are fixed** (360e6dc): an all-day repeat's skipped days and last day are written as dates.
- **The feed and a synced calendar open a session's title with its calendar's short name** (`titleOutside`), and a title read back loses it (`titleInside`), so what Google and Outlook hold did not change when titles became topics (625c918). See [Event shapes](../concepts/event-shapes.md).

## Rules that hold

- **Every plan item stays a calendar event.** No mirror in Google Tasks; `VTODO` reaches no calendar the owner uses.
- **The personal calendar is read for busy time and never written to.**
- **A vacation or sick day goes to Google as an ordinary all-day busy event.**

## Open

1. **D5: a session turned into an all-day event in Google comes back as a patch whose end is a bare date,** and the sync accepts it. The session could become 24 h long and count toward the week. This can corrupt data, so fix it first. Size S.
2. **D4: an all-day event resized in Google is ignored on the way back.** Size S.
3. **D6: one day of an all-day series moved in Google is ignored.** Size S.
4. **D7: restoring a deleted day of an all-day series writes a timed event.** Size S.
5. **A moved repeat is exported as a separate event plus a skipped day,** instead of an override of that one repeat. Size M.
6. **Days off are not synced or exported** (time-off stage F).
7. **Nothing has been tried against a live Google calendar.** Section 6 of the research lists six requests to send to a throwaway calendar.

## Trajectory

- **Next:** D5, then D4, D6 and D7.
- **Then:** overrides for single repeats, and stage F.

## Lessons

None yet.
