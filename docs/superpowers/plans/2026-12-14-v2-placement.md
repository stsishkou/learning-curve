# v2 placement: plan

Design: `docs/superpowers/specs/2026-12-14-v2-placement-design.md`. Branch `feat/v2-placement`, worktree
`learning-curve__worktrees/v2-placement`. Ports: web 3226, Storybook 6126. Each task ends with its narrow tests green
and one Conventional Commit, staged by path.

## Task 1: the story Two Courses In Order on any day

- `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx`: the fixture is moved by whole weeks without the
  events that show `meta.days` (`entryOfUid(uid) !== null`), which stay where their days are.
- Check: the story fails before (Изменено 36, expected 40) and passes after; the whole file passes in both themes.
- Commit: `test(timeline): move the fixture without the days set apart, so Two Courses In Order holds on any day`.

## Task 2: the day limit in the free slot (PL-slot-day-limit)

- Test first in `packages/plan-domain/src/core/free-slot.test.ts`: a day at the limit is skipped for a study session;
  a session moved inside its own study day is not; a personal event ignores the limit.
- `free-slot.ts`: skip a day when `studyHoursOn(plan, day) − own + length > dayLimit` for a study session.
- Commit: `feat(free-slot): no slot takes a study day past the day limit`.

## Task 3: the nearest slot (PL-next-nearest)

- Test first: `nearestFreeSlot` answers the sooner slot over the budget with `over` hours, the inside one with 0,
  null when neither.
- `free-slot.ts` + `core/index.ts` export.
- Commit: `feat(free-slot): the nearest slot, with the hours it takes its week over the budget`.

## Task 4: one click takes it and says so (PL-next-says-over)

- `shared/lib/session-actions.ts`: `move` answers `{ s, e, over } | null`.
- `PlannerPage`: `move` uses `nearestFreeSlot`.
- `NowNext` and `WeekReviewDialog` (Missed): a status line «Перенесено на {when}» and « · +{hours} ч сверх недели».
- Messages ru/en/es: `moved_to`, `moved_over_week`; `free_slot_none` without «в пределах бюджета».
- Stories with `play`: NowNext `MovedOverTheBudget`, WeekReviewDialog `MissedMovedOverTheBudget`.
- Commit: `feat(planner): one click moves a session to the nearest free slot and says the hours over the week`.

## Task 5: the offer after Take ahead (PL-pull-offer)

- `features/pull-offer`: `model/pull-offer.ts` (`pullOffer(history, plan, now)`) with a unit test, `ui/PullOfferBar.tsx`
  with stories (shows, opens, dismisses; phone).
- `PlannerPage`: a notice when the offer stands and re-balance is available; «Перераспределить…» opens Reschedule with
  `rebalanceFrom(today, calendar)`; ✕ hides it for that step.
- A PlannerPage story: a pull at the cursor shows the notice and its button opens the dialog in Re-balance mode.
- Messages ru/en/es: `pull_offer`, `pull_offer_rebalance`, `pull_offer_rebalance_course`.
- Commit: `feat(planner): after a take ahead, offer to re-balance the rest of its course`.

## Task 6: the runway answers clicks (RWY-*)

- `widgets/runway/ui/Runway.tsx`: layers `pointer-events-none`, stage names as buttons (`onSelect(first)`), other
  deadlines as buttons with a new `onFollow` prop, phone rows for «сегодня» and the dates.
- `PlannerPage`: `onFollow` sends `plan.countdown` where the plan can be changed.
- Stories with `play`: `StageNameOpensItsFirstSession`, `AnotherDeadlineSwitchesTheLine`, `LabelsUnderLayersTakeClicks`
  (elementFromPoint), `TodayClearOfTheStartOnAPhone` (375 px, boxes do not intersect).
- Messages ru/en/es: `runway_stage_open`, `runway_follow`.
- Commit: `feat(runway): stage names and other deadlines answer clicks, and «сегодня» clears the start on a phone`.

## Task 7: the record

- Specs: the planned rules to `holds` with pins, Reviewed stamps.
- Leaves: `features/placement/free-slot.md` (Intent with rulings 17 and 18, Now, Open 1, 3, 4 closed, Rules cite PL),
  `features/placement/README.md` (table: free slot reads the day limit; take ahead offers a re-balance; Open 1 and 5;
  a new Open for the Mac pointer), `features/calendar-views.md` (Intent ruling 21 and 22; Now; Open 3 and 5 gone;
  Rules cite RWY), `trajectory.md` (Next 3, the Later carousel line gone), `concepts/time-and-room.md` (free slot
  reads the day limit).
- Guide: `check-guide.mjs`; an untold line or nothing to do.
- Checks: `check-specs.mjs`, `check-skill.mjs`, `check-guide.mjs`.
- Commit: `docs(placement): record rulings 17 to 22 in the specs, the skill and the guide`.

## Task 8: verify, merge v2, review

- `pnpm run check`, `pnpm run test`, `pnpm run build`; stand story tests for the touched files in both themes.
- Screenshots from Storybook on 6126, light and dark, desktop and 375 px: NowNext over budget, the pull notice, the
  runway's open card (desktop and phone).
- The web app on 3226 over a scratch copy of the data, every non-GET aborted: the runway's clicks and the phone rows.
- `git merge v2`, re-run the checks; `git diff v2...HEAD` against the design; fix what is found.
