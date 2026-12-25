---
name: planner-scheduling
description: learning-curve's living map of scheduling work. It covers calendar views and drag, resize and create; adding events, courses, repeats and days off; and the placers that pick a session's day and time (re-balance, shift, free slot, New course, catch-up, take-ahead). For each it keeps the owner's intent, the rules that hold, the open items and the trajectory. Use it before designing, building, fixing or reviewing any of these, or when asked what to improve next. Update it when that work lands.
---

# Planner scheduling

This skill is the memory of one area of learning-curve. That area covers three things:

- how a person sees and edits their calendar;
- how events, repeats and days off enter the plan;
- how the placers put sessions on days.

The skill holds what the repository cannot answer:

- the owner's intent, in their own words;
- the rulings the owner made;
- the open items gathered from past sessions;
- what cost a retry;
- where the area is heading.

The code and `docs/` stay the source of truth for how things work. A leaf points at them and does not restate them.

**Rules live in rule specs.** For an area that has a spec in `docs/specs/` (re-balance has one), the leaf cites the
spec's rule IDs. The leaf keeps the owner's words, the open items and the lessons. The `rule-specs` skill says how to
write and change a rule.

## North star

- **The owner calls re-balance "the strongest feature and the root feature, heart of the application" (1 Dec).**
  So it must be clear to use. It must also show a person how to organise their time to reach their goals.
- **The plan bends to real life.** Real life has several study windows a day, days off, sick days and busy hours. The plan says what each change costs. It asks before moving the person's sessions, and only when the answer changes the plan.
- **Editing feels like Google Calendar or Outlook.** It is direct: drag, resize, or draw on empty time. The person never loses their place, and every change is one undo step.
- **One room, many placers.** Every piece of code that picks a day or a time should obey the same rules about when study may happen. [Placers](features/placement/README.md) tracks where they still differ.

## Map

| Area | Leaf | Reach for it when |
|---|---|---|
| Time and room | [concepts/time-and-room.md](concepts/time-and-room.md) | any rule about when study may happen: the grid, study windows, day limit, budget, blocked days, busy time |
| Changes and history | [concepts/changes.md](concepts/changes.md) | a new kind of edit, the update protocol, undo, what MCP and chat send |
| Event shapes | [concepts/event-shapes.md](concepts/event-shapes.md) | sessions, sittings, checkpoints, personal, all-day and overnight events, milestones, tasks |
| Interaction approaches | [../calendar-interaction/SKILL.md](../calendar-interaction/SKILL.md) | designing a new gesture, key or touch behaviour on a grid: what others do, what was chosen, the invariants every gesture keeps |
| Calendar views | [features/calendar-views.md](features/calendar-views.md) | the week, month, year and timeline grids: drag, resize, create, scroll, expand |
| Creating events and courses | [features/event-creation.md](features/event-creation.md) | the event form, quick add, New course, continuing a session |
| Repeats | [features/repeats.md](features/repeats.md) | series rules; this, following or all; repeats in sync |
| Time off | [features/time-off.md](features/time-off.md) | days off, holidays, sick days, vacation, busy hours, labels |
| Placers | [features/placement/README.md](features/placement/README.md) | any code that picks a day or time for a session, and which rules each one reads |
| Re-balance | [features/placement/rebalance.md](features/placement/rebalance.md) | the LP pipeline, its options and report, the Reschedule dialog, the MCP tool |
| Free slot | [features/placement/free-slot.md](features/placement/free-slot.md) | Move to the next free slot, and the offers in the event card |
| Conflict healing | [features/placement/conflicts.md](features/placement/conflicts.md) | a meeting of another calendar on an open session: its place, the question, Keep and the push |
| What-if | [features/placement/what-if.md](features/placement/what-if.md) | levers stacked on the plan, every course's finish now and then, Keep as one step or Leave |
| Sync and export | [features/sync-export.md](features/sync-export.md) | the `.ics` feed, the Google and Outlook push, reading changes back |
| Trajectory | [trajectory.md](trajectory.md) | what to do next, planning a stage, ranking open items, the harvest mark |
| Verification | [lessons.md](lessons.md) | checking a scheduling change in tests, Storybook or the live app |

## Steps

1. **Orient.**
   - Open the leaves for the area, then the source of truth each one names.
   - Run `node .claude/skills/planner-scheduling/scripts/check-skill.mjs`. Its drift line counts the commits since a leaf's `Reviewed` stamp that touch the paths the leaf names. Read those commits before you trust the leaf's Now and Open.
   - Done when you can name the open items and the rules that hold which the task touches.
2. **Work.**
   - Keep every rule the leaves you opened cite or hold. Breaking one is a ruling only the owner can make, so ask them first.
   - When asked what to do next, rank from the leaf's Open and from [trajectory.md](trajectory.md), using the ranking rule there.
3. **Grow the skill in the same commit as the work.** Done when all of these are true:
   - Every open item the work closed is gone from Open, and what it built is one line under Now.
   - Every new ruling from the owner is under Intent, with its date and in their words. Where the area has a spec, the ruling is also a rule there, and the leaf cites its ID.
   - Every gap you found and left is under Open, with its source.
   - Anything that cost a retry is under Lessons.
   - `Reviewed` names today and the commit you reviewed.
   - The check script passes, and so does `node .claude/skills/rule-specs/scripts/check-specs.mjs` when a spec changed.
4. **Leave it better.**
   - Every time you read a leaf or a spec for work, fix at least one defect you saw in it. Defects are a contradiction, a copy of a rule, a stale line, or a vague one.
   - Do it in the same commit as the work, following the light pass in [review.md](../rule-specs/review.md).
   - When `check-skill.mjs` reports drift, after a harvest, or when a leaf passes its size, run the full pass in the same file.
   - A leaf that contradicts a spec loses unless the owner's newer words say otherwise. The order of sources is in [review.md](../rule-specs/review.md).
5. **Harvest** when asked to review past sessions, or when the harvest mark in [trajectory.md](trajectory.md) is more than a week old.
   - Run `node .claude/skills/planner-scheduling/scripts/session-digest.mjs --since <mark>`.
   - Fold each ask about this area into a leaf as an open item, an intent or a ruling.
   - Move the mark to the newest message it printed.

## Shape of a leaf

Every leaf keeps these headings, in this order, so growing it means filling sections in, not rewriting:

```
# Area
Reviewed: YYYY-MM-DD at <short sha>. Source of truth: <doc or code>.
## Intent             the owner's words with dates; what they mean for the build
## Now                what exists, one line each, with entry points
## Rules that hold    the area's spec rule IDs; until a spec exists, each rule and the test that pins it
## Open               ranked; each with what, source (session id or date) and size
## Trajectory         the next stages for this area
## Lessons            what cost a retry
```

A section with nothing in it says `None yet.`

- **When a leaf passes about 150 lines,** or holds a sub-feature that only some tasks reach, split it. Make a folder with a `README.md` that keeps the leaf's shape, and give each sub-feature its own file. Then point the Map row at the README.
- **A new area** gets a new leaf in this shape and a row in the Map.
- **Delete lines that go stale** instead of marking them; git keeps the history.
