# Session notes rules

Reviewed: 2026-12-24 at f75a1408. Prefix: NOTE. Why and how: `docs/architecture.md`, "session notes". Intent and
open items: `docs/superpowers/specs/2026-12-09-session-notes-design.md`.

These rules cover a person's notes on their study sessions: what a note is and who may change it, its versions and the
bin, its sections and the lines clients add, the notes of connected sessions, the card and Focus, export and import, and
what agents may add. Questions that come back are in `session-notes-questions.md`; the question asked when a session ends is NOTE-debrief-one. How the Mac menu-bar app adds to a note is in `desktop-app-notes.md`. The rulings of 2026-12-14
behind the versions, the import and the agents' line are in `docs/superpowers/specs/2026-12-14-v2-notes-design.md`.

## Terms

- **note**: a session's Markdown text, kept by the server apart from the plan.
- **key**: the uid a note is kept under: the session's first sitting's, which later sittings name in `from`.
- **section**: one of Done, Key notes, Questions, Next and Resources, written as a `##` heading in Russian, English or
  Spanish.
- **line**: one item a client adds to a section of a note, by the session's uid.
- **revision**: the number of times a note was stored; a save names the one it read.
- **version**: a text a note had, kept when a write replaced it, with when it was written and when it was kept.
- **cleared version**: the text a note had when it was cleared.
- **restore**: a write of a version's text over the note.
- **connected sessions**: the sessions of one module in one calendar: its parts, each split session once, and the
  module's reviews.

## The note

- **NOTE-one-per-session** (holds) Every sitting of a split session shares one note, under the key.
  Pin: `packages/plan-domain/src/notes/note.test.ts` "a sitting’s note is its session’s: the key is the root’s uid"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a line added to a sitting goes into its session’s note, under its section, with the time"
- **NOTE-apart-from-plan** (holds) A note is no `PlanChange`: undo does not reach it, and an update never changes it.
  Pin: `packages/plan-domain/src/protocol/guide.ts` "update, and an update never changes them."
  Why: a note is written while the plan moves around it, and undoing a move must not take a thought away.
- **NOTE-limit** (holds) A note holds at most 65,536 characters: a longer save is refused, and a longer stored note is
  cut to the limit when read.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a note goes only to a session, and never past its length"
  Pin: `packages/plan-domain/src/notes/note.test.ts` "a note longer than the limit is cut to it when read"
- **NOTE-revision** (holds) A save over a revision that moved stores nothing and answers the note that is stored.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a save over a revision that moved stores nothing and answers conflict"
  Pin: `packages/plan-service/src/testing/contracts/notes.ts` "a write or a removal at another revision changes nothing"
- **NOTE-blank-removes** (holds) A blank save takes the note away.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a blank save takes the note away"
- **NOTE-owner-only** (holds) Only the plan's owner reads notes; anyone else reads none and may store none.
  Pin: `packages/plan-service/src/services/notes.test.ts` "someone reading a public plan sees no notes and may not write one"
- **NOTE-read-only-host** (holds) On a read-only host the owner reads their notes and cannot change them.
  Pin: `packages/plan-service/src/services/notes.test.ts` "the owner on a read-only host reads their notes and cannot change them"
- **NOTE-revision-goes-on** (holds) A note written again after it was cleared goes on from its last revision.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a note written again after a clear goes on from its last revision"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a blank save puts the note in Deleted notes for 30 days, and a note written again goes on from it"
- **NOTE-one-writer-at-a-time** (holds) A write of the notes in one process waits for one in another, so neither
  loses the other's note.
  Pin: `packages/plan-data/src/fs/fs.test.ts` "a write of the notes waits while another process holds their lock"
  Why: the MCP server writes notes too since 2026-12-14 (ruling 12).
- **NOTE-broken-file-kept** (holds) A file of notes or versions that cannot be read is copied to `<file>.corrupt`
  before a write replaces it.
  Pin: `packages/plan-data/src/fs/fs.test.ts` "a broken file of notes or versions is kept aside as .corrupt before a write replaces it"
  Why: a broken file reads as empty, and the write would keep nothing of it.
- **NOTE-removed-kept** (holds) A note whose session is gone is kept. The Notes dialog lists it apart, under Notes
  without a session, with Delete, and export puts it in a `_removed` folder.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a note whose session is gone goes to its own folder, marked removed"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const RemovedApart: Story"

## Versions and the bin

- **NOTE-version-kept** (holds) A save keeps the text it replaces as a version when the note's newest version was
  kept at least 5 minutes before, or it has none; a save that keeps nothing and drops nothing writes no file.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a save keeps the text it replaces when the newest version is 5 minutes old, or there is none"
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a save within 5 minutes of the newest version keeps nothing; another note keeps its own"
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "nothing kept and nothing dropped leaves the stored versions as they are"
  Pin: `packages/plan-data/src/fs/fs.test.ts` "a change of the versions that keeps nothing writes no file"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a save keeps the text it replaces as a version, at most every 5 minutes"
  Why: the owner, 2026-12-14 (ruling 10): "A note keeps a version at most every 5 minutes, for 30 days".
- **NOTE-version-once** (holds) A text already kept for a note is kept once, at the latest time it was replaced.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a text already kept is kept once, at the latest time it was replaced"
  Why: a restore and the saves after it would otherwise list one text twice.
- **NOTE-version-forced** (holds) A restore, an import that replaces and a clear keep the text they replace as a
  version, however recent the newest version is.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a restore, an import that replaces and a clear keep the text they replace however recent the newest"
  Pin: `packages/plan-service/src/services/notes.test.ts` "an import replaces only a note unchanged since its export, keeping what it replaced; else it adds"
  Why: each can then be undone by a restore.
- **NOTE-version-days** (holds) A version is kept for 30 days from when it was kept, and never shown after.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a version is dropped 30 days after it was kept, and never shown after"
- **NOTE-version-cap** (holds) At most 60 versions of a note and 2 MiB of their text in UTF-8, in all, are kept;
  past either, the oldest go first.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "at most 60 versions of a note are kept, the oldest going first"
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "versions hold at most 2 MiB of text in UTF-8 in all, the oldest going first"
  Why: versions must never grow like `history.json`.
- **NOTE-clear-bin** (holds) A cleared note is in Deleted notes for 30 days, with the days left, until it is
  restored or written again.
  Pin: `packages/plan-domain/src/notes/versions.test.ts` "a cleared note is deleted for 30 days, with the days left, until it is written again"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a blank save puts the note in Deleted notes for 30 days, and a note written again goes on from it"
  Why: the owner, 2026-12-14 (ruling 10): "a cleared note goes to a bin for 30 days".
- **NOTE-restore** (holds) A restore makes a version the note's text, and the text it replaces becomes a version.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a restore makes a version the note, and keeps what it replaced, so another restore undoes it"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a deleted note restores from its cleared version and leaves Deleted notes"
  Why: the owner, 2026-12-14 (ruling 10): "both restore".
- **NOTE-history-card** (holds) The card's History lists a note's versions newest first, with seconds when two
  share a minute, previews the one picked and restores it; the list and the pick stay while it is read again, and
  focus goes to what the restore did, and back to History when it closes.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const History: Story"
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const HistoryKeepsItsPlace: Story"
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const HistoryEmpty: Story"
- **NOTE-deleted-dialog** (holds) The Notes dialog lists the deleted notes with their days left, each with Restore;
  after a restore or a delete focus goes to the line that says what was done, and a list that cannot be read says so.
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const DeletedNotes: Story"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const DeletedNotesFail: Story"

## Sections and lines

- **NOTE-sections** (holds) A heading names a section in any of the three languages and in any case.
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "every section has a heading in each language"
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a heading in another language or case takes the append"
- **NOTE-server-places** (holds) A client sends a line as a uid, a section and its text, and the server places it,
  so no client holds the layout of a note.
  Pin: `packages/plan-domain/src/notes/protocol.test.ts` "an append names a session, a known section and some text"
  Why: the Mac app and the planner then add to a note the same way; see `MAC-note-server-appends`.
- **NOTE-line-end** (holds) A line goes after the last line of its section.
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a second append lands under the last line of its section, not after the next one"
- **NOTE-new-section** (holds) A section the note lacks is written before the next section of the template, in the
  note's own language, or at the end when no later section is there.
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a missing section goes before the next one of the template, in the note’s own language"
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a missing section with nothing after it in the template goes at the end, after free text"
- **NOTE-done-time** (holds) A Done line starts with the Minsk time it was added.
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a line for Done carries the Minsk time"
- **NOTE-resource-link** (holds) A Resources line that is a web address becomes a link, titled when a title is given.
  Pin: `packages/plan-domain/src/notes/sections.test.ts` "a line for Resources makes a link of an address, titled when a title is given"

## Connected sessions

- **NOTE-connected** (holds) A session's connected sessions are listed in the order their first sittings start.
  Pin: `packages/plan-domain/src/notes/connected.test.ts` "a part is connected to the parts of its module, its sittings as one, and to its reviews"
- **NOTE-connected-notes** (holds) The card lists the notes of the connected sessions, folded, and names its own
  session there without its text.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const ConnectedNotes: Story"

## The card and Focus

- **NOTE-markdown** (holds) A note and an event's description render as Markdown with GFM, a single newline as a line
  break; HTML in them stays text, and a link opens in a new tab.
  Pin: `modules/planner/src/shared/ui/Markdown.test.tsx` "Markdown is formatted, and a single newline is a line break"
  Pin: `modules/planner/src/shared/ui/Markdown.test.tsx` "HTML in the text stays text, and a script link has no address"
- **NOTE-autosave** (holds) The card's editor stores the note 800 ms after typing stops, when it loses focus and when
  it closes.
  Pin: `modules/planner/src/widgets/session-notes/ui/NoteEditor.tsx` "export const SAVE_PAUSE_MS = 800"
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const Editing: Story"
- **NOTE-conflict** (holds) When the note changed elsewhere, the card keeps both texts until the person picks Keep mine
  or Take that one.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const Conflict: Story"
- **NOTE-focus-line** (holds) While a session is timed, Focus offers one field whose line goes under Done.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const NoteLineWhileTimed: Story"
- **NOTE-debrief-one** (holds) When a session ends, by Finish in Focus or by a tick marked done on Today, one question is
  asked, chosen by rule from five: where it stopped when it was cut or ended early; which of the brief's questions
  was hardest when the brief showed some; what could be explained at a module's last part, a review included; the
  one idea of its first part; else where to start next time.
  Pin: `packages/plan-domain/src/notes/brief.test.ts` "the end of a session asks the one question its situation calls for, and quiet mode never asks which was hardest"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TodayBriefsThenAsksOnce"
  Why: a person who ends a session faces an empty box; a question for the moment fills it, and no model chooses
  it (the app never calls one).
- **NOTE-debrief-filed** (holds) The answer is one line added under Key notes for the idea and the explain question, and
  under Next for the others, through the notes' own append, so it goes after what the section holds and never
  overwrites a note.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a brief brings the module’s last note and three questions, and the answer to its debrief lands in the note"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const AfterFinishAsksWhereToStart: Story"
- **NOTE-debrief-once** (holds) Skip, Esc and a stored answer each close the question with one press, and the session is not
  asked about again in that browser; nothing counts, shows or reminds of a skipped one.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const AfterTheLastPartEscSkips: Story"
  Why: the owner, 22 Dec 2026: no debt, no queue. The memory is the browser's, as the week result's (LOOP-results-week);
  another device asks once more.
- **NOTE-debrief-quiet** (holds) With quiet mode on (`meta.quiet`) the question of which was hardest is never asked: the
  rule goes on to the next one.
  Pin: `packages/plan-domain/src/notes/brief.test.ts` "the end of a session asks the one question its situation calls for, and quiet mode never asks which was hardest"
  Why: quiet mode takes lateness and difficulty out of the words (PRG-quiet); the other questions ask what was taken
  and where to go on.

## Export and import

- **NOTE-export** (holds) Export is a zip of Markdown files with flat front matter, a folder per course.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a note goes out as Markdown with flat front matter, in its course’s folder"
- **NOTE-round-trip** (holds) An exported file imports back as the same note, by the uid in its front matter.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "an export reads back as the same notes"
  Pin: `packages/plan-service/src/services/notes.test.ts` "notes go out as Markdown files and come back by uid"
- **NOTE-import-preview** (holds) Import first says of each file whether it is new, changed, the same or matches no
  session, and stores nothing until Import is pressed.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "an import says which files are new, changed on one side or both, the same, or match no session"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const ImportPreviewsFirst: Story"
- **NOTE-import-replace-unchanged** (holds) A file replaces its note only when the note's `updated` is the one the
  file's front matter carries, lines cut from the file included.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a file replaces its note only when the note’s updated is the one the file carries"
  Pin: `packages/plan-domain/src/notes/files.test.ts` "an export of an unchanged note with lines deleted replaces it, so the deletion is kept"
  Pin: `packages/plan-service/src/services/notes.test.ts` "an import replaces only a note unchanged since its export, keeping what it replaced; else it adds"
  Why: the owner, 2026-12-14 (ruling 11): "An import replaces a note only when it is unchanged since that export".
- **NOTE-import-add** (holds) Any other file of a stored note is added after the note's text under a `---` divider.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a file added to a note goes after its text under a divider"
  Yields to: NOTE-import-fits
- **NOTE-import-fits** (holds) Add is offered only while the joined note stays within the note's limit (NOTE-limit);
  past it a file is offered Replace and Skip, and one that would have been added is skipped.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "add is not offered when the joined note would pass the limit, and a changed file then skips"
  Why: what an import writes past the limit is cut (NOTE-import-long), so the added file would lose its end.
- **NOTE-import-same** (holds) A file whose text the note already holds changes nothing.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a file whose text the note already holds changes nothing, so a second import adds nothing"
  Why: importing one file twice must not add it twice.
- **NOTE-import-in-order** (holds) Each file of an import is decided after the files before it, in the preview and
  at Import, and a file whose note changed while it was written is said apart, the others still written.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "the preview decides each file after the files before it, so two files of one text add it once"
  Pin: `packages/plan-service/src/services/notes.test.ts` "each file of an import is decided against the note as the files before it left it"
  Pin: `packages/plan-service/src/services/notes.test.ts` "a file whose note moved while it was written is marked failed, and the files after it are still written"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const ImportPartly: Story"
- **NOTE-import-long** (holds) The preview says when a file is longer than a note holds, since what it writes is cut.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a file longer than a note can hold says so, since what it writes is cut at the limit"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const ImportPreview: Story"
- **NOTE-import-choice** (holds) The preview offers Replace, Add and Skip for each file that has a choice, and
  Import does what each says; a choice the person left as it was is decided again at Import.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "the choice that comes with a file wins when its row offers it"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const ImportChoosesPerFile: Story"
  Why: a line added between the preview and Import (from the Mac) must not be replaced by a stale default.

## Tutor prompt

- **NOTE-tutor-prompt** (holds) A session's note offers Ask a tutor: a prompt in the page's language with the session's
  course, topic, goal and the note's text, asking to be quizzed one question at a time, with a hint first and the full
  answer only on request, copied to the clipboard and opened in a chat app (Claude, ChatGPT, Gemini) from the same
  press. Nothing is sent from the page or the server and no key is held.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const AskATutor: Story"
  Why: a tutor that refuses to answer loses its users (`docs/product-gaps-research.md` §4, A9); the learner's own chat
  keeps the choice of model and the cost.

## Agents

- **NOTE-agents-append** (holds) An agent reads notes with the MCP tool `get_notes` and adds a line with
  `add_to_note`; no tool rewrites or clears a note, and a read-only host refuses the line.
  Pin: `apps/mcp/src/server.test.ts` "add_to_note adds a line under its section, and no tool rewrites or clears a note"
  Pin: `apps/mcp/src/server.test.ts` "add_to_note on a read-only host is refused with the reason"
  Why: the owner, 2026-12-14 (ruling 12): "Agents may add a line to a note … they never rewrite or clear one."
