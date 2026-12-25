# Changes and history

Reviewed: 2026-12-16 at 9288d939. Source of truth: `CLAUDE.md`, the paragraphs on `PlanChange` and the update protocol; `packages/plan-domain/src/core/changes.ts`; `packages/plan-domain/src/core/history.ts`; `packages/plan-domain/src/protocol/`.

This leaf keeps only what scheduling work adds to the repository's rules on edits. To list the change kinds, read the `PlanChange` union in `changes.ts`.

## Intent

- **Undo works on what the person did.**
  - 24 Nov: "In a history there is no possibility to clear history log (and keep for instance the first one and the last one)". Since 16 Dec the history is tidied instead: by recipe, struck out before anything goes, kept points and the current step staying, and put back within 30 days (`docs/specs/history.md`, HIS-recipes, HIS-put-back).
  - 1 Dec: "history changes overflow bottom events and it is not easy to avoid clicking by history changes instead of continue working with calendar itself". The undo bar now leaves by itself.
- **An assistant may undo any step, given the revision it read, and its own steps are marked.** 6 Dec: "Follow recommended path", accepting E1 of `docs/api-research.md`.

## Now

- **Days off are changes of their own** (6 Dec): `day.save`, `day.remove` and `events.slide` are in `UPDATE_CHANGE_TYPES`, the schema and the guide; `day.save` with `slide: true`, or with a re-balance's `moves` and `splits` (TA-ask-sittings), does both in one step, which is how a change that needs a second one stays one Undo: put the follow-up inside the change, not beside it, and a preview warns of each open session left on a day an update sets apart (`ruleWarnings` with the plan it started from). See [Time off](../features/time-off.md).
- **One action of the person is one `PlanChange`,** one history step and one Undo; a group of picked events moved together is one `events.move` (SEL-one-step).
- **Naming, tidying, folding and putting back change the history, never the plan** (HIS-history-only): they are history operations of `PlanService`, not `PlanChange` kinds. A session sent back to an earlier slot from its card (HIS-trail) and a road walked again (HIS-road-walk) are ordinary changes.
- **Replay only reads** (HIS-replay-reads): the Courses page's Replay asks the service for the plan at a point (`previewPlanHistory`, the same preview a move shows) and draws it with the timeline's own chart; it performs no travel, and a point is asked once and the next read ahead. On the owner's 100-step history a point took about 35 ms and 95 kB.
- **A re-balance is stored as one `events.move` with `reason: 'rebalance'`.** A deadline typed in the dialog is stored as its own step before the moves. Since 14 Dec the move may carry `calendars`, every course of a re-balance of several (history names them all), and `splits`, sessions cut into sittings, applied as `event.split` inside the same step, with `moves` empty when a re-balance only splits: the follow-up rides inside the change, as `day.save` with `slide` does. A stored re-balance is checked against the days its course keeps off, those set apart earlier in the same update too (RB-stays-off-days).
- **A scoped edit of a repeat** (this one, the following ones, or all) is built by `modules/planner/src/features/edit-event/model/scoped-save.ts` and is still one change.
- **Chat, MCP and `POST /api/plan-update` send an update,** a list of changes. The guide (`packages/plan-domain/src/protocol/guide.ts`) tells a model which change fits which case: time off, a late start, another time of day, more or fewer sessions a day.
- **An update carries the `revision` its preview answered** (or `If-Match` over HTTP, the `ETag` of `GET /api/plan`), and is stored only on that plan: `stale`, 412, once it moved.
- **Each step names its `source`** when the person did not make it in the planner: a calendar connection's id, or `assistant` for MCP and `/api/plan-update`. The History dialog marks an assistant's step; `takenFromApps` counts only the calendar connections. A quick add (`POST /api/plan-quick`) is the person's own step.
- **Undo and redo over the API move the history on the revision the caller read:** `undo_changes`, `redo_changes`, `POST /api/plan-history`; `stale` when the plan was written since. `GET /api/plan/events` tells each write as it lands.

## Rules that hold

- **A new kind of edit goes in four places together:** `PlanChange`, `parseChange`, `applyChange`, and the protocol's `schema.ts` and `guide.ts`. `pnpm run test` fails when they drift.
- **An edit survives a save and a reload.** An added deadline was once lost at the next save (fixed in `1d4bf08`). Test every new kind of event a change adds through `parseEdits` and back.

## Open

None yet.

## Trajectory

None yet.

## Lessons

- **The owner's live data is `packages/plan-data/data/edits.json` and `plan.json`.** Both stay uncommitted. Check the live app without writing to it; [lessons.md](../lessons.md) has the recipe.
