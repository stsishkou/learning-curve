# v2 session loop: plan

Design: `docs/superpowers/specs/2026-12-14-v2-session-loop-design.md`. Rules: `docs/specs/session-loop.md` (LOOP).
Branch `feat/v2-session-loop`, ports 3227 (web) and 6127 (Storybook). Each task is test-first and one commit.

## Tasks

1. **Spec.** `docs/specs/session-loop.md` with every LOOP rule `planned`, a row in `docs/specs/README.md`;
   `check-specs.mjs` passes.
2. **Brief parser.** `packages/plan-domain/src/core/brief.ts`: `sessionBrief`, `withGoal`, `goalOf`, exported from
   `core/index.ts`; `brief.test.ts` over the four description shapes of the fixture plan (HF, Practical Python,
   Gemini's generated line, a lab) and the edge cases (no URL, equal links, a second `Done:`). `reviews.ts` takes its
   links from the brief, with a test.
3. **Goal changes.** `PlanEvent.goalDraft`, `EventPatch.goalDraft`, `parsePatch` reads it, `event.patch` refuses it;
   `goal.draft` and `goal.decide` in `PlanChange`, `parseChange`, `applyChange`; tests in `changes.test.ts`
   (a draft leaves the description, decide writes the Done line in one step, a missing draft is refused, undo).
4. **Protocol.** `goal.draft` in `UPDATE_SCHEMA` and `UPDATE_CHANGE_TYPES`, `PLAN_SCHEMA` (`goalDraft`), the guide's
   table, its "Goals of sessions" section and the count per course; `parseUpdate`, which both agent doors use, refuses
   `goal.decide` with its reason (`PERSON_ONLY_CHANGES`); `schema.test.ts` stays green, a test for the count and the
   refusal; `server.test.ts` pins it at MCP.
5. **New course goals.** `CourseModule.goal`/`link`, `courseBlocks` writes `Module:` and `Done:`; tests in
   `course-plan.test.ts`. The dialog's "Цели модулей" section kept by title; story with a `play` test.
6. **SessionBrief UI.** `shared/ui/SessionBrief.tsx` (focus, card, line), stories with `play` tests for a full brief,
   the collapsed one, a draft with Keep/Edit/Drop. Wired in Focus (replaces `courseUrl`), the card (folds the
   description, Open module), Now/Next (the goal line). Existing stories kept green.
7. **Goal drafts feature.** `features/goals/drafts`, a slice group of its own (Steiger counts its twenty per group): the bar and the dialog (keep, edit, drop, drop all), stories with
   `play`; the notice in `PlannerPage`.
8. **Study hours domain.** `packages/plan-domain/src/insights/study-hours.ts`: `measuredSittings`, `realHours`,
   `studyHoursOffer`, `bestHours`; tests with built sittings (the owner's 13 starts as a case; noise named never below
   60; a real gap named at 60+).
9. **Settings offer.** The hint in `SettingsDialog` (fills the editor, price lines); stories with `play`.
10. **Progress card.** `modules/dashboard/src/widgets/study-hours`; `DashboardPage` takes `onStudyTime`; the route
    passes `/?open=settings`; the planner's search takes `open: 'settings'`. Story with `play`.
11. **Results line (M2).** `pages/planner/ui/ResultsLine.tsx` from the week result (`features/week-review`, seen per
    browser) and the module result (`features/plan-reviews`, led by numbers); out of `notices`; stories with `play`.
12. **Messages** in ru, en and es with every UI task; `pnpm run check:i18n`.
13. **Record.** LOOP rules to `holds` with pins; the planner-scheduling leaves (`time-and-room.md`,
    `event-creation.md`); the guide's untold list or chapters; `check-skill.mjs`, `check-specs.mjs`,
    `check-guide.mjs`.
14. **Verify.** Narrow tests, `pnpm run check`, `pnpm run test`, `pnpm run build`, story tests from `apps/stand` in
    both themes; screenshots of each new state light and dark, desktop and 375 px, on the scratch copy of the owner's
    data at :3227 (drafts sent to the scratch server through `/api/plan-update`, every other non-GET blocked).
15. **Merge `v2`,** resolve keeping both sides, re-run the checks; review the whole diff against the design.
