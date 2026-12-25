# v2 re-balance: plan

Design: `docs/superpowers/specs/2026-12-14-v2-rebalance-design.md`. Branch `feat/v2-rebalance`, worktree
`learning-curve__worktrees/v2-rebalance`. Each task is one commit, test first: see the new test fail, then pass.
Both layers for every ruling: the fake solver in `packages/plan-domain/src/rebalance` and HiGHS in
`packages/plan-data/src/highs`.

## Tasks

1. **Record.** The design, this plan, and the rules of the design into `docs/specs/rebalance.md` as `planned`.
   Check: `check-specs.mjs`.
2. **Ruling 14, one window each.**
   - Tests: `placement.test.ts` "two sessions of a day take a window each before one takes two", "a session whose
     day stays moves inside it when that puts the day in more windows", "a window held by another course's session
     counts"; `room.test.ts` for `RoomDay.windows` and `held`; HiGHS "a day of several windows takes a session at the
     usual start, the next in a later window" stays, plus "two a day over three windows use two of them" and stability.
   - Code: `room.ts` (`windows` with `held`), `placement.ts` (the window count among candidates).
3. **Ruling 16, the request.** `also` in `RebalanceRequest`, `RebalanceCourse`, `parseRebalanceRequest` and its
   tests (unknown or repeated course, deadline per course, 300 in all).
4. **Ruling 16, the room and the program.**
   - `roomOf`: moving sessions of every course, per course deadline and days off (`courses`, `closed`).
   - `model.ts`: `rhythmDays` with a shared usage and `closed`; targets and starts in priority; per course reach;
     `buildModel` over courses with the levels of the design.
   - `lp.ts`: a level at its floor is held without a solve.
   - Tests: `model.test.ts` (levels for two courses, the course above aims first, reach per course), `lp.test.ts`
     (floor skipped and still bound), `room.test.ts` (a day off for one course only).
5. **Ruling 16, the answer.** `plan.ts` over courses, `report.ts` per course and the whole, `rebalanceChange` with
   `calendars`, `gainOf` unchanged. `events.move` gains `calendars` (parse, schema, guide, history subject). HiGHS
   tests: two courses share a room and never overlap; the first course's deadline is met before the second's; one
   course gives the same answer as before; stability.
6. **Ruling 15, sittings.**
   - Protocol: `events.move.splits` applied as `event.split` in the same step; parse, schema, guide, apply tests,
     one undo step.
   - Domain: candidates by the longest run, sittings in the order and the rhythm, solve again, keep the better,
     `splits` in the result and the change, the `split` reason. Tests with the fake solver (`rhythmDays` with joined
     sittings, the candidate rule) and HiGHS (a 2 h session in 1 h lunch breaks before a deadline; never a lab; never
     when a whole slot fits).
7. **Service, server, MCP.** `also` through `parseRebalanceInput`, the MCP tool (`also` argument, `courses` in the
   answer), its schema and guide text; `rebalance-args.test.ts`, `server.test.ts`.
8. **The dialog.** Picker takes several in Re-balance mode; the priority list with ↑ ↓ and a deadline per course;
   the whole line and a card per course; one Apply; `ReschedulePreset.also`. Strings in ru, en, es. Stories with
   `play`: "Several courses in order", "Course order changes the request", "A card per course", "Split said".
9. **Measure.** Solve time on the scratch copy of the owner's plan for each course alone and for all four; record in
   `docs/rebalancing.md`. Keep all four under 10 s.
10. **Docs and record.** `docs/rebalancing.md` (several courses, spreading, sittings, levels, numbers), rules to
    `holds` with pins, skill leaves (rebalance, placement README, event-shapes, time-and-room, trajectory), guide
    (`check-guide.mjs`), `check-skill.mjs`, `check-specs.mjs`.
11. **Verify.** `pnpm run check`, `pnpm run test`, `pnpm run build`; the stories in `apps/stand`; Storybook on 6123
    for screenshots (light, dark, desktop, 375 px); the web app on 3223 over the scratch copy, a preview of several
    courses run, Apply only on the scratch copy.
12. **Review** `git diff v2...HEAD` against the design; fix what is found.
