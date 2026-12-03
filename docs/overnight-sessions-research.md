# Overnight study sessions: research

3 December 2026. How established calendars, schedulers and time trackers handle a session that starts at 23:00 and
ends at 01:00: typing it, dragging it, keeping study hours past midnight, counting it toward a day, and timing it.

## Sources

| Source | What it shows |
|---|---|
| Thunderbird, [`dateTimeControls2State`](https://searchfox.org/comm-central/source/calendar/base/content/item-editing/calendar-item-iframe.js#1062) and [its message](https://searchfox.org/comm-central/source/calendar/locales/en-US/calendar/calendar.ftl#37) | Changing the start moves the end "so the event/task's duration stays the same". An end before the start is refused: the dialog restores the previous times and says "The end date you entered occurs before the start date". |
| Apple EventKit, [`datesInverted`](https://developer.apple.com/documentation/eventkit/ekerror/code/datesinverted) | An error: "The event's end date occurs before its start date." The API does not move the end to the next day. |
| Google Calendar API, [Event resource](https://developers.google.com/workspace/calendar/api/v3/reference/events) | `start` is "(inclusive)", `end` is "(exclusive)". |
| Apple, [multiday events in Calendar on Mac](https://support.apple.com/guide/calendar/icl1018/mac) | An event may "start at a specific time on one day and end at a specific time on another day". In Week view, "drag from the start time to the end time. You can drag across multiple days." |
| PeopleForce, [overnight shift tracking](https://help.peopleforce.io/en/articles/15131028-overnight-shift-tracking-across-midnight) | An end on the next day shows "a small warning and a **+1** indicator". The shift is "one continuous record" and "will not be automatically broken at midnight". Its hours are "assigned to the day the shift started". |
| FullCalendar, [`EventDragging.ts`](https://github.com/fullcalendar/fullcalendar/blob/v6.1.15/packages/interaction/src/interactions/EventDragging.ts#L438-L480) | A drop shifts the start and the end by the same delta, from any slot to any slot of the time grid. The length is kept, so a two-hour event dropped at 23:00 ends at 01:00 the next day. |
| FullCalendar, [`EventResizing.ts`](https://github.com/fullcalendar/fullcalendar/blob/v6.1.15/packages/interaction/src/interactions/EventResizing.ts#L244-L269) | A resize moves the end to the slot under the pointer, in any day column. The only rule of its own is that the end stays after the start; `eventConstraint` and the like still apply. |
| FullCalendar, [`slotMaxTime`](https://fullcalendar.io/docs/slotMaxTime) and [its test](https://github.com/fullcalendar/fullcalendar/blob/v6.1.15/tests/src/event-render/maxTime.ts) | `slotMaxTime` is the exclusive end of each day column, "24:00:00" by default. The test sets `'26:00'` and expects an event Wednesday 00:00–02:00 to be drawn twice: at the foot of Tuesday's column and at the top of Wednesday's. |
| Schedule-X, [`dayBoundaries`](https://schedule-x.dev/docs/calendar/configuration) and [`position-in-time-grid.ts`](https://github.com/schedule-x/schedule-x/blob/e21b2c2fc0463a565b0a0ac3ff7602cb39b5172b/packages/calendar/src/utils/stateless/events/position-in-time-grid.ts) | A "hybrid" day `{ start: '06:00', end: '03:00' }` "starts at 6am but extends into the next day until 3am": an end earlier than the start means the next day. An event that starts after midnight and before 03:00 goes into the previous day's column. |
| Mobiscroll, [scheduler `startTime` / `endTime`](https://mobiscroll.com/docs/vue/eventcalendar/scheduler) | `'HH:MM+N'` extends the view "into the next day (e.g., '06:00+1')". |
| DHTMLX Scheduler, [`all_timed`](https://docs.dhtmlx.com/scheduler/api/config/all_timed/) | Default `'short'`: an event "that last[s] less than 24 hours (starts one day and ends another)" is drawn in the time grid, not as a bar above it. |
| react-big-calendar, [`showMultiDayTimes`](https://github.com/jquense/react-big-calendar/blob/183783ad45c8b845c2f57c46711c1c4c85047843/src/Calendar.js#L608-L615) | Off by default: a timed event over two days goes to the all-day header unless this is set. |
| Google Calendar, [Set your working hours](https://support.google.com/calendar/answer/7638168?hl=en&co=GENIE.Platform%3DDesktop) | "The start time must be before the end time." "To add more than one time period to your workday, like an overnight shift, click Add." Hours are "a recurring weekly schedule". |
| Cal.com, [`ScheduleComponent.tsx`](https://github.com/calcom/cal.com/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/features/schedules/components/ScheduleComponent.tsx#L568-L595) | The time options run from 00:00 to 23:59 ("allow 23:59"), and the end list starts after the chosen start (`min={value.start}`, line 394). One range cannot pass midnight. |
| Cal.com, [`getWorkingHours`](https://github.com/calcom/cal.com/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/lib/availability.ts#L58-L127) | A row is weekdays plus a start and an end time of day. After a shift into another time zone, the part that runs past midnight is added to the next weekday and the part before it to the previous one. A row whose end comes before its start is skipped. |
| Microsoft KB Q177810, Outlook 97 ([archived copy](https://techshelps.github.io/MSDN/KB/Source/outlook/q177810.htm)) | "Outlook will not allow you to define a Calendar work day that spans midnight." "There is no resolution for this problem." |
| Microsoft Graph, [`workingHours`](https://learn.microsoft.com/en-us/graph/api/resources/workinghours) | One `startTime` and one `endTime` of day for all `daysOfWeek`. Nothing on crossing midnight. |
| Reclaim, [Set your scheduling hours](https://help.reclaim.ai/en/articles/3600766-set-your-scheduling-hours) | A time window per selected day, several ranges per day. Nothing on ends after midnight. |
| [RFC 7953](https://www.rfc-editor.org/rfc/rfc7953#section-3.1), calendar availability | An `AVAILABLE` period has a DATE-TIME start and end and may repeat by `RRULE`, so one weekly period can end on the next day. The RFC's own examples stay inside one day. |
| Toggl, [Support on its forum](https://community.toggl.com/t/time-entries-spanning-multiple-days-dont-show-up-properly-in-reports/438) | In reports, "time entries are allocated to the start date by design"; an entry "will count towards the day it was started". |
| Toggl, [desktop app](https://docs.toggl.com/toggl-2-0-desktop-app) | For the live Today total: "When an entry runs past midnight, only the time after midnight counts toward today." Idle detection asks after 1 to 480 idle minutes, 10 by default. |
| Anki, [Next day starts at](https://docs.ankiweb.net/preferences.html) | Default 4 AM: it "ensures that if you're studying around midnight, you won't have two days' worth of cards shown to you in one session". |
| ActivityWatch, [Start of day](https://github.com/ActivityWatch/aw-webui/blob/fd5660856c5179079c5dbf2c6e0a5b0f04ece348/src/i18n/locales/en.ts#L111-L114) | "The time at which days 'start', since humans do not always go to bed before midnight. Set to 04:00 by default." |
| Sunsama, [FAQ](https://help.sunsama.com/docs/faq) | "At midnight, any uncompleted task will roll over to the next day." Rollover cannot be turned off. |
| Google Calendar, [Time Insights](https://support.google.com/calendar/answer/10738043?hl=en) | Only events that are "less than 8 hours long" (and meet other rules) count. Nothing on which day an overnight event counts toward. |
| [RFC 5545 §3.6.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1), [§3.8.2.2](https://www.rfc-editor.org/rfc/rfc5545#section-3.8.2.2) | `DTEND` is "the non-inclusive end of the event" and "MUST be later in time than" `DTSTART`. A DATE-TIME start with no end ends at that same moment. |
| [RFC 5545 §3.3.10](https://www.rfc-editor.org/rfc/rfc5545#section-3.3.10) | A repeat rule takes its instance start times from `DTSTART`: a weekly session belongs to the weekday it starts. |
| [RFC 8984 §5.1.2](https://www.rfc-editor.org/rfc/rfc8984#section-5.1.2), JSCalendar | An event is a start plus a "zero or positive duration"; the end is the start plus the duration. |
| Toggl, forum threads [3207](https://community.toggl.com/t/why-did-i-get-an-email-saying-my-timer-is-still-running/3207) and [4104](https://community.toggl.com/t/make-your-timer-is-still-running-emails-configurable/4104) | The email quoted by a user: "has been running for over 8 hours, and is still going". Toggl Support: the reminders cannot be configured, only turned off. |
| Clockify, [idle detection and reminders](https://clockify.me/help/track-time-and-expenses/idle-detection-reminders) | Idle mode after "no mouse movement or keyboard strokes for X minutes". Auto-stop when the browser closes or at a set time, or on Mac when the screen locks or the computer sleeps. Nothing on midnight. |
| Harvest, [Running timer reminder](https://support.getharvest.com/hc/en-us/articles/14782906781197-Mobile-app-Running-timer-reminder) | A phone alert once a running timer passes a length the person sets. Read through the search index: the page refuses automated reading. |

Not confirmed by a source:

- What Google Calendar, Outlook on the web, new Outlook and Apple Calendar do when the end time typed is before the
  start on the same date, whether they show a length or "+1 day", and whether a new start keeps the length. Their
  help pages do not say. Outlook 97 showed the same "end date … before the start date" message for working hours.
- Dragging a one-day event past midnight in Google Calendar, Outlook or Apple Calendar.
- Hours past midnight in Motion, Clockwise, Akiflow, Todoist, TickTick, Microsoft Bookings, Google appointment
  schedules and Calendly. The only Calendly answer found ("Calendly does not support booking meetings that cross-over
  the midnight hour") is from a community member, not from Calendly.
- Which day Clockify and Harvest count an overnight entry toward; a day-start setting in Things or TickTick; how
  Apple Health and Oura date a night's sleep (Oura's page on its "Sleep Day" did not load).
- Any tracker that treats crossing midnight as a sign of a forgotten timer. None was found.

## The pattern

1. The end must come after the start. Where a form gets an earlier end, the tools found either refuse it
   (Thunderbird, EventKit) or read it as the next day and mark it "+1" (PeopleForce). A new start keeps the length.
2. Grid libraries let a move or a resize cross midnight. A move keeps the length; a resize only keeps the end after
   the start.
3. Hours past midnight are drawn either as a second part in the next column (the default everywhere) or by
   stretching the previous day's column past 24:00 (FullCalendar `'26:00'`, Schedule-X `06:00`–`03:00`, Mobiscroll
   `+1`). Stretched columns that also start at midnight draw an event in those hours twice (FullCalendar);
   Schedule-X starts its columns at 06:00 to avoid that.
4. Working hours in consumer tools stop at midnight: an overnight shift becomes two periods (Google, Cal.com,
   Outlook). One window across midnight exists only where the end carries its own date (RFC 7953) or a marked next
   day (Schedule-X: end before start; Mobiscroll: `+1`). It then belongs to the weekday it starts.
5. An overnight item counts toward the day it starts (Toggl reports, PeopleForce), or the day starts at 04:00 rather
   than at midnight (Anki, ActivityWatch). A split at midnight shows up in a live "today" total (Toggl desktop) and
   in tools without overnight items (Sunsama).
6. A forgotten timer is caught by its length (Toggl at 8 h, Harvest at a set length) or by idle input (Toggl,
   Clockify), not by the clock passing midnight.

## What this means for learning-curve

1. **Event form.** An end time earlier than the start on the same date means the next day. Show "+1" by the end
   and the length (`2 h`) beside it. A new start moves the end and keeps the length, as Thunderbird does. An end
   equal to the start stays an error (RFC 5545). Store full local date-times as now, never the "+1". A form-typed
   overnight event is shorter than 24 h; a longer one needs the end date.
2. **Drag and keys.** Drop the rule kept in `docs/overnight-drag-research.md` that an event inside one day stays
   inside the drop day. A move keeps the length and may land past midnight; the end edge may be pulled into the next
   day's column, the end always after the start; Alt + arrows step across midnight. Keep the two parts cut at
   midnight. Columns past 24:00 would draw the event twice unless the grid also started later, as Schedule-X does.
3. **Study windows.** Keep one entry `{ day, from, to }`, with `to` earlier than `from` meaning the next day
   (Schedule-X's shape). It belongs to the weekday it starts. Do not split it at midnight as Google and Cal.com do:
   here a weekday without a window is not a study day (`studyTimeOf`), so a split would make Wednesday a study day
   for one hour. Re-balance and the free-slot finder expand each window into a dated range (Tuesday 22:00 to
   Wednesday 01:00), as an RFC 7953 period is, and a session fits inside one range. A window ends by 04:00; expanded
   windows must not overlap; `24:00` stays valid. Change the schema, the guide and `parseChange` together.
4. **Which day counts.** A session counts toward the day it starts, and the study day starts at 04:00, not at
   midnight (Anki, ActivityWatch). Then 23:00–01:00 and 00:30–01:30 on Tuesday night are both Tuesday's: for the
   daily limit, for days off (a Wednesday off does not forbid them) and for the weekly budget (Sunday night stays in
   its week). Never split a session at midnight to count it. Put the rule in one `plan-domain` helper and keep 04:00
   a constant until a setting is asked for.
5. **Focus stopwatch.** No tracker found treats midnight as the sign of a forgotten timer, and a planned 23:00–01:00
   session would set it off every time. Drop the `overnight` test from `longRun` and keep "longer than twice the
   plan". If a clock test is still wanted, use the 04:00 day start, not midnight.

## What was built

The owner's ask on 3 December: a session started at 23:00 and finished at 01:00 "should not be an error". Points 1
to 3 were built as written, with these differences:

- **The form shows "ends the next day" with the length** rather than "+1": the hint says what it means in all three
  languages.
- **The end edge is still pulled inside its own day.** A drag of the whole event, the keys, Move to and the card all
  cross midnight; stretching the end into the next column is left open.
- **A study window is not capped at 04:00.** It starts before midnight and is shorter than a day; windows of one
  weekday keep a gap, and windows of two weekdays may touch but never overlap.

Two were decided otherwise:

- **Point 4: the windows decide the day, not a 04:00 boundary.** A moment after midnight inside a window that opened
  the evening before counts toward that evening (`studyDayOf`); any other moment counts toward the date it falls on.
  This gives the same answer as 04:00 for a night window, and keeps an early-morning window such as 03:30–05:00 on
  its own date, where a person who set it expects it. Days off, the day limit, the weekly budget, the rhythm and the
  plan's warnings all count this way (RB-study-day-of in `docs/specs/rebalance-room.md`).
- **Point 5: the midnight question is narrowed, not dropped.** Finish asks about a run that ended on a later date
  than the planned session ends, as well as about one longer than twice the plan. A session planned for 23:00–01:00
  and finished at 01:10 asks nothing; a stopwatch left running from the evening into the next morning still asks.
