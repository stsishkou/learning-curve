# Session notes

Status: approach and direction approved by the owner on 2026-12-09; the owner asked for the rest to be decided by the
recommended trajectory, with every open question listed at the end of the work. Size: a project across `plan-domain`,
`plan-service`, `plan-data`, `apps/web`, `modules/planner`, `apps/mcp`, `apps/apple` and the guide.

## Intent

The owner, 2026-12-09:

- "Study events could support additional mode of description in MD format that includes description and some area for
  insert what done, what such study event covers, probably some notes … there should be convinient way to keep some
  additional information regarding past events (modify them during the progress, usually some text, links)".
- "Plan convinient UI/UX that helps to proceed with it even from tray application (xcode app could provide some
  approach to add specific notes and keep them in appropriate format, based on the most common market approach for
  being easy import-export)".
- Why: "learner need it to return back or provide some key notes for being reviewed".
- "Markdown is a priority because it reads even when no formatting available".
- "great to have ability to see all notes for all connected session, agree, and option 1 is preferrable, no files on
  disk for now".

What that means: a note is the learner's own Markdown about one session. It is written during and after the session,
from the planner or the Mac menu bar, read again when the next part starts ("return back"), and gathered for the
module's reviews ("key notes for being reviewed"). It leaves the app as plain Markdown files that other tools import.

Background: `docs/session-loop-research.md` §4 (the science of the note after a session, Dec 5) and the market scan of
Dec 9, to be written up as `docs/session-notes-research.md` (where notes live in other products, quick capture on the
Mac, the interchange format).

## Goals

1. **One Markdown note per session.** The sittings of a split session share it: the note's key is the session's group
   key (`groupKey`: `from ?? uid`). Only sessions have notes (`isSession`, reviews included).
2. **The note is Markdown source**, CommonMark plus the GFM extensions (task lists, tables, autolinks, strikethrough),
   no raw HTML, a single newline kept as a line break (as Obsidian does by default). It reads as plain text anywhere.
3. **A template of optional sections**, each a `##` heading: **Done**, **Key notes**, **Questions**, **Next**,
   **Resources**. Headings are written in the UI language when the note is created and recognised in ru, en and es.
   An empty note shows the template's headings as hints, never stores them.
4. **Connected notes.** The card shows the notes of every session connected to this one, in start order: the parts of
   its topic with their sittings (`topicGroups`), else its sittings, else itself. A review shows the notes of the
   module it reviews.
5. **Return back.** When a session opens (the card, Focus), the **Next** section of the latest earlier connected
   session with one is shown at the top as "From last time".
6. **Write from the planner:** in the event card (rendered, with Edit), in the expanded card (editor and preview side
   by side), and in Focus while the session runs (one line appended under Done with its time). At Finish, one optional
   line: **Next** in the middle of a module, **Key notes** at its last part. Esc skips; the time is already logged.
7. **Write from the Mac menu bar:** a hotkey (⌃⌥N, off unless switched on, like ⌃⌥P) and a row action open a small panel
   aimed at the timed session, or the session chosen. One line appends under the chosen section (Done by default) with
   its time; a link on the clipboard can be added under Resources with one press. App Intents "Add to session note" and
   "Add link to session note" make both reachable from Shortcuts and Spotlight.
8. **Export and import in the market's format:** a zip with a folder per course and one
   `YYYY-MM-DD-HHmm-<title-slug>.md` per note, each with flat YAML front matter; import reads such files (or the zip),
   matches them by `uid`, shows what it will change and stores only on the person's yes.
9. **A notes overview:** a Notes dialog lists every note by course, opens a session's card, and holds Export and
   Import.
10. **Agents can read notes:** an MCP tool `get_notes` (by session, topic or course), so a chat can draft review
    questions from them later. Agents do not write notes unless the person dictates; the guide says so.

## Non-goals

- Files on disk as the store ("no files on disk for now"). The store is one JSON file; files exist only in an export.
- Notes in Google, Outlook or the `.ics` feed. Calendars never get the note body.
- A rich-text (WYSIWYG) editor. The source is what is stored and what is edited.
- Notes on events that are not sessions (personal events, time away, milestones).
- Undo of a note through the plan's history. A note is not a `PlanChange`.
- LLM-drafted questions in the app. Only the read tool for agents is in scope.
- Capturing the front browser tab's address through Apple Events. The clipboard covers it without a permission prompt.

## Anti-goals

- A note that grows `history.json`. Notes never enter `PlanEdits` or `PlanHistory` (history copies the whole edits
  per step; it is 7.7 MB today).
- A save from one screen silently overwriting a newer save from another (the planner and the Mac at once).
- Rendering the learner's text as HTML that can run script or load a `javascript:` link.
- The Mac app deciding where a line goes. The server appends (MAC-no-plan-rules).
- A note lost when its session is removed.

## Constraints

- Layers (`docs/architecture.md`): rules in `plan-domain`, a use case in `plan-service` against a new port, the file
  in `plan-data/fs` (the only writer of data files, atomically), thin adapters in `apps/web`, `apps/mcp`. Modules get
  data and callbacks as props.
- Strict TypeScript as in CLAUDE.md; UI strings in ru, en and es; Mac strings in `Localizable.xcstrings`.
- The note is the person's: the protocol of plan updates (`schema.ts`, `guide.ts`, `parseChange`) does not change.

## Approaches

1. **A notes store of its own, one JSON file (picked by the owner, "option 1").** `data/notes.json` behind a
   `NotesStore` port, like the stopwatch's `focus.json`. Export writes Markdown files; import reads them.
2. **One `.md` file per session on disk.** Readable without the app, but naming, moves, orphans and an export step
   anyway. Declined: "no files on disk for now".
3. **A `note` field on the event through `event.patch`.** Undo and agents for free, but every save copies every note
   into `history.json`. Dropped.

## The design

### Domain (`@lc/plan-domain/notes`, a new entry; depends on core)

- `SessionNote`: `{ key: string; markdown: string; created: string; updated: string; revision: number }`. `key` is
  the group key. `created` and `updated` are ISO instants. A note's Markdown is at most 64 KiB.
- `NOTE_SECTIONS`: `done`, `key`, `questions`, `next`, `resources`, each with its ru, en and es heading.
  `sectionOf(markdown, section)` reads a section's body; `appendTo(markdown, section, line)` appends a line at the end
  of that section, creating the heading (in the language of the note's existing headings, else the given one) after
  the last known section when it is missing. A line appended to Done is `- HH:MM text` (Minsk time); to Resources a URL
  becomes `- <url>`, or `- [title](url)` when a title is given.
- `connectedKeys(plan, uid)`: the group keys of the connected sessions in start order (topic parts with sittings,
  else sittings, else the session); for a review, the reviewed module's sessions (its title without `Повтор: `).
- `fromLastTime(plan, notes, uid)`: the Next section of the latest connected session before this one that has one.
- Export: `noteFile(note, plan)` gives `{ path, text }`: `<course-slug>/<YYYY-MM-DD-HHmm>-<title-slug>.md`, front
  matter then the body. Front matter keys, flat (Obsidian-typed, no nesting): `uid` (the key), `title`, `course`,
  `course_id`, `kind`, `date`, `start`, `end`, `timezone: Europe/Minsk`, `done`, `actual_minutes`, `began`,
  `unfinished`, `tags` (the course's short name and labels, slugged), `links` (the URLs found in the body, generated,
  never read back), `created`, `updated`. Absent values are left out. A note whose session is gone goes to `_removed/`
  with `removed: true`.
- Import: `parseNoteFile(text)` reads the front matter's `uid` and the body (unknown keys ignored);
  `importPlan(files, notes, plan)` answers per file: new, changed, unchanged, or unmatched (no session with that key).

### Service and store

- Port `NotesStore` in `plan-service/src/ports`: `read(): SessionNote[]`-like access and an atomic `write` with a
  revision check, with a contract suite in `./testing` and a memory adapter; the fs adapter in `plan-data/fs` keeps
  `notes.json` (untracked, beside `focus.json`) and runs the suite.
- `NotesService` (`createPlanServices` gains it): `get(actor, keys)`, `save(actor, key, markdown, revision)` — a
  stale revision answers `conflict` with the stored note, `append(actor, key, section, line)` — no revision, applied
  on the stored text, `exportZip(actor)`, `previewImport(actor, files)`, `applyImport(actor, files)`. Read needs read
  access; writes need a writable host (`accessOf`). Failures are values mapped by `respond.ts`.
- A note is never deleted with its session: the overview shows notes of removed sessions apart, and the person may
  delete one there.

### Server

- `GET /api/notes?key=…` (several), `PUT /api/notes/:key` `{ markdown, revision }`, `POST /api/notes/:key/append`
  `{ section, text, title? }`, `DELETE /api/notes/:key`, `GET /api/notes-export` (zip, built with the `jszip` the
  `.ics` zip uses), `POST /api/notes-import` (preview) and `POST /api/notes-import?apply=1`. Server functions for the
  web app where the planner already uses them.

### Planner (web)

- Markdown is rendered with `react-markdown`, `remark-gfm` and `remark-breaks` (React elements, no raw HTML, unsafe
  URLs dropped). The event's description is rendered the same way, so its links stay links and its lines stay lines.
- The editor is CodeMirror with `@codemirror/lang-markdown` (CodeMirror is already in the planner); it saves on a
  pause in typing and on close, with the revision; a conflict shows the other version and keeps both texts until the
  person picks.
- The event card of a session: under the description, **Notes** with the rendered note (or the template's hints) and
  Edit; **From last time** at the top when there is one; **Connected notes** folded, each connected session's note
  under its title and day, the current one marked. The expanded card puts the editor and the preview side by side.
- Focus: **From last time** under the title; while timed, one field that appends to Done; after Finish, the one-line
  prompt of goal 6.
- The Notes dialog (⋮ menu and the command palette): notes by course, then by session; Export; Import with its
  preview.

### Mac app

- `FocusKit/Client` gains the notes calls and their Codable types, with tests. The rules go into
  `docs/specs/desktop-app.md` as note rules with pins (`MAC-note-panel` and the rules beside it).
- A notes panel (floating, like the timer's), the hotkey switch in Settings, a row action, and the two App Intents.
  The panel shows the note as plain Markdown text and sends only appends.

### Agents

- `get_notes` in `apps/mcp` over `NotesService.get`; a line in the guide: notes are the person's words, read them for
  reviews, write one only when the person dictates it (through the API, not `edits.json`).

## Left to the builder

- Exact names, file layout and the shape of the port's methods.
- How the Focus page and the card share the notes components (a `features/session-notes` slice is the expected home).
- Debounce and size details, the slug rules, and the look of the panel and the dialog, within the app's design system.
- Which owner questions to raise at the end: every call made here that the owner did not state is one.

## Calls made while building, for the owner to review

Built 2026-12-09 on `feat/session-notes`, merged in `055162f`. Each call, with its cost if wrong:

1. Only the plan's owner reads notes; a read-only host reads but cannot write. A shared viewer sees none.
2. Saving a blank note deletes it, and a note has no history of its own (answered 2026-12-14 by ruling 10: versions
   and a bin). An overwrite or an accidental clear cannot be taken back.
3. Import replaces a note's whole text, no merge (answered 2026-12-14 by ruling 11). Lines added since the export are
   lost.
4. A conflict offers "Keep mine" or "Take that one", never a merged text.
5. Autosave after an 800 ms pause, on blur and on close.
6. The editor's section buttons insert a heading and an empty item, which is saved.
7. Headings are fixed per language (ru, en, es) and matched in any of them; other names make duplicates.
8. "Connected" is the same calendar and the same module title, reviews included; two modules of one name merge.
9. After Finish, Focus asks for Key notes when only reviews follow in the module, else for Next.
10. The event's description is rendered as Markdown too; HTML in a note shows as text; links that are not web
    addresses lose their address.
11. Export file names keep Cyrillic letters; notes of removed sessions go to `_removed/`; import takes at most
    2000 files of 128 KiB.
12. The Mac adds lines only (the server places them); links come from the clipboard, not the browser; ⌃⌥N is off
    until switched on in Settings.
13. `get_notes` only reads: an agent cannot write a note.
14. The notes protocol has no JSON Schema; shared fixtures keep TypeScript and Swift in step.
15. The notes UI is a widget, not a feature, because Steiger caps features at 20.
