# Verification

Reviewed: 2026-12-26 at 28cdb517.

How to check a scheduling change so the check finds what the owner would. Lessons about one area stay in that area's leaf.

## Tests

- **Run the narrow tests first, then all of them.**
  - Domain tests: run `pnpm exec vitest run <file>` from inside the package, or `pnpm exec nx run <project>:test`. `pnpm exec vitest` from the repository root does not find vitest.
  - All of them: `pnpm run check` and `pnpm run test`.
- **Re-balance has two layers of tests.** The domain tests use a fake solver; `packages/plan-data/src/highs/` runs HiGHS on generated and real plans. A change to the room or to placement must pass both.
- **Stories run as browser tests** in `apps/stand`, in the light and dark themes, with axe. A UI change gets a story with a `play` test that does what the person would do.
  - Text that appears after a change may not be laid out at the next line: wait for it with `waitFor` before `toBeVisible` (3 Dec, the Move to hint).
  - Run one file from `apps/stand`: `pnpm exec vitest run ../../modules/planner/src/<path>.stories.tsx`.
  - Story files run side by side in one browser and share its `localStorage`: a story that set `lc-help` showed the
    help marks in another file's story (StudyHours › BestHoursNamed, 15 Dec). A story asks for help mode with
    `parameters: { help: true }`, which the stand's preview holds for that story alone (`holdHelpMode`).
  - Check a layout at the widths the stand names (`apps/stand/.storybook/preview.tsx`): 375 and 390 px phones, 1024 and
    1440 px laptops. The runway's late words ran out of the card beside the page title at 1024 and 1440 px, where no
    story looked, though on a phone they had a row of their own (RWY-late-below, 15 Dec).
  - axe runs when `play` ends. A dialog that fades its answer while it works one out (`aria-busy`) failed contrast
    in the full light run (RescheduleDialog › RhythmAgainstTheCurrentOne, 15 Dec): end a play that changes the
    request on `waitFor` of the settled state, such as Apply enabled. A slow mock shows the failure every time.
- **Strip the colours before searching a tool's output.** Nx prints `error` and ` TS2322` in separate colour codes, so `grep "error TS"` found nothing while a typecheck failed; pipe through `sed 's/\x1b\[[0-9;]*m//g'` first, and let `pnpm run check` have the last word (14 Dec).
- **What makes a story pass wrongly** (an unnamed viewport, a cut label, a scripted Esc) is in `docs/component-stand.md`, under that heading.
- **A number in a message keeps its unit with `\u00a0`** (`4\u00a0нед`): `packages/i18n/src/format.test.ts` fails on a plain space (26 Dec).
- **See every new test fail before the fix.** A free-slot test of busy time after midnight passed at once because the busy event also took the week over its budget; it only checked the rule once the event was a weekly repeat that the budget does not see (3 Dec).

## The live app

- **The owner's plan is live data.**
  - Drive the real app with Playwright and abort every non-GET request except the computation you mean to see. A re-balance preview is a computation; Apply is a write.
  - Say in the report what was blocked and what ran.
- **Before rebuilding, see what serves :3000** (`lsof -i :3000`). A Vite dev server reloads by itself; a production build (the `.output` folder of `apps/web`) must not be rebuilt in place.
- **Check an API change on a server of its own, over a copy of the data.** Start the worktree's dev server with `PLAN_DATA_DIR` pointing at a copy of `packages/plan-data/data` and `--strictPort` on a port `lsof -nP -iTCP:<port> -sTCP:LISTEN` shows free. Port 3100 is the guide's server, which answers `/api/*` with pages of its own, so a check sent there proves nothing (6 Dec).
- **A fresh worktree has no Paraglide output.** It is untracked: run `pnpm --filter @lc/i18n run i18n` before tests or a dev server, or a new message is "not a function" (6 Dec).
- **Measure a page only once it is hydrated** (`--lc-sticky-top` above 0): before that a page read as scrolling by 53 px that it does not have (26 Dec).
- **`pnpm run check` and `test` rewrite the compiled translations,** and the dev server on :3000 shows Vite's error overlay meanwhile. Take pictures after they end; an overlay that stays is a real error (26 Dec).
- **Look at a changed dialog before calling it done.** A field added to the Calendars dialog passed its story, which only typed and saved, while it squeezed the name to nothing: the kit's `INPUT` is `w-full`, so a width goes on a wrapper, not on the input (3 Dec).
- **Drags need the real app.** A story missed the click that ends a drag closing a dialog opened on the drop.
- **The desktop window is WebKit; the stories run in Chromium.** Try a new pointer or key gesture with Playwright's
  `webkit` against the app, every non-GET aborted (`require('playwright').webkit`, resolved from `apps/stand`). On
  9 Dec modifier clicks, the Shift box and `Alt` + arrows on a selection behaved there as in Chromium. A save that
  fails because it was aborted also changes what follows it: check each step from a fresh page.

## Storybook for screenshots

- **A long-running Storybook cannot index story files that have moved since it started.** Start a fresh one on a free port for screenshots, and stop it afterwards.
- **Vitest browser `page.screenshot` cannot write files in this sandbox;** take screenshots with Playwright against a Storybook.
- **The week grid scrolls inside itself only from 1024 px wide** (`LAID_TO_WINDOW`). Narrower, the page scrolls and
  the grid's own `scrollTop` stays 0, so a screenshot of a scrolled grid needs a desktop viewport; narrow the card of a
  `WeekGrid` story, not the window, to make the days scroll sideways too (10 Dec); the planner's own week never does
  from 1024 px (`fit`).
