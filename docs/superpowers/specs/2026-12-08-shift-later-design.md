# Shift later on the reminder mark

Status: approved and built (ed7960e9, 8d541f39); its rules are in `docs/specs/desktop-app-mark.md`. Size: a small change
across the focus protocol, the server and the Mac app.

## Intent

The reminder mark's card can put a session off, but Later moves that one session alone and can leave it lying over
the next one. The owner wants a third button that keeps the day in order: the event moves, and every event it would
now overlap moves after it.

The owner's example, 2026-12-08: event1 13:00–14:00, event2 14:00–15:00, event3 18:00–19:00. Shifting event1 by ten
minutes gives 13:10–14:10, event2 follows to 14:10–15:10, event3 stays at 18:00.

The owner, 2026-12-08: "for now all events that has a reminder should have such feature"; a way to tell events that
may move from events that may not "could be presented" in a later update.

## Goals

- The card has three buttons: A bit later (hides the mark, moves nothing), Later (moves this event alone), Shift
  later (moves this event and pushes what it would overlap).
- The mark, with all three buttons, shows for every timed event that has a reminder, not only for an open study
  session.
- A shift is one step of history: one undo puts every moved event back.

## Non-goals

- No property on an event that says whether it may be moved. See "The event that must not move" below.
- No shift in the browser or the planner's window. The rule lives on the server, so a later button there is an
  adapter.
- No change to Reschedule → Shift (`events.shift`), which moves a calendar's sessions by days.

## Anti-goals

- The Mac app working out the chain itself. It holds no plan rule (MAC-no-plan-rules).
- A shift that moves half a chain. It moves all of it or nothing.

## Approaches

1. **The server works out the chain (picked).** The `postpone` press gains `push: true`. A pure function in
   `@lc/plan-domain/focus` answers the list of changes, and the focus service applies them as one update. One rule,
   one undo step, and the Mac app only adds a button.
2. **Reuse `events.shift`.** It moves every session of a calendar by a whole number of days and knows nothing of
   overlap. Bending it to minutes and chains would change a placer that other screens rely on.
3. **The Mac app sends one `postpone` per event.** It breaks MAC-no-plan-rules, makes several undo steps and can
   stop half way when one press fails.

The owner spoke of the outcome and left the how, so approach 1 is the builder's call.

## The rules

Each becomes a rule in `docs/specs/desktop-app-mark.md` with a pinned test.

**Which events have the feature.** An event has a reminder when it has hours (not all-day) and its own reminder is
not `off`. This is the builder's call for "has a reminder": the server does not know each screen's usual lead, so an
event without its own reminder counts.

**The mark.** It shows for every such event of today, whatever its kind. For an event that is not an open session a
click has nothing to start: it hides that mark for good (builder's call).

**Later.** As today, and now for any event with a reminder. An occurrence of a repeat moves for that day only
(`event.detach`).

**Shift later.**

1. The pressed event moves exactly as Later moves it: about N minutes on, on the five-minute grid, keeping its
   length.
2. The other events of that day that may be pushed are taken in order of their start, from the pressed event's old
   start on. One that the event before it in the chain now overlaps, and did not overlap before the press, starts
   where that event now ends and keeps its length. It then pushes the next in the same way.
3. An event that starts exactly where the one before it ends is not overlapped. The chain ends at the first event
   that is not pushed.
4. May be pushed: an event with a reminder, as above, on a calendar that is not hidden. Never pushed, and ignored by
   the chain: an all-day event, one with the reminder off, a finished or skipped session, the session on the
   stopwatch.
5. If the pressed event or any pushed one would end after midnight, nothing moves and the press is refused, as
   Later is.
6. An occurrence of a repeat is pushed for that day only.
7. The whole chain is one update, so one step of history.

**Minutes.** Shift later uses the minutes set for Later. Settings gain one switch for the button, on as the app
comes (builder's call).

## What changes

- `packages/plan-domain/src/focus`: `postpone` gains optional `push`; `postponeStep` answers a list of changes; the
  parser, the schema and the fixtures change together. One function says whether an event may be pushed.
- `packages/plan-service`: the focus service applies the list as one update and no longer asks for a session.
- `apps/apple`: `ReminderBoard` reminds of any event with a reminder; the card gets the third chip; Settings get the
  switch; strings in ru, en and es.
- `docs/specs/desktop-app-mark.md`, the guide (through `guide-coverage`) and the planner-scheduling skill's placers
  leaf.

## The event that must not move

Not built now. When it is wanted, the place is ready: the one function that says whether an event may be pushed.

A flag on the event (`fixed`) would be safe in the calendar sync. The plan is the source of truth there: a synced
event is found again by its own id, and what comes back from Google or Outlook is its hours and its text, laid over
the plan's event. `kind`, `done` and `reminder` are app-only today and survive the same way. Only an event that
first arrives from outside would come without the flag and take the default.

An alternative with no new field is to read `availability`: an event marked free blocks nothing, so it would neither
push nor be pushed. It travels in every calendar format, but it says a different thing than "this hour is fixed".

## Left to the builder

- The names of the new press field, the function and the setting.
- The wording of the button, its tooltip and the refusal.
