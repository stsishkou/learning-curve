# Google compatibility research: the new event shapes, absences and tasks

Fetched 2026-12-01, 13:04–13:10 UTC (16:04–16:10 Europe/Minsk), at commit `6cf0cd7` on `develop`. Only first-party
pages were used: RFC 5545 and RFC 7986 (rfc-editor.org), the Google Calendar API and Google Tasks API references,
guides and release notes (developers.google.com), Google help-centre pages (support.google.com), one Google Workspace
Updates post, Microsoft's Open Specifications (learn.microsoft.com) and one Apple support page. The pages were
downloaded with `curl` and quoted from their text; no Google account, connector or calendar was used, the owner's
data files were not read, and no personal detail went into a request. Nothing in the repository was written except
this note.

The code was read at this commit, and the functions named below were also **run** on made-up events from a scratch
script outside the repository (`googleBody`, `outlookBody`, `buildICS`, `remoteOfGoogle`, `readRemote`, `triage`).
Where a row says "probe", the output quoted is what that run printed.

This note builds on [calendar-sync-research.md][sync] (2026-11-23), [calendar-integration-research.md][integ]
(2026-11-22), [time-off-research.md][timeoff] (2026-11-25) and [time-off-categories-research.md][cats] (2026-11-28).
Facts established there are linked, not repeated: what each target can carry ([sync §3][sync-3]), tasks as a carrier
of progress ([sync §4.1][sync-4.1]), how each structural edit maps per provider ([sync §5.3][sync-5.3]), one-way
versus two-way and the done state ([integ §6][integ-6]), tasks as an idea ([integ §7.6][integ-7]), Google's event
types and transparency ([timeoff §5][timeoff-5], [cats §3][cats-3], [cats §4.6][cats-4.6]).

Legend: **(d)** = documented on the linked first-party page, read here; **(f)** = de facto: it works in practice or
third parties rely on it, but no first-party page describing it was found; **(k)** = my general knowledge, not
re-verified here; **inferred** = my reasoning from documented facts. Treat every (f) and (k) as a lead to test, not a
fact. Section 7 lists them all. Code claims cite `path:line`.

## 1. Short answer

- **Most of the new shapes are written correctly.** Timed, overnight, all-day over one or many days, the legacy
  deadline, a weekly repeat of a timed event with or without an end and with skipped days, and busy/free all match
  what Google documents, in the API push and in the `.ics` file (section 2).
- **One shape is written wrong: an all-day event that repeats.** With a skipped day the Google push sends
  `EXDATE;TZID=Europe/Minsk:20261214T00`, which is not a date and not a date-time (`sync/google-sync.ts:103-106`),
  and the feed sends a date-time `EXDATE` beside a `DATE` start (`ics/ics.ts:114`). Google: "EXDATE and RDATE can
  have a time zone, and must be dates (not date-times) for all-day events" (d, [concepts][g-concepts]). With an end,
  both writers send `UNTIL=…T205959Z` on a `DATE` series, where RFC 5545 says UNTIL "MUST have the same value type as
  the "DTSTART" property" (d, [§3.3.10][rfc5545-recur]). Three small fixes at the writers; the stored rule can stay
  as it is (section 3, D1–D3).
- **`UNTIL=…T205959Z` is right for a timed series.** With a start that has a time zone, UNTIL "MUST be specified as a
  date with UTC time" (d, [§3.3.10][rfc5545-recur]), and Google's own example pairs a zoned start with
  `UNTIL=20110701T170000Z` (d, [recurring][g-recurring]). The suspicion is refuted.
- **Reading back was not widened with the shapes.** An all-day event made longer or shorter in Google is noted as
  seen and its new length is dropped; a session turned into an all-day event in Google yields a patch whose end is
  `2026-12-03`, a bare date, and `triage` takes it; one moved day of an all-day series is ignored (section 3, D4–D7).
- **A vacation or sick leave can only be an ordinary all-day event in Google.** Out of office is a status event:
  "only available on primary calendars", "Secondary calendars can't have status events", and "Out of office events
  cannot be all-day events" in the API (d, [status][g-status]). The app's scope makes "secondary Google calendars"
  only (d, [auth][g-auth]). `transparency: opaque` on the all-day event is what makes it block time (section 4).
- **Tasks: the earlier conclusion holds.** Only two things in the plan are task-shaped: the deadline (`milestone`)
  and, loosely, a checkpoint that has to be passed (a lab, a quiz, an exam). Sessions are time slots. The Tasks API
  still records only a date in `due`, says of it "It doesn't represent the deadline of the task", cannot read or
  write a task's time, has no recurrence field, no documented client-chosen id, no sync token, and needs a second
  scope that covers "all your tasks" (d, [task][t-task], [list][t-list], [auth][t-auth]). Google Calendar now shows
  tasks with a start time, a length and a deadline in its UI (d, [help][s-tasks]), but neither API exposes them.
  Keep every plan item a calendar event; do not add a Tasks mirror (section 5).
- **Google does not read `VTODO`.** Its import help describes only `VEVENT` blocks (d, [import][s-import]) and its
  CalDAV "Doesn't support VTODO or VJOURNAL data" (d, [CalDAV][g-caldav]); Outlook "ignores them on import" (d,
  [MS-STANOICAL][ms-vtodo]). A `VTODO` in the feed would reach nobody the owner uses.
- **What Google does with the malformed lines is not documented.** Whether it rejects, accepts or misreads a
  mismatched `EXDATE` or `UNTIL` needs six requests against a throwaway calendar (section 6).

## 2. Compatibility table

"Writes now" quotes the probe's output for these events on the plan clock (Europe/Minsk): a session 10:00–11:00; an
overnight event Fri 22:00 → Sat 02:00; an all-day event 21–25 Dec (`start` 21 Dec 00:00, `end` 26 Dec 00:00); a
deadline on 30 Dec with `end == start`; weekly repeats with `UNTIL` and one skipped day.

The code path is the same for every row: `writtenOf` (`sync/calendar-sync.ts:35-48`) gives an all-day event a bare
`YYYY-MM-DD` start and, through `allDaySpan` (`core/occurrences.ts:15-18`), the day after its last as the end;
`googleTime` (`sync/google-sync.ts:88-89`) turns a 10-character string into `{ date }` and anything else into
`{ dateTime, timeZone }`; `googleBody` (`sync/google-sync.ts:92-110`) adds `recurrence` and `transparency`. The feed
is `buildICS` (`ics/ics.ts:103-131`).

| Shape | Google API: writes now | Google documents | Verdict | `.ics`: writes now | RFC 5545 / Google import | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Timed | `start: {dateTime: "2026-12-09T10:00:00", timeZone: "Europe/Minsk"}`, same for `end` | A time with no offset plus `timeZone` is one of the documented forms (d, [concepts][g-concepts]) | ok | `DTSTART;TZID=Europe/Minsk:20261209T100000`, `DTEND;TZID=…`, with a `VTIMEZONE` | Form 3, local time with a zone reference (d, [§3.3.5][rfc5545-dt]) | ok |
| Overnight | `start.dateTime: "2026-12-04T22:00:00"`, `end.dateTime: "2026-12-05T02:00:00"` | `end` is "The (exclusive) end time of the event"; nothing limits an event to one day (d, [events][g-events]) | ok | `DTSTART;TZID=…:20261204T220000`, `DTEND;TZID=…:20261205T020000` | `DTEND` "MUST be later in time" than `DTSTART`, no more (d, [§3.8.2.2][rfc5545-dtend]) | ok |
| All-day, one day | `start: {date: "2026-12-07"}`, `end: {date: "2026-12-08"}` | "All-day events use the start.date and end.date fields"; Google's one-day example has `end.date` one day after `start.date` (d, [concepts][g-concepts]) | ok | `DTSTART;VALUE=DATE:20261207`, `DTEND;VALUE=DATE:20261208` | `DTEND` is "the non-inclusive end of the event" and "MUST be specified as a DATE value also" (d, [§3.6.1][rfc5545-event]) | ok |
| All-day, many days | `start: {date: "2026-12-21"}`, `end: {date: "2026-12-26"}` | "An all-day event spans an entire day or consecutive series of days"; `end` is exclusive (d, [concepts][g-concepts], [events][g-events]) | ok: the app's exclusive end is Google's | `DTSTART;VALUE=DATE:20261221`, `DTEND;VALUE=DATE:20261226` | "can span more than one date (i.e., "DTEND" property value is set to a calendar date after the "DTSTART" property value)" (d, [§3.6.1][rfc5545-event]) | ok |
| Legacy deadline (`end == start`) | `start: {date: "2026-12-30"}`, `end: {date: "2026-12-31"}`: `allDaySpan` widens it to one day before it is written | as the one-day row. Whether Google would take `start.date == end.date` is not documented, and the app never sends it | ok | `DTSTART;VALUE=DATE:20261230`, `DTEND;VALUE=DATE:20261231` (`ics.test.ts:28` holds this) | as the one-day row | ok |
| Weekly repeat, timed | `recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=FR"]`, zoned `start`/`end` of the first repeat | "For recurring events, you must always specify a single time zone"; `start`/`end` "define the first occurrence" (d, [concepts][g-concepts]) | ok | `RRULE:FREQ=WEEKLY;BYDAY=FR` after a zoned `DTSTART` | `DTSTART` "SHOULD match the pattern of the recurrence rule" (d, [§3.8.5.1][rfc5545-exdate]); `core/changes.ts:198` refuses a first repeat off the rule's days | ok |
| Repeat with `UNTIL`, timed | `"RRULE:FREQ=WEEKLY;BYDAY=FR;UNTIL=20261225T205959Z"` | Google's example: zoned start with `RRULE:FREQ=WEEKLY;UNTIL=20110701T170000Z` (d, [recurring][g-recurring]); UNTIL is "inclusive" (d, [concepts][g-concepts]) | ok | the same `RRULE` line | zoned `DTSTART` ⇒ UNTIL "MUST be specified as a date with UTC time" (d, [§3.3.10][rfc5545-recur]) | ok |
| Repeat with skipped days, timed (also overnight) | `"EXDATE;TZID=Europe/Minsk:20261211T220000"`: the day plus the start's time | "EXDATE and RDATE can have a time zone"; it "must point to a valid instance generated by the recurrence rule" (d, [concepts][g-concepts]) | ok | `EXDATE;TZID=Europe/Minsk:20261211T220000` | the start values named by `EXDATE` are excluded; a zone parameter is allowed (d, [§3.8.5.1][rfc5545-exdate]) | ok |
| All-day repeat | `start: {date}`, `end: {date}`, `"RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228T205959Z"`, `"EXDATE;TZID=Europe/Minsk:20261214T00"` | all-day example: `"EXDATE;VALUE=DATE:20150610"`, `"RRULE:FREQ=DAILY;UNTIL=20150628;INTERVAL=3"`; EXDATE "must be dates (not date-times) for all-day events" (d, [concepts][g-concepts]) | **defect** (D1, D3); what Google answers is unverified | `DTSTART;VALUE=DATE:20261207`, `RRULE:…;UNTIL=20261228T205959Z`, `EXDATE;TZID=Europe/Minsk:20261214T000000` | UNTIL "MUST have the same value type as the "DTSTART" property"; `EXDATE`'s value type "can be set to DATE" (d, [§3.3.10][rfc5545-recur], [§3.8.5.1][rfc5545-exdate]) | **defect** (D2, D3); what Google's importer does is unverified |
| Busy / free | `transparency: "opaque"`, or `"transparent"` for a free event and for a done session (`google-sync.ts:99`) | `opaque`: "The event does block time on the calendar"; `transparent`: it "does not block time" (d, [events][g-events]) | ok | `TRANSP:OPAQUE` / `TRANSP:TRANSPARENT` (`ics.ts:121`) | `TRANSP` "defines whether or not an event is transparent to busy time searches" ([timeoff §5][timeoff-5]); how Google's importer maps it is not documented | ok to the RFC; import unverified |

Three things in the table deserve a sentence.

- **The legacy deadline never reaches Google as `end == start`.** `writtenOf` asks `allDaySpan` for the end
  (`calendar-sync.ts:42`), which is at least one day after the start (`occurrences.ts:17`). On the way back,
  `readRemote` re-applies the stored length (`calendar-sync.ts:229`), so a deadline moved in Google comes back as
  `start == end` on the new day (probe: `{"start":"2026-12-31T00:00","end":"2026-12-31T00:00"}`). The round trip is
  whole.
- **Overnight repeats hold.** A repeat is named by the day it starts on everywhere: the rule's `BYDAY`, the skipped
  days (`core/occurrences.ts:41`), the `EXDATE` (start day plus start time), and `originalStartTime` read back
  (`google-sync.ts:126`; probe: a Friday 22:00 repeat moved a day gives `event.detach` with `day` = that Friday).
- **`timeZone` beside a date is not sent.** Google says "the timezone field has no significance for all-day events"
  (d, [concepts][g-concepts]) and also that a recurring event's `timeZone` "is required" (d, [events][g-events]). Its
  own all-day recurring example sends none (d, [concepts][g-concepts]), and so does the app. Consistent with the
  example; not tested here.

## 3. Defects, ranked

D1, D2 and D3 were fixed right after this research (`wholeDayRule` in `core/recurrence.ts`, used by both writers);
their text below describes the code as it was. D5 is fixed too (6 Dec): a change of shape is answered with
`reset`, and `googleTime` clears the form it does not use. D4, D6 and D7 are fixed since 25 Dec (`readRemote`
and `repeatSlot` in `sync/calendar-sync.ts`).

Each was confirmed in the code and by the probe. "Documented form" is quoted from the primary source. No code was
changed.

### D1. All-day repeat with a skipped day: malformed `EXDATE` in the Google push (high)

- **Where:** `packages/plan-domain/src/sync/google-sync.ts:103` and `:106`. `at` is
  `written.start.slice(11, 16)`, and an all-day `written.start` is ten characters long, so `at` is empty.
- **Wrong output (probe):** `"EXDATE;TZID=Europe/Minsk:20261214T00"`.
- **Documented form:** `"EXDATE;VALUE=DATE:20150610"` in Google's all-day example; "EXDATE and RDATE can have a time
  zone, and must be dates (not date-times) for all-day events" (d, [concepts][g-concepts]). RFC 5545 allows
  `exdtval = date-time / date` and says the value type "can be set to DATE" (d, [§3.8.5.1][rfc5545-exdate]).
- **Effect:** not documented; one of two (inferred). If Google answers 400, `GoogleCalendarApi.send` throws for any
  status it was not told to accept (`packages/plan-data/src/google/api.ts:82`), so that event's write fails every
  round. If Google drops the line, the skipped day shows in Google. Test 1 in section 6 tells which.
- **Smallest fix:** in `googleBody`, write `EXDATE;VALUE=DATE:${day.replaceAll('-', '')}` when `written.allDay`, and
  the present line otherwise. Add the all-day case to `google-sync.test.ts:30-34`, which today covers only a timed
  repeat.

### D2. All-day repeat with a skipped day: date-time `EXDATE` beside a `DATE` start in the feed (high)

- **Where:** `packages/plan-domain/src/ics/ics.ts:114`. The line always carries `TZID` and a time; an all-day
  event's stored start is `T00:00`, so the time is midnight.
- **Wrong output (probe):** `DTSTART;VALUE=DATE:20261207` with `EXDATE;TZID=Europe/Minsk:20261214T000000`.
- **Documented form:** the recurrence set is made "by gathering all of the start DATE-TIME values generated by any of
  the specified "RRULE" and "RDATE" properties, and then excluding any start DATE-TIME values specified by "EXDATE"
  properties" (d, [§3.8.5.1][rfc5545-exdate]). The series' starts are dates, so the excluded value should be the
  date: `EXDATE;VALUE=DATE:20261214` (inferred from that sentence and the `VALUE=DATE` allowance; the RFC has no
  sentence that says "same type as DTSTART" for `EXDATE`).
- **Effect:** a client that compares exactly keeps the skipped day; one that compares by day drops it (inferred).
  What Google's importer and Apple Calendar do was not tested.
- **Smallest fix:** in `buildICS`, `e.allDay ? 'EXDATE;VALUE=DATE:' + day without dashes : the present line`. Add an
  all-day repeat to `ics.test.ts`.

### D3. `UNTIL` as a UTC date-time on an all-day series, in both writers (medium)

- **Where:** the rule is built once, `packages/plan-domain/src/core/recurrence.ts:27`
  (`UNTIL=${until}T205959Z`), allowed in that form only by `PLAIN_WEEKLY_RULE` (`recurrence.ts:15-16`), and written
  unchanged by `google-sync.ts:105` and `ics.ts:113`. The comment at `recurrence.ts:12-13` says it is "the form
  calendars expect beside a timed start"; nothing switches form for an all-day start.
- **Wrong output (probe):** `start: {"date":"2026-12-07"}` with `RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228T205959Z`;
  in the feed, `DTSTART;VALUE=DATE:20261207` with the same rule.
- **Documented form:** "The value of the UNTIL rule part MUST have the same value type as the "DTSTART" property"
  (d, [§3.3.10][rfc5545-recur]), so `UNTIL=20261228`. Google's all-day example is `RRULE:FREQ=DAILY;UNTIL=20150628`
  and it describes UNTIL as "The date or date-time until which the event should be repeated (inclusive)" (d,
  [concepts][g-concepts]). Google documents no behaviour for a mismatch.
- **Effect:** probably none on the days shown (inferred): 20:59:59 UTC on the last day is after that day's all-day
  start in any reading, so the last repeat is kept either way. The risks are a 400 from a stricter validator, and
  Google normalising the rule so that what is read back differs from what was written. The sync does not compare
  rules on the way back (`calendar-sync.ts:234` compares start and end only), so a normalised rule would do no harm
  there.
- **Smallest fix:** leave the stored rule and the protocol alone (`PLAIN_WEEKLY_RULE`, the schema, the guide and
  `parseChange` describe one form and must change together). At the two writers, when the event is all-day, replace
  the `UNTIL` part with `UNTIL=` + the day `untilOf` gives (`recurrence.ts:40-46`), without dashes. `untilOf` already
  reads both forms, so an imported rule with a date-only UNTIL keeps working.
- **Outlook is not affected:** `outlookRecurrence` sends a date (`sync/outlook-sync.ts:94-99`). It takes the first
  eight characters of the UTC value, which is the Minsk day only because the app always writes `205959Z`; a rule
  read from a file with another UTC time could be a day off. `untilOf` would be the exact reading. Not a defect
  today.

### D4. An all-day event resized in Google is noted as seen, and the new length is lost (medium)

- **Where:** `packages/plan-domain/src/sync/calendar-sync.ts:227-231`. For an all-day event the proposed end is
  `start + (event.end − event.start)` (`:229`): the plan's own length, whatever Google's end says. That was right
  while an all-day event was always one day.
- **Probe:** written 21–25 Dec; read back `start.date: 2026-12-21`, `end.date: 2026-12-29`. Result:
  `{"kind":"seen"}`. No proposal, no reset; Google keeps eight days, the plan five, and the next push sends nothing
  because the plan's written form did not change.
- **Documented form:** Google's `end.date` is exclusive (d, [events][g-events]), which is the app's own model, so the
  read-back end can be used as it is.
- **Smallest fix:** for an all-day event take `to = wallStart(end)`, except when the plan's event is a legacy
  deadline (`event.end === event.start`) and Google's span is one day, where the stored form is kept.

### D5. A session turned into an all-day event in Google becomes a patch with a bare date as its end (medium)

- **Where:** `calendar-sync.ts:228-229`. `from` goes through `wallStart`; for an event that is not all-day in the
  plan, `to` is `end` as read, which for an all-day event in Google is `YYYY-MM-DD`.
- **Probe:** `{"type":"event.patch","patch":{"start":"2026-12-02T00:00","end":"2026-12-03"}}`, and `triage` put it
  in `take`, not `hold`. `LOCAL_TIME` (`core/edits.ts:117`) does not match that end; `parseLocal` reads it as
  midnight (`core/dates.ts:12-20`), so the session would run 24 hours and count toward the week's budget. Whether a
  later step refuses the patch before it is stored was not traced.
- **Smallest fix:** when the shapes differ (`start.length !== event.start.length` once the plan's side is written the
  same way), answer `reset`, as a series moved as a whole already does (`calendar-sync.ts:234-235`): the plan cannot
  take a change of shape, because `allDay` is not a field a patch may set (`core/edits.ts:8-30`).
- **The mirror case:** an all-day event given hours in Google yields `start: "2027-03-01T10:00"` on an event that
  stays `allDay` (probe), also taken. `allDaySpan` floors it to the day, so nothing shows wrong in the planner, but
  the stored start is no longer midnight and Google keeps the timed event. The same `reset` covers it.

### D6. One day of an all-day series moved in Google is ignored (low)

- **Where:** `calendar-sync.ts:210`: `event.allDay` returns `NONE` before any comparison.
- **Probe:** an instance with `originalStartTime.date: 2026-12-21` and `start.date: 2026-12-22` gives
  `{"kind":"none"}`. A cancelled day works: `originalStartTime.date` is read (`google-sync.ts:114`, `:126`) and the
  day is proposed as skipped. Google guarantees `originalStartTime` on cancelled exceptions (d, [events][g-events]).
- **Effect:** Google shows the moved day, the plan does not, and nothing tells the person.
- **Smallest fix:** compare `start` with `day` for an all-day series and propose `event.detach` with midnight times,
  or answer `reset` if detaching an all-day repeat is not wanted yet.

### D7. Putting back a deleted day of an all-day series writes a timed instance (low)

- **Where:** `packages/plan-service/src/services/calendar-sync/proposals.ts:28-30` builds the slot as
  `${day}T${event.start.slice(11, 16)}`, sixteen characters, and `packages/plan-data/src/google/index.ts:40-46`
  passes it to `googleTime`, which therefore sends `dateTime` for an instance of a `date` series.
- **Documented form:** "The start and end of the event must both be timed or both be all-day" (d,
  [concepts][g-concepts]); whether one instance of an all-day series may be timed is not stated. A `PATCH` that adds
  `start.dateTime` to an instance that has `start.date` would leave both set unless `date` is cleared (k).
- **Smallest fix:** build the slot as two bare dates when `event.allDay` (the day, and the day plus the span).

### Checked and found right

- **`UNTIL` on a timed series**, **multi-day `end.date`**, **the legacy deadline**, **overnight repeats and their
  `EXDATE` time**: see the table and the three notes under it.
- **A repeat cannot gain or lose its rule by a patch** (`core/changes.ts:537-539`, `:577`), and `allDay` is not
  patchable, so a `PATCH` never has to clear `recurrence` or turn `dateTime` into `date` on an existing event.
- **Outlook:** `isAllDay` with midnight start and end for one day or several is what Graph asks for
  ([cats §4.7][cats-4.6]); skipped days are cancelled one by one after the series is written
  (`sync/outlook-sync.ts:111`). No defect was obvious; it was not the focus.

## 4. Absences and event types

The earlier notes already established the limits ([timeoff §5][timeoff-5], [cats §3][cats-3]); they were re-read
today and still stand. What is new is the scope and the all-day questions.

- **Which calendars may hold out of office.** Focus time, out of office and working location "are only available on
  primary calendars, and to some Google Calendar users", and "Secondary calendars can't have status events" (d,
  [status][g-status]). The help page opens with "If you have a work or school account" (d, [help][s-ooo]). So: the
  primary calendar only, and in practice a Workspace account; the API pages do not list the editions.
- **Whether the app's scope can ever write one.** No. `calendar.app.created` means "Make secondary Google calendars,
  and see, create, change, and delete events on them" (d, [auth][g-auth]). The app can reach only calendars it made,
  those are secondary, and secondary calendars cannot hold status events (inferred from the two documented facts).
  Writing an out-of-office event would need a scope over the primary calendar (`calendar.events.owned` or wider, d,
  [auth][g-auth]) and would put the plan's absences in the person's working calendar, which the design lists as an
  anti-goal (`docs/superpowers/specs/2026-11-29-time-off-design.md`, "Anti-goals").
- **All-day.** To create one through the API: "Set the event's start and end fields to be a timed event … Out of
  office events cannot be all-day events", with `transparency` `opaque` (d, [status][g-status]). Google's own UI
  does offer "All day" for out of office: "If you're only out of office for part of the day, deselect All day" (d,
  [help][s-ooo]). The two pages disagree on the surface; how the UI stores a whole-day out of office was not looked
  at (it may be a timed event from midnight to midnight).
- **`eventType` is fixed at creation:** "This cannot be modified after the event is created" (d, [events][g-events]).
  An event the app wrote as `default` could never be turned into out of office later.
- **So a vacation or sick leave in the app's calendars is an ordinary all-day `default` event.** What can differ is
  `transparency`, the title, `visibility` and a colour or label ([cats §3][cats-3]). Since 7 July 2026 an event can
  also carry a custom label through `eventLabelId`, with `eventLabelVersion=1` on the write (d,
  [release notes][g-relnotes], [events][g-events]): a visible, named category, which [cats §3][cats-3] found Google
  lacked. Whether labels work on an app-created secondary calendar under `calendar.app.created` was not checked.
- **What `opaque` does on an all-day event.** `opaque` is the "Default value. The event does block time on the
  calendar. This is equivalent to setting Show me as to Busy in the Calendar UI" (d, [events][g-events]); the field
  description makes no exception for all-day events. On a booking page, "No appointment times show up on days where
  you have an all-day event set to "Busy"" for a calendar "that is reviewed for conflicts" (d, [booking][s-avail]).
  The app always sends `transparency`, so an absence never depends on a default.
- **Whether a new all-day event defaults to "Free" in Google's UI:** no first-party page says so. The API default is
  `opaque` for every event (d, [events][g-events]); the UI is widely reported to preselect "Free" for all-day events
  (f, a Google Calendar Community thread, not a Google statement). It matters only for events a person makes in
  Google by hand: the app's own all-day events state their transparency.
- **Who sees the busy day.** The plan's calendars are secondary and unshared by default, so a busy all-day event
  there blocks nobody else's view of the person (k); it does count wherever the person chose that calendar to be
  checked, such as a booking page (d, [booking][s-avail]) or the plan's own busy reader ([cats §3][cats-3]).
  [cats §3][cats-3] recommended transparent markers for days off for that reason; the design then chose to send a
  busy all-day *event* as busy (design, F). Both are coherent: the list of days (A) is not built, and what exists
  today is the event.

Found on the way, outside the question: the release notes of 3 November 2026 add a `workingHours` property to the
Calendars resource, "Only available for primary calendars of Google Workspace users" (d,
[release notes][g-relnotes], [calendars][g-calendars]). [timeoff §5][timeoff-5] said working hours were not in the
API; that is no longer true, though the app's scope still cannot reach a primary calendar. The notes of 24 November
2026 also announce usage tiers, a 5,000-requests-a-day cap for the MCP server on the Standard Tier, and that "MCP is
required when AI agents or similar access tools obtain data from Google Workspace APIs" from 1 February 2027 (d,
[release notes][g-relnotes]). The sync is a background adapter, not an agent, but the owner should read that
announcement once; its terms were not studied here.

## 5. Tasks

### 5.1 Which plan items are task-shaped

A calendar event answers "when"; a task answers "is it done, and by when". Read that way:

| Item | Where it comes from | Has a time slot | Has a done state | Shape |
| --- | --- | --- | --- | --- |
| Session (`study`) | `packages/plan-content/src/content.ts`, placed by `schedule.ts:63-84`, `:100-118` | Yes: that is what the plan schedules, and what the budget counts (`core/occurrences.ts:67`) | Yes: `done`, `skipped`, `unfinished`, `actual` (`core/types.ts:40-58`), only on a session (`core/progress.ts:28`) | **Time slot with a tick.** The slot is the point: moving it is the planner's main act |
| Checkpoint (`lab`, `quiz`, `exam`) | six `lab` sessions in `content.ts:54-104`; no `quiz` or `exam` in the content today, though the kinds exist (`core/kinds.ts:4`) | Yes: a lab is a fixed two-hour block (`schedule.ts:71-77`) | Yes, and its "Done:" line names an outcome ("skill badge получен") | **Slot, with a task inside.** The outcome is pass/fail, but the attempt needs its hours |
| Session spread over sittings | `session.continue` (`core/changes.ts:823-845`), linked by `from` (`core/sitting-state.ts:13`) | Yes, several | The group is `planned`, `open` or `finished` (`sitting-state.ts:27`) | **A task with several time blocks.** The group is the unit of work, the sittings are slots |
| Module goal of a week | derived, never stored (`core/goals.ts:7-16`) | No | `done === sessions` | **Task-shaped, but derived.** It exists only as a count of its sessions |
| Deadline (`milestone`) | `schedule.ts:86-98`, `core/course-plan.ts:260-270`, `core/deadlines.ts:70-90`; all-day, free, `end == start`, never repeats (`core/changes.ts:186-191`) | No: a day, nothing more | No: `isSession` excludes all-day and free events (`progress.ts:28`), so it cannot be ticked | **A due date.** The nearest thing to a task's deadline, but with nothing to complete: the work is the sessions before it |
| Review (`review`) | planned in the viewer (`core/types.ts:20`) | Yes | Yes | Time slot |
| Buffer | `schedule.ts:119-134`, free | Yes | No | Time slot, free |
| Absence, personal event, repeat | the event form; `personal` (`core/changes.ts:499`) | Yes, or whole days | No (`progress.ts:28`: not personal, not all-day, not a repeat) | Calendar event, plainly |

So nothing in the plan is a pure task: a thing to finish by a day with no hours of its own. The deadline is a due
date without a completion; a session is a completion with a slot. The owner's sense that "some events look more like
tasks" fits the **deadline** (an all-day entry that marks "by this day") and the **checkpoints** (an outcome to
reach), and it fits the session **group** more than any single event.

### 5.2 The Google Tasks API today

Read on 1 December 2026; the Task resource page says "Last updated 2026-12-01 UTC".

- **Fields.** `title` (1024 characters), `notes` (8192), `status`, `due`, `completed`, `deleted`, `hidden`,
  `parent`, `position`, `links[]`, `webViewLink`, `assignmentInfo`, `etag`, `updated` (d, [task][t-task]). There is
  no start, no length, no recurrence field and no priority.
- **`due`.** "Scheduled date for the task … This represents the day that the task should be done, or that the task
  is visible on the calendar grid. It doesn't represent the deadline of the task. Only date information is recorded;
  the time portion of the timestamp is discarded when setting this field. It isn't possible to read or write the
  time that a task is scheduled for using the API" (d, [task][t-task]). The sentence about the deadline is new since
  [sync §4.1][sync-4.1] quoted this field.
- **`status`.** "This is either "needsAction" or "completed"" (d, [task][t-task]). Nothing between, so `unfinished`
  and `skipped` have no place.
- **Recurrence.** No field. Repeating tasks exist in the product, since the API has to name them: "Assigned and
  repeating tasks cannot be set as parent tasks (have subtasks), or be moved under a parent task" (d,
  [move][t-move]). The API cannot create one (inferred from the field list).
- **Subtasks.** `parent` is output only and set through `move` or the `parent` parameter of `insert`; "A user can
  have up to 2,000 subtasks per task" (d, [task][t-task], [insert][t-insert], [move][t-move]). A session group could
  be a task with its sittings as subtasks, in principle.
- **Links.** `links[]` is "Output only … read-only" (d, [task][t-task]). A course or module URL can go only into
  `notes`.
- **Limits and quota.** "up to 20,000 non-hidden tasks per list and up to 100,000 tasks in total", "up to 2000 lists"
  (d, [insert][t-insert], [tasklists.list][t-lists]). "The Tasks API has a courtesy limit of 50,000 queries per day"
  (d, [limits][t-limits]). Far above this plan's size.
- **Scopes.** Two: `auth/tasks` ("Create, edit, organize, and delete all your tasks") and `auth/tasks.readonly` (d,
  [auth][t-auth]). There is no app-created or per-list scope, so unlike `calendar.app.created` the consent covers
  every task the person has. Whether `auth/tasks` is classed sensitive is not stated on the pages read: sensitive
  scopes are "indicated in the Google Cloud Console" (d, [scopes][g-scopes]). A sensitive or restricted scope adds
  verification requirements, and restricted ones an annual security assessment (d, [verification][g-verif]). For a
  single-user app in testing mode this changes the consent screen, not the feasibility ([integ §4.5][integ]).
- **Ids.** `id` is described only as "Task identifier", and `insert` has no id parameter (d, [task][t-task],
  [insert][t-insert]). The Calendar reference says outright "you can specify their IDs" and gives the rules (d,
  [events][g-events]); the Tasks reference says nothing of the kind. So no documented idempotent upsert: the app
  would keep an id per uid, as it does for Outlook (`sync/outlook-sync.ts:1-4`).
- **Change detection.** `tasks.list` has `updatedMin`, `completedMin`/`Max`, `dueMin`/`Max`, `showCompleted`,
  `showDeleted`, `showHidden`, 20 a page by default and 100 at most; no sync token, no watch (d, [list][t-list]).
  And a trap: "showHidden must also be True to show tasks completed in first party clients, such as the web UI and
  Google's mobile apps" (d, [list][t-list]). A poll that forgets it never sees a tick made in Google's own apps.
- **Deletion.** `delete` removes a task; `deleted` is a flag that `showDeleted` lists; `clear` marks completed tasks
  `hidden`, after which they are "no longer … returned by default" (d, [delete][t-delete], [clear][t-clear],
  [task][t-task]). Three states to tell apart where the calendar has one.
- **Release notes.** Three entries in all: general availability (28 June 2018), tasks assigned from Docs and Chat
  (23 July 2024), and the Google Tasks MCP server (24 November 2026) (d, [release notes][t-relnotes]). No entry adds
  a time, a length, a deadline or recurrence to the API.

### 5.3 Tasks in the Google Calendar UI, and through the Calendar API

- **The UI has moved on; the APIs have not.** A task made in Calendar now has "Start date and time: Enter the start
  date and how much time you plan to spend on the task", a separate **Deadline** ("The deadline appears on the "All
  day" section of Calendar"), a task list, and advanced settings for colour, Free or Busy, do not disturb, automatic
  decline and visibility (d, [help][s-tasks]). Time blocking for tasks rolled out from 6 November 2025 to "all
  Google Workspace customers, Workspace Individual Subscribers, and users with personal Google accounts" (d,
  [Workspace Updates][wu-tasks]). "You can't add an end time for recurring tasks" (d, [help][s-tasks]).
- **Where they show.** "To appear on your calendar, tasks must have a date", under "My calendars" → "Tasks" (d,
  [help][s-tasks]). A task without a time sits in the all-day row (k); the help page says that only of the deadline.
- **The Calendar API does not see them.** `eventType` has six values: `birthday`, `default`, `focusTime`,
  `fromGmail`, `outOfOffice`, `workingLocation`, and the `eventTypes` filter of `events.list` lists the same six (d,
  [events][g-events], [events.list][g-evlist]). There is no task type, and the Calendar release notes through
  24 November 2026 add none (d, [release notes][g-relnotes]). That a task is not returned as an event of another
  type is inferred from that list, not tested.
- **The Tasks API does not see the time either:** "It isn't possible to read or write the time that a task is
  scheduled for using the API" (d, [task][t-task]). So a time-blocked task, the one Google feature that is shaped
  like a study session with a tick, cannot be created or read by any documented API today.

### 5.4 `VTODO`

- **Google Calendar:** the import help describes a file as events only: "Each event must be between BEGIN:VEVENT and
  END:VEVENT lines" (d, [import][s-import]); it does not mention `VTODO`. Google's CalDAV "Doesn't support VTODO or
  VJOURNAL data" (d, [CalDAV][g-caldav]). What the importer or a subscription does with a `VTODO` in a file (skip,
  or count as unread) is not documented and was not tested.
- **Outlook:** "Outlook does not export VTODO components and ignores them on import" (d, [MS-STANOICAL][ms-vtodo]).
- **Apple:** the Calendar guide for Mac describes importing "calendar events" from an `.ics` file and says nothing
  of reminders (d, [Apple][a-import]); Apple's page on upgraded reminders, cited in [sync §3][sync-3], could not be
  re-read today (section 7).

### 5.5 Recommendation

The earlier research ranked a Tasks mirror eighth, with only a unified API and two-way sync below it ([integ
§8][integ], after [integ §7.6][integ-7]: "Later, if at all"; [sync §10][sync], after [sync §4.1][sync-4.1]: "Keep
tasks out unless the person already lives in Google Tasks"). **That conclusion still holds,
and today's reading strengthens it**: Google itself now says `due` "doesn't represent the deadline of the task", and
the task features that would fit the plan (a start time, a length, a deadline) are in the UI only.

| Task-shaped thing | Keep as event | Mirror as task | Why |
| --- | --- | --- | --- |
| Deadline (`milestone`) | **Yes**, as today: free all-day event | No | A task's `due` is the day to do it, not the deadline, and a deadline has nothing to tick. An all-day free event is exactly "this day matters", visible in every calendar app and in the feed |
| Checkpoint (lab, quiz, exam) | **Yes**: it needs its two hours | No | The attempt is a time slot ("таймер не ставится на паузу", `content.ts:56`). A task would lose the slot and add a second item for the same thing |
| Session | **Yes** | No | The ✓ in the title and `transparent` already carry "done" in Google, Outlook and the feed ([sync §3][sync-3]); the tick comes back as `events.done` (`calendar-sync.ts:219-221`). A task carries a date and a tick and nothing else |
| Session group (several sittings) | **Yes**, each sitting | No | Subtasks could model it, but `status` has two values and the plan has `planned` / `open` / `finished` plus `unfinished` and `skipped` |
| Module goal | Not exported | No | Derived from sessions; exporting it would make a second source of the same fact |

What a mirror would cost, if the owner wanted it anyway:

- **A second OAuth scope**, `auth/tasks`, over every task in the account, beside a Calendar scope chosen because it
  reaches nothing the person already has ([integ §7.4][integ-7]).
- **A second item per session.** The event stays (it is the time slot); the task is a duplicate with its own tick,
  so the two ticks can disagree, and each needs conflict rules like those of [sync §7][sync].
- **No time slot.** The task shows on its day, in the all-day row, not at 12:00.
- **No idempotent id.** A stored id per uid, and a lookup to rebuild a lost record.
- **Polling with `updatedMin` and `showHidden`,** no sync token, and three kinds of "gone".
- **A new port and adapter** in `plan-service` / `plan-data`, with its contract suite, for a tick the title already
  gives.

When this would change: if a Google API exposes time-blocked tasks (a start, a length and `status` on one object,
with a narrow scope), a study session would map onto one item that is both a slot and a tick. Watch the two release
notes pages ([Calendar][g-relnotes], [Tasks][t-relnotes]). Until then, a cheaper answer to "this looks like a task"
is inside the planner: show the deadline and the checkpoints as what they are (the countdown strip already marks
them, `core/kinds.ts:10-11`), and leave the export as events.

## 6. What only a live test can settle

All against a throwaway account and a calendar made for the test with `POST /calendars`, never the owner's. Each
`POST` goes to `/calendar/v3/calendars/{id}/events`; after each, `GET` the event and call `…/instances` to see which
days exist.

1. **Malformed `EXDATE` (D1), as written today.**
   `{"summary":"t1","start":{"date":"2026-12-07"},"end":{"date":"2026-12-08"},"recurrence":["RRULE:FREQ=WEEKLY;BYDAY=MO","EXDATE;TZID=Europe/Minsk:20261214T00"]}`.
   400, or 200 with 14 December still there?
2. **Date-time `EXDATE` on an all-day series.** As 1 with `"EXDATE;TZID=Europe/Minsk:20261214T000000"`. Rejected,
   ignored, or honoured?
3. **The documented form.** As 1 with `"EXDATE;VALUE=DATE:20261214"`. Expect 14 December gone. Read `recurrence`
   back: is it returned as sent?
4. **UTC `UNTIL` on an all-day series (D3).** As 1 with only
   `"RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228T205959Z"`. Accepted? Is 28 December an instance? Is the rule
   returned unchanged or rewritten to `UNTIL=20261228`? Repeat with `UNTIL=20261228` and compare the instances.
5. **`start.date == end.date`.** `{"summary":"t5","start":{"date":"2026-12-30"},"end":{"date":"2026-12-30"}}`. The
   app never sends it; this only settles the open question in the table.
6. **Shapes edited by hand in Google's UI, then `events.list` with the sync token:**
   - stretch a five-day all-day event to eight days: is `end.date` the day after the last (D4)?
   - drag one day of an all-day series to the next day: `originalStartTime.date` and `start.date` (D6);
   - turn a timed event into an all-day one, and back: which of `date` / `dateTime` are present (D5);
   - delete one day of an all-day series: is the exception's `originalStartTime` a `date`?
7. **Putting a deleted all-day repeat back (D7).** `PATCH` the cancelled instance with
   `{"status":"confirmed","start":{"dateTime":"2026-12-21T00:00:00","timeZone":"Europe/Minsk"},"end":{…}}` as the
   code does now, then with `{"start":{"date":"2026-12-21"},"end":{"date":"2026-12-22"}}`.
8. **The feed.** Import a file with `DTSTART;VALUE=DATE`, the UTC `UNTIL` and the date-time `EXDATE` (today's
   output), then the corrected file (`UNTIL=20261228`, `EXDATE;VALUE=DATE:20261214`), into two test calendars
   through Settings → Import. Compare the days shown, and "Show as" on an event with `TRANSP:TRANSPARENT`. Add one
   `VTODO` to the file: "Processed x of y events", or silence?
9. **Free/busy.** `POST /freeBusy` over the test calendar for a day holding an `opaque` all-day event, then a
   `transparent` one: is the whole day in `busy`, and from which midnight (the calendar's time zone)?
10. **Labels under the narrow scope.** `PATCH` an event with `eventLabelId` and `?eventLabelVersion=1` using a token
    that has only `calendar.app.created`.
11. **Tasks, only if section 5.5 is ever reopened.** `POST …/lists/{list}/tasks` with a client-made `id` in the
    body: kept or replaced? Tick the task in the Google Tasks app, then `tasks.list` with and without
    `showHidden=true`.

## 7. Not verified, or de facto

| Claim | Status |
| --- | --- |
| What the Calendar API answers to `EXDATE;TZID=…:20261214T00` (400, or accepted and ignored) | Not documented; test 1 |
| What the Calendar API does with a date-time `EXDATE` or a UTC `UNTIL` on an all-day series | Not documented; Google only says EXDATE "must be dates" there and shows a date `UNTIL`. Tests 2–4 |
| D3 changes no day actually shown | Inferred from the times involved, not observed |
| Whether Google accepts `start.date == end.date` | Not documented; the app never sends it. Test 5 |
| Whether a recurring all-day event needs `timeZone` | The reference says a recurring event's `timeZone` "is required"; the concepts page's all-day recurring example has none. Not tested |
| How Google's `.ics` importer and URL subscription treat `VALUE=DATE` ranges, `TRANSP`, mismatched `EXDATE`/`UNTIL`, and `VTODO` | Not documented beyond "each event must be between BEGIN:VEVENT and END:VEVENT lines". Test 8 |
| A `PATCH` with `start.dateTime` on an instance that has `start.date` leaves both set | (k); test 7 |
| Whether the bare-date patch of D5 is refused before it is stored | Not traced past `triage`, which takes it (probe) |
| Google's UI preselects "Free" for a new all-day event | (f): community reports only; no first-party page found |
| A busy event in an unshared secondary calendar does not show to other people | (k) |
| How Google's UI stores a whole-day out of office, given the API says it "cannot be all-day" | Not looked at |
| Which editions and account types get status events | The API pages say "some Google Calendar users"; the help page says work or school accounts. No list read |
| Custom labels (`eventLabelId`) work on an app-created calendar under `calendar.app.created` | Not checked; test 10 |
| A Calendar API client never receives a task as an event | Inferred from the six documented `eventType` values; not tested |
| A task without a time shows in the all-day row of Google Calendar | (k); the help page says it of the deadline only |
| The Tasks API ignores a client-made `id` on insert | Not documented either way; test 11 |
| Whether `auth/tasks` is a sensitive scope | Not stated on the Tasks auth page; the scopes list says sensitivity is shown in the Cloud console, which was not opened |
| The Tasks API cannot create a repeating task | Inferred from the field list |
| What the 24 November 2026 usage tiers and AI-agent terms mean for this app's sync | Announcement read, terms not studied |
| Apple Calendar and Reminders with `VTODO` | Apple's import page speaks of events only. `support.apple.com/en-gb/102457` answered 429 today, so the earlier citation in [sync §3][sync-3] was not re-read |
| Outlook and the all-day shapes through Graph | Read in the code only; no Microsoft page re-read today beyond the `VTODO` line |

Pages that could not be read: Apple's `102457` (HTTP 429, twice). A guessed address for the `VTODO` section of
`[MS-OXCICAL]` returned a page without it; the `[MS-STANOICAL]` section was read instead. Everything else in the link
list returned 200 and was quoted from its text.

[sync]: calendar-sync-research.md
[sync-3]: calendar-sync-research.md#3-progress-app--calendar
[sync-4.1]: calendar-sync-research.md#41-what-a-person-can-do-in-the-calendar-app-and-what-comes-back
[sync-5.3]: calendar-sync-research.md#53-how-each-structural-edit-maps-per-provider
[integ]: calendar-integration-research.md
[integ-6]: calendar-integration-research.md#6-one-way-or-two-way
[integ-7]: calendar-integration-research.md#7-out-of-the-box-ideas-for-a-study-plan
[timeoff]: time-off-research.md
[timeoff-5]: time-off-research.md#5-prior-art-calendar-standards-and-apis
[cats]: time-off-categories-research.md
[cats-3]: time-off-categories-research.md#3-sync-mapping
[cats-4.6]: time-off-categories-research.md#4-vendor-evidence
[rfc5545-dt]: https://www.rfc-editor.org/rfc/rfc5545#section-3.3.5
[rfc5545-recur]: https://www.rfc-editor.org/rfc/rfc5545#section-3.3.10
[rfc5545-event]: https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1
[rfc5545-dtend]: https://www.rfc-editor.org/rfc/rfc5545#section-3.8.2.2
[rfc5545-exdate]: https://www.rfc-editor.org/rfc/rfc5545#section-3.8.5.1
[g-events]: https://developers.google.com/workspace/calendar/api/v3/reference/events
[g-evlist]: https://developers.google.com/workspace/calendar/api/v3/reference/events/list
[g-calendars]: https://developers.google.com/workspace/calendar/api/v3/reference/calendars
[g-concepts]: https://developers.google.com/workspace/calendar/api/concepts/events-calendars
[g-recurring]: https://developers.google.com/workspace/calendar/api/guides/recurringevents
[g-status]: https://developers.google.com/workspace/calendar/api/guides/calendar-status
[g-auth]: https://developers.google.com/workspace/calendar/api/auth
[g-relnotes]: https://developers.google.com/workspace/calendar/release-notes
[g-caldav]: https://developers.google.com/workspace/calendar/caldav/v2/guide
[g-verif]: https://support.google.com/cloud/answer/13464321
[g-scopes]: https://developers.google.com/identity/protocols/oauth2/scopes
[s-import]: https://support.google.com/calendar/answer/37118
[s-tasks]: https://support.google.com/calendar/answer/9901136
[s-ooo]: https://support.google.com/calendar/answer/7638168
[s-avail]: https://support.google.com/calendar/answer/16287054
[wu-tasks]: https://workspaceupdates.googleblog.com/2025/11/block-time-for-tasks-google-calendar.html
[t-task]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks
[t-list]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/list
[t-insert]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/insert
[t-move]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/move
[t-delete]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/delete
[t-clear]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/clear
[t-lists]: https://developers.google.com/workspace/tasks/reference/rest/v1/tasklists/list
[t-limits]: https://developers.google.com/workspace/tasks/limits
[t-auth]: https://developers.google.com/workspace/tasks/auth
[t-relnotes]: https://developers.google.com/workspace/tasks/release-notes
[ms-vtodo]: https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/950b6393-abca-4678-a3ce-4bdc4c5a8974
[a-import]: https://support.apple.com/en-gb/guide/calendar/icl1023/mac
