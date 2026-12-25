# One calendar for time away: research

9 December 2026 (Europe/Minsk), at commit `e06156f` with the uncommitted `edits.json` and `plan.json` of the working
tree. The code was read first. Behaviour was measured with read-only vitest probes in the session's scratchpad. They
import `@lc/plan-domain` from source and work on `fixtureBase` from `@lc/plan-domain/fixtures`, with every session
before 2 December 12:40 marked done. The week measured is the one of 7 December, which holds 10 h of sessions. The
owner's files in `packages/plan-data/data/` were read for counts only. Nothing in the repository was written except
this note. `pnpm run plan` was not run, no MCP tool that writes was called, and no plan data went into a web query.
Outside pages were read on 9 December with WebSearch and WebFetch, by research agents working from first-party
sources.

It builds on [`time-off-research.md`](time-off-research.md) ("25 Nov"),
[`time-off-categories-research.md`](time-off-categories-research.md) ("28 Nov"), the design `docs/superpowers/specs/2026-11-29-time-off-design.md` ("the design") and §4 of
[`google-compatibility-research.md`](google-compatibility-research.md) ("7 Dec §4"). Their citations for iCalendar
`TRANSP`/`FBTYPE`, VAVAILABILITY, Google event types, Graph `showAs`, the auto-schedulers and Microsoft Project are
reused, not fetched again.

Legend: **measured** = seen in a probe today; **inferred** = my reading or design; **(d)** = documented on the linked
first-party page; **(s)** = only a search snippet or a third-party page, unconfirmed. Code claims cite `path:line`.
`core/`, `insights/`, `protocol/`, `rebalance/`, `focus/`, `sync/` and `ics/` are folders of
`packages/plan-domain/src/`; `planner/` is `modules/planner/src/`; `dashboard/` is `modules/dashboard/src/`.

## The ask

On 9 December the owner wrote: "Looks like to have a specific days ONLY in some specific calendar is a misconception,
I believe that there should be `shadow`/`shared`/`common` (undeletable, non-hidable) calendar (for ability to add a
day-offs, vacations, sicks, busy hours...). Research on that to have ability to see busy days for all possible
calendars, because it is important to not lose such kind of activity and do not calculate them in a workload stats."

The same day they set three directions for the design:

1. A "real system calendar", with "days off drawn as an always-visible layer (colored a little)".
2. "it is possible manually or by force setting to include specific types of personal busy days in the learning
   schedule". By default time away blocks study and stays out of the workload. The person may let study happen on
   some of it: one entry at a time, or one kind at a time through a setting.
3. "Better to follow some giant in the industry to be able for import/export, hence compatibility is a very
   important".

This partly overturns the 6 December calls in `.claude/skills/planner-scheduling/features/time-off.md`: "the days live
in their own list beside the calendars; an entry for one calendar pauses that calendar alone". Those were my calls on
the owner's go-ahead, not their words, so they are re-examined here.

## 1. Short answer

- **Today time away has five homes, and two of them live in ordinary calendars.** The list of days sits beside the
  calendars, and so does the flat list of holidays. The person's own calendar is read and never stored. Busy all-day
  events, busy timed events and the gym live in whatever calendar they were made in. Any calendar, «Личное» included,
  can be hidden or removed while another one remains (2.2).
- **Hiding a calendar hides its busy time and keeps it blocking. Removing it drops that time at once, and for good
  after 30 days in the trash.** Measured: a busy all-day event in a removed calendar stops blocking its days, and the
  gym in a removed «Личное» stops blocking its mornings.
- **Busy time is counted as study.** A timed busy event made in the form, by quick add or by a model is a study
  session (`kind: 'study'`). It adds to the week's hours, the Focus week, the Progress table and the catch-up, shows
  up in the Focus queue, and makes «Личное» a course. Even a true personal event, the gym moved alone for one day,
  adds 2 h to `weeklyHours` (2.3). This is the owner's "do not calculate them in a workload stats", and 25 Nov's
  corrections A and B still stand.
- **Recommendation: a real system calendar.** Promote the existing «Личное» (`personal`) to the plan's one calendar
  of time away. It cannot be removed or hidden. It holds the days off, holidays, vacations, sick leave, busy hours and
  labels, and its time is never study. Every view draws it as a light layer, whatever calendars are toggled. Each item
  says busy or free, and names its kind as a category. What the planner does with an item, such as lowering the
  week's budget or letting study happen, is set by the planner's own switches. They travel only in the private
  properties each giant keeps for an app (6.2).
- **Follow what every giant shares: busy or free, plus a category.** That means iCalendar's `TRANSP`, Google's
  transparency and Graph's `showAs` limited to those two values. This note first picked Outlook's out of office
  (section 4). The owner declined it on 9 Dec: the calendar is about learning, not work (section 7).
- **Runner-up:** the list of days kept as it is, drawn as an always-visible layer, with busy events moved into
  «Личное» (option B). It is cheaper, but it never syncs and it keeps two stores of time away.

## 2. What the code does today

### 2.1 Where time away lives

| Home | What it is | Which calendars it holds for | Pins |
| --- | --- | --- | --- |
| **Entries in `PlanEdits.days`** | kind `holiday`, `off`, `sick`, `vacation` or `note`; one day or a range; may repeat every 1–8 weeks | all calendars, or the ones named in `calendars`: "A day or a run of days set apart from study, kept beside the calendars and not in one of them" | `core/days.ts:9`, `12-28`; stored `core/edits.ts:110-111`; changes `day.save`, `day.remove` `core/changes.ts:213-215`, `1020-1040`; the Days off dialog `planner/features/plan-settings/ui/DaysOffDialog.tsx:149` |
| **`meta.holidays`** | the flat sorted list of days without study "in every calendar" | all | `core/types.ts:103-106`; from the content's four days until an entry is saved, then from the entries without `calendars` (`core/edits.ts:504-507`, `core/days.ts:124-126`, `139-142`) |
| **Busy all-day events** ("Count as busy time") | `allDay` and `availability: 'busy'`, kind `personal` | the calendar they are in; they block in any calendar | `core/blocked-days.ts:10-23`; kind `core/changes.ts:663`; the form turns a whole day busy (`planner/features/edit-event/ui/EventForm.tsx:313-315`) |
| **Busy timed events** | an appointment, work, half a day away | the calendar they are in | made as `kind: 'study'` (below) |
| **The person's own calendar** | busy blocks read from its iCal address | none: never stored | `packages/plan-service/src/services/busy.ts:64-69`; reader drops `TRANSPARENT` and `CANCELLED` (`packages/plan-data/src/ical/busy.ts:30-31`); "never stored in the plan or exported" (`core/busy.ts:1-4`) |

**Which calendar a busy event lands in.**

- **The event form.** A new event goes to the first calendar shown
  (`planner/pages/planner/model/use-event-draft.ts:25`). The form offers a hidden calendar only to an event already in
  it (`planner/features/edit-event/ui/EventDialog.tsx:311-312`). In the owner's live plan «Личное» is hidden
  (counted), so the form cannot put a new event there at all.
- **The kind.** The form's type list offers only the session kinds, and only for a timed busy event that does not
  repeat (`EventForm.tsx:160`, `280-301`). A new event is `personal` only when it is free or all day; otherwise it is
  `study` (`core/changes.ts:663`).
- **Quick add.** A typed line opens the same form at its time (`planner/pages/planner/ui/PlannerPage.tsx:1190-1195`), so
  the same first shown calendar and the same `study`.
- **The presets.** With All day on, Vacation, Day off and Sick leave open the Days off dialog. Busy only names the
  event, which stays in the chosen calendar (`EventForm.tsx:59-65`, `320-345`).
- **MCP and chat.** `parseChange` keeps a `kind` only when it is a session kind or `milestone` (`core/changes.ts:266`).
  Measured: an `event.add` with `kind: 'personal'` comes out with no kind, so it is applied as `study`. The schema tells
  a model to use `free` "for optional time, reminders and personal things" (`protocol/schema.ts:127`). The guide says
  "Busy, timed events that do not repeat count" (`protocol/guide.ts:153-156`). Its only personal example is a free
  weekly repeat in `personal` (`protocol/guide.ts:104-115`). So a model has two choices: busy time that counts as
  study, or free time that blocks nothing.
- **The only true personal timed event** is the generated gym: kind `personal`, a weekly repeat, in `personal`
  (`packages/plan-content/src/schedule.ts:135-142`). «Личное» is an ordinary content calendar, "Спорт, здоровье,
  семья" (`packages/plan-content/src/content.ts:12`). Two readers already treat its id as special: `countsToBudget`
  (`core/occurrences.ts:64`) and the catch-up outlook (`insights/replan.ts:58`).

Measured: `event.add` of a busy 15:00–16:30 "Dentist" in `personal`, as the form and a model send it, is stored with
`kind: 'study'`, and `isSession` is true.

**The owner's data, counted.** No day entry is stored yet, so `meta.holidays` holds the content's four days. Four
calendar ids are hidden, «Личное» among them, and five calendars are in the trash. One busy all-day personal event
lies ahead, in a calendar the owner added for a course; another is in the trash. Five free timed personal events sat in
a removed calendar. No event was added to «Личное».

### 2.2 Hiding and removing

Measured on the fixture, unless marked.

| Home | Calendar hidden (`calendar.hide`) | Calendar removed (trash) |
| --- | --- | --- |
| Entry for every calendar | still marked in the grids and still blocks; lowers the budget (12 → 7 h for two weekdays) | unaffected: the budget stays 7 h after a course is removed |
| Entry that pauses one course | still marked. The mark looks the course up among the shown calendars (`planner/shared/ui/DayMarks.tsx:23-25`, given the shown plan at `PlannerPage.tsx:206`), so it reads the raw id (inferred) | the entry stays stored and names a calendar that is gone; it pauses nothing |
| Busy all-day event | not drawn (`core/edits.ts:527-535`), and the day header is not hatched, because the hatch reads `meta.holidays` only (`planner/widgets/week-grid/ui/WeekGrid.tsx:855`). It still blocks, by design: "Hiding a calendar is a view, so its events block all the same" (`core/blocked-days.ts:12`) | **gone**: 10–11 Dec stop being blocked. `applyEdits` drops every event of a removed calendar (`core/edits.ts:494`) |
| Busy timed event | not drawn; still blocks (the gym still pushes Tuesday's free slot from 09:00 to 10:30); still 11.5 h in `weeklyHours`, but 10 h in the budget panel, the Focus week and Progress | **gone**: with «Личное» removed, Tuesday's free slot is 09:00, on top of the gym |
| The person's own calendar | not a plan calendar: always drawn in the week grid (`WeekGrid.tsx:313-314`, `896-914`) | — |

The view filter (`planner/features/filter-calendars/model/use-hidden-calendars.ts`) hides a calendar's events from the
grids the same way, and is kept per browser.

**Can every calendar be hidden or removed?** Yes, as long as another remains. "The last calendar shown cannot be
hidden" (`core/changes.ts:680-681`) and "The last calendar cannot be removed" (`core/changes.ts:895`) are the only
guards. Measured: five of the six fixture calendars were hidden, then removed, in turn; the sixth, «Личное», was
refused only because it was the last. No calendar is protected for what it is.

Removing a calendar also deletes its twin in Google or Outlook (`sync/calendar-sync.ts:140-141`), and its feed address
answers 404 (`apps/web/src/routes/api/ics.$calendarId.ts:31-35`). After 30 days the purge takes its events for good
(`core/trash.ts:56-60`, `71-105`).

### 2.3 What counts as workload

Three filters decide what counts, as on 25 Nov (§3.3). They still disagree.

- `weeklyHours`: busy, timed, not repeating, any kind, any calendar, hidden ones included (`core/weekly-hours.ts:9-21`).
- `countsToBudget`: busy, timed, not in the calendar `personal`, repeats included (`core/occurrences.ts:64`).
- `isSession`: not repeating, not all-day, busy, kind not `personal` (`core/progress.ts:28`).

In the table, a "Dentist" is a busy 15:00–16:30 event added on 9 Dec as the form sends it, so its kind is `study`.
The baseline for the week is 10 h.

| Number | Reader and pin | Filter | Dentist in «Личное» | Dentist in a course | Calendar hidden |
| --- | --- | --- | --- | --- | --- |
| `pnpm run plan` warnings | `packages/plan-data/scripts/build-plan.ts:31` | `weeklyHours` | **11.5 h** | **11.5 h** | counted |
| A preview's `overBudget`, the guide's week lines | `protocol/update.ts:136-144`, `protocol/guide.ts:55-58` | `weeklyHours` | **counted** | **counted** | counted |
| Free slot, New course, re-balance fixed hours | `core/free-slot.ts:57`, `core/course-plan.ts:218`, `rebalance/room.ts:98` | `weeklyHours` | **counted** | **counted** | counted |
| Budget panel and line, plan map, day totals in week, month, year and agenda | `planner/widgets/budget-panel/ui/BudgetPanel.tsx:34`, `BudgetLine.tsx:24`, `planner/widgets/plan-map/ui/PlanMap.tsx:54`, `WeekGrid.tsx:365`, `planner/widgets/month-grid/ui/MonthGrid.tsx:275`, `planner/widgets/year-grid/ui/YearGrid.tsx:50`, `planner/widgets/agenda-list/ui/AgendaList.tsx:95` | `countsToBudget` | 10 h | **11.5 h** | left out (the grids get the shown plan) |
| Day limit | `core/rules.ts:41`, `rebalance/room.ts:102` | `countsToBudget` | left out | **counted** | counted |
| The week's progress: Focus and the Mac app's Today | `insights/progress.ts:24-26`, served by `packages/plan-service/src/services/focus.ts:84` | `isSession`, hidden left out | **690 min** | **690 min** | 600 min |
| Progress table and charts | `insights/stats.ts:28` on the shown plan (`dashboard/pages/dashboard/ui/DashboardPage.tsx:75-76`), compared with `weekBudget` at `:222` and in `dashboard/widgets/weekly-load/ui/WeeklyLoad.tsx:86` | `isSession` | **11.5 h** | **11.5 h** | 10 h |
| Course list | `core/progress.ts:75-78` | `isSession` | **«Личное» becomes a course with 1 session** | counted in the course | — |
| Forecast | `insights/forecast.ts:57`, `114`, `244` | `isSession` | **remaining work** | **remaining work** | — |
| Catch-up | `insights/replan.ts:42` | `isSession` | **a missed one is pushed** (push 117 → 118 moves) | **pushed** | — |
| Catch-up outlook | `insights/replan.ts:58` | `isSession`, calendar not `personal` | left out | **counted** | — |
| Estimate accuracy | `insights/accuracy-report.ts:73` | `isSession` | **a logged one counts** (inferred) | **counts** (inferred) | — |
| Streak | `insights/streak.ts:32` | `isSession` | **breaks it**: on a Saturday or Sunday, left undone, 7 → 2 days | **breaks it** | — |
| Focus queue (and the Mac app's sessions) | `focus/queue.ts:25`, `29-30` | `isSession`, hidden left out | **offered as a session to time** | **offered** | left out |
| Week review numbers | `core/goals.ts:169` | `isSession` | **counted** (inferred) | **counted** (inferred) | — |
| The week's budget | `core/weekly-hours.ts:28-32` | `meta.holidays` only | unchanged | unchanged | unchanged |

**Where busy time is counted as study** (the bold cells):

1. Every timed busy event made by the form, quick add, MCP or chat is a session. It counts almost everywhere. Only
   the budget panel, the plan map, the day totals and the outlook leave it out, and only when it sits in «Личное».
2. `weeklyHours` counts every one-off timed busy event, whatever its kind. Measured: the gym moved alone for one day
   keeps `kind: 'personal'` (`core/edits.ts:271-274`) and `isSession` is false, yet the week's hours go 10 → 12. So the
   `pnpm run plan` warning, a preview's `overBudget`, the free slot, New course and re-balance all take that hour of
   gym as study. The budget panel does not.
3. `countsToBudget` counts busy repeats in every calendar but «Личное»: 25 Nov's correction B, still open.

The budget side is consistent: only an entry for every calendar lowers a week's budget. A busy all-day event and a pause
do not (measured 12 h; RB-budget in `docs/specs/rebalance-room.md:113-117`).

### 2.4 How the grids show it

- **Week.** The header is hatched only for a day in `meta.holidays` (`WeekGrid.tsx:855-859`). `DayMarks` names every
  entry on the day: a day off for everyone as a warning, a label or a pause as a note with its course
  (`planner/shared/ui/DayMarks.tsx:15-32`, placed at `WeekGrid.tsx:879`). A free header offers to add one
  (`WeekGrid.tsx:880-891`). A busy all-day event is a chip of its own calendar in the all-day lane, gone when that
  calendar is hidden or filtered out. The person's own busy time is drawn behind the plan, whatever is toggled
  (`WeekGrid.tsx:896-914`, `1005-1019`).
- **Month.** The same hatch and marks (`MonthGrid.tsx:273`, `302`).
- **Year and plan map.** They "still read only the flat list". The year greys the number of a day in `meta.holidays`
  (`YearGrid.tsx:84`) and puts a dot on a day with any shown all-day item (`YearGrid.tsx:47-50`). The plan map dims an
  empty day off (`PlanMap.tsx:119`). Neither shows a name, a pause or a busy all-day event as time away.
- **Timeline.** Nothing marks days off (no reader of `meta.holidays`, `meta.days` or `DayMarks` in
  `planner/widgets/timeline-lanes/`, searched).
- **The Mac app** knows no day off: no Swift file mentions one (searched). It sees a lower week budget and empty days.

**Does a day off stay visible when its calendar, or every course calendar, is hidden?** An entry does: it belongs to
no calendar, and the hatch and the marks read the plan's meta. A pause does, with the raw id for its course. A busy
all-day event does not: it disappears with its calendar, nothing else marks the day, and it keeps blocking. Every
course calendar can be hidden at once only while another calendar stays shown, since the last one cannot be hidden.

## 3. How others model a calendar that cannot go away

### 3.1 Google Calendar

- **The primary calendar cannot be deleted, only emptied.** `calendars.delete` "Deletes a secondary calendar. Use
  calendars.clear for clearing all events on primary calendars" (d, [delete][g-cal-delete]; [clear][g-cal-clear]).
  The help says the same: "You can't delete your primary calendar, but you can delete all of its events" (d,
  [help][g-help-delete]).
- **Two kinds of hiding.** In `CalendarList`, `selected` is "Whether the calendar content shows up in the calendar
  UI": the checkbox. `hidden` is "Whether the calendar has been hidden from the list". `primary` and `deleted` are
  read-only, and `accessRole` runs from `freeBusyReader` to `owner` (d, [CalendarList][g-callist]). The help: "If
  you're the calendar owner, you can't unsubscribe from a secondary calendar, but you can hide it" (d,
  [help][g-help-delete]). Not found: whether the primary calendar can be hidden from the list.
- **Holidays and birthdays are calendars of their own.** Holidays sit under "Other calendars", can be unchecked, and
  "You can't edit the details of individual holidays" (d, [holidays][g-holidays]). Birthdays sit under "My calendars"
  and can be hidden (d, [birthdays][g-birthdays]). Whether either can be deleted: not found; a community thread says
  Birthdays cannot (s).
- **Time away is an event type, on the primary calendar only.** Focus time, out of office and working location "are
  only available on primary calendars, and to some Google Calendar users". A birthday event must be private,
  transparent and yearly, and "Cannot have any other event properties" (d, [event types][g-types]).
  `events.import` takes "Only events with an `eventType` of `default`"; a typed event is imported as a default one (d,
  [import][g-import]).
- **Availability has two values.** `opaque`: "The event does block time on the calendar … Show me as to Busy";
  `transparent`: "does not block time … Show me as to Available" (d, [events][g-events]).
- **Its own stats count only meetings.** Time Insights counts an event only if "You RSVP'd "Yes"", it "Has at least one
  other guest", "Is marked as "Busy"" and "Is less than 8 hours long", on the primary calendar (d,
  [Time Insights][g-insights]). Free time, solo events and events of 8 hours or more are left out.

What carries over: one calendar that cannot be deleted but can be emptied; hiding kept apart from showing; time away as
a typed event of that calendar. The app cannot use the last of these: its scope reaches only the calendars it made,
which are secondary (7 Dec §4).

### 3.2 Microsoft Outlook and Graph

- **The default calendar cannot be deleted.** Graph marks it: `isDefaultCalendar` is "the default calendar where new
  events are created by default", and `isRemovable` "Indicates whether this user calendar can be deleted from the user
  mailbox" (d, [calendar][ms-calendar]). The delete call is to "Delete a calendar other than the default calendar" (d,
  [delete][ms-cal-delete]). The help: "Any calendar you've created in Outlook can be deleted except the primary
  Outlook calendar", but "you can delete all the items in that calendar" (d, [help][ms-help-delete]). A calendar's
  `color` is one of named themes; `hexColor` is read-only (d, [calendar][ms-calendar]).
- **Time away is a value of availability, on any event.** `showAs` is "`free`, `tentative`, `busy`, `oof`,
  `workingElsewhere`, `unknown`" (d, [event][ms-event]), numbered 0 to 4 and −1 (d, [enums][ms-enums]). Out of office
  is "The user is Out of Office (OOF)", and working elsewhere "The user is working from a location other than the
  office" (d, [PidLidBusyStatus][ms-pidlidbusy]). Outlook offers "Free, Working Elsewhere, Tentative, Busy, or Out of
  Office", and "New all-day events automatically show as free on your calendar" (d, [Show As][ms-help-showas]). For
  your own time away you "create a duplicate appointment on your calendar with the Show As setting set to Out of
  office" (d, [out of office][ms-help-ooo]).
- **Kinds are named categories.** An event's `categories` are the `displayName`s of the user's categories (d,
  [event][ms-event]). Classic Outlook adds holidays as events with a Holidays category; Outlook on the web subscribes to
  a holiday calendar instead (d, [holidays][ms-help-holidays]).
- **Microsoft publishes the iCalendar spelling.** `X-MICROSOFT-CDO-BUSYSTATUS` "Specifies the BUSY status of an
  appointment" with `FREE`, `TENTATIVE`, `BUSY` and `OOF` (d, [MS-OXCICAL][ms-busystatus]). `TRANSP` is the fallback
  when that property is missing. On export, free and working elsewhere become `TRANSPARENT`, and tentative, busy and
  out of office become `OPAQUE` (d, [TRANSP][ms-transp]). Outlook "does not import or export the **FREEBUSY**
  property", so `FBTYPE` has no Outlook mapping (d, [MS-STANOICAL][ms-stanoical]).
- **Free/busy comes from the default calendar.** A schedule item is "an actual event on the user's default calendar"
  (d, [scheduleItem][ms-scheduleitem]; [free/busy][ms-freebusy]). No first-party page says outright that a secondary
  calendar is left out (s).
- Working hours and automatic replies are mailbox settings; automatic replies are `disabled`, `alwaysEnabled` or
  `scheduled` (d, [mailboxSettings][ms-mailbox]; [automaticRepliesSetting][ms-autoreply]).

What carries over: one calendar that cannot be deleted but can be emptied; time away as a value of the availability
field that any event in any calendar may carry; kinds as categories; a published iCalendar spelling of all of it.

### 3.3 Apple Calendar and EventKit

- **A default calendar for new events,** "as specified by user settings" (d, [EventKit][ek-default]; [Mac
  settings][ap-settings]).
- **A calendar that cannot change is not one whose events cannot change.** `isImmutable` says whether "the calendar's
  properties can be edited or deleted", and "Events and reminders can still be added to an immutable calendar" (d,
  [isImmutable][ek-immutable]). `allowsContentModifications` is about its items (d,
  [allowsContentModifications][ek-modify]).
- **Birthdays and Holidays are special calendars.** `EKCalendarType` has `birthday` and `subscription` (d,
  [EKCalendarType][ek-type]). Birthdays come from Contacts and cannot be edited in Calendar; Holidays "is a
  subscription calendar", its days cannot be added or deleted, and it can be unsubscribed (d, [Mac][ap-holidays];
  [iPhone][ap-iphone-holidays]). Both are shown or hidden in settings (d, [Mac settings][ap-settings]). Whether
  Birthdays can be deleted: not found.
- **Availability has five states:** `notSupported`, `busy`, `free`, `tentative`, `unavailable`, and a calendar says
  which it supports (d, [EKEventAvailability][ek-avail]; [supportedEventAvailabilities][ek-supported]).

What carries over: "cannot be removed or renamed" is a property of the calendar, separate from "its events can be
edited". `unavailable` is Apple's word for out of office.

### 3.4 iCalendar and its siblings

- **iCalendar itself has no system calendar.** RFC 5545 defines "the iCalendar data format for representing and
  exchanging calendaring and scheduling information" (d, [RFC 5545][rfc5545]): objects, not stores. No text on a
  default or undeletable calendar was found (not an exhaustive read).
- **CalDAV has one, and forbids deleting it.** RFC 6638 names a default calendar per user
  (`schedule-default-calendar-URL`) and says "Servers MUST reject any attempt to delete the default calendar
  collection" (d, [RFC 6638 §4.3][rfc6638-43]; [§9.2][rfc6638-92]). It also sets availability for a whole calendar:
  `schedule-calendar-transp` "Determines whether the calendar object resources in a calendar collection will affect
  the owner's busy time information", opaque by default (d, [§9.1][rfc6638-91]).
- **JMAP for Calendars says the same in JSON.** `isDefault` is true for exactly one calendar; `includeInAvailability`
  is `all`, `attending` or `none`; `isVisible` false means the person wishes "to temporarily hide this calendar's
  events"; `mayDelete` is a right (d, [draft-ietf-jmap-calendars-36][jmap-cal], 1 December 2026, not yet an RFC).
- **An event says only opaque or transparent.** `TRANSP` "defines whether or not an event is transparent to busy time
  searches", default `OPAQUE` (d, [§3.8.2.7][rfc5545-transp]). `FBTYPE` has `FREE`, `BUSY`, `BUSY-TENTATIVE` and
  `BUSY-UNAVAILABLE` ("busy and … can not be scheduled"), but it is a parameter of published free/busy time, not of an
  event (d, [§3.2.9][rfc5545-fbtype]; 25 Nov §5). VAVAILABILITY is `BUSY-UNAVAILABLE` outside its available times
  (25 Nov §5, [RFC 7953][rfc7953-31]). JSCalendar's `freeBusyStatus` has only `free` and `busy` (d, [RFC 8984
  §4.4.2][rfc8984-fb]).

So free/busy is the standard way to say "not available" across calendars, and the calendars that count are chosen per
calendar (RFC 6638 transparency, JMAP `includeInAvailability`). What the time *is* (out of office, a holiday) has no
standard event field: Google uses an event type, Microsoft an `X-` property (inferred).

### 3.5 Scheduling tools

25 Nov §6 covered how these tools read a day off. This adds how they keep personal time apart and out of the numbers.

| Tool | Personal time apart from work | Left out of capacity or stats? | Override to let work happen |
| --- | --- | --- | --- |
| Reclaim | a personal calendar's events are copied as busy blocks: "Synced events on your destination calendar will show that you're busy for either a Work/Travel/Personal Commitment" (d, [sync policies][rc-sync]); free ones are copied as free or not at all (d, [kinds][rc-kinds]) | its own stat category: Personal Time includes "events that are synced from a personal calendar" (d, [reports][rc-reports]); only work Tasks and Habits feed Focus goals (d, [hashtags][rc-tags]). Time off is still counted, as vacation: "Reclaim will detect the time as vacation and will count it in your stats" (d, [time off][rc-ooo]) | per event: `#reclaim_free` is "shown as unavailable to others" but "free for scheduling your Tasks and Habits" (d, [hashtags][rc-tags]) |
| Motion | none: "personal events … are treated as unavailable time if set as a 'Busy' event" (d, [what it considers][mo-considers]) | lowers capacity: "Availability = Work hours − Busy events − Auto-scheduled tasks", and "All-day events count as 8 hours" (d, [capacity][mo-capacity]) | per event: "Busy = block time. Free = visible but flexible" (d, [free vs busy][mo-free]) |
| Sunsama | by context: "Tasks in personal contexts are excluded" (d, [settings][su-settings]; [contexts][su-contexts]) | "Only tasks in "work" contexts count toward your workload threshold" (d, [settings][su-settings]). Importing meetings skips by default free events, "OOO" or "HOLD" in the title, and multi-day all-day events (d, [importing][su-import]) | per calendar and per event, in order: "Your choice for an event wins over the calendar setting, and the calendar setting wins over the event's own free or busy status" (d, [timeboxing][su-timebox]) |
| Clockwise | — | — | **shut down**: "Our product will no longer be available starting on March 27, 2026" (d, [home][cw-home]) |
| Akiflow | a copy shows only "Busy"; "Events marked Free are skipped" (d, [changelog][ak-lock]) | not documented | not documented |
| Float | time off is "Periods during which a team member is unavailable for project work, such as vacation, sick leave, or personal days" (d, [glossary][fl-glossary]) | "Approved time off reduces delivery capacity" (d, [dashboard][fl-dash]) | tentative time off, set "without impacting any of the scheduled allocations" (d, [time off][fl-timeoff]) |
| Resource Guru | time off "subtracts from any existing availability" (d, [downtime][rg-downtime]) | yes | a booking over it skips it, as at a weekend (d, [downtime][rg-downtime]) |

The giants' own stats say the same. Viva Insights: with a vacation set to "**Out of Office**", it "will count zero
focus and meeting hours", and it leaves out meetings shown as Free, Working Elsewhere, Tentative or Out of Office (d,
[FAQ][vi-faq]; [meeting habits][vi-habits]). Google's Time Insights counts its "Remaining time" as "Time during your
working hours with no meetings or out-of-office time" (d, [Time Insights][g-insights]).

What recurs (inferred):

- **One signal decides what blocks: busy or free.** Every tool reads it, and an all-day busy or out-of-office event is
  how they learn of time away.
- **Away time leaves the totals.** Capacity tools subtract it; Viva and Google count it as neither work nor free.
  Reclaim counts it, but as vacation, a category of its own.
- **Overrides are per event first, then per calendar.** Sunsama states the order: the event, then the calendar, then
  the event's own free or busy. Reclaim's override keeps the event busy for others and free for the planner.
- **No tool documents booking work on confirmed time off.** The resource planners treat it as overtime or a clash.


### 3.6 Microsoft Project

Project is the classic "one calendar of non-working time" model, already read on 25 Nov (§7). Holidays are named
exceptions on a calendar, and one person's vacation goes on that resource's calendar, so that tasks "will now be
scheduled around the vacation" (d, [vacation][msp-vacation]). A task may also have a calendar of its own, and then gets
"the overlapping working time of the two calendars" (d, [behind the scenes][msp-behind]). That is the split this note
proposes: the person's time away on one calendar, and a course's own pause, if kept, on the course (5.4).

## 4. Which giant to follow

> **9 Dec:** the owner declined out of office (section 7, question 7). They also asked for the planner's switches to
> stay out of what is exported and imported (question 6). This section stays as the reasoning that came first. Section
> 6.2 has the design that stands; it replaces 4.1's out-of-office column, 4.2 and the widening in 5.1.

**Follow Microsoft Outlook: Graph's `showAs`, written in iCalendar the way Microsoft specifies it.** Reasons:

1. **It is the only one whose "away" value fits a calendar the app owns.** Graph's `oof` is a value of an ordinary
   field on any event (3.2). Google's out of office is an event type of the primary calendar only, and the app's
   scope reaches only secondary calendars it made (3.1; 7 Dec §4). Following Google would leave two values, opaque and
   transparent.
2. **It is a superset that maps down without loss of blocking.** Each of its five values has one transparency for
   Google and `TRANSP` (Microsoft's own export table, 3.2), and one Apple availability (inferred: `oof` ↔
   `unavailable`). The reverse is not true: from Google's two values, holiday, vacation and busy cannot be told apart.
3. **It has a published `.ics` spelling** (`X-MICROSOFT-CDO-BUSYSTATUS`), which Outlook reads on import ahead of
   `TRANSP` (d, [TRANSP][ms-transp]). The feed can carry out of office to Outlook and stay a plain opaque event for
   everyone else.
4. **Kinds round-trip by name** through Outlook categories (3.2; 28 Nov §3).
5. **The app can already read the person's Outlook calendars.** Its scope is `Calendars.ReadWrite`
   (`sync/outlook-sync.ts:11`), so out-of-office events in the default calendar can be read for import. Google's
   primary calendar is reachable only through the busy iCal address.

iCalendar alone is not enough to follow: an event can only be opaque or transparent (3.4).

### 4.1 Each kind of time away, in each system

The plan keeps the kind (`away`) and the availability (Graph's `showAs` values) on each item of the system calendar.
The default availability comes from the kind; the person may override it (4.2).

| Kind | Default availability (the plan) | Outlook (Graph) | `.ics` feed | Google push | Apple (read side) |
| --- | --- | --- | --- | --- | --- |
| Holiday | `oof`: blocks study, lowers the budget | `showAs: oof`, category «Праздник» | `TRANSP:OPAQUE`, `X-MICROSOFT-CDO-BUSYSTATUS:OOF`, `CATEGORIES` | `opaque`; kind and availability in `extendedProperties.private` | `unavailable` |
| Day off | `oof` | `oof`, «Выходной» | as holiday | as holiday | `unavailable` |
| Vacation | `oof`, no override | `oof`, «Отпуск» | as holiday | as holiday | `unavailable` |
| Sick leave | `oof`, no override | `oof`, `sensitivity: private`, neutral title | as holiday, `CLASS:PRIVATE`, neutral `SUMMARY` | `opaque`, `visibility: private`, neutral title | `unavailable` |
| Busy (hours or whole days) | `busy`: blocks study in its time | `busy` | `TRANSP:OPAQUE`, `X-MICROSOFT-CDO-BUSYSTATUS:BUSY` | `opaque` | `busy` |
| Label | `free`: blocks nothing | `free`, category | `TRANSP:TRANSPARENT`, `X-MICROSOFT-CDO-BUSYSTATUS:FREE` | `transparent` | `free` |
| Any kind, overridden to allow study | `free` | `free` | `TRANSPARENT`, `FREE` | `transparent` | `free` |
| `tentative`, kept from an import | treated as `busy` | `tentative` | `OPAQUE`, `TENTATIVE` | `opaque` | `tentative` |
| `workingElsewhere`, kept from an import | treated as `free` | `workingElsewhere` | `TRANSPARENT` and no busy status: Microsoft's table has none for it | `transparent` | `free` |

The names of categories and the neutral title are examples; the plan's content stays Russian. Creating a category in
the person's Outlook master list may need a wider permission than `Calendars.ReadWrite`; not checked. A Graph extended
property on the event is the fallback (inferred).

### 4.2 Letting study happen on time away

The owner's rule: by default time away blocks study and is never workload, and the person may let study happen on
some of it. In the standard field that is one word: the item's availability becomes `free`.

- **One item at a time.** The item's own availability: "Study may happen here" in its card sets `free`; off goes
  back to the kind's default. It is stored only when it differs from the default.
- **One kind at a time.** A setting maps each kind to its default availability: the person may, say, set busy days
  to `free` and leave holidays at `oof`. Vacation and sick leave offer no switch, as in the owner's example (an owner
  question below).
- **What the plan does with it.** `oof` and `busy` (and `tentative`) block study in their time, `free` and
  `workingElsewhere` do not. A weekday taken whole by an `oof` item lowers the week's budget, as a day off does today.
  Whatever the availability, an item of the system calendar never counts as study: a session the person puts on it
  counts, the item does not.
- **The order** is the item, then its kind's setting, then the built-in default. Sunsama documents the same order for
  its overrides (3.5).
- **Export** always writes the item's effective availability, so the override is what Outlook, Google and the feed
  show. On the way back, a value equal to the kind's default is not stored as an override.
- **An alternative left out:** Reclaim's override keeps an event busy for others and free for the planner (3.5). The
  owner asked for the standard field instead, and the app writes only to calendars of its own, so a `free` there
  changes nobody else's view of the person (inferred from 3.2).

### 4.3 The round trip

For the app's own items (written by the app, then changed or left alone outside it). Today the read-back takes only
the title, the times and a deletion (`RemoteEvent`, `sync/calendar-sync.ts:146-160`), so reading the availability and
the category back is new work (stage 6).

| Kind | Outlook → back | Google → back | `.ics` feed |
| --- | --- | --- | --- |
| Holiday, day off, vacation | **survives**: availability and category come back | **survives** while the private properties are there; a transparency changed in Google comes back as an override to `free` or to the default | one way: Outlook importing the file gets out of office; Google and Apple get a busy all-day event, the kind only in `CATEGORIES` |
| Sick leave | **survives**, private | **survives**, private | one way, private |
| Busy hours or days | **survives** | **survives** | one way |
| Label | **survives** | **survives** | one way |
| `tentative`, `workingElsewhere` | **survive** | **lost** unless the private property is there: Google has two values | one way |

For items the person makes outside the app, in its synced calendar or their own:

- **Outlook:** an `oof` event comes back as time away, its kind from its category; without one it is a day off.
  Holiday, vacation and sick are told apart only by the category. **Partly lost.**
- **Google:** an event made by hand has no private properties, so it comes back as busy (`opaque`) or a label
  (`transparent`). Holiday, day off, vacation and sick **do not survive**. An out-of-office event in the primary
  calendar is not reachable by the app's scope. Through the busy iCal address it arrives as a busy block; whether it
  is marked as out of office there was not checked (25 Nov §11). Importing an `.ics` into Google drops any event type
  (d, [import][g-import]).
- **Repeats** (a day off every second Friday until a date) go out as `RRULE` with `INTERVAL` and `UNTIL`, which the
  push already writes for weekly repeats. **Survive**, with the open sync defects D4 and D6 for all-day events
  (`.claude/skills/planner-scheduling/features/sync-export.md`, Open).

## 5. Design options

Three options were asked for. Two variants are added: A built on «Личное», and the person's own calendar as the store.

- **A. A system calendar.** One calendar that every plan always has. It cannot be removed or hidden. It holds the days
  off and the busy events, and its time is never study. **A′, the recommended form of A:** that calendar is the
  existing «Личное» (`personal`). It is already in the content, the sync and the feed; two readers already treat its id
  as not study (2.1); and the owner's gym already lives there. A brand-new calendar would leave «Личное» as a second
  home for personal time.
- **B. The list of days beside the calendars, drawn as an always-visible layer.** Storage stays `PlanEdits.days`. A
  band in every view, never touched by calendar toggles. Busy personal events move into «Личное», which stays an
  ordinary calendar.
- **C. A virtual calendar.** Storage stays as today. The calendar list shows a row for time away that cannot be hidden
  or removed; it stands for the list of days and the personal events of every calendar.
- **E. The person's own calendar as the store** (rejected at once). Time away would live in their Google or Outlook
  calendar and be read through the busy address. The app cannot write Google's primary calendar (7 Dec §4), the address
  may be unset, and the plan would lose its time away offline or in a plan file.

The owner chose A for storage and B for the drawing. The table weighs all three for the record.

| Aspect | A′: «Личное» as the system calendar | B: list beside, drawn as a layer | C: virtual calendar |
| --- | --- | --- | --- |
| Per-course pause | Leaves time away. Kept, if at all, as a course setting, "Pause course" (5.4) | stays an entry with `calendars` | stays an entry with `calendars` |
| `PlanChange` | `day.save` and `day.remove` store an event in «Личное»; `kind: 'personal'` and the wider availability on `event.add`; a setting change for the per-kind defaults; guards on `calendar.remove`, `calendar.hide` and `label.hide` | none for days; `kind: 'personal'` on `event.add`; the new event form defaults to «Личное» | none |
| Migration | entries become events (the owner has none); the content's four holidays become named events of «Личное»; personal events of other calendars offered a move (the owner has one ahead) | personal events offered a move | none |
| MCP and chat | one place: "time away is in `personal`"; the guide's rule 1 says it never counts | two places, as today | two places; the model must know the row is not a real calendar |
| Sync and export | **one more synced calendar, which never disappears**: the push already makes one app calendar per plan calendar (`sync/calendar-sync.ts:116-122`). Its feed address never answers 404 | days need code of their own to go out (stage F); busy events go with «Личное» | must synthesise a calendar out of two stores on every push |
| Budget | weekdays taken whole by `oof` items lower it (4.2) | as today: entries for every calendar | as today |
| Stats exclusion | one rule: nothing in «Личное» is study | needs the same rule for «Личное», and a busy event elsewhere is still study | same as B |
| Views | a layer drawn from one calendar | a layer from the list plus «Личное» | a layer from both stores |
| Mac app | days away come from one calendar | from the list | from both |
| Cost | L | M | M, and the "misconception" stays in the data |

### 5.1 What A′ changes in the model (inferred)

- `PlanCalendar` gains `system?: true`; the content sets it on `personal`. `calendar.remove`, `calendar.hide` and
  `label.hide` refuse or skip it. The view filter skips it: it is a layer, not a toggle. `calendar.clear` stays allowed,
  as Google and Outlook allow emptying their primary calendar (3.1, 3.2).
- `PlanEvent.availability` widens to Graph's `free`, `tentative`, `busy`, `oof` and `workingElsewhere`. Every event
  stays valid. One helper says what blocks: anything but `free` and `workingElsewhere`.
- `PlanEvent` gains `away?: 'holiday' | 'off' | 'vacation' | 'sick' | 'busy' | 'note'`, only in the system calendar.
  Its events are `kind: 'personal'`.
- A day entry becomes an all-day event of «Личное»: its name is the title, its repeat is the `RRULE`
  (`FREQ=WEEKLY;INTERVAL=n;UNTIL=…`, which events already take), and "Still sick?" extends its end. `meta.holidays`
  stays the derived flat list of weekdays taken by `oof` items, so its readers keep working while they move over.
- One predicate for study: a session (`core/progress.ts:28`) that is not in the system calendar. `weeklyHours` and
  `countsToBudget` are built on it, which closes 25 Nov's corrections A and B and 2.3's three bold cases.

### 5.2 Protocol, MCP and chat

The schema, the guide and `parseChange` change together, and `pnpm run test` checks they agree (CLAUDE.md).

- `parseChange` accepts `kind: 'personal'` and the five availability values on `event.add` and `events.add`. A new
  event in `personal` is `personal` unless it says otherwise.
- `day.save` keeps its name and its question about the sessions under it (`slide`), so a model's "Time off" flow
  (`protocol/guide.ts:303-305`) stays. Its entry gains `availability` and optional hours, and loses `calendars`. It
  stores an event in «Личное»; `day.remove` takes that event away.
- A new change for the per-kind defaults, as `plan.budget` is for the budget. `core/history.ts:120` (`satisfies never`)
  and `planner/features/history/model/describe-step.ts` name it, with messages in ru, en and es.
- The schema's `availability` text stops sending "personal things" to `free` (`protocol/schema.ts:127`). The guide's
  rule 1 (`protocol/guide.ts:153-156`) says that nothing in `personal` counts, and adds one example of a busy
  appointment there.
- `get_plan` shows the calendar with `system: true`; `calendar.remove` on it fails with a message a model can read.

### 5.3 Sync, export and import

- **Push.** «Личное» is already pushed as an app calendar (`sync/calendar-sync.ts:116-122`). Google gets
  `transparency` (`sync/google-sync.ts:104`), plus `visibility` and the kind and availability in
  `extendedProperties.private`, beside the `lcUid` it carries today. Outlook gets `showAs`
  (`sync/outlook-sync.ts:119-120`) with all five values, and a category. The feed gets `X-MICROSOFT-CDO-BUSYSTATUS` and
  `CATEGORIES` beside `TRANSP` (`ics/ics.ts:141`).
- **Out of office goes only to the app's own calendars,** never the person's default one. That keeps it out of the
  free/busy others see, as far as Graph documents it (3.2). It still reverses the design's anti-goal "days off go out
  as free markers, never as out of office", so it is an owner question.
- **Import.** For Outlook, read the default calendar's `oof` and all-day busy events and offer them as time away ("Keep
  as time away"), the kind from the category. For Google, offer the busy address's all-day blocks the same way (25 Nov
  #1 proposed it). Nothing is stored without the person's yes.
- **The busy reader must skip the plan's own events** (uids ending `@learning-curve`): an opaque item in the feed,
  added by the person to their own calendar, would otherwise come back as busy time. Today only transparent ones are
  dropped (`packages/plan-data/src/ical/busy.ts:30`) (inferred).

### 5.4 Per-course pauses

"I am away" and "pause one course for a week" are different things, as Project keeps a resource calendar apart from a
task calendar (3.6). The first is time away and belongs to the system calendar. The second is course planning: the
person is available, but one course waits. If it stays, it should be a setting of the course, "Pause course", stored
like the planned finish (`calendar.finish`, `core/changes.ts:136-140`), shown in the course panel and the timeline
lane, never in the layer, and never lowering the budget. The owner's data holds no pause, so dropping it costs nothing.

### 5.5 How the layer looks (inferred)

- **Week and day:** a whole day away gets a light tint of «Личное»'s colour across the column and its name in the
  header (`DayMarks`). Timed busy items are tinted blocks behind the sessions, drawn as the person's own busy time is
  today (`WeekGrid.tsx:1005-1019`). Calendar toggles never hide them.
- **Month:** the cell is tinted and named.
- **Year and plan map:** the day is tinted from the same source, which closes the open item "still read only the flat
  list".
- **Timeline:** a band across every lane.
- **Calendar list:** «Личное» first, with a lock instead of hide and remove.
- **Focus and the Mac app:** the day strip marks a day away. That is a change to the Focus protocol, which a Swift
  client decodes, so the types, the parser, the schema and the fixtures move together (CLAUDE.md).

## 6. Recommendation

**Build A′: «Личное» becomes the system calendar of time away, drawn as a light layer in every view.** Each item says
busy or free and names its kind as a category, and the planner's own switches stay out of what other calendars read
(6.2, after the owner's answers).

Why:

- It answers each part of the ask. Nothing can be lost: the calendar cannot be removed. Nothing hides: it is a layer.
  Nothing counts: the one predicate for study leaves it out.
- It is the owner's own direction (A for storage, B for the drawing, a giant to follow).
- Storage is one calendar instead of five homes, so sync, export, MCP and the Mac app each read one source.
- It is cheapest now. The owner has no day entry and one busy all-day event to move. Every week of use adds entries to
  migrate.
- Busy or free and a category are what Outlook, Google and Apple all read and write. Google has no categories, so the
  kind rides in its private properties there (4.3).

Costs of the others:

- **B** keeps two stores of time away. Days off never sync without stage F's own code, and the layer reads two sources.
  It is the runner-up: it is the cheaper way to stop the loss and the counting, and stages 1–3 below are the same.
- **C** draws a calendar that is not one. Every push, export and model must be taught that the row stands for two
  stores, and the per-course pauses stay in the data.
- **A with a new calendar** leaves «Личное» as a second home for personal time and adds a synced calendar the owner
  has to learn.

### 6.1 Build order

Each stage ships alone.

1. **One rule for study.** Nothing personal is study: `kind: 'personal'` accepted by the protocol and offered in the
   form as "Busy, not study"; `weeklyHours` and `countsToBudget` built on one predicate. No stored change. Fixes 2.3
   now. Size S–M.
2. **«Личное» becomes the system calendar.** The flag, the guards, the lock in the calendar list, the filter skips it,
   and new busy events, quick add and the Busy preset default there. The owner's hidden «Личное» is shown again. Size S.
3. **The layer.** Week, month, year, plan map and timeline draw «Личное» whatever is toggled. Size M.
4. **Time away moves into it.** Entries become its events, the content's four holidays become named events, and the
   one personal event elsewhere is offered a move. The protocol moves with it. Size L.
5. **The planner's switches** (6.2): the per-kind defaults in Settings, the per-item override in the item's card, and
   the budget reading "counts as a day off". Size M.
6. **Export** to Outlook, Google and the feed: busy or free, the kind as a category, the switches as private
   properties, never out of office (the design's stage F). Size M.
7. **Import** from the person's Outlook, the busy address and an `.ics` file, as offers, with a dialog that sets the
   switches for what arrives without them. Size M.
8. **Focus and the Mac app** mark days away. Size S–M.
9. **Pauses** become "Pause course", a setting of the course (question 4). Size S.

Stages 1–3 also serve B, so the choice between A′ and B can wait until stage 4.

### 6.2 After the owner's answers (9 Dec)

**Two layers on each item.** Other calendars read and write the first; only the planner reads the second.

- **What other calendars see:** the title, the times, busy or free, and the kind as a category. The `.ics` feed writes
  `TRANSP` and `CATEGORIES`, Outlook writes `showAs` `busy` or `free` plus a category, and Google writes its
  transparency. Out of office is never written (question 7).
- **What only the planner reads:** two switches.
  - "Counts as a day off": a weekday taken whole lowers the week's budget, so re-balance spreads the week over fewer
    days (question 3).
  - "Study may happen here": the planner may place study on the item, though other calendars still see it busy
    (question 6).

**Where the switches live.** They are stored on the item in the plan. They leave the app only in the place each giant
keeps for an app's private data:

- iCalendar `X-` properties, which other clients ignore (RFC 5545 §3.8.8.2);
- Google's `extendedProperties.private`, where the push already keeps `lcUid`;
- a Graph extended property.

So export and import of the shared layer stay the same with or without them. Something that arrives without them,
from an `.ics` file or a connected calendar, gets each kind's defaults. The import dialog shows those defaults so the
person can change them before anything is stored. This meets the owner's idea of a shadow calendar that holds the
settings and an import dialog that sets them up. The difference is that there is no second calendar to keep in step
(the owner doubted that part).

**Defaults by kind.** They are kept in Settings ("by force setting"), and any item may override them ("manually"):

| Kind | Blocks study | Counts as a day off | Study may happen here |
| --- | --- | --- | --- |
| Holiday, day off | yes | yes, on a weekday | off; may be switched on |
| Vacation, sick leave | yes | yes, on a weekday | off; may be switched on (question 6) |
| Busy, whole day | yes | off; may be switched on (question 3) | off; may be switched on |
| Busy, hours | its hours | never (question 2) | off; may be switched on |
| Label | no | no | — |

**Still to settle at stage 5.** Should "Study may happen here" turn "Counts as a day off" off by default? A day open to
study would then keep the week's budget.

**What this replaces:**

- In 4.1, out of office becomes busy, and tentative or working elsewhere from an import read as busy and free.
- In 4.2, letting study happen is a switch, not the availability.
- In 5.1, `availability` keeps its two values and `away` names the kind.
- In 5.3, out of office no longer goes to the app's Outlook calendar.

The design's line "days off go out as free markers" is re-read at stage 6. The owner locks time with busy hours, so
time away goes out busy, to the app's own calendars only.

## 7. Questions only the owner can answer

Answered on 9 Dec. Each answer is in the owner's words; 6.2 says what they change.

1. **May «Личное» be renamed or recoloured?** Outlook keeps the default calendar's colour as a named theme, and Apple
   separates "the calendar cannot change" from "its events can" (3.2, 3.3). Proposed: both may change, the id never.
   **Answer:** "yes, go ahead, it can be modified with all its events".
2. **Should a busy timed event lower the week's budget?** Today it does not: it takes room, not budget. Proposed: no.
   **Answer:** "no, as recommended".
3. **Should a busy whole day lower it?** Today it does not (my call, 6 Dec); a day off does. **Answer:** "should be a
   specific flag to has impact or not to scheduling/re-balancing".
4. **Should per-course pauses survive,** as "Pause course" on the course? None is stored today. **Answer:** "great".
5. **Should the connected Google or Outlook calendar's busy time show inside «Личное»?** Proposed: drawn in the
   layer, never stored, with "Keep as time away" for whole days and out of office. **Answer:** "yes".
6. **May a vacation or sick leave ever allow study?** Proposed: no switch for them, as in your example. **Answer:**
   "with additional flag". They added an idea of their own: a shadow calendar connected to the visible one that keeps
   such settings, "so it would not impact on export import, but during importing there will be additional dialog that
   help to setup such settings". They also said of it: "just an idea, not good as I believe".
7. **May the app write "Out of office" into its own Outlook calendar?** The design said days off go out as free
   markers. Following Microsoft writes `oof`, but only to the app's calendar, not your default one. **Answer:** no.
   "calendar is not related to the office in any of sense, hence it should not be connected to work at all, it is all
   about self-education, self-improvement, personal growth, and I always able to lock some time as busy hours to avoid
   set up events for learning during that time".
8. **Is the gym time away?** It lives in «Личное», so it would be drawn in every view whatever is toggled, twice a
   week. **Answer:** "keep, it will be decided later". The gym stays as it is until then.

## 8. What could not be verified

- **Google:** whether the primary calendar can be hidden from the list; whether Birthdays can be deleted (a community
  thread says no); whether out-of-office events carry any mark in the person's secret iCal address (25 Nov §11);
  whether custom event labels (`eventLabelId`, 7 Dec §4) work on an app-made calendar. Time Insights says nothing on
  all-day or out-of-office events.
- **Microsoft:** no first-party page says that a secondary calendar is left out of free/busy; the scheduleItem
  wording implies it. Microsoft's iCalendar table has no value for working elsewhere. Which permission creating a
  category needs was not checked. One getSchedule example contradicts itself (an item labelled out of office has the
  status `workingElsewhere`).
- **Apple:** whether Birthdays can be deleted. The `oof` ↔ `unavailable` pairing is inferred; no page maps them.
- **Standards:** RFC 5545 was not read in full for a default calendar. JMAP for Calendars is a draft.
- **Tools:** Reclaim's weekly reports page is its 1.0 documentation. Clockwise's help centre no longer answers, so
  how it synced personal events is known only from search snippets. Whether Reclaim's time off lowers a Focus goal,
  and whether Resource Guru allows tentative time off, were not found. No product was used hands-on.
- **The planner** was not run. Grid behaviour is read from the components; the measured numbers come from the domain
  functions the components call. The proposed design was not prototyped, and the sizes are estimates.

## Sources

Google: [CalendarList][g-callist] · [calendars.delete][g-cal-delete] · [calendars.clear][g-cal-clear] · [delete or
hide a calendar][g-help-delete] · [holidays][g-holidays] · [birthdays][g-birthdays] · [event types][g-types] ·
[events.import][g-import] · [events][g-events] · [Time Insights][g-insights].

Microsoft: [calendar][ms-calendar] · [delete calendar][ms-cal-delete] · [event][ms-event] · [enums][ms-enums] ·
[scheduleItem][ms-scheduleitem] · [free/busy][ms-freebusy] · [delete a calendar][ms-help-delete] · [Show
As][ms-help-showas] · [out of office][ms-help-ooo] · [holidays][ms-help-holidays] · MS-OXCICAL
[X-MICROSOFT-CDO-BUSYSTATUS][ms-busystatus] · [TRANSP][ms-transp] · MS-OXOCAL [PidLidBusyStatus][ms-pidlidbusy] ·
[MS-STANOICAL][ms-stanoical] · [mailboxSettings][ms-mailbox] · [automaticRepliesSetting][ms-autoreply].

Apple: [defaultCalendarForNewEvents][ek-default] · [allowsContentModifications][ek-modify] ·
[isImmutable][ek-immutable] · [EKCalendarType][ek-type] · [EKEventAvailability][ek-avail] ·
[supportedEventAvailabilities][ek-supported] · [holidays and birthdays, Mac][ap-holidays] · [settings,
Mac][ap-settings] · [Holidays, iPhone][ap-iphone-holidays].

Standards: [RFC 5545][rfc5545] [§3.8.2.7][rfc5545-transp] [§3.2.9][rfc5545-fbtype] · RFC 6638 [§4.3][rfc6638-43]
[§9.1][rfc6638-91] [§9.2][rfc6638-92] · [RFC 7953 §3.1][rfc7953-31] · [RFC 8984 §4.4.2][rfc8984-fb] ·
[draft-ietf-jmap-calendars][jmap-cal].

Tools: Reclaim [sync policies][rc-sync] · [kinds of events][rc-kinds] · [time off][rc-ooo] · [weekly
reports][rc-reports] · [hashtags][rc-tags]; Motion [what auto-scheduling considers][mo-considers] ·
[capacity][mo-capacity] · [free vs busy][mo-free]; Sunsama [settings][su-settings] · [contexts][su-contexts] ·
[importing meetings][su-import] · [timeboxing][su-timebox]; Clockwise [home][cw-home]; Akiflow [changelog][ak-lock];
Float [glossary][fl-glossary] · [dashboard][fl-dash] · [time off][fl-timeoff]; Resource Guru [downtime][rg-downtime];
Viva Insights [FAQ][vi-faq] · [meeting habits][vi-habits].

Project (from 25 Nov): [vacation][msp-vacation] · [behind the scenes][msp-behind].

Code and data: cited inline as `path:line`.

[g-callist]: https://developers.google.com/workspace/calendar/api/v3/reference/calendarList
[g-cal-delete]: https://developers.google.com/workspace/calendar/api/v3/reference/calendars/delete
[g-cal-clear]: https://developers.google.com/workspace/calendar/api/v3/reference/calendars/clear
[g-help-delete]: https://support.google.com/calendar/answer/37188
[g-holidays]: https://support.google.com/calendar/answer/13748345
[g-birthdays]: https://support.google.com/calendar/answer/6084659
[g-types]: https://developers.google.com/workspace/calendar/api/guides/event-types
[g-import]: https://developers.google.com/workspace/calendar/api/v3/reference/events/import
[g-events]: https://developers.google.com/workspace/calendar/api/v3/reference/events
[g-insights]: https://support.google.com/calendar/answer/10738043
[ms-calendar]: https://learn.microsoft.com/en-us/graph/api/resources/calendar?view=graph-rest-1.0
[ms-cal-delete]: https://learn.microsoft.com/en-us/graph/api/calendar-delete?view=graph-rest-1.0
[ms-event]: https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0
[ms-enums]: https://learn.microsoft.com/en-us/graph/api/resources/enums?view=graph-rest-1.0
[ms-scheduleitem]: https://learn.microsoft.com/en-us/graph/api/resources/scheduleitem?view=graph-rest-1.0
[ms-freebusy]: https://learn.microsoft.com/en-us/graph/outlook-get-free-busy-schedule
[ms-help-delete]: https://support.microsoft.com/en-us/outlook/calendar/delete-a-calendar-in-outlook
[ms-help-showas]: https://support.microsoft.com/en-us/outlook/calendar/change-an-appointment-meeting-or-event-in-outlook
[ms-help-ooo]: https://support.microsoft.com/en-us/outlook/calendar/add-your-out-of-office-event-to-the-outlook-calendar-of-others
[ms-help-holidays]: https://support.microsoft.com/en-gb/outlook/calendar/add-holidays-to-your-calendar-in-outlook
[ms-busystatus]: https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxcical/cd68eae7-ed65-4dd3-8ea7-ad585c76c736
[ms-transp]: https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxcical/54d3000c-a6b3-43c0-b4b0-543578f86fa0
[ms-pidlidbusy]: https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxocal/1ff3f49b-458f-4ed7-928e-711d9bfc09ac
[ms-stanoical]: https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/07725a8b-5ec7-4e85-8c6d-77d42cafb77f
[ms-mailbox]: https://learn.microsoft.com/en-us/graph/api/resources/mailboxsettings?view=graph-rest-1.0
[ms-autoreply]: https://learn.microsoft.com/en-us/graph/api/resources/automaticrepliessetting?view=graph-rest-1.0
[ek-default]: https://developer.apple.com/documentation/eventkit/ekeventstore/defaultcalendarfornewevents
[ek-modify]: https://developer.apple.com/documentation/eventkit/ekcalendar/allowscontentmodifications
[ek-immutable]: https://developer.apple.com/documentation/eventkit/ekcalendar/isimmutable
[ek-type]: https://developer.apple.com/documentation/eventkit/ekcalendartype
[ek-avail]: https://developer.apple.com/documentation/eventkit/ekeventavailability
[ek-supported]: https://developer.apple.com/documentation/eventkit/ekcalendar/supportedeventavailabilities
[ap-holidays]: https://support.apple.com/guide/calendar/show-holidays-and-birthdays-iclead4e0ec3/mac
[ap-settings]: https://support.apple.com/guide/calendar/change-general-settings-in-calendar-on-mac-icl26668/mac
[ap-iphone-holidays]: https://support.apple.com/guide/iphone/use-the-holidays-calendar-iph80d93ac49/ios
[rfc5545]: https://www.rfc-editor.org/rfc/rfc5545
[rfc5545-transp]: https://www.rfc-editor.org/rfc/rfc5545#section-3.8.2.7
[rfc5545-fbtype]: https://www.rfc-editor.org/rfc/rfc5545#section-3.2.9
[rfc6638-43]: https://www.rfc-editor.org/rfc/rfc6638#section-4.3
[rfc6638-91]: https://www.rfc-editor.org/rfc/rfc6638#section-9.1
[rfc6638-92]: https://www.rfc-editor.org/rfc/rfc6638#section-9.2
[rfc7953-31]: https://www.rfc-editor.org/rfc/rfc7953#section-3.1
[rfc8984-fb]: https://www.rfc-editor.org/rfc/rfc8984#section-4.4.2
[jmap-cal]: https://datatracker.ietf.org/doc/html/draft-ietf-jmap-calendars
[msp-vacation]: https://support.microsoft.com/en-us/office/add-a-resource-s-vacation-time-8240adc0-692b-4d23-827b-a81fb560945d
[msp-behind]: https://support.microsoft.com/en-us/project/how-project-schedules-tasks-behind-the-scenes
[rc-sync]: https://help.reclaim.ai/en/articles/6326844-creating-and-customizing-your-calendar-sync-policies
[rc-kinds]: https://help.reclaim.ai/en/articles/3639967-how-calendar-sync-syncs-different-kinds-of-events
[rc-ooo]: https://help.reclaim.ai/en/articles/5313671-how-to-tell-reclaim-when-you-re-on-vacation-holiday-or-out-of-office
[rc-reports]: https://help.reclaim.ai/en/articles/5389397-weekly-reports-overview-1-0
[rc-tags]: https://help.reclaim.ai/en/articles/5464964-using-event-hashtags-to-make-your-google-calendar-or-outlook-calendar-smarter
[mo-considers]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/what-auto-scheduling-considers
[mo-capacity]: https://www.usemotion.com/help/project-management/capacity-planning/capacity-planning-faq
[mo-free]: https://www.usemotion.com/help/project-management/meeting-events/reference-meeting-events/free-vs-busy-in-motion
[su-settings]: https://help.sunsama.com/docs/user-settings
[su-contexts]: https://help.sunsama.com/docs/usage-guides/channels-and-contexts/
[su-import]: https://help.sunsama.com/docs/usage-guides/importing-meetings/
[su-timebox]: https://help.sunsama.com/docs/timeboxing-customizing-your-settings
[cw-home]: https://www.getclockwise.com/
[ak-lock]: https://product.akiflow.com/changelog/lock-on-another-calendar-month-view-on-mobile-and-akiflow
[fl-glossary]: https://support.float.com/en/articles/8820706-the-float-glossary
[fl-dash]: https://support.float.com/en/articles/14685013-people-operations-dashboard
[fl-timeoff]: https://support.float.com/en/articles/440604-schedule-and-manage-time-off
[rg-downtime]: https://help.resourceguruapp.com/en/articles/2942093-adding-time-off-sick-time-and-other-types-of-downtime
[vi-faq]: https://learn.microsoft.com/en-us/viva/insights/personal/overview/mya-faq
[vi-habits]: https://support.microsoft.com/en-us/topic/meeting-habits-in-viva-insights-f41f7aa9-6d4a-40bb-b00a-36170f9dbbba
