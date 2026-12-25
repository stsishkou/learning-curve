# Conflict healing

Reviewed: 2026-12-24 at 530d13db. Source of truth:

- `packages/plan-domain/src/insights/conflicts.ts` (`detectConflicts`, `conflictSlots`, `conflictOffers`, `conflictMove`) and its test;
- `packages/plan-service/src/services/conflicts.ts` (`ConflictService`) and the `ConflictStore` port, with its contract suite;
- `modules/planner/src/features/reschedule/`, the `asks` entry in `PlannerPage.tsx`, and `apps/web/public/sw.js`;
- rules: `docs/specs/conflicts.md` (CF).

## Intent

- **24 Dec, the brief:** when something from the outside calendar (a work meeting read through calendar sync) lands on an
  open study session, the planner notices, works out the best new slot and offers it: "Meeting «X» landed on «ADK: tools
  (2/3)» — move to Thu 19:00?" with Accept, Another time and Keep. Accept is one tap, and nothing moves by itself. A push
  tells of it once; where the platform has action buttons, Accept is one there too.

## Now

- **Detection is pure** (`detectConflicts`): ten minutes of overlap with a busy, timed outside event, for a study, lab or review
  session ahead that is open and not on the stopwatch (CF-detect, CF-outside).
- **The place is the free slot's first answer** inside the session's own week and the weekly budget, ending before the course's
  next open session and before the material-by day (CF-slot to CF-slot-several). No place: the card says so and offers Reschedule.
- **The answers live on the server** in `conflicts.json` (`ConflictStore`): Keep, what was told, and the offers a push's Accept
  holds under one-time ids (CF-keep). Not a plan edit: a step per Keep would clutter Undo, and it is not in a backup.
- **Freshness** (CF-fresh): the 30-second tick finds conflicts from what the 10-minute reads kept and pushes new ones; the page
  asks on load, after a plan step and after a read, and reads the iCal feed as well; the tick never asks an outside service.
- **The worker** shows the conflict, adds Accept only where `actions` exists, posts the offer id alone, and opens `/?conflict=<uid>`.

## Rules that hold

- CF-detect, CF-outside, CF-slot, CF-slot-week, CF-slot-order, CF-slot-several, CF-offer, CF-accept, CF-keep, CF-owner, CF-fresh,
  CF-push-once, CF-push-calm, CF-push-accept and CF-push-worker in `docs/specs/conflicts.md`.

## Open

1. **The push is told only for an account calendar's meeting,** not for one of the iCal feed, because the tick must not
   read the feed (CF-fresh). A feed owner sees the card when the page opens. Size S if the feed's last read were kept.
2. **A place earlier than the session is never offered,** as every placer is later-only (ruling 18); the nearest earlier hour of
   the same day is often what a person would pick, and Another time could offer it. Size S.
3. **Hiding a calendar in the list changes nothing here:** a hidden other calendar still takes its time (SYNC-from-hidden-blocks),
   so it still makes conflicts. Revisit if the owner finds that surprising.
4. **The wording of the push is not read by a word test,** since it lives in `sw.js`, not in Paraglide. Size S.
5. **The first pass after the feature is on tells nothing** about conflicts already there; they show on the page. Size S to
   change if the owner wants them told once.

## Trajectory

- **A conflict of a session with another session** (not an outside event) is the plan's overlap warning today; the same offer could
  heal it. See [Placers](README.md), Trajectory 1.

## Lessons

- **A test for a push flow needs the clock in the daytime.** The notice is held from 22:00 to 08:00 Minsk, so a test that
  runs on a clock set at night sends nothing.
- **Two sessions on one meeting were offered the same hour** until each offer was worked out around the one before it.
- **A server function that is a GET answers after the plan's own write,** so a card kept until the next read stays on screen
  for a moment: an accepted card is hidden at once and the read confirms it.
