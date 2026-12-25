# Conflict rules

Reviewed: 2026-12-24 at 530d13db. Prefix: CF. Why and how: the owner's brief of 24 Dec 2026 ("when something from the
outside calendar lands on an open study session, notice, work out the best new slot and offer it; nothing moves by
itself"). Intent and open items: `.claude/skills/planner-scheduling/features/placement/conflicts.md`.

These rules cover a meeting of the owner's other calendars that lands on an open study session: how it is found, which
place is offered, the question on the notices, the answer Keep, and the push that tells of it. What an other calendar
is, and how it is read, is `calendar-sync-from.md` (SYNC); the free slot it uses is `placement.md` (PL); the push of a
reminder is `phone.md` (PH-push-keys to PH-push-worker).

## Terms

- **outside event**: a busy, timed event of an other calendar (SYNC), or of the person's iCal calendar; a free one, a
  whole day, a cancelled one and a declined invitation are not one (SYNC-from-free).
- **conflict**: an open study session ahead that shares at least ten minutes with an outside event; a session shorter than
  ten minutes counts at its own length.
- **place**: a slot the free-slot placer offers for a conflict's session, within its own week.
- **offer**: a conflict with its places, nearest first, at most three.
- **pair**: a session at its start and an outside event at its times: what Keep and a notification are about.
- **open study session**: a session of kind study, lab or review that is not done or skipped and is not on the stopwatch.

## Finding

- **CF-detect** (holds) A conflict is an open study session ahead of now that shares at least ten minutes with an outside
  event; a done or skipped session, the one on the stopwatch and a quiz or an exam are never one, and a session on two events
  is on the one it shares most with.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "what is not a conflict: a brush, a free or whole-day event, a done, running or kept session, a quiz"
  Why: a meeting that brushes the first minutes is not worth a question; an exam's day is not the planner's to move.
- **CF-outside** (holds) Only a busy, timed event counts; a free one and a whole day never make a conflict, and a declined or
  cancelled one is not read at all.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "what is not a conflict: a brush, a free or whole-day event, a done, running or kept session, a quiz"
  Pin: `packages/plan-service/src/testing/contracts/account-reader.ts` "an invitation the owner declined does not come; one accepted, tentative or unanswered does"
  Why: a whole busy day is time away (`away-import.ts`), which has its own offer.

## The place

- **CF-slot** (holds) The place is the free-slot placer's answer inside the weekly budget, the day limit and the study
  windows, around every event of the plan and every outside event, and never earlier than the session's own start.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "a meeting on an open session is offered the nearest slot of the week, in order, and moving takes it there"
- **CF-slot-week** (holds) A place is inside the week the session stands in; a week with none offers none, says so, and
  offers Reschedule of the session's course instead of a rule of its own.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "a week with no room offers none, and an exam’s material-by day closes the days it passes"
  Pin: `modules/planner/src/features/reschedule/ui/ConflictBar.tsx` "m.conflict_reschedule()"
- **CF-slot-order** (holds) A place ends before the course's next open session starts, and before the day an exam's
  material, or a deadline, is due; a session already past that day is not held to it.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "a meeting on an open session is offered the nearest slot of the week, in order, and moving takes it there"
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "a week with no room offers none, and an exam’s material-by day closes the days it passes"
- **CF-slot-several** (holds) An offer holds up to three places on different days, and two sessions of one meeting are never
  offered the same hour.
  Pin: `packages/plan-domain/src/insights/conflicts.test.ts` "two sessions on one meeting are offered different places"

## The question

- **CF-offer** (holds) On the Plan page the notices hold one question for each conflict, with the meeting, the session and
  the nearest place, and Accept, Another time and Keep; their one line names the session, or counts the sessions when there
  are several. A notification's link opens the row on it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AMeetingLandedOnASession: Story"
  Pin: `modules/planner/src/pages/planner/ui/AttentionRow.tsx` "opened = false"
- **CF-accept** (holds) Accept stores the move as an ordinary `event.patch`, one step of the history, so Undo puts the
  session back; nothing moves before it, whether by the page or by a tick.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AMeetingLandedOnASession: Story"
  Pin: `packages/plan-service/src/services/conflicts.test.ts` "a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing"
- **CF-keep** (holds) Keep is remembered on the server for the pair, until its session has started, so it is not offered or
  told again on any device; a session or a meeting that moved is another pair and is asked again. It is not a step of the
  plan's history and not in a backup.
  Pin: `packages/plan-service/src/services/conflicts.test.ts` "a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing"
  Pin: `packages/plan-service/src/testing/contracts/conflicts.ts` "a state is read back whole, changed from what was stored, and each person’s is their own"
  Why: Keep answers a notice and changes nothing in the plan; a step for it would clutter Undo.
- **CF-owner** (holds) Only the owner is offered or told anything: where the plan is read-only there is no question, no
  notification and no Accept.
  Pin: `apps/web/src/routes/index.tsx` "view.access === 'owner'"

## How fresh

- **CF-fresh** (holds) A conflict is looked for from what each connection's last read kept, on the server's thirty-second
  tick and whenever the page asks, and the person's iCal calendar is read as well only when the page asks; no outside
  service is asked by the tick, and the reads stay every ten minutes (SYNC-from-cycle).
  Pin: `apps/web/src/server/reminding.ts` "void services.conflicts.notify(actor)"
  Pin: `apps/web/src/server/conflicts.ts` "feed: true"

## The push

- **CF-push-once** (holds) Each device is told of a pair once: the first pass marks the conflicts that were there before
  it and tells none, and a pair told is not told again.
  Pin: `packages/plan-service/src/services/conflicts.test.ts` "a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing"
- **CF-push-calm** (holds) A notification is held while the plan is in quiet mode and from 22:00 to 08:00 Minsk, and sent
  at the next tick after; it names the session and the place and never the meeting's title.
  Pin: `packages/plan-service/src/services/conflicts.test.ts` "a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing"
  Why: a push service sees only an encrypted body, but a meeting's title is the owner's work and the notice does not need it.
- **CF-push-accept** (holds) Where the platform has action buttons the notification offers Accept, which posts only the
  offer's one-time id; the server keeps the exact update under it, and applies it only if the session is still where it was
  and the place is still the one offered, once; otherwise nothing moves and the planner opens on the offer.
  Pin: `packages/plan-service/src/services/conflicts.test.ts` "a meeting that lands on a session is told once and offered a place; Accept moves it as an edit, and a stale offer moves nothing"
  Pin: `apps/web/public/sw.js` "body: JSON.stringify({ offer: data.offer })"
- **CF-push-worker** (holds) The worker shows a conflict in the language kept with the device, adds the Accept action only
  where `actions` is supported (an iPhone gets the tap alone, which opens the offer), and still handles no fetch event.
  Pin: `apps/web/public/sw.js` "'actions' in Notification.prototype"
  Pin: `apps/web/public/sw.js` "self.addEventListener('notificationclick'"
