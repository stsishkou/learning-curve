# Selecting and moving several events: research

9 December 2026. How calendars, scheduler libraries and platform guides let a person select several events in a
day, week or month grid and move them together, and how the selection is shown, ended, undone and announced. It
backs the calendar views leaf (`.claude/skills/planner-scheduling/features/calendar-views.md`). Every claim links to
the source that owns it: an official help page, a spec, a library's own docs, source or tracker.

## What we have

- One event at a time in the week, work week and day grid: drag to move with a ghost, pull an edge to resize, drag on
  empty time to create, long press to drag on touch, Alt + arrows to move a focused event (by days, by 15 minutes),
  the week turns when a dragged event is held at the edge, and a click opens the event card beside the event.
- The month grid moves one chip to another day.
- The List view has a checkbox per row and a bulk "move by N days".
- Every change is one undo step, with a short undo bar. Some events are repeats, some are done sessions.
- Delete for a selection comes later, so the selection must take more actions than Move.

## What others do

| Source | Behaviour |
|---|---|
| [Apple Calendar for Mac, Add, modify, or delete events](https://support.apple.com/guide/calendar/add-modify-or-delete-events-icalwr13-events/mac) | "To move several events at once, Command-click the events to select them", then Control-click one of them and choose a calendar. Dragging to another day or time and pulling an edge are described for one event only. |
| [Apple, Select items on your Mac screen](https://support.apple.com/guide/mac-help/select-items-mchlp1378/mac) | Command-click adds items that need not be adjacent; Shift-click selects from the first to the last; dragging from near the first item selects what it passes; Command-click a selected item removes it; Command-A selects all. |
| [Apple Calendar on iPhone](https://support.apple.com/guide/iphone/create-and-edit-events-in-calendar-iph3d110f84/ios) | "touch and hold the event, then drag it to a new time". Touch and hold also offers Copy. No multi-select is described. |
| Google Calendar, [shortcuts](https://support.google.com/calendar/answer/37034?hl=en&co=GENIE.Platform%3DDesktop) and [Delete an event](https://support.google.com/calendar/answer/37113?hl=en&co=GENIE.Platform%3DDesktop) | No shortcut selects several events or moves one; Undo is `z`. "All selected" exists only in the trash ("Delete forever all selected", "Restore all selected"). The grid deletes one event at a time. |
| [Microsoft 365 roadmap 558857](https://www.microsoft.com/releasecommunications/api/v2/m365/558857) | New Outlook for Windows and Teams calendars, rolling out April 2026: "Use Ctrl+click to select individual items, or Shift+click to quickly select a range", then common actions on all; "Click anywhere outside the selection to clear it." |
| [Microsoft 365 roadmap 560698](https://www.microsoft.com/releasecommunications/api/v2/m365/560698) | Multi-select "on calendar surface" in new Outlook, like classic Outlook, to "perform bulk operations like open, copy -paste, delete" and categorize. In development, May 2026. Dragging the group to a new time is not listed. |
| [Microsoft Q&A, community moderator, January 2025](https://learn.microsoft.com/en-us/answers/questions/4710995/how-to-move-a-group-of-events-to-the-next-day) | New Outlook had no way to move a day's remaining events in one action; the asker moved them one by one and reported that it "glitches after a while". |
| Fantastical, [Mac help](https://flexibits.com/fantastical/help/editing-events-and-tasks), [Windows help](https://flexibits.com/fantastical-windows/help/editing-events-and-tasks), [Windows release notes](https://flexibits.com/fantastical-windows/releasenotes), [2.2 blog](https://flexibits.com/blog/2016/08/fantastical-2-2-for-mac-all-the-small-things/) | Mac: "use the shift or command key to select multiple events to drag and drop at once", and the same keys select several to delete. Windows uses Control; 4.0.6 improved "Ctrl + click … for dragging/resizing multiple events at a time". 2016: Shift selects events "to delete, cut, copy, or move in bulk". |
| [Notion Calendar, Bulk edit events](https://www.notion.com/help/manage-your-calendars-and-events) | "Hold shift … then select multiple events." Right-click for actions (colour, block on another calendar). "Drag the events to their desired time slots. They'll all move together." |
| [Cron changelog](https://www.cron.com/changelog) (Cron became Notion Calendar) | 7 Jun 2021: "hold shift or ⌘ when clicking on other objects to add to/remove from the selection"; X toggles the object under the pointer. 14 Jun 2021: "Shows hint when dragging multiple selected objects across a hidden weekend." 25 Oct 2021: Select all visible grid items (⌘A). 14 Feb 2022: "hold shift and draw a box around multiple events", then move, change duration or delete them at once; with repeats, events with participants or read-only events it "smartly prompts you as needed". 5 Apr 2021: deselect by clicking whitespace; 9 Aug 2021: changing time zone deselects. |
| Thunderbird, [calendar-editable-item.js](https://hg.mozilla.org/comm-central/file/tip/calendar/base/content/calendar-editable-item.js), [calendar-multiday-view.js](https://hg.mozilla.org/comm-central/file/tip/calendar/base/content/calendar-multiday-view.js), [bug 1685007](https://bugzilla.mozilla.org/show_bug.cgi?id=1685007) | Ctrl or Cmd + click toggles an event in the selection; a plain click replaces it. The week grid's drag tracks one occurrence (`dragState.dragOccurrence`) and snaps to 15 minutes, or 1 with Shift. Users Ctrl-select several events and delete them; the bug asks what a single-click preview shows when several are selected. |
| [Syncfusion Scheduler, Appointments](https://help.syncfusion.com/scheduler-sdk/react/schedule/appointments), [Accessibility](https://help.syncfusion.com/scheduler-sdk/react/schedule/accessibility) | `allowMultiDrag`, off by default: Ctrl or Cmd + click to select, release the key, drag. "Multiple event drag is not supported on mobile devices." Events from several resources all land on the target's resource. Delete "Deletes one or more selected events". Appointments are `role="button"`. |
| Bryntum Scheduler, [EventSelection](https://bryntum.com/products/scheduler/docs-llm/api/Scheduler/view/mixin/EventSelection.md), [EventDrag](https://bryntum.com/products/scheduler/docs-llm/api/Scheduler/feature/EventDrag.md), [EventDragSelect](https://bryntum.com/products/scheduler/docs-llm/api/Scheduler/feature/EventDragSelect.md) | `multiEventSelect`: CTRL/CMD + click, keys configurable. `deselectAllOnScheduleClick: false` keeps the selection on an empty click; `maintainSelectionOnDatasetChange` keeps it across a data reload. "Events that are selected, but not visually accessible, are not included in drag operations." The marquee is "Incompatible with the EventDragCreate and the Pan features"; CTRL/CMD extends it. |
| DayPilot, [Scheduler multi-selecting](https://doc.daypilot.org/scheduler/event-multi-selecting/), [multi-moving](https://doc.daypilot.org/scheduler/event-multi-moving/), [Calendar selecting](https://doc.daypilot.org/calendar/event-selecting/) | Ctrl + click toggles; Shift + drag draws a rectangle (opt-in). Drag one selected event to move all; handlers get every event in `args.multimove`. "at least one event has an invalid calculated target, so the whole move is blocked"; with overlap prevention a drop is refused "if any of them conflicts". Selected events get a `selected` CSS class. Multi-move is documented for the Scheduler, not the week Calendar. |
| [Mobiscroll Eventcalendar](https://mobiscroll.com/docs/javascript/eventcalendar/calendar), [bulk actions demo](https://demo.mobiscroll.com/eventcalendar/event-bulk-actions-edit-delete-update) | `selectMultipleEvents`: "Dragging a selected event moves all the selected events, the ones outside the current view too. The events keep their time difference, so an event can move into hidden hours or days." One `onEventUpdate` carries every moved event in `eventItems`, and returning false prevents the update; several occurrences of one series merge into one item. Demo: CTRL/SHIFT/CMD + click; actions on outside buttons ("Select all from view", "Reset selection", "Update selected") or a right-click menu. |
| [FullCalendar #2253](https://github.com/fullcalendar/fullcalendar/issues/2253) | "Select and move/edit multiple events" is open since 2015 (reported 2013), labelled Accepted, 32 thumbs-up; not built in. Users fake it with a shared `groupId`. |
| [DHTMLX forum, 2014](https://forum.dhtmlx.com/t/drag-mutliple-events-in-the-same-time/31882) | "scheduler does not support neither multiple selection nor group-dragging"; the advice is to keep ids in `onClick`, clear them in `onEmptyClick` and shift the others in `onEventDrag`. |
| [Windows mouse guidelines](https://learn.microsoft.com/en-us/windows/win32/uxguide/inter-mouse) (written for Windows 7, still published) | Shift extends contiguously; Ctrl toggles the clicked item. Modifier clicks "aren't intuitive" and shouldn't be required for basic tasks. "Use the Esc key to let users abandon compound mouse interactions such as moving". Direct manipulation needs forgiveness: undo and visual feedback. |
| [Windows, Selection mode](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/selection-modes) | Entered by a context menu, Ctrl + click or Shift + click; check boxes appear; actions sit at the top or bottom; with nothing selected, actions are inactive "except for Select All". "Selection mode doesn't have a light dismiss model; tapping outside … won't cancel the mode." It is "confined to the page". |
| [Material Design 1, Selection](https://m1.material.io/patterns/selection.html) | "On touch devices, select an item by pressing and holding it"; then tap toggles; long press and drag selects more. "To exit selection mode, deselect all items or perform an action on selected items using the toolbar." |
| [Android, contextual action mode](https://developer.android.com/develop/ui/views/components/menus) | Started by touch & hold or a checkbox; a bar at the top holds the actions; its title is "useful to indicate how many items are selected"; it ends when all are deselected, on Back, or on Done. |
| [Apple HIG, Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop) | Multi-item drags show a badge with the count; "If a destination can accept only a subset of dragged items, update the badge". Flocking groups the items in flight. "Offer alternative ways to accomplish drag-and-drop actions", such as menu commands. "Prefer letting people undo a drag-and-drop operation." Calendar lets people drag an event over the Day, Week, Month or Year control to change the date. |
| [WAI-ARIA APG, Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/), [Keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) | Multi-select: Space toggles the focused option; Shift + Down moves and toggles; Shift + Space selects a range; Ctrl + A all. `aria-multiselectable="true"` on the listbox; each option has `aria-selected` or `aria-checked`. "The selected state must be visually distinct from the focus indicator." |
| [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/#aria-multiselectable) | `aria-multiselectable` is used on grid, listbox, tablist and tree; `aria-selected` on gridcell, option, row and tab, not on a button. Role `status` has implicit `aria-live="polite"` and `aria-atomic="true"`. |
| [WCAG 2.2, Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) | Anything done by dragging must also work with a single pointer without dragging. "achieving keyboard equivalence for a dragging operation does not automatically meet this success criterion". Examples: tap an item, then an arrow button; tap an item, then a menu that moves it. |
| Figma, [Select layers](https://help.figma.com/hc/en-us/articles/360040449873-Select-layers-and-objects), [nudge](https://help.figma.com/hc/en-us/articles/360039956914-Adjust-alignment-rotation-position-and-dimensions) | Shift-click adds or removes; a marquee starts on empty canvas; Esc or a click on the canvas deselects; ⌘A selects all. "use the arrow keys to nudge your selection", Shift for the big nudge. |
| Linear, [Issues](https://linear.app/docs/creating-issues), [changelog 2019](https://linear.app/changelog/2019-07-28-projects), [undo](https://linear.app/changelog/undo-actions) | X or Shift-click toggles, a checkbox shows on hover; Shift + arrows extend; Cmd/Ctrl A; Cmd/Ctrl K or right-click for actions; "common bulk actions appear in a toolbar at the bottom of the view"; "Press `Esc` to clear the selection". "Issues are now deselected in multi-select when changing views." Batch operations can be undone. |
| Gmail, [toolbar](https://support.google.com/mail/answer/2473038?hl=en), [shortcuts](https://support.google.com/mail/answer/6594?hl=en&co=GENIE.Platform%3DDesktop) | A checkbox next to each message; the buttons sit at the top. `x` selects a conversation; `*` `a` selects all, `*` `n` none. |
| Bug: [FullCalendar #3823](https://github.com/fullcalendar/fullcalendar/issues/3823) | 2017, Windows: click one event, Ctrl-click another, drag the first, and the second one moves. On Mac, right-clicking one event and dragging another moved the right-clicked one. Closed in 2020 as gone in v4 and v5. |
| Bug: [FullCalendar #7869](https://github.com/fullcalendar/fullcalendar/issues/7869) | 2025: a Ctrl-click selection could no longer be dragged; the reporter traced it to a check that refuses a drag while Ctrl is held (`isPrimaryMouseButton`). Closed into the old request #857. |
| Bug: [Bryntum forum, 2022](https://forum.bryntum.com/viewtopic.php?t=20222) | 4.3.7: with `constrainDragToTimeline: false` the other selected events were offset and pushed out of the scheduler; gone in the 5.0 alpha. |
| Bug: [Thunderbird 1737569](https://bugzilla.mozilla.org/show_bug.cgi?id=1737569) | An event selected in the week view was still selected after a week forward and back, and the selection "appears locked". Stored selected ids were not cleared when the view refreshed, so they came back with their events. Fixed in 91.4.0. |

## Not confirmed by a source

- Google Calendar: no help page describes selecting several events in the grid, but none says it is left out on
  purpose. The community threads that ask for it ("Selecting multiple events", "How can I move multiple events a
  week forward?") render in the browser and could not be read.
- Apple Calendar for Mac: whether dragging a Command-click selection inside the week grid moves all of it. The guide
  only drags a selection onto the calendar list.
- New Outlook: whether its multi-selection can be dragged to a new time. The roadmap lists open, copy and paste,
  delete and categorize.
- Moving a whole selection with the keyboard in any calendar. Only Figma documents arrow keys for a selection.
- A "Shift by N" or "Move to date" command for a selection in a calendar grid. The nearest are cut, copy and paste
  (Fantastical, Outlook roadmap), Mobiscroll's demo "Update selected" and the menus in WCAG's examples.
- One undo step for a group move. No calendar documents it. Mobiscroll and DayPilot hand the whole group to one
  handler; Linear's batch undo does not say whether it is one step.
- Screen-reader announcements for the selection count or a group move. No calendar or library page describes them.
- Multi-select on touch in any calendar. Material 2 and 3 selection pages are said to warn against long press and
  drag for selection where it already picks items up, but they render in the browser and the text was not read.
- Turning the week while dragging a selection. Only Cron's hint over a hidden weekend and Mobiscroll moving off-view
  members touch on it.
- Whether a calendar keeps or clears the selection after a move. Material and Mobiscroll's demo clear it after an
  action; Cron, Fantastical and Outlook do not say.
- Kendo UI and KendoReact Scheduler docs: blocked by the network filter, not read.

## The pattern

1. Cmd (Mac) or Ctrl (Windows) + click toggles one event (Apple, Fantastical, Thunderbird, Outlook, Syncfusion,
   Bryntum, DayPilot, Mobiscroll); a plain click selects only the clicked one (Thunderbird's code). On a Mac,
   Control-click opens the context menu (Apple Calendar).
2. Shift + click has two meanings: another toggle (Fantastical, Notion, Figma) or a range (Outlook, Windows, Linear,
   macOS).
3. Where dragging on empty time creates an event, the marquee needs a modifier: Shift + drag in Cron and DayPilot.
   Bryntum's plain marquee cannot live with drag-to-create.
4. Dragging any selected event moves all of them by the same offset, keeping their time difference.
5. The drop is all or nothing (DayPilot blocks the whole move), or the app asks about repeats and read-only events
   (Cron).
6. Members out of view either move too (Mobiscroll) or are left out (Bryntum).
7. Selection looks different from focus (APG). A count is shown in a bar (Android) or on the drag (Apple). Actions
   sit in a bar at the top or bottom (Gmail, Linear, Windows) and in a right-click menu.
8. Esc clears (Figma, Linear). A click on empty space clears (Outlook, Figma, Cron, Bryntum by default); Windows'
   touch selection mode does not.
9. Changing the view clears (Linear, Cron on a time-zone change). Thunderbird shows the bug when it does not.
10. Every drag has a non-drag way (Apple HIG, WCAG 2.5.7), and every drop can be undone (Apple HIG, Windows).
11. On touch, calendars keep long press for dragging one event and offer no multi-select (Apple iPhone, Syncfusion);
    the platforms enter a selection mode by long press or a checkbox instead.

## Choices for us

1. **How a selection starts with a pointer.**
   - Cmd/Ctrl + click only: the common core, but hidden; Windows says modifier clicks "aren't intuitive".
   - Add Shift + click: as a toggle (Fantastical, Notion) it is safe; as a range (Outlook) it needs an order in a
     time grid, by start time.
   - Add Shift + drag on empty time for a box (Cron, DayPilot): plain drag stays create. A plain marquee would
     break create (Bryntum).
   - A Select button in the calendar's controls bar: visible and works on touch, costs one more control.
   - Also: what a plain click on a selected event does. It opens its card today; Thunderbird asks the same
     question.
2. **Touch.** No multi-select on touch (Apple iPhone, Syncfusion); a Select mode where taps toggle (Windows, Android
   with a checkbox); or long press selects (Material), which clashes with our long press to drag.
3. **Members that cannot move.** Repeats, done sessions, members past midnight, in hidden hours or out of view.
   - All or nothing: the drop is refused and says why (DayPilot).
   - Move the rest and say how many stayed: Apple's badge counts what a destination accepts.
   - Ask, for example for a series: this one or all (Cron).
   - Out of view: move them too (Mobiscroll, "can move into hidden hours or days") or leave them out (Bryntum).
4. **Where the selection bar lives and what it holds.** Count, Move by…, Clear, later Delete.
   - At the top (Gmail) or the bottom (Linear); Windows allows either.
   - Android puts it over the app bar, but our app bar is the same on every page, so it would sit in the calendar's
     own bar or float over the grid.
   - It must not cover the grid, like the undo bar.
5. **When the selection ends.**
   - Esc (Figma, Linear).
   - A click on empty time: it clears (Outlook, Cron) but we also create there. Bryntum can keep the selection;
     Windows' touch mode keeps it.
   - After a move: keep, so it can be nudged again, or clear (Material, Mobiscroll's demo).
   - On a new week or view: clear (Linear, Thunderbird's fix) or keep (Bryntum across reloads, Mobiscroll moving
     off-view members).
6. **Keyboard, screen reader and undo.**
   - A key to toggle the focused event: Space (APG) or X (Cron, Linear, Gmail).
   - Alt + arrows move the whole selection: no calendar documents it; Figma nudges a selection with arrows.
   - `aria-selected` is defined only for gridcell, option, row and tab (ARIA 1.2); events drawn as buttons would
     need that structure, or `aria-pressed`.
   - The count and the result of a move announced through `role="status"`.
   - One undo step for the group: our rule; no source contradicts it.
