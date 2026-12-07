# Time off categories: which kinds of time away the planner should offer

Researched 2026-11-28 (Europe/Minsk), at commit `21bfbcb`. This note builds on
[`docs/time-off-research.md`](time-off-research.md) (2026-11-25, "the 25 Nov note" below) and does not repeat it:
iCalendar `TRANSP`/`FBTYPE`, VAVAILABILITY, Google's event types and transparency, Graph's `showAs` and working
hours, the auto-schedulers, Microsoft Project and the Belarus holiday data are cited from its sections. The code was
read at this commit to check the readers that note lists. Vendor pages were read on 2026-11-28 with WebFetch. The
Nager.Date README, a Nager v4 API answer and the RFC texts were fetched with curl. Nothing in the repository was
written except this note, and the owner's data files were not read. `pnpm run plan` was not run, no MCP tool that
writes was called, and no plan data went into a web query.

The question: the owner wants days and periods that rescheduling and re-balancing must respect: a day off, public
holidays, vacation, sick days and the like, some of them labels only. Which categories of time away should a
one-person study planner offer, "as corporate calendars have"? For each: does it block scheduling, does it lower the
week's capacity, is it planned ahead or recorded after, can it be part of a day, can it span days, does it repeat
yearly, and how does it map to Google Calendar and Outlook?

Legend: **(d)** = documented on the linked first-party page, read here; **(f)** = a raw API answer, fetched here;
**(s)** = the page could not be read, so the claim comes from a search snippet; **inferred** = my reasoning. Code
claims cite `path:line`; a bare file name is in `packages/plan-domain/src/`. "25 Nov §x" cites a section of the
earlier note.

## 1. Recommendation

**Five categories.** Three block whole days, one blocks hours, one is a label. Corporate systems split time away
much further: Personio lists 15 absence categories, plus `undefined` (d, [Personio types][pers-types]). They split
it for pay, balances and law. A study planner has none of those, so a category earns its place here only if the
plan must behave differently for it.

| Category | Examples | Blocks scheduling? | Lowers weekly capacity? | Ahead or after | Part of a day? | Spans days? | Repeats yearly? | Google mapping | Outlook mapping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Public holiday** (`holiday`) | Новый год, Радуница, a weekday the government moves off | Yes, the whole day | Yes, pro rata | Ahead: imported per year, ticked by the person | No | Yes (1–2 Jan) | In fact yes, but re-imported each year, never stored as a yearly rule: dates and transfers move | Not written by default: the person's holiday calendar shows it. If written: all-day `default`, `transparent` | If written: `isAllDay`, `showAs: free`, category |
| **Day off** (`off`) | vacation, a personal day, a trip, the employer's own day off | Yes, the whole day | Yes, pro rata | Ahead | No: part of a day is busy time | Yes | No | All-day `default`, `transparent`, category in `extendedProperties.private`; **not** `outOfOffice` | `isAllDay`, `showAs: free` (`oof` possible, Outlook only), category |
| **Sick or unplanned** (`sick`) | ill, a family matter, no power | Yes, the whole day | Yes, pro rata | **After** the fact or on the day; the end may be unknown | No | Yes | No | As day off, with a neutral title and `visibility: private` | As day off, `sensitivity: private` |
| **Busy hours** (`kind: 'personal'` event, the 25 Nov #3) | an appointment, a work shift, half a day away, a weekly class | Only its hours | No | Ahead | **Yes**: only part of a day | No | No: weekly repeats | Timed `default`, `opaque` (as today) | `showAs: busy` (as today) |
| **Label** (`note`), **label only** | an observance, a birthday, a travel day, "working elsewhere" | No | No | Either | No: a timed note is a `free` event | Yes | Birthdays yes | All-day `default`, `transparent` | `isAllDay`, `showAs: free`; travel may be `workingElsewhere` |

**Labels only:** the `note` category, and the name of any day. Nothing else in the plan reads them.

Why these five (inferred, from section 4):

- **Holiday and day off are kept apart** because their source differs, not their effect. Holidays come from a list
  for a country and a year (25 Nov #5). The person enters days off. Every HR system read here keeps company holidays
  apart from personal time off: BambooHR tags each entry `holiday` or `timeOff` (d, [Who's Out][bhr-whosout]), and
  Workday keeps holidays as events of a holiday calendar that workers cannot edit (d, [calendar
  events][wd-calevents]).
- **Sick is its own category** because it is recorded after the fact and the plan must react the other way. Its
  sessions are already missed, so the catch-up push applies, and the streak must survive it. HR systems carry the
  same mark: a Personio type can require a certificate within a number of days (d, [Personio config][pers-config]),
  which fits only an absence documented after it starts (inferred), and a Workday leave may have an unknown return
  date (d, [Workday overview][wd-overview]).
- **Vacation is not split from other days off.** It behaves exactly like one. Its name ("Отпуск") carries the
  difference. Open question 1 asks whether the owner wants a yearly count of vacation days.
- **Part of a day is busy hours, not a half-day category.** Where HR systems allow part of a day, they record the
  times: Shifts turns off "All Day" and asks for times (d, [Shifts request][shifts-request]); Personio's hourly
  types take `start_time` and `end_time` (d, [periods][pers-periods]). A half day without times exists only for
  day-based types (Personio `half_day_start`/`half_day_end`, d, [time-offs][pers-timeoffs]; SAP, s). Those serve
  day-based balances, and the plan has none (inferred). Open question 3.
- **Labels are separate from absences**, as Google and Outlook keep them: working location is a transparent status
  event, and `workingElsewhere` counts as free (section 4.6–4.7; 25 Nov §5).

**How this refines the 25 Nov note** (none of #1–#5 is built yet):

- **#1 `days.off` gains `category: 'holiday' | 'off' | 'sick'`**, default `off`, next to the optional `name`.
  `PlanEdits.days` stores day → `{ category, name? }` (or `null` to take back a generated holiday). `meta.holidays`
  stays the flat list of blocking days of all three categories, so every reader of it works unchanged. The proposed
  `meta.dayNames` becomes `meta.days`: day → `{ category, name? }`, for display and the guide.
- **`days.off` accepts past days.** A sick day is recorded after it. For a past range, the preview offers the
  catch-up push instead of #2's slide.
- **Labels get their own change, `days.note`**, and their own map, which never feeds `meta.holidays`. So a label can
  never block a day by mistake.
- **#3 is unchanged.** It is the only route for part of a day.
- **#4** counts the weekdays of the three blocking categories. Busy hours and labels do not lower the budget.
- **#5** offers Nager's `Public` days as `holiday`. Its other types (`Optional`, `Observance`, section 4.10) would
  come in unticked, as labels. For Belarus 2027 every entry is `Public` (f, [v4 BY 2027][nager-v4-by]).

## 2. How each category affects the planner's processes

The 25 Nov note's §1.2 list of `meta.holidays` readers, checked at this commit, plus one new reader.

| Process | Holiday, day off, sick | Busy hours | Label |
| --- | --- | --- | --- |
| Next free slot (`core/free-slot.ts:38`) | Skipped, already: the day is in `meta.holidays` | Blocks its hours (`free-slot.ts:42-46`) | Nothing |
| Re-balance room and pace count (`rebalance/room.ts:93`, `111`; `rebalance/request.ts:119-122`) | Not a study day. An open-ended sick spell counts only up to its recorded end | Blocks its hours (`room.ts:98-103`) | Nothing |
| Catch-up push (`insights/replan.ts:95-106`) | Never a target day. **For `sick` it is the default action**: the sessions left on those days are the missed ones | — | Nothing |
| Slide (25 Nov #2, not built) | The default for `holiday` and `off` set ahead | — | — |
| Rule warnings (`core/rules.ts:34`, `46`) | `holiday` warning for a session on the day; the text can name the category | `overlap` once #3 (c) lands | None |
| New course placement and reviews (`core/course-plan.ts:187-196`, not in the 25 Nov list; `insights/reviews.ts:77`) | Skipped | Blocks its hours | Nothing |
| Weekly budget (25 Nov #4) | Lowered pro rata per weekday | Not lowered: it takes room, not budget | Not lowered |
| Finish forecast (`insights/forecast.ts:38`) | With #4, sessions on these days are not time ahead. A past sick day changes the forecast only through the push | Nothing | Nothing |
| Streak (`insights/streak.ts:42`) | **Gap:** only a day with nothing planned is skipped. A sick day still holds its missed sessions until they move, so it breaks the streak. Skip every blocking day too, as Todoist's vacation mode keeps streaks (25 Nov §6) | Nothing | Nothing |
| Success counts (`core/types.ts:55-58`) | A `skipped` session counts as missed. So sick-day sessions should be pushed, not skipped (inferred) | — | — |

## 3. Sync mapping

Ground truth: the sync creates its **own** calendars and writes the plan's events there (`POST /calendars`,
`packages/plan-data/src/google/api.ts:94`; `POST /me/calendars`, `packages/plan-data/src/outlook/api.ts:114`). It
writes `transparency` to Google (`sync/google-sync.ts:99`), `isAllDay` and `showAs` free/busy to Outlook
(`sync/outlook-sync.ts:119-120`), and `TRANSP` to the feed (`ics/ics.ts:123`). It writes no event type, category or
colour today. Days off are not `PlanEvent`s (25 Nov #1), so an export would generate one all-day event per run of
days.

| Category | Google | Outlook (Graph) | `.ics` feed |
| --- | --- | --- | --- |
| Holiday | skip by default; else `start.date`/`end.date`, `eventType: default`, `transparency: transparent` | `isAllDay: true`, `showAs: free`, `categories: ["Праздник"]` | `DTSTART;VALUE=DATE`, `TRANSP:TRANSPARENT`, `CATEGORIES:HOLIDAY` |
| Day off | all-day `default`, `transparent`, `extendedProperties.private.lcCategory: off` | `isAllDay: true`, `showAs: free`, `categories: ["Выходной"]` | as holiday, `CATEGORIES:DAY-OFF` |
| Sick | as day off, neutral summary, `visibility: private` | as day off, `sensitivity: private` | as day off, neutral `SUMMARY`, `CLASS:PRIVATE`, which "cannot serve as an enforcement" (d, [§3.8.1.3][rfc5545-class]): the title is what protects |
| Busy hours | timed `default`, `opaque` (today) | `showAs: busy` (today) | `TRANSP:OPAQUE` (today) |
| Label | all-day `default`, `transparent` | `isAllDay: true`, `showAs: free`, category | `TRANSPARENT`, `CATEGORIES` |

Why transparent and `free` (inferred): the plan records when *study* stops. It should not claim the person's
availability to others, and their real out-of-office lives in their primary calendar. A transparent marker also
cannot loop back: the busy reader drops `TRANSP:TRANSPARENT` (`packages/plan-data/src/ical/busy.ts:30`), so a person
who adds the plan's feed as their own busy calendar does not turn its days off into busy time.

**What cannot round-trip:**

- **Google status types are out of reach.** "Secondary calendars can't have status events" (d, [status][g-status]),
  and the plan writes to secondary calendars. So a day off cannot be `outOfOffice`, and a travel day cannot be
  `workingLocation`. Even on a primary calendar, "Out of office events cannot be all-day events" and "Focus times
  cannot be all-day events" (d, [status][g-status]).
- **Google has no category field.** `extendedProperties.private` is "private to the copy of the event that appears on
  this calendar" (d, [events][g-events]). It round-trips the way `lcUid` already does (`google-sync.ts:100`, `130`),
  but the person never sees it. `colorId` is visible, but it is only "an ID referring to an entry in the `event`
  section of the colors definition" (d): a colour, not a name.
- **Outlook categories round-trip by name.** An event's `categories` hold the `displayName` of an `outlookCategory`
  "defined for the user" (d, [event][ms-event]). The category must be in the user's master list; its name "cannot be
  changed" after creation, and only 25 colours exist (d, [category][ms-category]). `showAs: oof` would work in
  Outlook but has no Google twin. That is open question 4.
- **The `.ics` feed is one-way.** `CATEGORIES` is plain text "useful in searching" (d, [RFC 5545][rfc5545-cat]), and
  RFC 7986's `COLOR` is a CSS colour name that "clients MAY use" (d, [RFC 7986][rfc7986-color]). Nothing comes back.
- **Multi-day all-day events need new code.** The feed writes an all-day event as one day (`DTEND` = the next date,
  `ics/ics.ts:111`), and the model shows an all-day event on its first day only (`core/occurrences.ts:26-28`).
- **Yearly labels need a yearly rule.** The plan accepts only `FREQ=WEEKLY` (`core/recurrence.ts:9-12`). Google's
  own `birthday` type must be all-day, one day long, `FREQ=YEARLY`, `transparent` and `private`, with no custom type
  (d, [event types][g-types]). Whether it may sit on a secondary calendar is not stated.

## 4. Vendor evidence

### 4.1 Workday Absence Management

- **Time off vs leave of absence.** Time off is "Generally, a day to a week"; leave is "Generally, longer in nature".
  For time off "You typically know a worker's return date"; for leave "You do not always know the worker's return to
  work date". A time off request "includes each day the employee expects to be off work"; a leave request "includes
  a range of dates, including the first day of leave and expected return date". Leave shows an "On Leave" indicator,
  and "A business process must run to return a worker from leave" (d, [overview][wd-overview]).
- **Examples.** Time off: "Sick time, vacation time, and floating holiday". Leave: "Family and Medical Leave Act
  (FMLA), short-term disability, and long-term disability" (d, [overview][wd-overview]). Leave types include jury duty
  and parental leave; "Leave families group the types of leave"; each leave type has one unit of time, days or hours
  (d, [leave][wd-loa]).
- **Units.** One time off type groups time offs "that use the same unit of time (hours or days)" (d,
  [types][wd-types]).
- **Holidays are calendar events, not time off.** "A calendar event is an entry in a holiday or work schedule
  calendar". "If a holiday occurs every year, set it up as a recurring event", leaving the end date blank. "Workers
  can't edit their own calendar events" (d, [calendar events][wd-calevents]). Absence occurrences are flagged when
  "Holiday calendar events" change (d, [administration][wd-admin]).
- **For the plan (inferred):** the open-ended leave is the `sick` spell with no known end, and a holiday is calendar
  data, as 25 Nov #1 has it. A "floating holiday" is a holiday the person picks: here, a day off.

### 4.2 SAP SuccessFactors Employee Central Time Off (search snippets only)

- **Classification.** A time type's "Category (Classification)" has the options "Absence, Attendance, On Call, Break
  and No selection" (s, an SAP knowledge-base snippet). So attendance and absence are one object with a flag
  (inferred).
- **Fractions.** A days-based time type allows half days by "Permitted Fractions For Unit Day" = "Half day bookings
  allowed" (s, [KBA 2803973][sap-kba-half]). For hours, the options are whole days, full hours, or hours and minutes;
  there is no half day (s, [KBA 2456944][sap-kba-hours]).
- **Leave of absence** is a time type with category Absence, unit Days, and "Only full day bookings allowed"; it
  "needs to have a minimum duration" (s, [SAP Learning][sap-loa]).
- **Holidays** move from a "holiday class" (Full, Half) to a "holiday category": Full maps to "No Planned Working
  Time", Half to "Reduced Planned Working Time" (s, [SAP community][sap-holiday]).

### 4.3 BambooHR

- **Types are company labels.** The endpoint "Lists the company's active time off types — PTO options, vacation, sick
  leave, and other time off categories". "Time off type names are company-configured labels". Each type has `id`,
  `name`, `units` ("hours" or "days"), a hex `color` and an `icon` such as "airplane" (d, [types][bhr-types]). There
  is no category field and no paid flag.
- **Holidays are a different entry.** Who's Out returns "both `timeOff` entries (employee requests) and `holiday`
  entries"; a holiday has no employee and is set up "in the BambooHR company calendar" (d, [Who's
  Out][bhr-whosout]).

### 4.4 Personio

- **Fixed categories under named types.** A time-off type has a free `name` and a `category` from a fixed list:
  `family_care`, `maternity_parental_leave`, `child_care`, `short_time_allowance`, `quarantine`,
  `irrevocable_exemption`, `sick_leave`, `strike_and_lockout`, `public_duty`, `unpaid_suspension`, `paid_vacation`,
  `unpaid_vacation`, `unexcused_absence`, `offsite_work`, `other`, `undefined`. `unit` is `day` or `hour` (d,
  [types][pers-types]). In v2, `DAY` covers "days or half days" and `HOUR` "durations under 24 hours" (d, [v2
  types][pers-v2]). In January 2025 Personio renamed and merged some categories (d,
  [consolidation][pers-consolidation]).
- **Working location is an absence here.** The configuration example is "Home office", category `offsite_work`, unit
  `hour`, with `half_day_requests_enabled`, `certification_required`, `certification_submission_timeframe: 2`,
  `substitute_option` and `approval_required` (d, [config][pers-config]). On 16 September 2024 the v1 response
  dropped all of these but `approval_required`, keeping `id`, `name`, `category` and `unit` (d,
  [deprecation][pers-deprecated]).
- **Half days and hours.** A day-based absence takes `half_day_start` ("Whether the start date is a half-day off") and
  `half_day_end` (d, [time-offs][pers-timeoffs]). An hour-based one takes `start_time` and `end_time` "only required
  if the start_date and end_date are the same (partial-day absence)" (d, [periods][pers-periods]).

### 4.5 Microsoft Teams Shifts (Microsoft Graph)

- **A reason is a label with an icon.** `timeOffReason` is "a valid reason to take time off" with `displayName`,
  `code`, `isActive` and `iconType`: `none`, `car`, `calendar`, `running`, `plane`, `firstAid`, `doctor`,
  `notWorking`, `clock`, `juryDuty`, `globe`, `cup`, `phone`, `weather`, `umbrella`, `piggyBank`, `dog`, `cake`,
  `trafficCone`, `pin`, `sunny` (d, [timeOffReason][ms-reason]). No paid flag, no unit.
- **Defaults.** "Shifts includes these default time-off reasons: Vacation, Sick day, Off, Parental leave, and Unpaid",
  which can be renamed or removed (d, [settings][shifts-settings]).
- **Time off is a span.** `timeOff` is "a unit of nonwork in a schedule"; its `timeOffItem` has `startDateTime`,
  `endDateTime`, `timeOffReasonId` and a colour `theme`, and no all-day flag (d, [timeOff][ms-timeoff],
  [timeOffItem][ms-timeoffitem]). In the app: "If you're requesting the whole day off, turn on the All Day toggle";
  for part of a day, turn it off "and select the applicable times". The request "is sent to your manager for
  approval" (d, [request][shifts-request]); its `state` is `pending`, `approved` or `declined` (d,
  [timeOffRequest][ms-timeoffrequest]).
- **Open shifts** are "unassigned, open" shifts (d, [openShift][ms-openshift]): unfilled work, not time away. Nothing
  to map here.

### 4.6 Google Calendar (beyond 25 Nov §5)

- Status events (focus time, out of office, working location) are "only available on primary calendars, and to some
  Google Calendar users"; "Secondary calendars can't have status events" (d, [status][g-status]).
- Working location must be `transparent` and `public`; all-day ones "cannot span multiple days, but timed events
  can"; several may overlap (d, [status][g-status]). Out of office and focus time must be `opaque` and cannot be
  all-day (d).
- Holiday calendars hold "Public holidays and other observances" by default, and the person can untick "Other
  observances" (d, [holidays][g-holidays]). Google's Belarus feed tells them apart only in `DESCRIPTION`, and every
  event is transparent (25 Nov §8, f).

### 4.7 Outlook and Exchange (beyond 25 Nov §5)

- `showAs` has `oof` and `workingElsewhere` beside `free`, `tentative`, `busy` and `unknown` (d, [event][ms-event]).
  `getSchedule` reports "0= free or working elswhere" (25 Nov §5).
- `isAllDay`: start and end "must be set to midnight and be in the same time zone", for one day or several (d,
  [event][ms-event]). `sensitivity` is `normal`, `personal`, `private` or `confidential` (d).
- Categories are the user's colour labels, shared by mail, events, contacts and tasks: "The user defines categories
  in a master list, and can apply one or more of these user-defined categories to an item" (d,
  [category][ms-category]).

### 4.8 iCalendar

- `CATEGORIES` "is used to specify categories or subtypes of the calendar component", as a comma-separated list (d,
  [RFC 5545 §3.8.1.2][rfc5545-cat]). `COLOR` "specifies a color that clients MAY use" (d, [RFC 7986
  §5.9][rfc7986-color]). Neither blocks time; that is `TRANSP` (25 Nov §5).

### 4.9 Holiday data: Nager.Date types

- Nager's types: `Public` "Public holiday"; `Bank` "banks and offices are closed"; `School` "schools are closed";
  `Authorities` "Authorities are closed"; `Optional` "Majority of people take a day off"; `Observance` "Optional
  festivity, no paid day off" (d, [README][nager-readme]).
- v4 returns `holidayTypes` and `nationalHoliday` per day. Belarus 2027: ten days, each `["Public"]` and
  `nationalHoliday: true` (f, [v4 BY 2027][nager-v4-by]). v3 had `types` and `global` (25 Nov §8).

### 4.10 Public holiday, observance, company day off, bridge day

| Kind | How systems tell it apart | Blocks in schedulers? | Here |
| --- | --- | --- | --- |
| Public holiday | Nager `Public`; Google "Public holidays"; a holiday-calendar event (Workday, BambooHR `holiday`) | Only if the person opts in: holiday calendars are free all-day events (25 Nov §6: Reclaim, Motion, SkedPal) | `holiday` |
| Observance | Nager `Observance` ("no paid day off"); Google "Other observances" | No | `note` |
| Optional or floating holiday | Nager `Optional`; Workday "floating holiday" is a time off type (4.1) | Only if taken | `off` when taken |
| Company day off | a company holiday in the company calendar (BambooHR, Workday) | As public holidays | `off`: the employer's, not the state's |
| Bridge day | In Belarus the government moves a working day to a Saturday by resolution; lists miss it (25 Nov §8) | — | the freed weekday is `holiday`, added by hand; the worked Saturday changes nothing unless the plan studies then |

### 4.11 What recurs across vendors

| | Workday | SAP SF | BambooHR | Personio | Shifts |
| --- | --- | --- | --- | --- | --- |
| Vacation | "vacation time" | not read | "vacation" | `paid_vacation` | Vacation |
| Sick | "Sick time" | not read | "sick leave" | `sick_leave` | Sick day |
| Unpaid | not read | not read | not read | `unpaid_vacation` | Unpaid |
| Parental, long leave | leave of absence | leave time type (s) | not read | `maternity_parental_leave` | Parental leave |
| Public duty | jury duty | not read | not read | `public_duty` | `juryDuty` icon |
| Remote or offsite | not read | Attendance class (s) | not read | `offsite_work` | `globe` icon |
| Holidays | holiday calendar | holiday calendar (s) | `holiday` entry | not read | not read |
| Unit | days or hours per type | days or hours, fractions (s) | hours or days | day or hour | times, or All Day |

What carries over (inferred):

- **Vacation and sick recur everywhere**; the rest serves pay or law. Paid and unpaid are payroll facts. The plan's
  only "balance" is the weekly budget, so that axis is dropped.
- **Ahead vs after:** requests go through approval (Shifts, Personio `approval_required`); sick carries a certificate
  deadline (Personio). That is the line between `off` and `sick`.
- **Units:** whole days, or times within a day. The half day without times belongs to day-based balances, so the
  plan uses times (#3).
- **Blocking vs label:** HR files remote work under absences (Personio) or attendance (SAP). Calendars do not
  (Google `workingLocation` is transparent; Outlook counts `workingElsewhere` as free). The plan follows the
  calendars: a travel day is a label.

## 5. Open questions only the owner can answer

1. **Vacation:** one `off` category with the name "Отпуск" (proposed), or its own category, for a yearly count of
   vacation days?
2. **Sick spells:** may one be open-ended ("from today, until I say"), with the plan treating the coming days as off,
   or is it always recorded with an end date that you extend?
3. **Half days:** do you want "half a day off" without hours, that halves the day's study capacity? Or are exact busy
   hours (#3) enough (proposed)?
4. **Export:** should days off be written to Google and Outlook at all? If yes: as free markers with a neutral title
   (proposed), or as Away (`oof`) in Outlook, which Google cannot match from the plan's calendars?
5. **Labels:** which do you want: birthdays, travel days, observances? If none, ship four categories and drop `note`.
6. **Worked Saturdays** (the government's transfers): does a worked Saturday at your job take that week's Saturday
   buffer away from the plan?

## 6. Sources

HR and workforce: Workday [overview][wd-overview] · [leave of absence][wd-loa] · [time off types][wd-types] ·
[administration][wd-admin] · [calendar events][wd-calevents]; SAP (s) [KBA 2803973][sap-kba-half] · [KBA
2456944][sap-kba-hours] · [SAP Learning][sap-loa] · [community][sap-holiday]; BambooHR [time off types][bhr-types] ·
[Who's Out][bhr-whosout]; Personio [time-off types][pers-types] · [v2 absence types][pers-v2] · [type
configuration][pers-config] · [deprecation][pers-deprecated] · [consolidation][pers-consolidation] ·
[time-offs][pers-timeoffs] · [absence periods][pers-periods]; Microsoft Graph Shifts [timeOffReason][ms-reason] ·
[timeOff][ms-timeoff] · [timeOffItem][ms-timeoffitem] · [timeOffRequest][ms-timeoffrequest] ·
[openShift][ms-openshift]; Shifts help [settings][shifts-settings] · [request time off][shifts-request].

Calendars: Google [events][g-events] · [event types][g-types] · [status events][g-status] ·
[holidays][g-holidays]; Microsoft Graph [event][ms-event] · [outlookCategory][ms-category]; RFC 5545
[§3.8.1.2][rfc5545-cat] · [§3.8.1.3][rfc5545-class]; [RFC 7986 §5.9][rfc7986-color].

Holiday data: Nager.Date [README][nager-readme] · [v4 BY 2027][nager-v4-by]; the rest in 25 Nov §8 and §10.

## 7. What could not be verified

- **SAP SuccessFactors.** help.sap.com, SAP Learning, the KBAs and the community blog answered 403 or 404 to the
  fetch tool. Every SAP claim is (s), and the classification snippet showed no KBA number.
- **Personio.** The help centre answered 403. The v1 type list says `public_duty` and `strike_and_lockout`, while the
  January 2025 changelog names `public_duties` and `strike_lockout`; the live values were not checked.
- **BambooHR.** The help centre needs a login. The API reference was read; whether a type is paid is not in it.
- **Workday.** Only public doc.workday.com pages were read, no API schema. Paid or unpaid is not stated there.
- **Google.** Whether `eventType: birthday` may be created on a secondary calendar, and which users get status
  events ("some Google Calendar users"), are not stated.
- **Outlook.** Forum posts say only the default calendar feeds free/busy, so `showAs` on the plan's own calendar
  would not change availability; no Microsoft page was found. What Outlook shows for a category missing from the
  master list was not checked.
- **Clients.** How Google, Outlook and Apple Calendar show `CATEGORIES`, `COLOR` and `CLASS` from a subscribed feed
  was not tested.
- **Method.** WebFetch summarises a page with a small model, so a few quotes are fragments of one sentence. The RFC
  lines and the Nager README table were checked in the raw text. No product was used hands-on, and the proposed
  changes were not prototyped.

[wd-overview]: https://doc.workday.com/workday-education/en-us/course-manuals/absence-for-administrators/absence-management-overview.html
[wd-loa]: https://doc.workday.com/workday-education/en-us/course-manuals/absence-for-administrators/leave-of-absence.html
[wd-types]: https://doc.workday.com/admin-guide/en-us/human-capital-management/absence/time-off/set-up-time-off/dan1370796792848.html
[wd-admin]: https://doc.workday.com/workday-education/en-us/course-manuals/absence-for-administrators/absence-management-administration.html
[wd-calevents]: https://doc.workday.com/admin-guide/en-us/manage-workday/tenant-configuration/calendars-and-schedules/dan1370796356811.html
[sap-kba-half]: https://userapps.support.sap.com/sap/support/knowledge/en/2803973
[sap-kba-hours]: https://userapps.support.sap.com/sap/support/knowledge/en/2456944
[sap-loa]: https://learning.sap.com/courses/sap-successfactors-time-management-academy/handling-leave-absences
[sap-holiday]: https://community.sap.com/t5/human-capital-management-blogs-by-sap/public-holidays-in-sap-successfactors-time-management-latest-enhancements/ba-p/13563140
[bhr-types]: https://documentation.bamboohr.com/reference/list-time-off-types
[bhr-whosout]: https://documentation.bamboohr.com/reference/list-whos-out
[pers-types]: https://developer.personio.de/v1.0/reference/get_company-time-off-types
[pers-v2]: https://developer.personio.de/reference/get_v2-absence-types
[pers-config]: https://developer.personio.de/changelog/absence-api-absence-type-configuration
[pers-deprecated]: https://developer.personio.de/changelog/attributes-deprecated-v1-get-absence-types
[pers-consolidation]: https://developer.personio.de/changelog/time-offabsence-type-consolidation-and-improvements-v1-and-v2-api
[pers-timeoffs]: https://developer.personio.de/v1.0/reference/post_company-time-offs
[pers-periods]: https://developer.personio.de/v1.0/reference/post_company-absence-periods
[ms-reason]: https://learn.microsoft.com/en-us/graph/api/resources/timeoffreason?view=graph-rest-1.0
[ms-timeoff]: https://learn.microsoft.com/en-us/graph/api/resources/timeoff?view=graph-rest-1.0
[ms-timeoffitem]: https://learn.microsoft.com/en-us/graph/api/resources/timeoffitem?view=graph-rest-1.0
[ms-timeoffrequest]: https://learn.microsoft.com/en-us/graph/api/resources/timeoffrequest?view=graph-rest-1.0
[ms-openshift]: https://learn.microsoft.com/en-us/graph/api/resources/openshift?view=graph-rest-1.0
[shifts-settings]: https://support.microsoft.com/office/manage-settings-in-shifts-1aef353d-e2df-4661-abdd-4014cb57f17b
[shifts-request]: https://support.microsoft.com/office/02cc8d31-80c6-4dbb-8124-4bd90ef70759
[g-events]: https://developers.google.com/workspace/calendar/api/v3/reference/events
[g-types]: https://developers.google.com/workspace/calendar/api/guides/event-types
[g-status]: https://developers.google.com/workspace/calendar/api/guides/calendar-status
[g-holidays]: https://support.google.com/calendar/answer/13748345
[ms-event]: https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0
[ms-category]: https://learn.microsoft.com/en-us/graph/api/resources/outlookcategory?view=graph-rest-1.0
[rfc5545-cat]: https://www.rfc-editor.org/rfc/rfc5545#section-3.8.1.2
[rfc5545-class]: https://www.rfc-editor.org/rfc/rfc5545#section-3.8.1.3
[rfc7986-color]: https://www.rfc-editor.org/rfc/rfc7986#section-5.9
[nager-readme]: https://github.com/nager/Nager.Date#holiday-types
[nager-v4-by]: https://nagerholidays.com/api/v4/Holidays/BY/2027
