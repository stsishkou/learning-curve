# Placers

Reviewed: 2026-12-24 at c713d545. Source of truth: the code of each placer named below.

A **placer** is any code that picks a day or a time for a session. Nine are built and a tenth, Slide, is planned. Each was built for its own feature, so each reads a different part of the [room](../../concepts/time-and-room.md). Fixing a rule in one placer does not fix it in the others.

## Intent

- **29 Nov:** "find available slots work is not perfect, it is somehow move event to several week futher".
- **1 Dec:** "events should not put to the day offs, weekends after re-balancing, because re-balance MUST be the strongest feature and the root feature".

- **15 Dec:** told "«по плану» below 6 logged sessions counts all courses together, not per course … I recommend
  applying that to all of them", the owner answered "go ahead": a forecast, New course's length factor and the rest of
  a session take ×1 until every course together has 6 logged (SC-forecast-plan, IN-pace-pool, PL-rest-pace).

- **24 Dec, B4 of the product-gaps research (approved by the owner, no words of theirs on it yet):** after a
  missed stretch the planner offers one calm way back, "Start again from today": the catch-up push, shown first, one
  undo step, the compared options behind it (now PL-back-gentle, PL-back-where and PL-back-calm).

- **14 Dec, ruling 17:** the one-click move takes the nearest slot within the day limit, even over the week's budget, and says so. **Ruling 18:** the free-slot button stays later-only; Take ahead pulls earlier. **Ruling 19:** after Take ahead, offer a re-balance of the rest of that course, never automatic.

- **24 Dec, B5 of the product-gaps research (approved by the owner, no words of theirs on it yet):** a session done
  early is drawn to its real end and Focus offers what the freed time can take, quietly (PL-early-end, PL-early-offer,
  PL-early-quiet).

- **8 Dec:** the reminder mark's Shift later moves "appropriatelly all events in a row to avoid overflow (event1: 13-14, event2: 14-15, event3: 18-19 when event1 shift a bit later for 10 minutes, then event1 is 13.10-14.10, and because even2 overflow, then shift also to 14.10-15.10, but event3 keep same 18-19)". It holds for "all events that has a reminder"; telling events that may move from events that may not "could be presented" in a later update.

- **25 Dec, after `docs/next-features-research.md`:** told that 72 of 91 sessions from January stood outside the study
  hours and that no placer moves them, the owner answered "Sure, go ahead!" to building the offer, first of four.

- **24 Dec, the brief of conflict healing:** a meeting of the outside calendar on an open session is noticed, given the nearest good
  place, and offered with one tap; nothing moves by itself ([conflicts.md](conflicts.md), CF).

## Now

Which rules each placer reads. "No" means a session can land where the room forbids it.

| Placer | Code | Used by | Study windows | Blocked days | Day limit | Weekly budget | Course order |
|---|---|---|---|---|---|---|---|
| Re-balance | `packages/plan-domain/src/rebalance/` | Reschedule → Re-balance, MCP `rebalance_calendar` | yes, one window each first | yes, per course | yes | yes | yes, and courses in priority: the nearest deadline, then the queue order (SC-queue-reads) |
| Free slot | `packages/plan-domain/src/core/free-slot.ts` | the event card's Move, the Today card, the week review, MCP `find_free_time` and `GET /api/plan-free-time` | yes | yes | yes | yes, with an over-budget offer; one click takes it | **no** (and, only when switched on, the owner's good hours order a day's starts: GH-tie) |
| New course | `packages/plan-domain/src/core/course-plan.ts` (`planCourse`) | the New course dialog | yes (25 Dec, PL-course-windows), from the dialog's start time on; a day picked without a window takes the start time alone | yes | yes | yes | yes, in list order |
| Catch-up | `packages/plan-domain/src/insights/replan.ts` (`catchUpScenarios`) | the Catch up dialog | yes, over a weekday pattern | yes | the extra hour only | reports it | yes |
| The way back | `wayBack` in `packages/plan-domain/src/insights/replan.ts`: the slide or the squeeze, whichever PL-back-which recommends | the card in the Plan page's notices and above Today's day | as catch-up | as catch-up | as catch-up | as catch-up | as catch-up |
| Shift | `events.shift` in `packages/plan-domain/src/core/changes.ts` | Reschedule → Shift, the timeline | **no** | **no**: the guide says to fix those by hand | **no** | **no** | yes, all move together |
| Take ahead | `packages/plan-domain/src/focus/pull.ts` (`pullStep`) | Focus, the Mac app; the planner then offers a re-balance of the course, which leaves the session under way in place | to now | n/a | **no** | **no** | takes the next one |
| Put off, Shift later | `packages/plan-domain/src/focus/postpone.ts` (`postponeSteps`) | the Mac app's reminder mark | **no**: by overlap alone | **no**: runs past midnight into the next day | **no** | **no** | **no**: moves any event with a reminder |
| Early finish | `earlyOffer` in `packages/plan-domain/src/focus/early.ts`; `earlyEnd` in `core/progress.ts` draws the block | the Focus status line after Finish | to now, and a study window | blocked today: refused | refused over it | refused over it, freed hours out | takes the next one |
| Conflict healing | `conflictSlots` in `packages/plan-domain/src/insights/conflicts.ts` (the free slot, then a ceiling) | the question on the Plan notices, the push of a meeting on a session | yes | yes | yes | yes, inside budget only; never an over-budget offer | yes: ends before the course's next open session and before the material-by day |
| Into the study hours | `intoHours` in `packages/plan-domain/src/insights/into-hours.ts` | the card in the Plan page's notices and the line under the study time in Settings | yes | yes | yes | yes, or what its week held already | yes |
| Slide | `events.slide`, not built | time-off stage D | — | — | — | — | — |

Busy time from outside the plan (the personal calendar, and the account calendars a connection shows) reaches
re-balance, free slot, the unfinished row, New course, the rest booked after Finish and the event dialog's overlap
warning (SYNC-from-blocks); catch-up, shift, take ahead and Put off do not read it. In the browser each placer reads
both for the stretch it looks through, apart from the stretch on screen (PL-busy-reads, 15 Dec): the page from today
over the free slot's 28 days and, for a session open in its card, over the 28 days from that session; New course
from its first day, eight weeks at a time until the stretch covers its last session; the Focus page over the rest's
window. `readAll` in `modules/planner/src/shared/lib/placing/place-busy.ts` cuts a stretch into reads of 56 days, as the
server takes two months at most.

Catch-up counts and moves only missed sessions, by the look's one test `isMissed` (LOOK-one-missed, 15 Dec): a
session ended today and still waiting for its mark is neither in its numbers nor in its moves.

The rest of a session, wherever it is booked or carried, takes its course's forecast pace (PL-rest-pace, 15 Dec), as
New course offers lengths and the forecast pours them.

Only re-balance spreads a day's sessions over its windows and splits a session into sittings, as a last resort
(14 Dec); the others place whole sessions where they first fit.

**Why a new course ends late** (25 Dec, PL-course-late, PL-course-first; `insights/course-room.ts`): `planCourse` runs
again without the other courses to name the cause, and once more ahead of those due later; what gives way goes through
`placeOnward` and `fitWeeks`, then `inCourseOrder`. It moves sessions, not the queue order, and asks no re-balance.

What New course places is decided before placement (15 Dec, D11): short lessons of one module pack into one-hour
sessions and stated lengths are multiplied by the length factor offered, the sessions then `paced` (`docs/specs/intake.md`,
IN-pack-hour, IN-pace-lengths, IN-pace-once). Placement itself did not change.

Details: [rebalance.md](rebalance.md), [free-slot.md](free-slot.md) and [conflicts.md](conflicts.md).

## Rules that hold

- **Re-balance is the reference.** When placers disagree about a rule, re-balance's room is the intended rule.
- **Good hours** keep GH-tie, GH-only-allowed and GH-off in `docs/specs/good-hours.md`: a tie-break among starts a day already allows.
- **Free slot, the offer after a take ahead and what every placer in the browser reads** keep the PL rules in
  `docs/specs/placement.md`.
- **Conflict healing** keeps CF-slot, CF-slot-week, CF-slot-order and CF-slot-several in `docs/specs/conflicts.md`.
- **Into the study hours** keeps PL-hours-who, PL-hours-into, PL-hours-card and PL-hours-settings in `docs/specs/placement.md`.
- **The way back** after missed sessions keeps PL-back-which, PL-back-gentle, PL-back-cost, PL-back-where and PL-back-calm in `docs/specs/placement.md`.
- **A session done early** keeps PL-early-end, PL-early-offer and PL-early-quiet in `docs/specs/placement.md`; its offer
  ends in the Take ahead row's `session.pull`, so PL-pull-offer follows.
- **Put off and Shift later** keep MAC-mark-put-off, MAC-mark-shift, MAC-mark-shift-chain, MAC-mark-shift-who, MAC-mark-past-midnight and MAC-mark-shift-step in `docs/specs/desktop-app-mark.md`.

## Open

1. **Free slot ignores course order.** It can place part 1/3 after part 2/3 (260314f5). A ceiling at the next part would mostly offer nothing, since the slot is already the nearest one; the fix is to say so on the offer, or to swap the two. Size S.
2. **Catch-up's length fix (`pace`) reads no windows or day limit:** the days stay, and a longer session may pass both. Size S.
3. **Shift ignores blocked days and study windows.** Moving by calendar time is the point of a shift. Its preview could still name each session that lands on a blocked day or outside the windows, and offer to re-balance them. Size S.
4. **The offer after a take ahead shows only in the planner.** A take ahead is pressed in the Mac app, which says nothing of it; the menu could open the planner on the offer. Needs Swift and the planner link. Size S.
5. **An event that must not move.** Shift later pushes every event with a reminder. A `fixed` flag on the event would survive the calendar sync, as `kind` and `reminder` do; reading `availability` needs no new field but says a different thing. `mayBePushed` in `postpone.ts` is the one place to change. Owner, 8 Dec. Size S.
6. **Shift later only in the Mac app.** The browser's reminders and the planner's window have no button for it; the rule is on the server. Size S.
7. **A refused press is silent on the Mac.** The server's reason shows only under Settings → Connection, "Last problem"; the owner took a refused shift for a broken button (8 Dec). The card could say why. Size S.

8. **Start again's threshold and its landing.** Three sessions over two days is a guess to review with real use; the push lands the first missed day on the next planned study day, not on today. The Progress page's Catch up tile still offers only Catch-up. Size S.

9. **The early-finish offer shows only on Focus, and the shortened block only in the week.** The Mac timer's finish
    flow has no place for a line after Finish (its card closes), so it would need a "free N min" row in the Today view
    beside MAC-day-done, reading `earlyOffer` through a new field of the snapshot (a protocol change with the Swift
    decoder); the day card, agenda and timeline still draw the planned slot. Size S–M.
10. **Free slot and the unfinished row count the freed time as taken** until the planned end: the stored end is the
    plan (PL-early-end). Reading `earlyEnd` in `occurrences` for a done session would free it for every placer. Size S.

## Trajectory

1. **One room service** in `plan-domain/core`, grown out of `rebalance/room.ts`. It answers two questions: "may this session take this slot?" and "what are the free slots on this day?". Every placer asks it, so the placers differ only in how they choose. Open items 1 and 2 then close together, and each placer gets windows past midnight and the study day of a session (`studyDayOf`) with them; today only re-balance and free slot read those.
2. **`events.slide`** on that service (time-off stage D).
3. **A test shared by every placer:** generated plans in which no placer ever puts a session on a blocked day, outside the windows, or over the day limit.

## Lessons

- **A story that sets the clock a fortnight on now meets Start again, not the overdue bar** (24 Dec): `NoticesFoldIntoOneLine`
  and `OneMessagePerTick` had to read the card. `pnpm run test` does not run the stand; run `pnpm exec vitest run PlannerPage.stories` in `apps/stand`.

- **Fixing a rule in one placer leaves the others behind.** The study windows reached free slot only because it was named in the same task (61e2632). When you change a room rule, go down this table.
- **One `plans.apply` is one step per change, not per call.** A placer that moves several events needs one change that holds them all (`events.move`) to be one undo; a list of `event.patch` is as many steps. For a repeat, a move in `events.move` carries its `day` (8 Dec, Shift later).
- **A placer's refusal must not contradict the owner's room rules.** Put off refused any move past midnight, copied from the first Later, though the owner ruled on 3 Dec that a session may run past it; the owner met it at 22:30 the day it shipped (8 Dec). Before writing a refusal into a placer, check it against [time-and-room](../../concepts/time-and-room.md).
