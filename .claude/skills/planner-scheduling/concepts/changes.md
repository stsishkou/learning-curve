# Changes and history

Reviewed: 2026-12-06 at 88f5beb. Source of truth: `CLAUDE.md`, the paragraphs on `PlanChange` and the update protocol; `packages/plan-domain/src/core/changes.ts`; `packages/plan-domain/src/core/history.ts`; `packages/plan-domain/src/protocol/`.

This leaf keeps only what scheduling work adds to the repository's rules on edits. To list the change kinds, read the `PlanChange` union in `changes.ts`.

## Intent

- **Undo works on what the person did.**
  - 24 Nov: "In a history there is no possibility to clear history log (and keep for instance the first one and the last one)". Trimming the history is now built.
  - 1 Dec: "history changes overflow bottom events and it is not easy to avoid clicking by history changes instead of continue working with calendar itself". The undo bar now leaves by itself.
- **An assistant may undo any step, given the cursor it read, and its own steps are marked.** 6 Dec: "Follow recommended path", accepting E1 of `docs/api-research.md`.

## Now

- **One action of the person is one `PlanChange`,** one history step and one Undo.
- **A re-balance is stored as one `events.move` with `reason: 'rebalance'`.** A deadline typed in the dialog is stored as its own step before the moves.
- **A scoped edit of a repeat** (this one, the following ones, or all) is built by `modules/planner/src/features/edit-event/model/scoped-save.ts` and is still one change.
- **Chat, MCP and `POST /api/plan-update` send an update,** a list of changes. The guide (`packages/plan-domain/src/protocol/guide.ts`) tells a model which change fits which case: time off, a late start, another time of day, more or fewer sessions a day.
- **An update carries the `revision` its preview answered** (or `If-Match` over HTTP, the `ETag` of `GET /api/plan`), and is stored only on that plan: `stale`, 409, once it moved.
- **Each step names its `source`** when the person did not make it in the planner: `google` or `outlook`, or `assistant` for MCP and `/api/plan-update`. The History dialog marks an assistant's step; `takenFromApps` counts only the calendar apps. A quick add (`POST /api/plan-quick`) is the person's own step.
- **Undo and redo over the API move the cursor the caller read:** `undo_changes`, `redo_changes`, `POST /api/plan-history`; `stale` when the history moved since. `GET /api/plan/events` tells each write as it lands.

## Rules that hold

- **A new kind of edit goes in four places together:** `PlanChange`, `parseChange`, `applyChange`, and the protocol's `schema.ts` and `guide.ts`. `pnpm run test` fails when they drift.
- **An edit survives a save and a reload.** An added deadline was once lost at the next save (fixed in `1d4bf08`). Test every new kind of event a change adds through `parseEdits` and back.

## Open

1. **The guide tells a model to handle time off with `events.shift`, then fix by hand whatever lands on a weekend or holiday.** Point it at slide or re-balance once `events.slide` exists ([Time off](../features/time-off.md), stage D).

## Trajectory

None yet.

## Lessons

- **The owner's live data is `packages/plan-data/data/edits.json` and `plan.json`.** Both stay uncommitted. Check the live app without writing to it; [lessons.md](../lessons.md) has the recipe.
