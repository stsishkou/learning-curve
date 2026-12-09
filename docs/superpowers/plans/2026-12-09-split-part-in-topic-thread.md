# A split part stays in its topic's thread — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A sitting of a topic's part is drawn in the topic's thread, labelled `2a` / `2b`, joined to its sister sitting by a dashed link and to the other parts by the whole line.

**Architecture:** `chainsOf` builds the sittings chains first and the topic chains last, so a topic wins, and gives every chain a `marks` map (label and whether the link into the event joins two sittings of one session). `ThreadMarks` draws each link dashed or whole from the stop it enters, so the `solid` flag goes away; the week and month threads pass the marks through.

**Tech Stack:** React 19, TypeScript, Vitest, Storybook play tests in `apps/stand`.

**Spec:** `docs/superpowers/specs/2026-12-09-split-part-in-topic-thread-design.md`

## Global Constraints

- Labels `1`, `2a`, `2b`, `3`: a part's number is its place among the topic's parts (distinct `groupKey`) in start order over the whole chain; a letter only when the part has two or more sittings in the topic.
- A session split into sittings that is in no topic keeps its thread: dashed, numbered `1`, `2`, `3`.
- No `as`, `!` or `any`; UI text only through `m.*()` (no new strings are needed).
- Stage by explicit path; never `git add` a directory.

## Review Focus

- A part whose second sitting was moved past the next part (2a, 3, 2b): numbers follow first appearance, and `tied` holds only between neighbours of one session — Task 1, Step 2.
- A week that starts at `2b`: the circle still says `2b` and the link from the edge marker is dashed — covered by `marks` over the whole chain and `tied` on the first shown stop.
- A label of three characters (`10a`): the circle widens to a pill and the text stays inside — `ThreadMarks` sizes the mark from the label length.
- A topic with no split: numbers and whole lines as before — the existing `TopicThread` / `TopicHovered` stories stay green.
- A lone split session: dashed, `1 2 3` — the existing `SittingsThread` / `SittingsHovered` stories stay green.

---

### Task 1: The topic chain keeps its parts' sittings, with marks

**Files:**
- Modify: `modules/planner/src/shared/lib/links/chains.ts`
- Modify: `modules/planner/src/shared/lib/index.ts` (export `ChainMark`)
- Test: `modules/planner/src/shared/lib/links/chains.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface ChainMark { label: string; tied: boolean }
  export interface Chain { /* as today */ marks: ReadonlyMap<string, ChainMark> }
  ```
  `tied`: the link from the event before it in the chain joins two sittings of one session (`groupKey` equal).

- [ ] **Step 1: Rewrite the existing test** so `t2b` is in the topic chain: `chains.get('t2b')` has `kind: 'topic'`, events `['t1','t2','t2b','t3']`, and the labels by uid are `t1: '1', t2: '2a', t2b: '2b', t3: '3'` with `tied` only on `t2b`.
- [ ] **Step 2: Add tests:** a split session in no topic keeps `kind: 'sittings'`, labels `1 2 3`, `tied` on all but the first; parts out of order (`t2` Tue, `t3` Wed, `t2b` Thu) give `1, 2a, 3, 2b` with no `tied`.
- [ ] **Step 3: Run** `pnpm exec nx run @lc/planner:test --output-style=static -- --run src/shared/lib/links/chains.test.ts`; expect FAIL.
- [ ] **Step 4: Implement** in `chainsOf`: sittings chains first, topic chains after; one helper `marksOf(events, kind)` gives the labels and ties.
- [ ] **Step 5: Run** the test again; expect PASS.
- [ ] **Step 6: Commit** `fix(planner): keep a split part in its topic's chain`.

### Task 2: Draw the labels and the two strokes in the week and the month

**Files:**
- Modify: `modules/planner/src/shared/ui/ThreadMarks.tsx`: `ThreadStop` becomes `{ box; label: string; tied: boolean }`; `solid` is removed; `to` gains `tied`; the mark is a rounded rect `rx = radius`, as wide as its label needs.
- Modify: `modules/planner/src/widgets/week-grid/model/thread.ts` (+ test): `ThreadPoints.next`, the first event after the shown days.
- Modify: `modules/planner/src/widgets/week-grid/ui/SittingThread.tsx`, `WeekGrid.tsx`: `marks` instead of `solid`.
- Modify: `modules/planner/src/widgets/month-grid/ui/MonthThread.tsx`, `MonthGrid.tsx`: `ThreadPart` is `{ key; label; tied }`.
- Test: `WeekGrid.stories.tsx` story `SplitPartInItsTopic`, `MonthGrid.stories.tsx` story `SplitPartHovered`: the fixture topic with `certs-016` split in halves on Thursday (12:00–12:30 and 12:30–13:00); a hover or selection on `2b` lights the three other cards as sisters, labels `['1','2a','2b','3']`, links dashed `[false, true, false]`.

- [ ] **Step 1: Write both stories and the `next` test;** run them from `apps/stand` and `@lc/planner:test`; expect FAIL.
- [ ] **Step 2: Implement** the drawing changes listed above.
- [ ] **Step 3: Run** the stories and every thread story of both grids; expect PASS.
- [ ] **Step 4:** `pnpm run fmt`, `pnpm run check`, `pnpm run test`; the guide-coverage check; the planner-scheduling leaf `features/calendar-views.md` (9 Dec ruling, the thread line under Now, Reviewed) and `check-skill.mjs`.
- [ ] **Step 5: Commit** `fix(planner): draw a split part in its topic's thread as 2a and 2b`.
