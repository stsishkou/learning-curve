# Free slot

Reviewed: 2026-12-06 at 99080d0. Source of truth:

- `packages/plan-domain/src/core/free-slot.ts` (`daySlots`, each day's first free slot; `freeSlots` and `nextFreeSlot` choose from them) and its tests;
- `modules/planner/src/features/edit-event/ui/EventMoveTo.tsx`.

## Intent

- **29 Nov:** "find available slots work is not perfect, it is somehow move event to several week futher, research such process, find apropriate approach and solution".

## Now

- **Two offers when the budget pushes a move out.** The event card can show both:
  - "Sooner, over the budget": the first free slot, even if it takes the week over the budget;
  - "Inside the budget": the first slot that keeps the week within it.
- **A session moved inside its own week is allowed** even when the week is over the budget, because the move adds nothing to it.
- **The time of day is kept.** When the session's own hour is busy, the nearest free time to it is tried.
- **A session still ahead is offered later times only.**
- **It reads the plan's study windows** (61e2632). Without them it uses weekdays, 08:00–21:00.
- **It keeps the day limit.** A day the slot would take past `meta.dayLimit` offers none; a session moved inside its own day is exempt, as a move inside its own week is from the budget.
- **A personal event counts toward neither the budget nor the day limit,** so moving one is never pushed out of a full week.
- **Agents read it too.** `find_free_time` (MCP) and `GET /api/plan-free-time` list each day's first free time from `daySlots` (`packages/plan-domain/src/protocol/free-time.ts`), clear of the busy calendar, each with its `events.move` when asked for an event.

## Rules that hold

- **A slot never spans the gap between two windows.** Pinned by `free-slot.test.ts`.
- **A window past midnight offers slots up to its end, clear of what is busy after midnight.** Pinned by `free-slot.test.ts`: "a window past midnight offers a slot that runs past it…".
- **A slot never takes its day past the day limit,** except for a session moved inside its own day. Pinned by `free-slot.test.ts`: "a day the session would take past the day limit…" and "a session moved inside its own day…".
- **A personal event is never held to the budget or the day limit.** Pinned by `free-slot.test.ts`: "a personal event counts toward neither…".

## Open

1. **It ignores course order,** so part 1/3 can land after part 2/3. Size S.
2. **One-click "Move to the next free slot"** (the Today card and the week review) takes only the in-budget slot, so a missed session can land a week or more out. Size S, and the choice is the owner's.
3. **"Later only" means a Tuesday session cannot be pulled to Monday by this button.** It was the owner's call to reverse (260314f5) and is not yet answered.

## Trajectory

- **Becomes a choice policy over the shared room service.** See [Placers](README.md), Trajectory 1.

## Lessons

- **Exempt a move inside the session's own week from the budget skip.** When a session was not exempt, the budget skip threw it out of its own week; on the owner's plan it jumped several weeks (260314f5).
