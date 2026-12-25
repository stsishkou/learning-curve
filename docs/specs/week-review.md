# Week review rules

Reviewed: 2026-12-24 at 1c471010. Prefix: WKR. Why and how: `docs/motivation-research.md`. Intent and open items:
`.claude/skills/planner-scheduling/trajectory.md`.

The note of a week's review: what its box starts with, and what the week draft says. The week's numbers and its goals are in
`docs/specs/rewards.md` and `docs/specs/progress.md`; what a kept review does to the streak is REW-week-kept.

## Terms

- **review note**: the text a person keeps with a week's review (`week.review`), at most 280 characters, in as many lines
  as they write.
- **week draft**: the text the rules make of a week for its review note to start from; it is no `PlanChange` until kept.
- **capacity**: the hours the week may hold (`weekBudget`), the lowered figure for a week the person lowered.

## The week draft

- **WKR-start** (holds) A week review without a kept review note opens with the week draft in its box, saying that
  nothing is kept until it is; a kept review note with words in it is shown as written, and a week draft never takes
  its place; one kept without words starts from the draft too.
  Pin: `modules/planner/src/features/week-review/ui/WeekReviewDialog.stories.tsx` "export const OpensOnADraft: Story"
  Pin: `modules/planner/src/features/week-review/ui/WeekReviewDialog.stories.tsx` "export const KeptReviewIsNotReplaced: Story"
  Why: an empty box asks the person for the work the plan could start for them; storing the draft unasked would make
  the plan's words the person's.
- **WKR-facts** (holds) The week draft is made of the plan and the notes alone: the week's done hours against its capacity,
  the modules whose last session is in the week and are done, its open sessions and how many were skipped, the first
  line of the Key notes of up to three of its done sessions, newest first, and the modules of the next week not done.
  Pin: `packages/plan-domain/src/notes/week-draft.test.ts` "a week draft carries the week as facts: hours against capacity, what finished, what is open, key notes, what is next (WKR-facts)"
- **WKR-empty** (holds) A week with no session has a week draft of one line that nothing was planned, not a list of zeros.
  Pin: `packages/plan-domain/src/notes/week-draft.test.ts` "a week draft carries the week as facts: hours against capacity, what finished, what is open, key notes, what is next (WKR-facts)"
- **WKR-quiet** (holds) With quiet mode on the week draft says the done hours without a capacity and leaves out the open
  sessions and the skipped count; what finished, the notes and what is next stay.
  Pin: `packages/plan-domain/src/notes/week-draft.test.ts` "a week draft carries the week as facts: hours against capacity, what finished, what is open, key notes, what is next (WKR-facts)"
  Why: PRG-quiet: lateness and what was left undone are out of the words of a person who asked for none.
- **WKR-words** (holds) The week draft's frame words are in the person's language and say facts: no praise, no score, no
  exclamation mark and no word of fault; a week draft that does not fit the review note's length loses whole lines from the
  end.
  Pin: `modules/planner/src/features/week-review/ui/WeekReviewDialog.stories.tsx` "export const OpensOnADraft: Story"
- **WKR-chat** (holds) Beside the week draft a button copies the week's facts, with a request to write them up, for the
  person to paste into a chat of their own; the app calls no model.
  Pin: `modules/planner/src/features/week-review/ui/WeekReviewDialog.stories.tsx` "export const OpensOnADraft: Story"
