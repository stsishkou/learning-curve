# Placers

Reviewed: 2026-12-06 at 99080d0. Source of truth: the code of each placer named below.

A **placer** is any code that picks a day or a time for a session. There are seven. Each was built for its own feature, so each reads a different part of the [room](../../concepts/time-and-room.md). Fixing a rule in one placer does not fix it in the others.

## Intent

- **29 Nov:** "find available slots work is not perfect, it is somehow move event to several week futher".
- **1 Dec:** "events should not put to the day offs, weekends after re-balancing, because re-balance MUST be the strongest feature and the root feature".

## Now

Which rules each placer reads. "No" means a session can land where the room forbids it.

| Placer | Code | Used by | Study windows | Blocked days | Day limit | Weekly budget | Course order |
|---|---|---|---|---|---|---|---|
| Re-balance | `packages/plan-domain/src/rebalance/` | Reschedule → Re-balance, MCP `rebalance_calendar` | yes | yes | yes | yes | yes |
| Free slot | `packages/plan-domain/src/core/free-slot.ts` (`daySlots`) | the event card's Move, the Today card, the week review, booking the rest of an unfinished session (`bookRest`), MCP `find_free_time` and `GET /api/plan-free-time` | yes | yes | yes | yes, with an over-budget offer | **no** |
| New course | `packages/plan-domain/src/core/course-plan.ts` (`planCourse`) | the New course dialog | **no**: days and a start time from the dialog | yes | yes | yes | yes, in list order |
| Catch-up | `packages/plan-domain/src/insights/replan.ts` (`catchUpScenarios`) | the Catch up dialog | **no**: a weekday pattern | yes | **no** | reports it | yes |
| Shift | `events.shift` in `packages/plan-domain/src/core/changes.ts` | Reschedule → Shift, the timeline | **no** | **no**: the guide says to fix those by hand | **no** | **no** | yes, all move together |
| Take ahead | `packages/plan-domain/src/focus/pull.ts` (`pullStep`) | Focus, the Mac app | to now | n/a | **no** | **no** | takes the next one |
| Slide | `events.slide`, not built | time-off stage D | — | — | — | — | — |

Details: [rebalance.md](rebalance.md) and [free-slot.md](free-slot.md).

## Rules that hold

- **Re-balance is the reference.** When placers disagree about a rule, re-balance's room is the intended rule.

## Open

1. **Free slot ignores course order.** It can place part 1/3 after part 2/3 (260314f5). Size S.
2. **New course ignores the study windows.** Size S.
3. **Catch-up ignores the study windows and the day limit.** Size S.
4. **Shift ignores blocked days and study windows.** Moving by calendar time is the point of a shift. Its preview could still name each session that lands on a blocked day or outside the windows, and offer to re-balance them. Size S.
5. **Take ahead leaves a gap where the session was.** Ask the owner whether to offer a re-balance of the rest of that course. Size S.

## Trajectory

1. **One room service** in `plan-domain/core`, grown out of `rebalance/room.ts`. It answers two questions: "may this session take this slot?" and "what are the free slots on this day?". Every placer asks it, so the placers differ only in how they choose. Open items 1–3 then close together, and each placer gets windows past midnight and the study day of a session (`studyDayOf`) with them; today only re-balance and free slot read those.
2. **`events.slide`** on that service (time-off stage D).
3. **A test shared by every placer:** generated plans in which no placer ever puts a session on a blocked day, outside the windows, or over the day limit.

## Lessons

- **Fixing a rule in one placer leaves the others behind.** The study windows reached free slot only because it was named in the same task (61e2632). When you change a room rule, go down this table.
