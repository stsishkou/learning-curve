# Event selection rules

Reviewed: 2026-12-09 at fb6bae7. Prefix: SEL. Why and how: `docs/multi-select-research.md` and the design
`docs/superpowers/specs/2026-12-09-event-multi-select-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

Selecting several events in the week, work week, day and month grids, and moving them together. How one event is
dragged, resized and moved with the keys is in the calendar views leaf, Rules that hold; the List view keeps its own
checkboxes. Touch has no selection yet.

## Terms

- **selection**: the events picked in a grid, as occurrences; empty when nothing is picked.
- **member**: an event in the selection.
- **modifier click**: a click with Cmd (Mac), Ctrl or Shift held.
- **box**: a rectangle drawn with Shift held, from a press on empty time in the week grid to the pointer.
- **group move**: moving every member by one shift of whole days and, for timed members, a time of day.

## Picking

- **SEL-modifier-toggles** (planned) A modifier click on an event adds it to the selection, or takes it out when it is
  a member, and opens no event card.
  Open: the design's build.
- **SEL-box-adds** (planned) Releasing a box adds every timed event it touches to the selection, whatever day columns
  it crosses; a drag on empty time without Shift still draws a new event.
  Open: the design's build.
- **SEL-key-toggles** (planned) Shift+Enter or Shift+Space on a focused event toggles it, as a Shift-click does.
  Open: the design's build.
- **SEL-not-busy** (planned) Busy blocks of connected calendars are never members, and nothing can be picked while
  the plan cannot be edited or a re-balance preview is shown.
  Open: the design's build.

## Ending

- **SEL-esc-clears** (planned) Esc clears the selection, unless a drag is in progress, which Esc gives up instead, or
  a dialog is open, which Esc closes instead.
  Open: the design's build.
- **SEL-plain-click-clears** (planned) A plain click on an event clears the selection and opens its card; a plain
  click on empty time clears it.
  Open: the design's build.
- **SEL-turn-clears** (planned) Turning the period by hand or switching the view clears the selection; a turn made by
  a dragged group keeps it.
  Why: a selection kept out of sight looks stuck (Thunderbird bug 1737569).
  Open: the design's build.
- **SEL-follows-move** (planned) After a group move the selection holds the same events in their new slots; a member
  whose event is gone or was moved by another change drops out.
  Open: the design's build.
- **SEL-undo-clears** (planned) An undo or a redo clears the selection.
  Why: a selection kept through an undo points at slots its events have left, or keeps part of the group.
  Open: the design's build.

## Moving

- **SEL-drag-moves-all** (planned) Dragging a member moves every member by the same shift, each drawn at its landing
  slot while the pointer is down.
  Open: the design's build.
- **SEL-other-drag-alone** (planned) Dragging an event that is not a member moves it alone and clears the selection.
  Open: the design's build.
- **SEL-stops-whole** (planned) A group drag's time of day stops where the first one-day timed member would leave
  the hours drawn, or cross a midnight the grid does not draw; members that span days do not limit it.
  Open: the design's build.
- **SEL-pull-leads** (planned) A group held at the top or the bottom of the hours scrolls and grows them as one event
  does, led by its earliest-starting member going up and its latest-ending member going down.
  Open: the design's build.
- **SEL-all-day-days** (planned) An all-day member moves by the whole days of the shift only.
  Open: the design's build.
- **SEL-repeat-alone** (planned) A repeat in a group move moves only that day's occurrence, without asking which
  repeats.
  Open: the design's build.
- **SEL-one-step** (planned) A group move is one `events.move` change with a move per member, one undo step; a shift
  of zero sends nothing.
  Open: the design's build.
- **SEL-keys-move-group** (planned) Alt+←/→ on a focused member move the group a day and Alt+↑/↓ thirty minutes, with
  no limit beyond one event's; Alt+Shift+↑/↓ and Delete still act on the focused event alone.
  Open: the design's build.
- **SEL-view-follows** (planned) A move by the bar or the keys that leaves no member in the period on screen turns
  the calendar to the period of the earliest member, and keeps the selection.
  Open: the design's build.
- **SEL-bar-moves** (planned) The selection bar's −1 day, +1 day and +7 days move the group without a drag.
  Open: the design's build.
- **SEL-month-days** (planned) In the month grid a member dragged to another day moves the group by those whole days.
  Open: the design's build.

## Seeing it

- **SEL-mark-distinct** (planned) A member has a selected mark unlike the focus ring and unlike the ring of an open
  card.
  Open: the design's build.
- **SEL-bar-in-place** (planned) While there is a selection, the selection bar takes the place of the calendars line,
  at its height, so the grid does not move.
  Open: the design's build.
- **SEL-bar-tells-how** (planned) The selection bar says how to move the group and how to clear it.
  Why: the owner, 9 Dec: "need to keep somewhere helper for clear understanding how to use".
  Open: the design's build.
- **SEL-announced** (planned) A live region present on the page at all times says the count when it changes and how
  many events moved after a group move.
  Open: the design's build.
