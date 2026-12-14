# Session notes rules

Reviewed: 2026-12-09 at ba710d1. Prefix: NOTE. Why and how: `docs/architecture.md`, "session notes". Intent and
open items: `docs/superpowers/specs/2026-12-09-session-notes-design.md`.

These rules cover a person's notes on their study sessions: what a note is and who may change it, its sections and the
lines clients add, the notes of connected sessions, the card and Focus, and export and import. How the Mac menu-bar app
adds to a note is in `desktop-app.md` (the `MAC-note-panel` rule and those beside it).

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
- **NOTE-revision-goes-on** (planned) A note written again after it was cleared goes on from its last revision.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
- **NOTE-one-writer-at-a-time** (planned) A write of the notes in one process waits for one in another, so neither
  loses the other's note.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the MCP server writes notes too since 2026-12-14 (ruling 12).
- **NOTE-removed-kept** (holds) A note whose session is gone is kept. The Notes dialog lists it apart, with Delete,
  and export puts it in a `_removed` folder.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a note whose session is gone goes to its own folder, marked removed"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const RemovedApart: Story"

## Versions and the bin

- **NOTE-version-kept** (planned) A save keeps the text it replaces as a version when the note's newest version was
  kept at least 5 minutes before, or it has none.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the owner, 2026-12-14 (ruling 10): "A note keeps a version at most every 5 minutes, for 30 days".
- **NOTE-version-forced** (planned) A restore, an import that replaces and a clear keep the text they replace as a
  version, however recent the newest version is.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: each can then be undone by a restore.
- **NOTE-version-days** (planned) A version is kept for 30 days from when it was kept, and never shown after.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
- **NOTE-version-cap** (planned) At most 60 versions of a note and 2,097,152 characters of versions in all are kept;
  past either, the oldest go first.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: versions must never grow like `history.json`.
- **NOTE-clear-bin** (planned) A cleared note is in Deleted notes for 30 days, with the days left, until it is
  restored or written again.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the owner, 2026-12-14 (ruling 10): "a cleared note goes to a bin for 30 days".
- **NOTE-restore** (planned) A restore makes a version the note's text, and the text it replaces becomes a version.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the owner, 2026-12-14 (ruling 10): "both restore".
- **NOTE-history-card** (planned) The card's History lists a note's versions newest first, previews the one picked
  and restores it.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
- **NOTE-deleted-dialog** (planned) The Notes dialog lists the deleted notes with their days left, each with Restore.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`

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
- **NOTE-from-last-time** (holds) Where a session opens, in its card and in Focus, From last time shows the Next
  section of the latest earlier connected session that has one.
  Pin: `packages/plan-domain/src/notes/connected.test.ts` "from last time is the Next of the latest earlier part that has one"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const NotesFromLastTime: Story"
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
- **NOTE-after-finish** (holds) After Finish, Focus asks for one line, which Enter keeps and Esc skips: under Next while
  a later part of the module is to come, under Key notes at its last part.
  Pin: `packages/plan-domain/src/notes/connected.test.ts` "Finish asks where to start next in the middle of a module, and for its key notes at its last part"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const AfterFinishAsksWhereToStart: Story"
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const AfterTheLastPartEscSkips: Story"

## Export and import

- **NOTE-export** (holds) Export is a zip of Markdown files with flat front matter, a folder per course.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "a note goes out as Markdown with flat front matter, in its course’s folder"
- **NOTE-round-trip** (holds) An exported file imports back as the same note, by the uid in its front matter.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "an export reads back as the same notes"
  Pin: `packages/plan-service/src/services/notes.test.ts` "notes go out as Markdown files and come back by uid"
- **NOTE-import-preview** (holds) Import first says of each file whether it is new, changed, the same or matches no
  session, and stores nothing until Import is pressed.
  Pin: `packages/plan-domain/src/notes/files.test.ts` "an import says which files are new, changed, the same, or match no session"
  Pin: `modules/planner/src/widgets/session-notes/ui/NotesDialog.stories.tsx` "export const ImportPreviewsFirst: Story"
- **NOTE-import-replace-unchanged** (planned) A file replaces its note only when the note's `updated` is the one the
  file's front matter carries.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the owner, 2026-12-14 (ruling 11): "An import replaces a note only when it is unchanged since that export".
- **NOTE-import-add** (planned) Any other file of a stored note is added after the note's text under a `---` divider.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
- **NOTE-import-same** (planned) A file whose text the note already holds changes nothing.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: importing one file twice must not add it twice.
- **NOTE-import-choice** (planned) The preview offers Replace, Add and Skip for each file that has a choice, and
  Import does what each says.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`

## Agents

- **NOTE-agents-append** (planned) An agent reads notes with the MCP tool `get_notes` and adds a line with
  `add_to_note`; no tool rewrites or clears a note, and a read-only host refuses the line.
  Open: `docs/superpowers/specs/2026-12-14-v2-notes-design.md`
  Why: the owner, 2026-12-14 (ruling 12): "Agents may add a line to a note … they never rewrite or clear one."
