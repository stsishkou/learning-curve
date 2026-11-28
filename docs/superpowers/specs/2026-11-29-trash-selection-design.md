# Delete chosen items from the trash

Status: approach picked by the owner (B), 2026-11-29; this short design awaits approval.

## Why

The owner asked for a way to remove chosen items from the trash at once, not only to restore them or to empty the
whole trash, in the dialog frame every popup uses now, following an approach that works well in comparable apps.

## Approaches

- **A. Keep the trash as it is:** restore per row, restore everything, empty the trash. No way to delete a few.
- **B. Google Calendar's trash (picked):** each row has a checkbox, Restore and Delete forever; picked rows get
  "Restore all selected" and "Delete forever all selected"; emptying the trash asks once
  ([Google Calendar Help](https://support.google.com/calendar/answer/37113?hl=en&co=GENIE.Platform%3DDesktop)).
  Picked because the planner is a calendar and the owner syncs with Google Calendar.
- **C. Apple Photos' Select mode:** a Select button turns the checkboxes on. A cleaner list for one extra tap.

## Design

- **Rows** (Calendars and Events sections, as today): a checkbox named by the item's title; the details and days
  left; **Restore** (as today); a **Delete forever** icon button (trash icon, tooltip and name "Delete forever:
  <title>").
- **Selection line** in Modal's `head`, so it stays in view under the title while the list scrolls: a "Select all"
  checkbox (checked, unchecked, or mixed when some are picked) and "N selected". Hidden when the trash is empty.
- **Button row:**
  - nothing picked: as today — Restore everything, Empty the trash, Close;
  - something picked: Restore selected (N), Delete forever (N), Close.
- **Asking first:** Delete forever (N) and Empty the trash ask once in the button row, as Empty does today
  ("Delete N items for good?" — Delete / Cancel). A single row's Delete forever runs at once; the planner's undo bar
  and History bring it back, as they do after emptying today.
- A picked calendar is deleted with the events that would come back with it (the row already counts them).
- The selection drops items that leave the trash (restored, deleted, expired) and clears when the dialog closes.
- **Phone:** each row's checkbox, Restore and Delete forever are 44 px targets; the button row is full width (the frame
  does this).

## The change

`trash.empty` gains optional `events?: string[]` and `calendars?: string[]`, the same shape as `trash.restore`; with
neither it empties the whole trash, as today. Its JSON Schema, the guide and `parseChange` change together. It stays
out of what a chat or tool may send (emptying the trash stays with the person).

## Tests

- Domain: `applyChange` with listed events and calendars removes only those (and a listed calendar's own events);
  without lists it empties everything; unknown ids are ignored. The protocol drift test passes.
- Stories: ticking a row changes the button row; Select all goes mixed and back; Delete forever (N) asks, then sends
  `{ type: 'trash.empty', events, calendars }` with exactly the picked ids; a row's Delete forever sends one id at
  once; Restore selected sends `trash.restore` with the picked ids; phone targets ≥ 44 px.

## Calls made without the owner

- One row's Delete forever does not ask (undo covers it); a group or the whole trash asks once.
- No range selection with Shift, no search in the trash, the 30 days stay.

## Left to the builder

The icon, the exact message wording in ru, en and es.
