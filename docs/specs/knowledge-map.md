# Knowledge map rules

Reviewed: 2026-12-25 at d7f075cd. Prefix: KNOW. Why and how: the owner's brief for «What I know», 25 Dec 2026 (a map of
what has been learned, coloured by how solid it is now, from data the planner already holds). 

A tile per topic of every course, saying how solid the topic stands in words, from the sessions done, the reviews done
and the answers kept in the notes; asking the person for nothing. The reviews themselves, and the owner's ruling that
they are budgeted calendar sessions and never a queue, are in [session-loop.md](session-loop.md) (LOOP-recall-review);
where the map stands on Progress is in [progress.md](progress.md) (PRG-sections).

## Terms

- **topic**: a course's sessions sharing one title without its counter, the key `reviewOffers` and `moduleOverruns`
  use for a module; a review session belongs to the topic it names.
- **part**: a study session of a topic that is not a review; **done** is done as planned, never skipped (`isDone`).
- **recall**: a review session of the topic that is done, or a question of its notes answered Got it.
- **touched**: the end of the latest part or review done, or the start of the latest recall answer.

## States

- **KNOW-topic** (holds) Every topic with a study session in a course (not «Личное») is read, a review joining the
  topic its title names, whatever the course's life: one set aside or finished is read like any other.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)"
- **KNOW-states** (holds) A topic is in exactly one state: `not-started` with no part done; `in-progress` with a part
  done and a part still open (a skipped part is closed); `learned` once every part is closed, never recalled; `reviewed`
  once recalled after its last part; `shaky` when complete and a question stands at Again; `fading` when learned or
  reviewed longer ago than its window. `shaky` is told before the others, `fading` is a statement about what the plan
  has not brought back, never about what the person remembers.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)"
  Why: the states are the ones the data can tell apart; nothing here measures memory, so a state is never a percent.
- **KNOW-windows** (holds) A learned topic stays `learned` for 14 days after its last part (`LEARNED_DAYS`), a recalled
  one `reviewed` for 30 days after its latest recall (`REVIEWED_DAYS`); after that, `fading`.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)"
  Why: 14 days is the window in which the planner still offers a module's first review; the reviews end at the 7-day
  gap, so 30 days is a month in which nothing is left that would ask for the topic again. Both are judgements, not
  measurements, and move no hour.
- **KNOW-shaky** (holds) A question whose last answer is Again keeps its topic `shaky` until a review session of the
  topic is done after it; without the notes no topic is `shaky`.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)"
- **KNOW-touched** (holds) A topic says when it was last touched, and null with no part or recall done.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic is as solid as its own sessions, reviews and answered questions say, never more (KNOW-states, KNOW-touched)"
- **KNOW-no-score** (holds) Nothing is shown as a score or a percent: a tile says its state in words, the parts done of
  all, a date and the questions at Again, and the summary counts topics per state.
  Pin: `modules/dashboard/src/widgets/knowledge-map/ui/KnowledgeMap.stories.tsx` "export const StatesInWords"
  Why: the removed numbers of the review of 24 Dec; no number may be shown that the data cannot back.

## On Progress

- **KNOW-section** (holds) Under **Подробно**, between **Темп и сроки** and **Привычки**, **Что я знаю** holds one card,
  and it is not drawn where the host gives no knowledge; the app's bar gains no item.
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const SectionsUnderHeadings"
- **KNOW-tile** (holds) A tile names the topic in its course's colour, says its state in words ahead of which stands a
  mark, and a topic with a session done opens that session in the planner (`event=`); a topic with none is not a button.
  Pin: `modules/dashboard/src/widgets/knowledge-map/ui/KnowledgeMap.stories.tsx` "export const StatesInWords"
  Why: colour alone is no state; the meter beside the word repeats it.
- **KNOW-empty** (holds) A plan with no topic says so in one line and shows no counts.
  Pin: `modules/dashboard/src/widgets/knowledge-map/ui/KnowledgeMap.stories.tsx` "export const EmptyPlan"
- **KNOW-phone** (holds) At a phone's width the tiles never widen the page, a long title wraps inside its tile, and each
  tile is at least 44 px tall.
  Pin: `modules/dashboard/src/widgets/knowledge-map/ui/KnowledgeMap.stories.tsx` "export const PhoneKeepsTilesWithinTheScreen"
- **KNOW-recall-offer** (holds) A `shaky` or `fading` topic of a course that is not set aside, with no review still to
  do, offers to plan one recall: a review session of half an hour in the first free study slot from tomorrow, inside the
  week's budget and the day limit. The tile then says when it is; no room in four weeks is said and stores nothing.
  Topics are planned one press at a time, and no count of them is shown as due.
  Pin: `packages/plan-domain/src/notes/knowledge.test.ts` "a topic not revisited gets one review asked for by name, a session like any other; done, it reads as reviewed (KNOW-recall-offer)"
  Pin: `modules/dashboard/src/widgets/knowledge-map/ui/KnowledgeMap.stories.tsx` "export const PlansOneRecall"
  Why: one done recall already makes the topic `reviewed`, so three at once would book hours nobody asked for; reviews
  are budgeted sessions, never a queue (LOOP-recall-review).

## For an agent

- **KNOW-agent** (holds) MCP `get_knowledge` answers every topic with its state, parts, reviews, questions at Again,
  when it was touched and its last session, one course when it is asked for one, and writes nothing.
  Pin: `apps/mcp/src/server.test.ts` "get_knowledge names a state for every topic, one course at a time, and writes nothing (KNOW-agent)"
