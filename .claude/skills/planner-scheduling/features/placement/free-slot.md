# Free slot

Reviewed: 2026-12-24 at 530d13db. Source of truth:

- `packages/plan-domain/src/core/free-slot.ts` (`freeSlots`, `nextFreeSlot`, `nearestFreeSlot`, `openWindows`, `slotIn`) and its tests;
- `modules/planner/src/features/edit-event/ui/EventMoveTo.tsx`;
- the one-click move: `move` in `modules/planner/src/pages/planner/ui/PlannerPage.tsx` and `shared/ui/MoveResult.tsx`;
- rules: `docs/specs/placement.md` (PL).

## Intent

- **29 Nov:** "find available slots work is not perfect, it is somehow move event to several week futher, research such process, find apropriate approach and solution".
- **14 Dec, ruling 17:** one-click "Move to the next free slot" takes the nearest slot within the day limit even when the week goes over budget, and says so where the person acts («+1 ч сверх недели»). The free-slot button's other offers stay.
- **14 Dec, ruling 18:** the free-slot button stays later-only; Take ahead pulls earlier.

## Now

- **Two offers when the budget pushes a move out.** The event card can show both:
  - "Sooner, over the budget": the first free slot, even if it takes the week over the budget;
  - "Inside the budget": the first slot that keeps the week within it.
- **A session moved inside its own week is allowed** even when the week is over the budget, because the move adds nothing to it.
- **No slot takes a study day past the day limit,** for either offer; a move inside its own study day adds nothing to it (ruling 17).
- **The one-click move takes the nearest slot** (`nearestFreeSlot`): the sooner one even over the budget, else the one inside it. The line under the list says where it went and, when the week goes over, «+N ч сверх недели» (ruling 17).
- **What the line says** (15 Dec, review of W6): the hours the move itself adds past the week's budget, never the week's whole overage; a session longer than the day limit goes to the nearest day with no other study, and the line says why and «+N ч сверх дня» (PL-next-longer). The card's search says why instead of «нет».
- **The time of day is kept.** When the session's own hour is busy, the nearest free time to it is tried.
- **A session still ahead is offered later times only.**
- **It reads the plan's study windows** (61e2632). Without them it uses weekdays, 08:00–21:00.
- **It goes around the person's calendars over its whole search** (PL-busy-reads, 15 Dec): the own calendar and the
  other calendars, read from today for the move and the unfinished row, and from a session's start for its card.
- **The week's free windows** (23 Dec): `widgets/free-windows` over `openWindows`, listed in the Week tab and laid over the
  side column while a session is held; `WeekGrid` asks the page through `onAim` where a held event lands
  (`pages/planner/model/use-free-windows.ts`). A missed session or a rest, carried by the browser's own drag, drops on
  the Week tab's list.

## Rules that hold

- PL-slot-windows, PL-slot-midnight, PL-slot-own-week, PL-slot-hour, PL-slot-day-limit, PL-later-only, PL-busy-reads, PL-card-two-offers, PL-next-nearest and PL-next-says-over in `docs/specs/placement.md`; the windows are PL-window-open to PL-window-new there.

## Open

1. **It ignores course order,** so part 1/3 can land after part 2/3; conflict healing's slot already stops before the course's next session (CF-slot-order), and the card's Move could take that ceiling from `conflictSlots`. Size S.
2. **A finger has no windows to drop on:** a long press drags inside the grid only, and the month grid does not ask
   `onAim`. Source: 23 Dec. Size S each.

## Trajectory

- **Becomes a choice policy over the shared room service.** See [Placers](README.md), Trajectory 1.

## Lessons

- **Exempt a move inside the session's own week from the budget skip.** When a session was not exempt, the budget skip threw it out of its own week; on the owner's plan it jumped several weeks (260314f5).
- **Read what a placer goes around for its own search, not for the screen.** The own calendar was read for the
  stretch on screen and the other calendars for four weeks from today, so the card of a session three weeks ahead
  offered a slot on a meeting in the last week of its search (final review of v2, 15 Dec).
- **Exempt a move inside the session's own study day from the day limit too.** The same trap as the budget: without it a session at a full day could not move an hour later within it (ruling 17 work).
- **Look at a drop target at the owner's window size, with their day in it.** The story passed while the list sat below
  the fold of a 150 px card on a 1440 × 900 screen (23 Dec).
