---
name: progress-page
description: learning-curve's memory of the Progress page (modules/dashboard, /dashboard) - what the owner asked of it, what was agreed and is not built yet, and what cost a retry. Use it before designing, building, fixing or reviewing a card, a total, a chart, a period, a comparison or a filter on Progress, before adding a number about study to any other screen, and when asked what Progress should get next. Update it in the same commit as the work.
---

# Progress page

Reviewed: 2026-12-26 at 28cdb517. Source of truth: `docs/specs/progress.md` (rules, prefix PRG) and `modules/dashboard`.
What rivals have: `docs/progress-rivals-research.md`. How a card opens large: `docs/chart-expand-research.md`.

This skill holds what those cannot answer: the owner's words, the open items in order, and the lessons. A rule lives in
the spec, and is cited here by its ID.

## Intent

- **One chart can be read alone** (26 Dec): "to be able to expand some particular chart/table etc." Then: "better to have
  an expandable icon on more panels under Progress tab, you've missed a lot". A feature of a card goes on every card where
  it makes sense, in the first pass (PRG-card-every).
- **What common sense expects** (26 Dec): "missing from common sense features that rivals has". The six gaps are ranked in
  the research, §1.
- **No spare scroll** (26 Dec): a page that scrolls only by its own padding or an empty column is a defect
  (SEC-list-scrolls, SEC-courses-end in `docs/specs/sections.md`).

## Open

1. **A course opens on its own** (PRG-course-alone, planned; size M; about mid-January 2027). A row of **Курсы** opens
   that course in a dialog: its hours, burn-up, weeks, forecast and sessions.
   - This replaces "show one course across the whole page", which rivals have (research §1.5). The streak, the budget and
     the good hours belong to the person, so they would have to ignore the filter, and a filter left on makes one course's
     numbers read as the plan's.
   - It waits for data: until 4 January one course has done sessions. From then three run side by side, and a good week in
     one can hide that another stands still.
   - What is still for the whole plan only: the tiles, the burn-up (`BurnUp.tsx`) and the weeks (`WeekOutcomes.tsx`). The
     sessions are there already: `SessionList` takes a calendar.

## Building a card

- Its name goes in `CARD_NAMES` (`shared/lib/card-view.ts`) and its title in `CardDialog.tsx`; pass `name` to `Card` and
  it opens large.
- State that the card on the page and the one in the dialog share is held by the page (`use-period.ts`), never by the card.
- A total says what it counts: planned length or time logged. **Часы плана** and **Сколько часов ушло** differ by design
  (PRG-spent); name a new number so nobody has to ask which it is.
- A number can lead to its sessions: `SessionsLink` and `onSessions` (PRG-sessions-behind).
- A difference is a signed number in plain ink, and quiet mode leaves it out (PRG-spent-before, PRG-quiet).

## Lessons

- **Read a new number on the owner's real plan before calling it done.** The fixtures hid it (26 Dec): "+23,5 h against
  November" was true and misleading, since the plan began on 26 November. Ask of each comparison what it says when the
  plan began inside the period, and when the period is still running.
- **Try a month of 30 days beside one of 31.** Cutting the earlier period to the length of the later one lost 31 October
  (26 Dec); only a running period is cut.
- **Look at the phone picture, not only at the test.** «Г…» for «Год» and titles in a column of 90 px both passed their
  stories (26 Dec). A row of choices asserts that no label is cut (`SpentHours.stories.tsx`, `Phone`).
- How stories, translations and the live app mislead a check: `docs/component-stand.md`, "What makes a story pass
  wrongly", and [verification](../planner-scheduling/lessons.md).

## Leave it better

Done when, in the same commit as the work: a built item is gone from Open, a ruling stands under Intent in the owner's
words with its date and as a rule in the spec, what cost a retry is under Lessons, and `Reviewed` names the commit read.
