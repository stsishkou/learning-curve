# Verification

Reviewed: 2026-12-06 at 88f5beb.

How to check a scheduling change so the check finds what the owner would. Lessons about one area stay in that area's leaf.

## Tests

- **Run the narrow tests first, then all of them.**
  - Domain tests: run `pnpm exec vitest run <file>` from inside the package, or `pnpm exec nx run <project>:test`. `pnpm exec vitest` from the repository root does not find vitest.
  - All of them: `pnpm run check` and `pnpm run test`.
- **Re-balance has two layers of tests.** The domain tests use a fake solver; `packages/plan-data/src/highs/` runs HiGHS on generated and real plans. A change to the room or to placement must pass both.
- **Stories run as browser tests** in `apps/stand`, in the light and dark themes, with axe. A UI change gets a story with a `play` test that does what the person would do.
  - Text that appears after a change may not be laid out at the next line: wait for it with `waitFor` before `toBeVisible` (3 Dec, the Move to hint).
  - Run one file from `apps/stand`: `pnpm exec vitest run ../../modules/planner/src/<path>.stories.tsx`.
- **See every new test fail before the fix.** A free-slot test of busy time after midnight passed at once because the busy event also took the week over its budget; it only checked the rule once the event was a weekly repeat that the budget does not see (3 Dec).

## The live app

- **The owner's plan is live data.**
  - Drive the real app with Playwright and abort every non-GET request except the computation you mean to see. A re-balance preview is a computation; Apply is a write.
  - Say in the report what was blocked and what ran.
- **Before rebuilding, see what serves :3000** (`lsof -i :3000`). A Vite dev server reloads by itself; a production build under `apps/web/.output` must not be rebuilt in place.
- **Check an API change on a server of its own, over a copy of the data.** Start the worktree's dev server with `PLAN_DATA_DIR` pointing at a copy of `packages/plan-data/data` and `--strictPort` on a port `lsof -nP -iTCP:<port> -sTCP:LISTEN` shows free. Port 3100 is the guide's server, which answers `/api/*` with pages of its own, so a check sent there proves nothing (6 Dec).
- **A fresh worktree has no Paraglide output.** It is untracked: run `pnpm --filter @lc/i18n run i18n` before tests or a dev server, or a new message is "not a function" (6 Dec).
- **Look at a changed dialog before calling it done.** A field added to the Calendars dialog passed its story, which only typed and saved, while it squeezed the name to nothing: the kit's `INPUT` is `w-full`, so a width goes on a wrapper, not on the input (3 Dec).
- **Drags need the real app.** A story missed the click that ends a drag closing a dialog opened on the drop.

## Storybook for screenshots

- **A long-running Storybook cannot index story files that have moved since it started.** Start a fresh one on a free port for screenshots, and stop it afterwards.
