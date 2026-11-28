# One Dialog Frame, One Page Heading, Deploys Without Errors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every dialog gets the same frame drawn by `Modal`, every top page the same heading, and a rebuild of the
local server no longer breaks open tabs.

**Architecture:** `Modal` (`packages/ui/src/modal.tsx`) takes the frame's parts as props and draws the sticky head
(title, meta, actions, close button) and the sticky foot; the 24 dialogs move their parts into those props. A new
`PageHeading` in `@lc/ui` is the first row of Plan, Timeline, Focus and Progress. `apps/web` reloads a tab once when
a lazily loaded script of an older build is gone.

**Tech Stack:** React 19, Tailwind 4, `@lc/ui`, Paraglide (`m.*`), Storybook stories run by `apps/stand` (Vitest
browser), Playwright for the live checks, TanStack Start + Vite 8 + Nitro in `apps/web`.

**Spec:** `docs/superpowers/specs/2026-11-28-dialog-frame-and-page-heading-design.md`

## Global Constraints

- Read `CLAUDE.md` and `docs/architecture.md` first. `@lc/ui` is `type:shared`: it imports no `@lc/*` package, so
  every label comes in as a prop (`closeLabel`).
- Strict TypeScript: no `any`, no `as`, no `!`; optional props that callers may pass `undefined` to are
  `name?: T | undefined`.
- No hardcoded UI text: messages in all of `packages/i18n/messages/{ru,en,es}.json`, used as `m.key()`; run
  `pnpm run check:i18n` after editing messages. This plan needs no new message: the close button uses `m.close()`.
- Comments only for *why*; keep existing comments that explain a decision.
- Dialogs keep their fields, wording, button order and behaviour; only the frame moves.
- Every dialog title is an `h2`; headings inside a dialog body go one level below it (`h3`), never skipping a level.
- Touch targets: the close button is 32 px (`size-8`) and 44 px below `md` (`max-md:size-11`); footer buttons are
  full width and at least 44 px tall below `md`.
- Story tests: `cd apps/stand && pnpm exec vitest run --project stories <path-to-folder-or-file>`, and again with
  `VITE_STAND_THEME=dark` in front. Unit tests: `pnpm exec nx run @lc/planner:test`.
- Before each commit: `pnpm run fmt` then `pnpm run check` (must end with "Successfully ran targets" and no Oxfmt
  error). Commit messages: Conventional Commits, body lines ≤ 100 chars, no attribution trailer. Work on `develop`;
  never push.
- Never build into `apps/web/.output` while `:3000` is serving (the owner's live server). Task 8 owns deploying.

## Review Focus

- **Enter in a form field still saves** after the submit button moves into the footer, outside the `<form>`
  (`form={id}` keeps implicit submission). Tests in Tasks 3 and 4.
- **Focus on open lands where it did, not on the new close button**: a form dialog still opens in its first field,
  the command palette in its search box. `Modal` focuses `[data-autofocus]`, else the first control of the body,
  never the head's close button unless the body has none. Test in Task 1.
- **The close button closes once**: it calls `dialog.close()`, so `onClose` fires once from the `close` event. Test
  in Task 1.
- **A long title wraps** and keeps the close button inside the dialog. Test in Task 1.
- **A tab open across a deploy recovers once and does not loop** when a script is really missing. Check in Task 7.

---

### Task 1: `Modal` draws the frame

**Files:**
- Modify: `packages/ui/src/modal.tsx`
- Test: `packages/ui/src/modal.stories.tsx`

**Interfaces:**
- Produces, on `Modal`'s `Props` (existing `open`, `onClose`, `label`, `size`, `top`, `anchor`, `children` stay):
  - `title?: ReactNode | undefined` — draws the head; the dialog is `aria-labelledby` the title's `h2` (a `useId`).
  - `titleSize?: 'normal' | 'large' | undefined` — `large` uses `text-[22px]/[1.3] font-semibold` (the event
    dialog's `BIG_TITLE`); default `TITLE`.
  - `meta?: ReactNode | undefined` — under the title, in a `div` with `META`.
  - `actions?: ReactNode | undefined` — in the title row, right, before the close button.
  - `head?: ReactNode | undefined` — inside the sticky head, after `meta`.
  - `footer?: ReactNode | undefined` — last in the body, in a `div` with `FOOT` plus
    `max-md:*:min-h-11 max-md:*:flex-1`.
  - `closeLabel: string` — required; the close button's `aria-label` and `data-tip`.
- Markers: head `data-modal-head`, body content wrapper `data-modal-body`, foot `data-modal-foot`;
  `padStickyRows` reads the head and foot by these markers (drop `stickyAt`).
- `HEAD`, `FOOT`, `TITLE`, `META` stay exported until Task 5 removes `HEAD` and `FOOT`.

- [ ] **Step 1: Write the failing stories** in `modal.stories.tsx` (a 60-row body; `onClose: fn()`; `closeLabel:
  'Close'`; `title: 'Settings'`; `footer: <Button>Done</Button>`):
  - `FrameStaysInView`: scroll the dialog to `scrollHeight / 2`; expect the heading's top ≥ the dialog's top and the
    `Done` button's bottom ≤ the dialog's bottom.
  - `NamedByItsTitle`: `getByRole('dialog', { name: 'Settings' })` exists; the heading is level 2.
  - `CloseButtonClosesOnce`: click `getByRole('button', { name: 'Close' })`; `expect(onClose).toHaveBeenCalledTimes(1)`.
  - `OpensOnTheBody`: body starts with `<input aria-label="Name" />`; after open `document.activeElement` is that
    input, not the close button.
  - `HeadContentStaysUnderTitle`: `head: <p>Under the title</p>`; after scrolling to the middle the text's top is
    above the first body row's top and ≥ the dialog's top.
  - `LongTitleKeepsTheClose`: a 200-character title; the close button's right ≤ the dialog's right, its top ≥ the
    dialog's top.
- [ ] **Step 2: Run them, expect failures** (unknown props, no close button): `cd apps/stand && pnpm exec vitest run
  --project stories ../../packages/ui/src/modal.stories.tsx`.
- [ ] **Step 3: Implement the props in `Modal`.** The close button: `type="button"`, the event dialog's look
  (`grid size-8 max-md:size-11 place-items-center rounded-lg text-muted transition-colors duration-150
  hover:bg-surface-2 hover:text-ink`), an `X` icon (`size={18}`), `onClick={() => ref.current?.close()}`. On open,
  after `showModal()`: focus `[data-autofocus]`, else the first enabled `button, [href], input, select, textarea,
  [tabindex]:not([tabindex="-1"])` inside `[data-modal-body]`, else leave the close button focused. Without `title`
  no head is drawn (the old way stays possible until Task 5). The title `h2` gets `min-w-0 flex-1 break-words`.
- [ ] **Step 4: Run the stories (light and dark), expect PASS**; existing `Normal`/`Wide`/`Full`/`Top`/`Anchored`
  pass too (move their own `FOOT` div into `footer`, add `title` and `closeLabel`).
- [ ] **Step 5: `pnpm run fmt && pnpm run check`, then commit**
  `feat(ui): draw a dialog's title row, close button and button row in Modal`.

### Task 2: Move the dialogs without a form into the frame

**Files (each `*.stories.tsx` beside it is the test):**
- `modules/planner/src/features/history/ui/HistoryDialog.tsx` (title row's Clear → `actions`; hint → `meta`;
  the clear confirmation → `head`)
- `modules/planner/src/features/trash/ui/TrashDialog.tsx`
- `modules/planner/src/features/keyboard-shortcuts/ui/ShortcutsDialog.tsx`
- `modules/planner/src/pages/timeline/ui/LeaveDraftDialog.tsx`, `modules/planner/src/pages/timeline/ui/DraftReview.tsx`
- `modules/planner/src/features/log-done/ui/LogDoneDialog.tsx`, `.../log-done/ui/ResizedDoneDialog.tsx`
- `modules/planner/src/pages/focus/ui/LoggedTimeDialog.tsx`
- `modules/planner/src/features/catch-up/ui/CatchUpDialog.tsx`
- `modules/planner/src/features/calendar-sync/ui/CalendarReviewDialog.tsx`, `.../calendar-sync/ui/IntegrationsDialog.tsx`
- `modules/planner/src/features/second-zone/ui/SecondZoneDialog.tsx`
- `modules/calendar-export/src/features/export-calendars/ui/ExportDialog.tsx`

**Interfaces:** Consumes Task 1's `Modal` props. The mapping, the same in every file: the heading element →
`title` (text only; its classes go); buttons in the heading's row → `actions`; the `META` line directly under the
heading → `meta`; the `FOOT` div's children → `footer` (a fragment, same order); `closeLabel={m.close()}`. Headings
in the body that were `h3`/`h4` move up so they sit one level under the `h2`. A body `h2` that is the dialog's own
title (CalendarReview, Integrations, SecondZone, LeaveDraft, DraftReview) becomes `title`.

- [ ] **Step 1: Migrate the files above**, one at a time, running each one's stories after it.
- [ ] **Step 2: Fix stories that looked for the old structure** (an `h3` heading, a `FOOT` class): look for
  `getByRole('heading', { level: 2, name: … })` or the dialog's name instead.
- [ ] **Step 3: Run all their stories, light and dark:** `pnpm exec vitest run --project stories
  ../../modules/planner/src/features ../../modules/planner/src/pages ../../modules/calendar-export`; expect PASS.
- [ ] **Step 4: `pnpm run fmt && pnpm run check`; commit** `refactor(planner): give the dialogs without a form
  Modal's frame` (one commit; ExportDialog included).

### Task 3: Move the form dialogs into the frame

**Files:** `modules/planner/src/features/week-review/ui/WeekReviewDialog.tsx`,
`.../manage-calendars/ui/CalendarsDialog.tsx`, `.../manage-calendars/ui/NewCourseDialog.tsx`,
`.../plan-settings/ui/CountdownDialog.tsx`, `.../plan-settings/ui/SettingsDialog.tsx`,
`.../calendar-sync/ui/CalendarSyncDialog.tsx`, `.../busy-overlay/ui/BusyFeedDialog.tsx`,
`.../reschedule/ui/RescheduleDialog.tsx`; their stories.

**Interfaces:** Task 2's mapping, plus: the `<form>` gets `id={formId}` (`const formId = useId()`) and its submit
button moves into `footer` with `type="submit" form={formId}`; other footer buttons keep `type="button"`.

- [ ] **Step 1: Write the failing story** `EnterSaves` in `CountdownDialog.stories.tsx` and `SettingsDialog.stories.tsx`:
  type into the first text or number field, press Enter, expect the save callback called once.
- [ ] **Step 2: Migrate the eight files**; run each one's stories.
- [ ] **Step 3: Run the stories of the eight, light and dark;** expect PASS, `EnterSaves` included.
- [ ] **Step 4: `pnpm run fmt && pnpm run check`; commit** `refactor(planner): give the form dialogs Modal's frame`.

### Task 4: The event dialog and its form

**Files:** `modules/planner/src/features/edit-event/ui/EventDialog.tsx`, `.../edit-event/ui/EventForm.tsx`,
`.../edit-event/ui/EventDialog.stories.tsx`; `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx:565,579`
(`level: 3` → `level: 2`); `packages/ui/src/modal.tsx` (the `focusClose` prop).

**Interfaces:**
- `EventForm` drops `heading` and its own `FOOT`; gains `id: string` (the form's id). `EventDialog` renders the
  footer: Cancel (`onCancel`) and Save (`type="submit" form={id}`, `disabled={busy}`).
- `EventDialog` passes per mode: view — `title` = the event title in a `span` with the done/skipped strike classes,
  `titleSize={big ? 'large' : 'normal'}`, `actions` = the Expand button (the existing `HEAD_BUTTON` look), `meta` =
  the calendar/date line; new — `title={m.new_event()}`; edit — `title={m.edit()}`. The view's own Close button and
  `HEAD` use go; `data-autofocus` moves to Modal's close button only in view mode (keep the comment's reason:
  "a stray Enter would change how every later event opens") — pass it through a new optional
  `Modal` prop `focusClose?: boolean | undefined`.

- [ ] **Step 1: Write the failing story** `EnterSavesANewEvent`: open with a draft, type a title, press Enter,
  expect `onChange` called with `{ type: 'event.add', … }`.
- [ ] **Step 2: Migrate both files** and the two `PlannerPage` story lines.
- [ ] **Step 3: Run `edit-event` and `pages/planner` stories, light and dark;** expect PASS (the existing
  "opens with the focus on Close" story still passes through `focusClose`).
- [ ] **Step 4: `pnpm run fmt && pnpm run check`; commit** `refactor(planner): give the event dialog Modal's frame`.

### Task 5: Command palette, plan-file reader, and only one way left

**Files:** `modules/planner/src/features/command-palette/ui/CommandPalette.tsx`,
`modules/planner/src/features/open-plan-file/ui/PlanFileReader.tsx`, `packages/ui/src/modal.tsx`,
`packages/ui/src/index.ts`; their stories.

**Interfaces:** CommandPalette passes `title` (the message its `label` uses today) and `closeLabel`; its search box
keeps `data-autofocus`. PlanFileReader moves its heading row into `title`/`meta`/`actions`. Then `title` and
`closeLabel` become required on `Modal`, `label` goes, `HEAD` and `FOOT` stop being exported (and are no longer
used outside `modal.tsx`).

- [ ] **Step 1: Migrate the two files**; run their stories.
- [ ] **Step 2: Make `title` required, remove `label`, unexport `HEAD`/`FOOT`**; `pnpm exec nx run-many -t typecheck`
  must pass with no dialog left behind.
- [ ] **Step 3: Run every story, light and dark:** `cd apps/stand && pnpm exec vitest run --project stories`;
  expect PASS.
- [ ] **Step 4: `pnpm run fmt && pnpm run check`; commit** `refactor(ui): make the frame the only way to draw a dialog`.

### Task 6: One page heading on the four top pages

**Files:**
- Create: `packages/ui/src/page-heading.tsx`, `packages/ui/src/page-heading.stories.tsx`; export from `index.ts`.
- Create: `modules/planner/src/shared/lib/plan-summary.ts`, `modules/dashboard/src/shared/lib/plan-summary.ts`
  (same function; modules cannot share code).
- Modify: `modules/planner/src/pages/planner/ui/PlanHeading.tsx`,
  `modules/planner/src/features/rename-plan/ui/PlanTitle.tsx` (its heading class becomes `PAGE_TITLE`),
  `modules/planner/src/pages/timeline/ui/TimelinePage.tsx`, `modules/planner/src/pages/focus/ui/FocusPage.tsx`,
  `modules/dashboard/src/pages/dashboard/ui/DashboardPage.tsx`; their stories.

**Interfaces:**
- `export const PAGE_TITLE: string` (PlanTitle's current heading classes, moved).
- `export function PageHeading(props: { title: ReactNode; summary?: ReactNode | undefined; children?: ReactNode |
  undefined; actions?: ReactNode | undefined }): JSX.Element` — one wrapping row, `flex flex-wrap items-center gap-x-3
  gap-y-1 print:hidden`: `title`, `summary` as `<p className="text-[14px] text-muted">`, `children` inline,
  `actions` in `ml-auto flex items-center gap-2`.
- `export function planSummary(plan: Plan): string` — `m.plan_summary({ events: m.events_count({ count:
  plan.events.length }), calendars: m.in_calendars({ count: plan.calendars.length }), date:
  fmtDay(parseLocal(plan.meta.planEnd)) })` (what `PlanHeading` prints today).
- Timeline, Focus, Progress: `<PageHeading title={<h2 className={PAGE_TITLE}>{plan.meta.title}</h2>}
  summary={planSummary(plan)} …>` first in the page container; the sr-only `h1` stays first. Progress's grouping
  switch moves into `actions`; its wide layout keeps the row pinned (`stickyTop`, `PINNED`). Timeline and Focus hide
  the heading in their wide layout, as Plan does when expanded.

- [ ] **Step 1: Write the failing stories:** `page-heading.stories.tsx` `Default` (title, summary and an action;
  the action's right edge is the row's right edge); in `TimelinePage.stories.tsx`, `FocusPage.stories.tsx`,
  `DashboardPage.stories.tsx` one story each, `ShowsThePlanHeading`: a level-2 heading with the fixture plan's
  title and the summary text are visible.
- [ ] **Step 2: Run them, expect FAIL.**
- [ ] **Step 3: Implement** `PageHeading`, `planSummary` ×2, and use them on the four pages.
- [ ] **Step 4: Run those stories and `pages/planner`'s, light and dark; expect PASS.**
- [ ] **Step 5: `pnpm run fmt && pnpm run check`; commit** `feat(planner): start every top page with the plan's heading`.

### Task 7: A tab open across a deploy reloads once

**Files:** Create `apps/web/src/shell/reload-on-stale-build.ts`; modify `apps/web/src/routes/__root.tsx`.

**Interfaces:** `export function reloadOnStaleBuild(win: Window): () => void` — listens for `vite:preloadError`; when
`sessionStorage['lc-stale-reload']` is unset or older than 30 000 ms, stores `Date.now()`, calls
`event.preventDefault()` and `win.location.reload()`; otherwise does nothing, so a script missing for another reason
surfaces its error. Storage access is wrapped in `try`/`catch` (private mode). Returns the unsubscribe. Registered
from a `useEffect` in the root component.

- [ ] **Step 1: Implement** the two files.
- [ ] **Step 2: Check it live without touching :3000:** build in a scratch `git worktree` (`pnpm install
  --frozen-lockfile --offline && pnpm exec nx run @lc/web:build`), start it with
  `HOST=127.0.0.1 PORT=<free port> PLAN_DATA_DIR=<scratch copy of edits/plan/history.json> node
  .output/server/index.mjs`. In Playwright: load `/en/`, dispatch `new Event('vite:preloadError', { cancelable: true
  })` on `window`, expect one navigation (reload); dispatch again within 30 s, expect no navigation. Stop the server,
  remove the worktree.
- [ ] **Step 3: `pnpm run fmt && pnpm run check`; commit** `fix(web): reload a tab once when its build's scripts are gone`.

### Task 8: Deploy the new way and look (controller)

- [ ] **Step 1:** `git worktree add --detach <scratch>/wt HEAD`; in it `pnpm install --frozen-lockfile --offline &&
  pnpm exec nx run @lc/web:build`.
- [ ] **Step 2:** stop :3000, move `apps/web/.output` aside, move the new `.output` in, start `node
  .output/server/index.mjs` in `apps/web` in the background; expect `/` → 200 and every `/assets/*.js` the page names
  → 200; remove the old output and the worktree.
- [ ] **Step 3:** Playwright at 1400×900 and 390×844: the four top pages and History, Settings, Trash and the event
  dialog (opened, not saved); no `pageerror`, no console error, no 4xx; screenshots read by eye against the spec's
  goals. Nothing is saved to the owner's plan.
