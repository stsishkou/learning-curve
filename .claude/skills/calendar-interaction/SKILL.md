---
name: calendar-interaction
description: Use when designing or changing how a person acts on learning-curve's calendar grids (week, day, month, timeline) — picking one or several events, a drag, a resize or drag-to-create, keys and shortcuts, touch and long press, an event across midnight, the event card's size, a preview before a change is kept, an action on a selection such as delete — and before researching an interaction no one has studied yet.
---

# Calendar interaction

The approaches others take to each way a person acts on the planner's grids, the one this planner took, and the
invariants every gesture keeps. The current rules live in `docs/specs/` (the selection's are
`docs/specs/event-selection.md`, prefix SEL, and the keys' `docs/specs/keys.md`, prefix KEY) and what exists, what is open and what cost a retry live in the calendar
views leaf, `.claude/skills/planner-scheduling/features/calendar-views.md`. This skill cites them.

## Steps

1. **Place the concern.** Find it in [approaches.md](approaches.md) and read the research section its row names.
   Done when you can name two or three approaches, who uses each, and what the planner chose for this concern or the
   nearest one.
2. **Read the rules it touches**: the rule IDs the row cites, and the leaf's Open items for the area. A design that
   breaks a rule needs the owner's ruling, and the rule changes first, by the `rule-specs` skill.
3. **Hold the design against every invariant below.** Done when each invariant is kept, or its exception is written
   into the design as a ruling with what it costs if wrong.
4. **No row fits: research before you design.** Use the `research` skill on primary sources (a vendor's help pages,
   a spec, a library's docs, source or tracker) and write `docs/<topic>-research.md` in the shape of
   `docs/multi-select-research.md`: What we have; What others do, a table with one source per row; Not confirmed by a
   source; The pattern; Choices for us. Then add the concern to [approaches.md](approaches.md).
5. **After it is built**, the row's "Chosen here" names what was built and its rule IDs, and the leaf takes the rest
   (the `planner-scheduling` skill, step 3).

## Invariants

1. **One gesture, one change, one undo step.** A history step holds one `PlanChange`, and an update of N changes is
   stored as N steps (`packages/plan-service/src/services/plans.ts`). An action on several events therefore needs one
   change kind that carries them all, as `events.move` does for a group; a new kind goes into `applyChange` in
   `packages/plan-domain/src/core/changes.ts`, with the update schema, the guide and `parseChange` (`pnpm run test`
   fails when they drift). The List's bulk "To the trash" still sends one `event.remove` per row: N steps.
2. **Every gesture has one owner.**
   - Plain drag on empty time draws a new event; double-click on a slot opens the form beside it.
   - A plain click on an event opens its card beside it, and clears a selection.
   - `⌘`/`Ctrl` or `Shift` + click picks; `Shift` + drag on empty time draws the box (SEL-modifier-toggles,
     SEL-box-adds).
   - On touch a finger scrolls, and a long press (`LONG_PRESS`, 350 ms) picks one event up to drag.
   - On a Mac, `Ctrl` + click is the context menu.

   A new gesture takes a free combination, or moving an owner is a ruling.
3. **Every drag has a path without dragging** (WCAG 2.5.7; keys alone do not meet it): the card's buttons and its
   Move to field for one event, the selection bar's `−1 day` / `+1 day` / `+7 days` for a group (SEL-bar-moves).
   Keys come on top: `Alt` + arrows by a day or by `SNAP` (half an hour), `Alt Shift ↑ ↓` for the length.
4. **Esc gives up the innermost thing first.** A drag or a box stops Esc on `window` in the capture phase
   (`modules/planner/src/shared/lib/layout/window-drag.ts`, the box in
   `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx`). The page hears it on `document` only when it is not
   `defaultPrevented` and no dialog or non-manual popover is open
   (`modules/planner/src/pages/planner/model/use-grid-selection.ts`; SEL-esc-drops-box, SEL-esc-clears).
5. **Picked is not focused.** A picked card has an outline and a corner badge and says "selected" through
   `aria-description` (SEL-mark-distinct). Events are buttons: ARIA 1.2 allows `aria-selected` only on gridcell,
   option, row and tab, and `aria-pressed` would say that a plain click toggles.
6. **One live region speaks.** The page keeps a `role="status"` element mounted from the first render
   (`modules/planner/src/pages/planner/ui/PlannerPage.tsx`) and writes the count and the result into it
   (SEL-announced). A region mounted together with its text is not read.
7. **A repeat asks, unless it is in a group.** One repeat dragged alone asks this one / this and the following / all;
   in a group its move carries `day`, which detaches that day's occurrence without asking (SEL-repeat-alone).
8. **A drag lands where the grid draws.** One event held at the top or the bottom of the hours pulls the hidden hours
   in and grows the day; a group does the same led by its first or last member (SEL-pull-leads) and stops whole where
   a one-day member would leave the drawn hours (SEL-stops-whole). Times are Minsk wall-clock values through
   `@lc/plan-domain`'s date helpers.
9. **A character key is a shortcut only while «Клавиши-буквы» is on** (WCAG 2.1.4). A new page key goes through
   `useShortcuts` (`packages/ui/src/shortcuts.ts`), which drops it while the switch is off and matches it in any
   layout; its hint in a menu or the search goes through `keyHint` (KEY-switch-off, KEY-hints-follow, KEY-any-layout).
   Keys on a focused event (`Alt` + arrows, `Delete`, `Shift Enter`) are not character shortcuts and stay.
10. **Read-only means no gesture.** Without editing (`canEdit` false, `PLAN_READONLY=1`) nothing drags, draws or picks
   (SEL-read-only).
11. **How to use it is written where it is used.** Every string in ru, en and es; a new gesture gets a row in the `?`
    shortcuts list, a line in the grid's help (`help_grid`), and, for a bar or a control, a `Hint` that shows in help
    mode (SEL-bar-tells-how).
12. **Both engines.** The stories run in Chromium; the desktop window (`apps/desktop`) is WebKit. A new pointer or key
    gesture is also tried in WebKit, as the leaf's lessons say (`.claude/skills/planner-scheduling/lessons.md`, The
    live app).
