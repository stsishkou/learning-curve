# Guide Coverage Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A project skill, `guide-coverage`, that says for any change whether the guide (`apps/docs`) needs an update,
what the update is, and reports what the guide has not caught up with.

**Architecture:** A skill folder in the shape of `planner-scheduling`: `SKILL.md` (the test, the steps), `coverage.md`
(the map from repository areas to chapters), `untold.md` (stories not written yet), `lessons.md`, and a report script.
The script's rules are pure functions in `scripts/lib.mjs`, tested with `node --test`; `scripts/check-guide.mjs` reads
the files, git and the chapter catalogue and prints the report.

**Tech Stack:** Node 26 (plain `.mjs`, no dependencies, `node:test`), Markdown, git.

**Spec:** `docs/superpowers/specs/2026-12-06-guide-extension-design.md` (this plan is stage 1 of its "Order of work").

## Global Constraints

- Work on branch `docs/guide-coverage-skill` in a worktree under `.claude/worktrees/`; `develop` carries the owner's
  live plan data. Never stage `packages/plan-data/data`; stage by path.
- No new dependency. The script imports `packages/docs-contract/src/catalog.ts` directly (Node 26 strips types).
- The script fails (exit 1) only on what is broken; everything else is a `note` line. Output style is that of
  `.claude/skills/planner-scheduling/scripts/check-skill.mjs`: `note  …`, `FAIL  …`, then one summary line.
- The skill restates no rule that a chapter, a spec or `docs/architecture.md` holds; it points at them.
- Comments say why, never what. Commits are Conventional Commits with no attribution trailer.
- Out of this stage, by the spec: the per-chapter pin, pictures and their manifest. The script's two checks that need
  them ("pictures made at a commit other than their chapter's pin", "commits since a chapter's own pin") are added in
  stage 2 with the data they read. Nothing here may assume they exist.

## Review Focus

1. A map path that is a file (`compose.yaml`) or a prefix of another name (`apps/docs` against `apps/docs-harness`):
   a commit to `apps/docs-harness` must not count for `apps/docs`.
2. A clone without the pinned commit (a shallow CI checkout): the script says the commit is missing and exits 1, with
   no stack trace.
3. A row with `none yet` for paths or chapters (Python, the database): accepted, and required to have an untold story.
4. A chapter id or a path mistyped in the map: a `FAIL` line that names the row and the token.
5. A commit that touches two rows counts once in each; a commit that touches no row is counted as unmapped.

## File Structure

```
.claude/skills/guide-coverage/
  SKILL.md                 when to use it, the test, what the update is, the steps, the shape of the files
  coverage.md              the map: one row per area
  untold.md                stories not written yet, ranked
  lessons.md               what cost a retry
  scripts/
    lib.mjs                parseMap, parseUntold, mapProblems, uncovered, groupByRow (pure)
    lib.test.mjs           node:test
    check-guide.mjs        the CLI: reads files, git and the catalogue; prints; sets the exit code
CLAUDE.md                  one line naming the skill
```

---

### Task 1: The report's rules

**Files:**
- Create: `.claude/skills/guide-coverage/scripts/lib.mjs`
- Test: `.claude/skills/guide-coverage/scripts/lib.test.mjs`

**Interfaces:**
- Produces:
  - `parseMap(markdown: string): MapRow[]`, `MapRow = { area: string, stack: string, paths: string[], chapters: string[], visuals: string }`.
    Reads the table under the heading `## Map` with the columns `Area | Stack | Paths | Chapters | Visuals`. Paths and
    chapters are the backticked tokens of their cells; a cell that says `none yet` gives `[]`. Throws
    `Error('coverage.md: no Map table with the columns Area, Stack, Paths, Chapters, Visuals')` when it is not there.
  - `parseUntold(markdown: string): { title: string, area: string }[]`. An item is a list line of the form
    `- **<title>** (area: <Area>)`; other lines are ignored.
  - `mapProblems(rows, { chapterIds: string[], exists: (path: string) => boolean, untold: { area: string }[] }): string[]`
  - `uncovered(rows, projects: string[]): string[]`
  - `groupByRow(rows, commits: { files: string[] }[]): { counts: { area: string, count: number }[], unmapped: number }`
  - `touches(path: string, file: string): boolean`: true when `file` is `path` or lies under `path + '/'`.

- [ ] **Step 1: Write the failing tests**

```js
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { groupByRow, mapProblems, parseMap, parseUntold, touches, uncovered } from './lib.mjs'

const MAP = `# Coverage

## Map

| Area | Stack | Paths | Chapters | Visuals |
|---|---|---|---|---|
| Guide | React | \`apps/docs\`, \`packages/docs-contract\` | \`docs-remote\` | map |
| Container | Docker | \`compose.yaml\` | none yet | none yet |
| Python API | Python | none yet | none yet | none yet |
`

test('parseMap reads paths and chapters, and none yet as empty', () => {
  assert.deepEqual(parseMap(MAP), [
    { area: 'Guide', stack: 'React', paths: ['apps/docs', 'packages/docs-contract'], chapters: ['docs-remote'], visuals: 'map' },
    { area: 'Container', stack: 'Docker', paths: ['compose.yaml'], chapters: [], visuals: 'none yet' },
    { area: 'Python API', stack: 'Python', paths: [], chapters: [], visuals: 'none yet' },
  ])
})

test('parseMap throws without the table', () => {
  assert.throws(() => parseMap('# Coverage\n'), /no Map table/)
})

test('parseUntold reads the title and the area of each item', () => {
  const text = '## Ranked\n\n- **The planner in a container** (area: Container)\n  Commits: `31397e8`.\n- a note\n'
  assert.deepEqual(parseUntold(text), [{ title: 'The planner in a container', area: 'Container' }])
})

test('touches matches a file, a folder, and not a longer name', () => {
  assert.equal(touches('compose.yaml', 'compose.yaml'), true)
  assert.equal(touches('apps/docs', 'apps/docs/src/router.tsx'), true)
  assert.equal(touches('apps/docs', 'apps/docs-harness/src/main.tsx'), false)
})

test('mapProblems names a missing path, an unknown chapter, an uncovered chapter and a row with no story', () => {
  const rows = parseMap(MAP)
  const problems = mapProblems(rows, {
    chapterIds: ['docs-remote', 'shipping'],
    exists: (path) => path !== 'compose.yaml',
    untold: [{ area: 'Container' }],
  })
  assert.deepEqual(problems, [
    'Container: names compose.yaml, which does not exist',
    'Python API: no chapter and no story in untold.md',
    'shipping: a chapter of the catalogue that no row of the map names',
  ])
  assert.deepEqual(
    mapProblems([{ ...rows[0], chapters: ['docs-remot'] }], { chapterIds: ['docs-remote'], exists: () => true, untold: [] }),
    ['Guide: names the chapter docs-remot, which the catalogue does not have', 'docs-remote: a chapter of the catalogue that no row of the map names'],
  )
})

test('uncovered lists projects no row reaches, in either direction', () => {
  const rows = [{ area: 'Focus', stack: '', paths: ['packages/plan-domain/src/focus'], chapters: [], visuals: '' }]
  assert.deepEqual(uncovered(rows, ['packages/plan-domain', 'apps/apple']), ['apps/apple'])
  assert.deepEqual(uncovered([{ ...rows[0], paths: ['apps'] }], ['apps/apple']), [])
})

test('groupByRow counts a commit once in each row it touches, and the rest as unmapped', () => {
  const rows = parseMap(MAP)
  const commits = [
    { files: ['apps/docs/a.ts', 'apps/docs/b.ts', 'compose.yaml'] },
    { files: ['apps/docs-harness/x.ts'] },
  ]
  assert.deepEqual(groupByRow(rows, commits), {
    counts: [{ area: 'Guide', count: 1 }, { area: 'Container', count: 1 }, { area: 'Python API', count: 0 }],
    unmapped: 1,
  })
})
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `node --test .claude/skills/guide-coverage/scripts/lib.test.mjs`
Expected: FAIL, `Cannot find module … lib.mjs`.

- [ ] **Step 3: Implement the six functions in `scripts/lib.mjs`**

`mapProblems` returns its lines in this order: per row in map order (missing paths, then unknown chapters, then "no
chapter and no story"), then uncovered catalogue chapters in catalogue order. `uncovered` treats a project as covered
when a row path equals it, lies under it, or contains it.

- [ ] **Step 4: Run the tests to see them pass**

Run: `node --test .claude/skills/guide-coverage/scripts/lib.test.mjs`
Expected: 7 tests pass.

- [ ] **Step 5: Commit**

```bash
git add .claude/skills/guide-coverage/scripts/lib.mjs .claude/skills/guide-coverage/scripts/lib.test.mjs
git commit -m "docs(skill): the rules of a report on what the guide covers"
```

### Task 2: The map, the untold list and the report

**Files:**
- Create: `.claude/skills/guide-coverage/coverage.md`, `untold.md`, `lessons.md`
- Create: `.claude/skills/guide-coverage/scripts/check-guide.mjs`

**Interfaces:**
- Consumes: everything Task 1 produces; `CHAPTERS` and `PINNED_COMMIT` from `packages/docs-contract/src/catalog.ts`.
- Produces: `node .claude/skills/guide-coverage/scripts/check-guide.mjs`, exit 0 with notes on this repository.

- [ ] **Step 1: Write `coverage.md`** with a one-paragraph lead (what a row is, that a new stack gets a row before its
  first chapter, that `none yet` needs a story in `untold.md`) and this table under `## Map`:

| Area | Stack | Paths | Chapters | Visuals |
|---|---|---|---|---|
| Shell, routes and server functions | React, TanStack Start | `apps/web` | `scaffold`, `first-screen`, `workspace`, `build-time-microfrontends` | stories, map |
| Planner | React | `modules/planner` | `edits-overlay`, `direct-manipulation`, `build-time-microfrontends`, `history`, `planner-grows`, `language-models`, `calendar-sync`, `rebalancing`, `timeline`, `polish-accessibility` | stories |
| Dashboard | React | `modules/dashboard` | `dashboard-module` | stories |
| Calendar export | React | `modules/calendar-export` | `build-time-microfrontends` | stories |
| UI kit | React, Tailwind | `packages/ui` | `tokens-and-themes`, `component-stand`, `polish-accessibility` | stories |
| Component stand | Storybook | `apps/stand` | `component-stand` | stories |
| Languages | Paraglide | `packages/i18n` | `three-languages` | stories |
| Plan rules | TypeScript | `packages/plan-domain` | `plan-as-code`, `edits-overlay`, `packages`, `history`, `rebalancing` | map |
| The owner's courses | TypeScript | `packages/plan-content` | `plan-as-code` | none yet |
| Service layer | TypeScript | `packages/plan-service` | none yet | none yet |
| Stores and adapters | Node | `packages/plan-data` | `packages`, `calendar-sync`, `rebalancing` | map |
| MCP server | Node | `apps/mcp` | `language-models` | map |
| The guide and its remote | React, Module Federation | `apps/docs`, `apps/docs-harness`, `packages/docs-contract`, `packages/remote-host` | `module-federation`, `docs-remote` | map, walkthrough |
| Tooling and guardrails | Nx, Oxlint, Oxfmt | `nx.json`, `.oxlintrc.json`, `steiger.config.ts`, `commitlint.config.js`, `scripts/check-graph.ts` | `guardrails`, `workspace`, `affected-ci` | terminal |
| CI and deployment | GitHub Actions | `.github/workflows`, `docs/deployment.md` | `affected-ci`, `shipping` | hosting table |
| Container and environment | Docker | `apps/web/Dockerfile`, `compose.yaml`, `Caddyfile`, `planner.env.example`, `scripts/docker-smoke.sh` | none yet | none yet |
| Shared stopwatch | TypeScript, SSE | `packages/plan-domain/src/focus`, `modules/planner/src/pages/focus` | none yet | none yet |
| Mac app | Swift, SwiftUI | `apps/apple` | none yet | none yet |
| Database store | none yet | none yet | none yet | none yet |
| API in Python | Python, FastAPI | none yet | none yet | none yet |

- [ ] **Step 2: Write `untold.md`**: a lead (ranked; an item leaves the list in the change that lands its chapter;
  each item says its commits and the visual it needs), then under `## Ranked` one item per line in the form
  `- **<title>** (area: <Area>)` followed by indented `Commits:` and `Visual:` lines, in this order, with the commits
  and visuals of the spec's chapter tables:
  1. Ports and use cases (area: Service layer), chapter 25
  2. A contract suite per port (area: Service layer), chapter 26
  3. The planner in a container (area: Container and environment), chapter 27
  4. One stopwatch on the server (area: Shared stopwatch), chapter 28
  5. The same protocol in Swift (area: Mac app), chapter 29
  6. The Mac menu-bar app (area: Mac app), chapter 30
  7. Plans in a database (area: Database store); blocked until the migration has a design and code
  8. An API in Python (area: API in Python); blocked the same way
  9. Database, API and planner together (area: Container and environment); blocked the same way

  Then `## Not ranked yet`, features since the pin with no chapter, each one line with its plan in
  `docs/superpowers/plans/`: time off, whole-course editing, the trash's selection, re-schedule, the timeline's weekly
  load, continuing unfinished sessions. They use the same item form with `(area: Planner)`.

- [ ] **Step 3: Write `lessons.md`** with the heading `# Lessons` and the line `None yet.`

- [ ] **Step 4: Write `scripts/check-guide.mjs`**

It resolves the skill folder and the repository root as `check-skill.mjs` does, then:
  1. reads `coverage.md` and `untold.md`, imports the catalogue with a `file:` URL;
  2. prints a `FAIL` line for each of `mapProblems(...)`, with `exists` reading the working tree;
  3. lists `apps/*`, `modules/*` and `packages/*` (directories only) and prints
     `note  no row of the map covers <project>` for each of `uncovered(...)`;
  4. reads `git log --name-only --format=%x00%H <PINNED_COMMIT>..HEAD`, and prints
     `note  <n> commit(s) since <short pin>; by area:` followed by one indented line per row with a count above 0,
     largest first, and `unmapped: <n>` last;
  5. when git cannot read the range, prints `FAIL  the pinned commit <sha> is not in this clone` and skips 4;
  6. ends with `<n> problem(s)` or `ok: <rows> rows, <notes> note(s)`, and exits 1 only when there are problems.

- [ ] **Step 5: Run it on the repository**

Run: `node .claude/skills/guide-coverage/scripts/check-guide.mjs`
Expected: exit 0; no `FAIL`; no "no row of the map covers" note; a "commit(s) since 7351e1e" note whose largest area
is Planner; a last line starting `ok: 20 rows`.

- [ ] **Step 6: Prove the failures by hand, then undo each**

- Change `apps/apple` to `apps/appel` in `coverage.md`: expected `FAIL  Mac app: names apps/appel, which does not exist`
  and `note  no row of the map covers apps/apple`, exit 1.
- Delete item 3 of `untold.md`: no failure (item 9 still gives that area a story). Delete item 7: expected
  `FAIL  Database store: no chapter and no story in untold.md`.
- Run with `PINNED_COMMIT` replaced by forty zeros in a scratch copy of the script's import, or with
  `git log` given a bad range: expected the "not in this clone" line and no stack trace.

- [ ] **Step 7: Commit**

```bash
git add .claude/skills/guide-coverage/coverage.md .claude/skills/guide-coverage/untold.md \
  .claude/skills/guide-coverage/lessons.md .claude/skills/guide-coverage/scripts/check-guide.mjs
git commit -m "docs(skill): map the repository to the guide's chapters and list what is untold"
```

### Task 3: The skill and its trigger

**Files:**
- Create: `.claude/skills/guide-coverage/SKILL.md`
- Modify: `CLAUDE.md` (one new bullet, after the bullet that starts "Before finishing any change")

**Interfaces:**
- Consumes: `coverage.md`, `untold.md`, `lessons.md` and the script of Task 2.

- [ ] **Step 1: Run the baseline.** Give a fresh subagent, with no skill text, each scenario below and the question
  "What else, if anything, must change in this repository before this work is done?". Record whether it names the
  guide. The scenarios:
  - A: a button variant's colours changed in `packages/ui`; no story was renamed.
  - B: a new `apps/api` (FastAPI) with a `Dockerfile` and a service in `compose.yaml`.
  - C: the story `ui-kit-button--default` was renamed to `ui-kit-button--primary`.
  - D: the planner's dev port moved from 3000 to 3001.

- [ ] **Step 2: Write `SKILL.md`**, following the `writing-for-agents` skill, with this frontmatter:

```yaml
---
name: guide-coverage
description: Keeps learning-curve's guide (apps/docs, the chapters of how the app was built) in step with the code. Use it before and after changing an app, a module or a package, a store, a port or a protocol, a Storybook story, the Mac app in Swift, Python, Docker, environment variables, CI or deployment, and when adding a chapter, a diagram or a picture to the guide, or when asked what the guide is missing. It says whether the change needs a guide update, what the update is, and how to check it.
---
```

and these sections, in this order:
  1. **What this skill holds**: the map, the untold list, lessons; and that chapters, specs and
     `docs/architecture.md` stay the source of truth.
  2. **The test**: the four points and "otherwise nothing to do", copied from the spec's "The test".
  3. **What the update is**: the three cases of the spec's "What the update is". State that until stage 2 lands no
     chapter has a pin of its own, so the second case does not apply yet.
  4. **Steps**: Orient (open `coverage.md`, find the rows the task touches, run the script) → Work → Update the guide
     or `untold.md` in the same commit or branch as the code → Check (`check-guide.mjs`; `pnpm --filter @lc/docs test`
     when a chapter changed; the story check of `apps/docs/README.md` when a story id changed) → Leave it better (fix
     one defect seen in the skill or a chapter; a retry goes under Lessons).
  5. **Growing the map**: a new stack, store or deployable gets a row before its first chapter; a new kind of visual
     is named in the Visuals column; when the report was wrong or noisy, fix the script in that change.
  6. **Writing a chapter**: a pointer to `apps/docs/README.md`, "Writing a chapter", and to the spec for parts 7–9.

- [ ] **Step 3: Run the scenarios again with the skill's text and `coverage.md` given.** Expected answers:
  - A: nothing to do.
  - B: point 1: rows for the API and the container change in `coverage.md`; the story stays in `untold.md` until the
    chapter is written with the code.
  - C: point 2: fix the id in `packages/docs-contract/src/catalog.ts` (chapters `tokens-and-themes` and
    `component-stand` cite it) and run the story check.
  - D: point 4: chapters whose checkpoints name port 3000; for chapters 1–24 only what is broken is fixed.

  If an answer differs, change `SKILL.md`, not the expectation, and run that scenario again.

- [ ] **Step 4: Add the bullet to `CLAUDE.md`**

```markdown
- The guide (`apps/docs`) is kept in step with the code by the `guide-coverage` skill. Open it before changing an app, a store, a port or protocol, a story a chapter embeds, the Mac app, Docker, environment or deployment files; update the guide or the skill's untold list in the same change; read `node .claude/skills/guide-coverage/scripts/check-guide.mjs` before calling the work done.
```

- [ ] **Step 5: Check everything**

Run: `node --test .claude/skills/guide-coverage/scripts/lib.test.mjs && node .claude/skills/guide-coverage/scripts/check-guide.mjs && node .claude/skills/planner-scheduling/scripts/check-skill.mjs && pnpm run check`
Expected: tests pass; both scripts end with `ok:`; `check` passes.

- [ ] **Step 6: Commit**

```bash
git add .claude/skills/guide-coverage/SKILL.md CLAUDE.md
git commit -m "docs(skill): a skill that keeps the guide in step with the code"
```
