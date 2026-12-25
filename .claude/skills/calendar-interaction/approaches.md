# Approaches, by concern

Each concern: the approaches the research found (who takes each, and what it costs), what this planner chose, and
where to read more. "Open N" is item N of the calendar views leaf's Open
(`.claude/skills/planner-scheduling/features/calendar-views.md`). The research docs hold the sources; a line here
quotes them, it never adds a claim of its own.

| Concern | Chosen here |
|---|---|
| [Picking several events with a pointer](#picking-several-events-with-a-pointer) | modifier click, Shift box |
| [Picking on touch](#picking-on-touch) | nothing yet; Open 9 |
| [Moving a group](#moving-a-group) | all move, offsets kept, one change |
| [A selection's actions and count](#a-selections-actions-and-count) | a bar over the calendars line |
| [When a selection ends](#when-a-selection-ends) | Esc, ✕, plain click, period, history |
| [Keys and screen readers for a selection](#keys-and-screen-readers-for-a-selection) | Shift Enter, Alt + arrows, one live region |
| [An action on a selection: delete](#an-action-on-a-selection-delete) | not built; Open 11 |
| [An event that crosses midnight, dragged](#an-event-that-crosses-midnight-dragged) | any part moves the whole |
| [A session that crosses midnight](#a-session-that-crosses-midnight) | allowed; counted by study windows |
| [A change shown before it is kept](#a-change-shown-before-it-is-kept) | at once with Undo; re-balance previewed beside the grid |
| [A computed re-balance on the grid](#a-computed-re-balance-on-the-grid) | ghost and block, first cut |
| [Lanes on the course timeline](#lanes-on-the-course-timeline) | a course moves whole |
| [The event card, larger](#the-event-card-larger) | grows in place |
| [Keys for session actions](#keys-for-session-actions) | Alt + arrows; the rest recommended |
| [A drag found and trusted](#a-drag-found-and-trusted) | Esc, live region, bar's how-to |
| [Date and time fields](#date-and-time-fields) | React Aria fields in the kit |

## Picking several events with a pointer

- `⌘`/`Ctrl` + click toggles one event — Apple Calendar, Fantastical, Thunderbird, new Outlook, Syncfusion, Bryntum,
  DayPilot, Mobiscroll — the common core, but hidden: Windows' guidelines say modifier clicks "aren't intuitive".
- `Shift` + click as a second toggle (Fantastical, Notion, Figma) or as a range (Outlook, Windows, Linear); a range in
  a time grid needs an order, by start time.
- `Shift` + drag on empty time draws a box where plain drag creates (Cron, DayPilot); a plain marquee cannot live
  with drag-to-create (Bryntum).
- A Select mode behind a button, then clicks or taps toggle (Windows selection mode, Material, Android) — visible and
  works on touch; one more control.

**Chosen here**: approach A of the design, 9 Dec — `⌘`/`Ctrl`/`Shift` + click toggles, `Shift` + drag draws the box
in the week (SEL-modifier-toggles, SEL-box-adds); the month has no box yet (Open 10). Select all: Open 12.
**Read**: `docs/multi-select-research.md`, The pattern 1–3, Choices for us 1;
`docs/superpowers/specs/2026-12-09-event-multi-select-design.md`, Approaches.

## Picking on touch

- No multi-select on touch; touch and hold drags one event — Apple Calendar on iPhone, Syncfusion ("Multiple event
  drag is not supported on mobile devices").
- A Select mode entered by a checkbox or a button, then taps toggle — Windows, Android's contextual action mode.
- Long press selects, then taps toggle — Material 1 — clashes with a long press that already picks an event up.

**Chosen here**: nothing picks on a phone yet; a long press drags one event, and a long press on a member is to drag
the group (SEL-touch-drags-group, planned). A toolbar toggle, then taps: Open 9.
**Read**: `docs/multi-select-research.md`, The pattern 11, Choices for us 2.

## Moving a group

- Dragging any selected event moves all by one offset, keeping their time difference — DayPilot, Mobiscroll, Notion
  Calendar, Fantastical.
- The drop is all or nothing (DayPilot blocks the whole move when one target is invalid), or the app asks about
  repeats and read-only events (Cron).
- Members out of view move too, even into hidden hours or days (Mobiscroll), or are left out (Bryntum).
- One handler gets the whole group (Mobiscroll's `eventItems`, DayPilot's `args.multimove`); no calendar documents one
  undo step for it.

**Chosen here**: every member moves by the same shift, out of view too (SEL-drag-moves-all, SEL-outside-stays); the
drag stops whole at the drawn hours (SEL-stops-whole); a repeat moves on its day without asking (SEL-repeat-alone);
one `events.move`, one undo step (SEL-one-step); one pick is a group of one (SEL-one-is-a-group).
**Read**: `docs/multi-select-research.md`, The pattern 4–6, Choices for us 3.

## A selection's actions and count

- A bar at the top (Gmail; Android's bar over the app bar, titled with the count) or at the bottom (Linear); Windows
  allows either. Actions are inactive with nothing selected, except Select all (Windows).
- A right-click menu (Apple Calendar, Notion Calendar, Mobiscroll's demo).
- A count badge on the drag, updated when a target takes only some (Apple HIG).

**Chosen here**: a bar that lays over the calendars line without changing its height, with the count, `−1 day`,
`+1 day`, `+7 days`, ✕ and a line on how to use it; the week's budget stays beside it (SEL-bar-over-filters,
SEL-bar-moves, SEL-budget-in-sight, SEL-bar-tells-how); a count badge on a group drag.
**Read**: `docs/multi-select-research.md`, The pattern 7, Choices for us 4.

## When a selection ends

- Esc clears (Figma, Linear).
- A click on empty space clears (Outlook, Figma, Cron, Bryntum by default); Windows' touch selection mode keeps it.
- After an action: kept (Cron, Fantastical, Outlook say nothing) or cleared (Material, Mobiscroll's demo).
- A new view clears (Linear; Cron on a time-zone change); Thunderbird's bug 1737569 is what happens when it does not.

**Chosen here**: kept after a move, following the group (SEL-follows-group); cleared by Esc, ✕, a plain click, turning
the period by hand, work week on or off, and undo, redo or History (SEL-esc-clears, SEL-plain-click-clears,
SEL-turn-clears, SEL-work-week-clears, SEL-travel-clears).
**Read**: `docs/multi-select-research.md`, The pattern 8–9, Choices for us 5.

## Keys and screen readers for a selection

- Space toggles the focused option, Shift + arrows extend, Ctrl + A selects all (WAI-ARIA APG listbox); `X` toggles
  (Cron, Linear, Gmail).
- Arrow keys nudge a selection, Shift for the big step (Figma); no calendar documents moving a selection by keys.
- `aria-selected` exists only on gridcell, option, row and tab (ARIA 1.2); `role="status"` is polite and atomic.

**Chosen here**: `Shift Enter` or `Shift Space` toggles the focused card (SEL-key-toggles); `Alt` + arrows on a member
move the group (SEL-keys-move-group); the mark is distinct from focus (SEL-mark-distinct); one live region announces
(SEL-announced).
**Read**: `docs/multi-select-research.md`, Choices for us 6.

## An action on a selection: delete

- Delete a selection at once: Fantastical, Cron ("delete them at once"), Syncfusion ("Deletes one or more selected
  events"); Google keeps "all selected" for its trash only.
- Ask about repeats, events with participants or read-only events (Cron, "smartly prompts you as needed").
- Undo after the drop (Apple HIG, Windows guidelines).

**Chosen here**: not built (Open 11), as the owner's "later". Two things a design meets first: the `Delete` key acts
on the focused event alone today (SEL-keys-move-group), and one step needs a change kind that removes many (invariant
1).
**Read**: `docs/multi-select-research.md`, What others do; Choices for us 4.

## An event that crosses midnight, dragged

- Any part moves the whole event, keeping its length and the grab offset (super-calendar; objectui #11057; mailroom
  #127, where a 22:00–02:00 event moved to 10:00 was saved as 10:00–12:00).
- Moves whole, but its length changes only in the editor (mailroom #127).
- The held shadow covers the whole event and shows its start and end (Thunderbird 533414, 392194).

**Chosen here**: any part moves the whole; the held event is drawn in every day it covers; an edge is offered only
where the event really starts or ends. Pinned by the leaf's stories, not a spec rule. Stretching an end into the
next day's column: Open 6.
**Read**: `docs/overnight-drag-research.md`, What others do, The pattern.

## A session that crosses midnight

- Refuse an end before the start (Thunderbird, EventKit) — the owner said it "should not be an error".
- Read an earlier end as the next day and mark it (PeopleForce "+1").
- Count the session to the day it starts, or start the day at 04:00 (Toggl; Anki, ActivityWatch).

**Chosen here**: a drag, the keys, Move to and the card may cross midnight where the grid draws it; the form says
"ends the next day"; the study day comes from the study windows (RB-study-day-of, RB-windows-gap).
**Read**: `docs/overnight-sessions-research.md`, The pattern, What was built.

## A change shown before it is kept

- The original dimmed with a ghost of the result (Atlassian; monday, TeamGantt, ClickUp, MS Project, Bryntum).
- A tooltip with the new dates while dragging (Bryntum, Syncfusion, Notion).
- At once with Undo for direct manipulation (monday, Jira timeline, ClickUp, Atlassian's optimistic update).
- Staged until Apply where the change is broad or computed (Jira Plans, Reclaim's Preview Mode).

**Chosen here**: a move and a deadline at once with Undo; a re-balance previewed, drawn as a dashed ghost at the old
slot and a ringed block at the new one, with the complete list of changes beside the grid. The drag tooltip and the
flash after a drop are recommended, not built.
**Read**: `docs/timeline-preview-research.md`, §1, §4.

## A computed re-balance on the grid

- Move silently and explain after (Motion, Sunsama with Undo).
- A whole preview calendar and a dialog of what moved (Reclaim 2.0), or proposed blocks that pulse (Morgen).
- A panel docked beside the grid, each moving session drawn twice, a path for the focused one — recommended; no
  product read offers it.

**Chosen here** (15 Dec): the panel docked in the side column (a sheet on a phone), each moved session drawn twice,
the row and the pair lit together with a dashed line between them, the weeks with their room, the reasons on the grid
and an Apply that fades the old slots out; the form stays parked behind it (PV in `docs/specs/change-preview.md`).
One `events.move`, one undo (RB-one-step); picking stays off while it shows (SEL-preview-not-picked, planned). Left:
`.claude/skills/planner-scheduling/features/placement/rebalance.md`, Open 8.
**Read**: `docs/rebalance-preview-research.md`, §1, §2; `docs/superpowers/specs/2026-12-14-v2-edge-design.md`.

## Lanes on the course timeline

- Drag the bar to move, an end to change one date, children move along, snapped to days (Jira, Notion, ClickUp,
  Linear, Frappe).
- Applied at once (monday; ClickUp and Jira describe no confirm).
- A form behind Enter as the path without dragging (Project for the web, dhtmlx); no vendor documents keys that move
  a bar.

**Chosen here**: a course is dragged whole with its deadline and pause; a start and a finish set in one draft with a
review step before it is kept (the leaf's Now, Timeline page).
**Read**: `docs/calendar-timeline-research.md`, §1, §4.

## The event card, larger

- The same dialog grows in place, centred, the page dimmed (Notion's center peek, Jira, Things).
- A side panel (Notion's side peek, Atlassian).
- A page or window of its own (Notion full page, Apple Calendar's setting).
- Esc closes from either size; no product documents "Esc shrinks first".

**Chosen here**: grows in place by a toggle with `aria-pressed`, remembered per browser, not in the URL; Esc unchanged
(`modules/planner/src/features/edit-event/model/use-event-expanded.ts`).
**Read**: `docs/event-expand-research.md`, §1, §7.

## Keys for session actions

- Single-letter page keys with an off switch (Gmail, Google Calendar, GitHub); keys matched on `event.key` fail WCAG
  2.1.4 and do not fire in a Russian layout.
- Keys only on the focused session, exempt from 2.1.4 (Todoist, Superhuman, Gmail).
- A "Move by…" menu or a form as the path without dragging (Atlassian, Project for the web).

**Chosen here**: `Alt` + arrows and `Delete` on a focused event, a click opens the card. The off switch is built (K1,
14 Dec): «Клавиши-буквы» in the app bar's settings and atop **Горячие клавиши**, kept per browser, turns every
character shortcut off on every page, and keys match by the typed character with the physical key as a fallback, so
ЙЦУКЕН and AZERTY work (KEY-switch-off, KEY-per-device, KEY-any-layout). Keys on the session and the palette on every
page (K2–K3) are recommended, not built.
**Read**: `docs/rebalance-preview-research.md`, §3 (X12), K1–K4.

## A drag found and trusted

- A `grab` cursor, handles on hover and focus, 24 px targets (Atlassian, MDN).
- Validate while dragging and say why, instead of refusing on drop (Bryntum's `validatorFn`).
- Esc cancels, a release outside reverts (WCAG 2.5.2); a legend of modifier keys while dragging (Linear).
- Announce the result and return focus (Atlassian, WCAG 4.1.3).

**Chosen here**: Esc gives a drag or a box up (SEL-esc-drops-box), the live region announces (SEL-announced), the bar
says how to move and clear (SEL-bar-tells-how). The week's free windows show while a session is held and say which take
it (PL-window-drop, PL-window-unfit). The rest is recommended.
**Read**: `docs/timeline-preview-research.md`, §1 item 10, §6.

## Date and time fields

- Native `<input type="date">` and `type="time"`: in the desktop window's WebKit, no time list and a small calendar
  in the system's language.
- Native fields plus react-day-picker and a time list of our own — the smallest change; two calendars in WebKit.
- React Aria fields wrapped once in the kit — one behaviour everywhere, the planner's language, no `Date`; a new
  dependency tree.

**Chosen here**: React Aria as the kit's `DateField`, `TimeField` and `MonthPicker`, built 9 Dec; the rest of the time
field is Open 1.
**Read**: `docs/date-time-picker-research.md`, §5, §7.
