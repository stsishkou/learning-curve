# Select several events and move them together

Status: approach A picked by the owner on 2026-12-09, with the research's refinements ("Recommendations are fine").
Size: a project in the planner module, with one domain helper. Research: `docs/multi-select-research.md`.

## Intent

The owner, 2026-12-09: "add ability to multiselect events for moving for now, later I would expect to have a delete
action, but not for now … learn best approaches for implement great UI/UX for multiselect and moving multiple events
as currently there is a feature for moving a single event".

Why, in their words: "I am going to move it, when I understand that some time should be busy with another activity
and when I have 2 events in a row (for instance), or several events with some breaks between them, I would like to
shift them to the weekend, to day before, or move some events forward, but another events from another day backward.
So, need to have approach to select multiple simultaniously and working with selected group by one
selection/deselection".

And: "Recommendations are fine, need to keep somewhere helper for clear understanding how to use".

So: a group is picked in one go and cleared in one go; it moves as one, keeping the gaps between its events; moving one
day's events forward and another day's back is two groups, two moves, two undo steps.

## Goals

- In the week, work week and day grid, and in the month grid, several events can be selected and moved together.
- The group keeps its shape: every member moves by the same days and time.
- A move of the group is one change and one undo step.
- How to select and move is written where the person meets it: in the selection bar, in the grid's help, and in the
  keyboard shortcuts list.
- The selection takes more actions later (Delete first) without a new model.

## Non-goals

- Delete, mark done, copy or change the calendar of a selection. The bar leaves room for them.
- Selecting on touch. A Select mode (approach B) comes with the phone work; long press stays "pick up one event".
- Resizing several events at once: an edge still changes one event.
- A box selection in the month grid, Select all (Cmd/Ctrl+A), and a "Move to date…" command for the group.
- Selecting in the Year view or the timeline. The List keeps its own checkboxes and bar.
- A new kind of `PlanChange`: the group move is the existing `events.move`.

## Anti-goals

- A selection that looks stuck: one that survives where the person cannot see it, or cannot be cleared at a glance
  (Thunderbird bug 1737569, in the research).
- A modifier click that also opens the event card, or a drag of the group that moves only the grabbed event
  (FullCalendar #3823, #7869).
- Any change to what a plain click, a plain drag on empty time, a long press or the existing keys do.
- The grid jumping when a selection starts or ends.

## Approaches

- **A. Mouse with modifier keys (picked).** Cmd/Ctrl/Shift-click toggles an event; Shift-drag on empty time draws a
  box; dragging any selected event moves all; Alt+arrows move the group; a bar shows the count and actions.
  Fast on a laptop, where the owner plans; the keys are hidden, so the helper teaches them.
- **B. A Select mode** behind a toolbar button: clicks toggle, a drag on empty time draws the box. Visible and works
  on touch, one more step each time. Left for the phone work, on the same selection model.
- **C. Both at once.** More to build now for a touch use the owner has not asked for.

## Design

### Terms

- **selection**: the events picked in the grid, as occurrences. Empty means no selection.
- **member**: an event in the selection.
- **group move**: moving every member by one shift: whole days, and for timed members a time of day too.

### Starting and changing a selection (week, work week, day)

- Cmd-click (Mac) or Ctrl-click (elsewhere) on an event adds it to the selection, or takes it out if it is in.
  Shift-click does the same (Fantastical and Notion Calendar's meaning; a "range" is unclear in a time grid).
- A modifier click never opens the event card. The card is a modal dialog: while it is open the grid is inert and a
  click outside only closes it, as today, so a selection starts once the card is closed.
- Shift-drag on empty time draws a box from the press to the pointer, across day columns. On release every timed
  event the box touches (any part of an event that spans days counts) is added to the selection. A plain drag on
  empty time still draws a new event; a double click still creates one.
- With the keyboard, Shift+Enter or Shift+Space on a focused event toggles it, as Shift-click does (Enter and Space
  click a button; Shift adds, as with the mouse).
- All-day chips are selected by a modifier click; the box covers the hours only.
- Busy blocks of connected calendars cannot be selected. Nothing can be selected while a re-balance preview is shown
  or the plan cannot be edited.

### Ending a selection

- Esc clears it, unless a drag is in progress (then Esc gives the drag up, as today) or a dialog is open (Esc closes
  the dialog only).
- ✕ in the bar clears it.
- A plain click on an event clears it and opens that event's card, as a plain click does today.
- A plain click on empty time clears it (a single click there does nothing today).
- Turning the period by hand (arrows, Today, the date picker) or switching the view clears it. A turn made by a
  dragged group at the edge keeps it.
- After a group move it stays, following its members to their new slots, so a second Alt+→ or a second drag moves
  the same group again. A member whose event is gone or was moved by another change drops out, and the count says so.
- An undo or a redo clears it: the group goes back to where it was and is picked again if wanted. A selection kept
  through an undo would point at slots its events have left, or keep only part of the group.

### Moving the group

- Pressing on a member and dragging moves the whole group. Every member is drawn at its landing slot while the
  pointer is down, as the single drag draws its event; members whose old slot is on screen leave it empty.
- Pressing on an event that is not a member drags that event alone, as today, and clears the selection.
- The shift is whole days (the column under the pointer) plus a time of day snapped to 30 minutes, as the single drag.
  All-day members take the days only.
- The group drag stops as a whole: the single drag's limit (inside the hours drawn, past midnight only where the grid
  draws that edge) holds for every one-day timed member at once, so the time shift is the tightest of their ranges.
  Members that already span days move freely. When the pointer goes past the limit the group waits at it; no member
  is left behind.
- Held at the top or the bottom of the hours, the group scrolls and then grows the hours as one event does
  (`useEdgePull`), led by its leading member: the earliest-starting one going up, the latest-ending one going down.
- Held at the edge of the days, the group turns the period, as one event does today (mouse only).
- Alt+←/→ on a focused member move the group a day; Alt+↑/↓ move it 30 minutes. The keys have no wall of their own,
  as for one event today: the hours grow to hold the result. Alt+Shift+↑/↓ still change the length of the focused
  event alone. Delete still sends only the focused event to the trash.
- When a move made by the bar or the keys leaves no member in the period on screen, the calendar follows the group:
  it turns to the period of the earliest member, and that turn keeps the selection. A move that leaves at least one
  member on screen stays where it is.
- The bar's buttons move the group: −1 day, +1 day, +7 days (the List's actions and words). They are the
  single-pointer way to move without dragging (WCAG 2.5.7).
- A repeat in the group moves only that day's occurrence (`events.move` with its `day`), without asking "this one,
  following, all": the question is for one event. A done session moves like any other.
- The drop sends one `events.move` with a move per member; nothing is sent when the shift is zero.

### The month grid

- Cmd/Ctrl/Shift-click toggles a chip; Shift+Enter or Shift+Space on a focused chip toggles it.
- Dragging a member moves the group by whole days; each member shows a preview chip in its landing day. A chip of an
  event that spans days is a member by any of its chips.
- The same bar, the same ways to clear. No box, no Alt+arrows (the month has none for one event either).

### What it looks like

- A member keeps its colours and gets a selected mark unlike the focus ring and unlike the ring of an open card: a
  2 px outline in the ink colour and a small round ✓ badge at its top-left corner. It must read on done, free and
  checkpoint events, in light and dark, and stay clear of the part counter at the top right.
- During a group drag a badge with the count rides with the grabbed event (Apple's drag badge).
- **The selection bar takes the place of the calendars line** above the toolbar row while there is a selection, as
  the List's bar takes the place of its filter. It has the same height, so the grid does not move. It holds:
  "Selected: N", −1 day, +1 day, +7 days, a short how-to line ("Drag one to move them all · Alt + arrows · Esc
  clears", hidden where it does not fit), and ✕. Later actions go between the moves and ✕. It never covers the grid
  and does not meet the undo bar at the bottom of the window.
- The bar is a `role="group"` named "Actions on the selection", as the List's bar is.
- One visually hidden polite live region (`role="status"`) stays on the page whether or not there is a selection (a
  region mounted with its text is not reliably read). It says "Selected: 3" when the count changes and "Events
  moved: 3" after a group move. A member's button carries "selected" as its `aria-description`: `aria-selected` is not
  allowed on a button, and `aria-pressed` would say a click toggles it, which a plain click does not.

### The helper

- The bar's how-to line, as above: always shown while there is a selection, where the width allows. It is the main
  helper, because the `Hint` marks (?) appear only in the "Explain the page" help mode.
- In help mode the bar also has a `Hint` (?) with the full text: how to add and take out, the box, the keys, Esc,
  and that a repeat moves only that day's occurrence.
- The grid's help (`help_grid`, the (?) in the grid's corner in help mode) gets a paragraph on selecting several:
  how to start a selection, which is what the bar cannot tell before it exists. Its stale line "One repeat of a
  repeating event moves alone" is corrected: one event asks this, following or all; in a group a repeat moves alone.
- The keyboard shortcuts list (`?` key, always there) gets rows for the selection: Cmd/Ctrl/Shift-click, Shift-drag,
  Shift+Enter, Alt+arrows on the group, Esc.
- All text in ru, en and es.

### History and undo

- The group move is one `events.move`, one step, one undo. The undo bar and History name it "Events moved: N" (a new
  message) for an `events.move` that is neither a re-balance nor paced; the List's bulk moves get the same name.

## Where it goes

- `packages/plan-domain/src/core/occurrence-changes.ts`: `moveGroup(members, shift)` returns the `events.move` (a
  repeat with its `day`, an all-day member by days), with tests beside it.
- `modules/planner/src/pages/planner/model/`: the selection state (`use-event-selection.ts`): members by occurrence
  key with a fallback by title and slot (the key of a repeat moved out of its series changes, as the grid's refocus
  already handles), toggle, add many, clear, follow a move, clear on a period or view change.
- `modules/planner/src/widgets/week-grid/`: modifier clicks, the box, the group drag and its limit (a pure function in
  `model/` with tests), the keys, the marks.
- `modules/planner/src/widgets/month-grid/`: modifier clicks, the group drag by days, the marks.
- The bar: one component for the grids, placed by `PlannerPage` in the toolbar's calendars line. Sharing it with the
  List's bar is the builder's call.
- Rules: a new spec `docs/specs/event-selection.md` (prefix SEL), pinned by the tests and stories; the calendar views
  leaf cites it.

## Tests

- Domain: `moveGroup` keeps every member's offset; a repeat gets its `day`; an all-day member moves by days; a zero
  shift is no change.
- Model: the time limit of a group (inside the hours, at a drawn midnight, a member that spans days); following keys
  after a move, a detached repeat found by its slot.
- Stories (WeekGrid, MonthGrid, PlannerPage), each with a `play` that does what the person does: Cmd-click two, drag
  one, both move and one `events.move` is sent; Shift-drag box selects what it touches and a plain drag still creates;
  a modifier click opens no card; a plain click clears and opens; Esc clears and Esc in a drag only gives the drag up;
  Alt+→ moves the group; the bar's +1 day; the group stops at the last hour; a non-member drag moves alone and clears;
  the month drags a group by days; the bar has the calendars line's height; the shortcuts list has the Selection group.
- The real app with Playwright, writes blocked, for the drag (the verification lessons say drags need it).

## Calls made without the owner

Settled after a builder's read of this document, under the owner's standing word to decide and list the calls at the
end:

- A modifier click while an event's card is open does nothing to the selection (the card is modal; changing the
  shared `Modal` to pass the click through was the costlier option).
- A move by the bar or the keys that leaves no member on screen turns the calendar to the earliest member's period.
- A group drag limits its time shift by the single drag's rule over every one-day member; the keys keep the single
  event's freedom.
- Undo and redo clear the selection.
- Shift-click toggles, as Cmd/Ctrl-click does, not a range.
- A repeat in a group moves only that day's occurrence, without the "this, following, all" question.
- The selection stays after a move, and clears on a turn by hand or a view switch.

## Left to the builder

- The exact look of the selected mark and the drag's count badge, inside the constraints above.
- How the box is drawn (a dashed rectangle in the focus colour is the expectation).
- Whether the bar shares code with the List's bar.
- The words in ru, en and es.
