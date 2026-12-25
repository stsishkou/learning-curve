# A split part stays in its topic's thread

Status: approved by the owner on 2026-12-09. Size: a small change in the planner module.

## Intent

The owner, 2026-12-09: "I have a series event1-event2-event3, when hover all 3 events highlighted and connected, if
event1-event2-1part-event2-2part-event3 splitted then they are not highlighted together anymore... internal split
should still be the part of external group, but connection lines could be improved".

Today `chainsOf` (`modules/planner/src/shared/lib/links/chains.ts`) gives every sitting of a session with two or more
sittings a sittings-only chain, over the topic chain it is also in ("the nearer tie", pinned by `chains.test.ts`). So a
pointer on either half of a split part draws only the two halves and fades the rest of the topic. The thread also
numbers its circles by position, so a topic of three parts with one part split reads 1, 2, 3, 4 while the cards say
1/3, 2/3, 2/3, 3/3.

## Goals

- A sitting of a topic's part is in the topic's chain: a pointer, focus or selection on any of event1, event2a,
  event2b or event3 draws the whole topic, with the rest of the course at full strength, as for a topic today.
- One thread, two strokes: parts are joined by the whole line; the sittings of one part are joined by the dashed link
  the sittings thread uses today.
- A circle names the part, not the position: `1`, `2a`, `2b`, `3`. A part of one sitting has no letter.
- The same in the week grid (`SittingThread`) and the month grid (`MonthThread`), both through `ThreadMarks`.

## Non-goals

- A session split into sittings that belongs to no topic keeps today's sittings-only thread: dashed, numbered 1, 2, 3.
- No change to how a split is made (`event.split`, `splitInHalves`, the scissors in the event card). Splitting at a
  chosen time or into more than two parts at once is a separate item.
- No change to which events are a topic (`topicGroups` in `plan-domain`).

## Anti-goals

- Numbers that disagree with the cards' counters for a topic with no split.
- A label cut or overflowing its circle in either grid.

## Approaches

1. **The topic chain wins, and carries the shape of its parts (picked).** `chainsOf` stops overriding the topic chain
   for sittings that are in a topic. The chain gains, per event, a label and whether the link into it joins two
   sittings of one part. The drawing reads them. One thread, nothing new to learn.
2. **Two threads at once:** the topic's whole line and, over it, the sittings' dashed line. Two sets of circles on the
   same cards collide, and it draws twice what one thread can say. Dropped.
3. **Keep the nearer tie, light the topic faintly.** Keeps the behaviour the owner called wrong. Dropped.

## Decided

- Labels `2a` / `2b` (the owner, 2026-12-09: "labels are good idea 2a/2b").
- A part's number is its place among the topic's parts in start order (distinct `groupKey`s), counted over the whole
  chain, not the shown days, so a week that starts at `2b` still says `2b`. The letter is the sitting's place within
  its part, in start order, only when the part has two or more sittings in the topic.

## Left to the builder

- The shape of the label data on `Chain` (a label per uid, or per event in `events`), and how `threadPoints` and the
  month's `parts` carry it.
- How `ThreadMarks` picks the stroke per link (it takes one `solid` today) and fits a two-character label in its
  circle.
- The Storybook story that shows a topic with a split part, and the rows of the planner-scheduling skill
  (`features/calendar-views.md`: the 9 Dec ruling under Intent, the thread line under Now).
