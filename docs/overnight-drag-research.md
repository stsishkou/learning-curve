# Dragging an event that spans days: research

3 December 2026. How calendars let a person move and resize, in a week grid, a timed event that crosses midnight
and is therefore drawn as one part per day. It backs the rules the week grid keeps
(`.claude/skills/planner-scheduling/features/calendar-views.md`, Rules that hold).

## What we had

Commit `6cf0cd7` (1 December) drew an event that crosses midnight on both days and turned its drag off: the drag
code knew one day column, so a move would have cut the event at midnight. Only the first chip of a multi-day
all-day event could be dragged. The owner reported the result on 3 December: "interaction is stop with it".

## What others do

| Source | Behaviour |
|---|---|
| [super-calendar, Drag, resize & create](https://super-calendar.afonsojramos.me/guides/dragging) | "Dragging any day's segment of the resulting multi-day event moves the whole thing, so it never gets clipped to the day you grabbed." A move keeps its duration and may run into the next day. Grips at the top and the bottom change the start and the end. |
| [objectui #11037](https://github.com/objectstack-ai/objectui/issues/11037) and [its fix](https://github.com/objectstack-ai/objectui/pull/11057) | The bug: a 22:00–02:00 event moved to 10:00 was saved as 10:00–12:00, because the move used the length of the grabbed part. The fix keeps the event's own length and the grab offset from its own start, and the preview uses the same computation as the drop. An event inside one day is still held inside the drop day. |
| [mailroom #127](https://github.com/jonspinks/mailroom/pull/127) | "Events over several days move as a whole from any of their pieces. Changing their length still needs the editor." |
| Thunderbird [533414](https://bugzilla.mozilla.org/show_bug.cgi?id=533414), [392194](https://bugzilla.mozilla.org/show_bug.cgi?id=392194) | The drag shadow must cover the whole event across days, not the grabbed part, and show both the start and the end time while it is held. |
| [FullCalendar](https://fullcalendar.io/docs/eventResizableFromStart) | The parts of an event carry `isStart` and `isEnd`. Resizing from the start exists and is off by default. `nextDayThreshold` does not apply to the time grid. |
| [Teamup](https://calendar.teamup.com/kb/ongoing-event-across-weekend/) | A square corner says the event continues; a rounded one says it starts or ends there. |
| [DHTMLX Scheduler, `all_timed`](https://docs.dhtmlx.com/scheduler/api/config/all_timed/) | By default an event shorter than 24 hours that crosses midnight is drawn in the time grid, not as a bar above it. |
| [Sunsama roadmap](https://roadmap.sunsama.com/improvements/p/display-events-that-cross-midnight-on-calendar-at-the-times-they-occur) | People ask for the Google Calendar display: the event at its real hours, rolling over into the next day. |

Not confirmed by a source: the help pages of Google Calendar and Apple Calendar do not describe dragging an
overnight event.

## The pattern

1. Any part moves the whole event.
2. The length is the event's own, and the grabbed point stays under the pointer.
3. While it is held, every day it would cover shows it, with the whole range of time.
4. An edge is offered only where the event really starts or ends.
5. A flat edge marks the cut at midnight.

## What the week grid does now

- Either part of an event that spans days carries it, by pointer, by a long press and by Alt + arrows. A multi-day
  all-day event goes by any of its chips.
- The held event is drawn in every day it covers. An event that crosses midnight lands where it is dropped; an
  event inside one day stays inside the hours drawn, as before.
- The first part has the start edge and the last part the end edge. Each is pulled inside its own day.
- The parts are flat at midnight, light up together under the pointer and are ringed together while the card is
  open.

Left out on purpose at first: an event inside one day was not dragged over midnight to become an overnight one, and
its times were typed in its card. Superseded on 3 December: such a drag is allowed when the grid draws midnight
(`docs/overnight-sessions-research.md`).
