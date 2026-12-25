# Session notes rules: questions

Reviewed: 2026-12-24 at db9e8057. Prefix: NOTE. Why and how: `docs/product-gaps-research.md` §4 (B8) and
`docs/rival-reviews-research.md` §4. Intent and open items: `docs/superpowers/specs/2026-12-09-session-notes-design.md`.

These rules cover a question written in a note: its syntax, where its answer mark is kept and the prompt that drafts
questions. Where a question comes back is in `session-loop.md` (LOOP-recall-review and its neighbours); the note itself
is in `session-notes.md`, whose terms these rules share.

## Terms

- **question**: a top-level item of a note's Questions section, or an item anywhere that starts with `?`; the text after
  the `?` is its identity, whitespace collapsed.
- **answer**: the indented lines under a question, or the line after it that starts with `→`.
- **recall mark**: how a question was answered in a session: Got it or Again, with the session's start; kept in the note's
  `recall`.

## Questions in a note

- **NOTE-question-syntax** (holds) A question is an item under the Questions heading, or an item that starts with `?`
  in any section; its answer is the indented lines under it or a `→` line right after it, and a question with none
  has no answer.
  Pin: `packages/plan-domain/src/notes/recall.test.ts` "a question in a note shows in the module’s next review, rests after got it, returns after again, and retires after the last review"
  Why: Questions is already a section of every note; `?` marks one written elsewhere. The product-gaps research
  (`docs/product-gaps-research.md` §4, B8) found no one is stopped by writing a note, only by never seeing it again.
- **NOTE-recall-mark-with-note** (holds) A recall mark is kept in the note's own record, changing neither its text, its revision nor
  its `updated`; a later save keeps the recall marks of the questions the text still holds and an edited question starts
  again.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a question answered in a session is kept with its note, without a new revision, and goes when the question does"
  Why: a press in a review must not make an open editor of the note conflict (NOTE-revision); the owner, 22 Dec 2026:
  reviews are calendar sessions, never a queue, so no scheduler of its own is kept.
- **NOTE-questions-prompt** (holds) Beside Ask a tutor, Draft questions copies a prompt in the page's language with the
  session's course, topic and note, asking for three to five questions, each one line starting with `? ` and its
  answer on the next line indented by two spaces, and opens it in a chat app from the same press; nothing is sent
  from the page or the server.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const DraftQuestions: Story"
  Why: the reply then pastes into the note as it is (NOTE-question-syntax); no key is held (NOTE-tutor-prompt).

