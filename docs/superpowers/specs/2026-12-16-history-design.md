# History: tidying with a preview, weeks, kept points, findings, the line

Status: directed by the owner on 2026-12-16. After a UX review of "Clear history" and four prototypes (branch
`spike/_history`, commit a2a9c5e7: Chapters, Tidy with a preview, Harvest, River) and a list of five further ideas:
"Love it, build all … before that review variants, if they not contradicts, then implement after fulfil them with nice
UX updates." Built under the standing rule of 15 Dec: every call takes the recommended option and is listed at the end.

## Intent

The owner asked on 24 Nov for a way to clear the history log and got `trimHistory`: keep the first change and the
current one. The review of 16 Dec found what that costs:

- the step that takes the others in keeps its own label, so one Undo takes back 40 changes under the name of one;
- "Clear" does not clear, the kept first step is whichever survived the 100-step limit, and nothing can be chosen;
- clearing cannot be taken back, while the trash gives 30 days;
- the list is flat, so people clear it because they cannot read it.

What the owner wants now is a history that reads well enough to rarely need clearing, clears honestly when asked, and
gives something back before steps go. "Make sure the industry has nothing like it" is the bar for the findings, the
detours and the roads; the rest is the floor other tools already have.

## Goals

1. **A history that reads.** Steps stand under their week and their day; a week says in one line what happened in it
   and carries the sentence of its review.
2. **Honest size.** A step that holds other changes says how many and of what kind, and any move along the history that
   takes more than one change says so before it is made, Ctrl/⌘ Z included.
3. **Tidying with a preview.** The person picks what goes, sees it struck out in the list, and can put it back for
   30 days. This replaces "Clear history".
4. **Kept points.** A step can be named. A named step survives tidying and the 100-step limit. The planner names the
   step before a re-plan, an update from a chat and a calendar app's edit by itself.
5. **Findings.** Before steps go, the planner says what they show: a slot the person keeps moving sessions out of, a
   course whose sessions keep being made longer, detours made late. Each finding lists its steps and opens the place
   where the plan can be changed.
6. **The line.** The same history as dots on a line of days, with a scrubber.
7. **Roads not taken.** Changes that were undone and then written over are kept for 30 days and can be walked again.
8. **A session's trail.** The event card says how often the session was moved and offers its earlier slots.
9. **Seen on the calendar.** Before the plan moves to a point of the history, what would move is shown on the grid
   the way a re-plan is shown.

## Non-goals

- Changing what a step stores (a full copy of the edits) or the 100-step limit.
- A second history for notes or the stopwatch: they keep their own.
- A keepsake card for a finished course in Progress. Tidying folds a finished course's steps; the card belongs to
  results and is its own design.
- A caption drafted by a model. Naming a point is one line typed by the person; a week's fold takes the review's own
  sentence.
- Replay as an animation of the month (idea 4). It needs the plan at every step on the client and a player; it is
  recorded here as the next piece and not built.
- Undo for one course (idea 2) as a move along the history. See ruling R9.

## Anti-goals

- A step that takes back more than it says.
- Steps leaving the history without the person having seen which.
- A finding that changes the plan by itself.

## The variants against each other

| # | Where they disagree | Ruling |
|---|---|---|
| R1 | A has no Clear button and lets a week close itself at its review; B clears on request with a preview. If a closed week dropped its steps, steps would leave unseen. | A week closing is how the list is drawn: nothing is removed. Steps leave only through Tidy. The list is A, the button is B. |
| R2 | C seals a finished course and folds the rest under a caption; B has its own recipes. Three ways to fold. | One fold. "Finished courses" is a recipe of Tidy; a caption is the name of a kept point. |
| R3 | C's findings apply a change to the plan from inside the history. | A finding opens the existing dialog (study time in Settings, Reschedule) with nothing pre-applied. The history holds no planning rule. |
| R4 | A is a list, D a line. | Two views of one window with one switch; both share the picked point, the "what it takes" strip and the actions. |
| R5 | D folds a picked range; B folds by recipe. | "Fold up to here" is an action on a picked point and uses the same fold as the recipes. |
| R6 | Honest size against a fast Ctrl/⌘ Z. | Undo of a step that holds nothing else stays one press. Undo of a step that holds others asks once, in the undo bar. |
| R7 | D keeps undone steps as roads; B's "Undone steps" recipe drops them. | Undone steps still in the list are the redo tail; the recipe moves them out with the rest of a tidy (30 days). A road is made only when a new change writes over a redo tail. At most 3 roads, 30 days each. |
| R8 | Automatic kept points against a limit that drops old steps. | A named step is never dropped by the limit: the oldest unnamed step folds into the one after it. At most 20 named steps; past that the oldest automatic name is taken off first, and with none left the person is told why naming failed. |
| R9 | Undo for one session or course (ideas 2 and 3) against a history that only moves whole. | Going back for one session is a new change: an `event.patch` to its earlier slot, a step like any other and undoable. For a course it would be an update of many patches whose sessions may no longer fit; not built, see Non-goals. |
| R10 | Ghost on the calendar (idea 1) against PV rules, where a shown change comes from a form. | The history is one more form: the move to a point is shown through the existing preview (ghosts and blocks, the list), with "Move the plan there" as its Apply. |

## UX additions to the prototypes

- The picked point and the current one differ: the strip says "takes N changes with it" with their kinds, and names
  what is not obvious (sessions marked done become open again; items return from the trash).
- A fold reads "N changes: 6 moved · 3 done" and opens to list them.
- In Tidy every recipe shows its count before it is ticked; a recipe with nothing to take is disabled; the total reads
  "60 → 14 steps"; after tidying the same place offers "Put them back" with the days left.
- A detour is bracketed in the list with one tag on its first step; the Detours recipe is ticked by default because it
  loses nothing.
- Keys: `T` opens Tidy, `L` switches list and line, arrows move the picked point, Enter asks to move there.
- A phone gets the list and Tidy as a sheet; the line scrolls sideways.
- Empty states: no findings below 20 steps ("too little to say yet"); no roads; nothing to tidy.

## Constraints

- A stored step keeps a full copy of the edits (about 68 KB on the owner's plan), so a road keeps one copy (its end),
  and the cleared steps are kept once: the next tidy replaces them.
- `history.json` is written only by `packages/plan-data/src/fs`; a file plan in the browser keeps its history in
  memory and gets the same functions.
- Undo and redo are not edits. Naming, tidying, folding and putting back change the history and never the plan, so
  none of them is a `PlanChange`. A session going back to an earlier slot and a road walked again are ordinary changes.
- An older `history.json` (steps with `folded` as a number and no more) keeps working.
- All text in ru, en and es.

## Approaches

1. **One window with two views and a Tidy panel, on the snapshot history as it is** (picked). Everything new is a
   function over the stored steps: equal snapshots give detours, the changes themselves give fidgeting, findings and a
   session's trail. Cost: a fold in the middle of the list is honest only because the step after it says what it holds.
2. **An event-sourced history**, steps as invertible changes. It would give undo for one course for free, and roads as
   real branches. Cost: every one of 40 kinds of change needs an inverse, and re-balance answers are not invertible
   without their snapshot. Too large for what it adds.
3. **Leave the list and add only Tidy.** Cheapest, and leaves the reason people clear (an unreadable list) in place.

## What is built

### Domain (`packages/plan-domain/src/core/history.ts`, split when it passes one screen of exports)

- A step gains `name` (a kept point), `auto` (the planner named it), `inside` (the steps folded into it, without their
  snapshots) and `was` (for a change of an event's time: the slot it left, read from the plan before the change).
- The history gains `roads` and `cleared`.
- `detours`, `fidgets`, `tidyPreview(history, recipes, now)`, `tidy`, `putBack`, `nameStep`, `foldTo`, `forgetRoad`,
  `purgeHistory`, `historyFindings`, `sessionTrail`; `recordChange` keeps roads, names automatic points, records `was`
  and folds past the limit instead of dropping. `trimHistory` goes.
- Recipes: `detours`, `fidgets`, `undone`, `weeks` (weeks before the current one, one step each, named by the week),
  `finished` (steps of courses that are finished).

### Service and adapters

- `PlanService`: `tidyHistory(actor, recipes)`, `putBackHistory`, `nameHistoryStep`, `foldHistory`, `forgetRoad`,
  `historyPreview(actor, cursor)` answering what `preview` answers; `trimHistory` goes. Server functions beside the
  two that exist.

### Planner

- `features/history`: the window (list by week and day, the line, the strip, Tidy, findings, roads), `describe-step`
  for a fold. The undo bar asks before a fold is undone. The event card's trail. The History form of the preview.

### Rules, guide

- A new spec `docs/specs/history.md`, prefix HIS. The help text and the guide chapter that tells of the history.

## Order

1. Domain with tests. 2. Service and server functions. 3. The window: list, strip, kept points, Tidy. 4. Findings and
roads. 5. The line. 6. The trail in the event card. 7. The move shown on the calendar. 8. Spec, help, guide, stories.
Each is a commit or a few; the window works after 3.
