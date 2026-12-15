# v2 notes: versions, a bin, a safe import and agents that add a line

Status: rulings 10, 11 and 12 of the owner, 2026-12-14 ("as recommended", `2026-12-14-v2-design.md`); the rest is
decided by the recommended trajectory, every call listed at the end. Size: `plan-domain/notes`, the `NotesStore` port
and `NotesService`, `plan-data/fs`, `apps/web`, the planner's `session-notes` widget, `apps/mcp` and the guide. The Mac
app's protocol does not change.

## Intent

The rulings, 2026-12-14:

- **10.** "A note keeps a version at most every 5 minutes, for 30 days; a cleared note goes to a bin for 30 days; both
  restore."
- **11.** "An import replaces a note only when it is unchanged since that export; otherwise the file's text is added
  under a divider by default, and the preview offers Replace and Skip."
- **12.** "Agents may add a line to a note (append only, a section, as the Mac panel); they never rewrite or clear
  one."

They answer the two open questions of `docs/specs/session-notes.md` (a note's history, an import over a changed
note) and change the rule that agents only read notes. Each
closes a cost the first build left open (`2026-12-09-session-notes-design.md`, calls 2, 3 and 13): an overwrite or an
accidental clear could not be taken back, an import lost the lines added since the export, and an agent could not keep
what a chat found.

The market, for scale: Obsidian's File recovery keeps snapshots at least 5 minutes apart for 7 days; Notion saves a
version every 10 minutes and keeps 7 to 90 days; Apple Notes keeps a deleted note 30 days in Recently Deleted; none
asks before a clear. Obsidian's importer never overwrites a note; Readwise appends to one.

## Goals

1. **Versions.** A save keeps the text it replaces as a version when the note's newest version is 5 minutes old or
   older, or it has none. A version is kept 30 days.
2. **A bin.** Clearing a note (a blank save, Delete in the Notes dialog) keeps its text as a cleared version: the note
   is in **Deleted notes** for 30 days, until it is restored or written again.
3. **Restore.** A version or a deleted note restores with one press. A restore is a save, and it always keeps the text
   it replaces as a version, so another restore undoes it.
4. **History in the card.** "История" beside "Изменить" lists the note's versions by time, previews the one picked, and
   restores it.
5. **Deleted notes in the Notes dialog,** each with its session, when it was deleted, the days left and Restore.
6. **A safe import.** A file replaces its note only when the note's `updated` is the one the file's front matter
   carries; otherwise its text goes under a divider at the end of the note. The preview says which per file and offers
   the other choices (Replace, Add, Skip). A file whose text the note already holds changes nothing, so importing one
   file twice adds it once.
7. **Agents add a line.** An MCP tool `add_to_note` adds one line under a section through `NotesService.append`, as the
   Mac panel does. No tool rewrites or clears a note; a read-only host refuses the line. The guide says so.

## Non-goals

- Versions or the bin for the Mac app. The Mac only adds lines; its protocol and fixtures stay as they are.
- "Delete for good" from the bin. The bin empties itself after 30 days, as the plan's trash does.
- Versions in an export, or an import that restores a deleted note's history. An export holds the notes as they are.
- A merged text on import beyond "under a divider", and a diff view. The preview of a version is its rendered text and
  the count of its lines the note no longer has.
- An HTTP route for versions or restore. The planner reaches them through server functions; agents never restore.

## Anti-goals

- **A file that grows like `history.json`** (7.7 MB). Versions live in `note-versions.json`, apart from `notes.json`,
  never read with the notes, and capped: 30 days, 60 versions of a note, 2 MiB of text in all; the oldest go first.
- A restore or an import that loses the text it replaces.
- An import that adds the same file twice.
- Two processes that lose each other's writes. With agents writing, the MCP server is a second writer of the notes
  file: every write takes `notes.lock`.
- An agent rewriting or clearing what the person wrote.

## Constraints

- Layers of `docs/architecture.md`: the rules (cadence, caps, purge, the bin, import choices) are pure in
  `plan-domain/notes`; the use cases in `NotesService` against the `NotesStore` port, with its contract suite; the
  files only in `plan-data/fs`; thin adapters in `apps/web` and `apps/mcp`; the planner gets data and callbacks.
- A note is still no `PlanChange`; versions never enter `PlanEdits` or `PlanHistory`.
- The wire types the Swift client decodes (`SessionNote`, `SessionNoteView`, the appends) keep their shape; the shared
  fixtures stay as they are.
- Strict TypeScript, ru/en/es strings, a story with a `play` test for each new state, light and dark, 375 px.

## Approaches

1. **Versions in `notes.json`, a list per note.** One file, one write. But every read of notes (the page, the Mac's
   session view) parses and ships the history, and the file a client reads grows with it. Declined.
2. **Versions in a file of their own, `note-versions.json`, behind the same port (picked).** The notes file keeps its
   size and shape; versions are read only when History or Deleted notes is open. The port gains `versions` and
   `changeVersions(owner, change)`, which reads, changes and writes the file as one step under the lock, so the rules
   stay pure functions the adapter only runs. The cost: a save writes two files; the version goes first, so a crash
   between them leaves an extra version, never a lost text.
3. **The plan's trash for cleared notes.** The bin would be one place, but a note is no `PlanChange` and must not reach
   `edits.json` or the history. Declined.

For the bin: a cleared note is its **cleared version**, not a second store. Deleted notes are the notes that are gone
and whose newest version is a cleared one. Writing the note again takes it out of the bin; its cleared text stays in
History.

For import (ruling 11): the decision per file is a pure function of the file, the stored note and the plan; the
preview and the apply run the same function, and the person's choice per file travels with the file.

## The design

### Domain (`@lc/plan-domain/notes`, `versions.ts`, `files.ts`)

- `NoteVersion`: `{ key, markdown, created, updated, revision, kept, cleared? }`. `updated` and `revision` are those of
  the text when it was the note; `kept` is the instant it stopped being the note; `cleared` marks the text a clear
  took away. A version is named by its `key` and `revision`; a revision is kept once at most.
- Constants: `VERSION_GAP_MS` (5 minutes), `VERSION_DAYS` (30), `VERSIONS_PER_NOTE` (60), `VERSIONS_MAX_BYTES`
  (2 MiB of text in UTF-8).
- `keepVersion(versions, replaced, now, how)`: drops versions kept 30 days ago or more; then, for `how` = `'save'`,
  keeps `replaced` only when the newest version of its key was kept 5 minutes ago or more (or there is none); for
  `'force'` and `'clear'` always (`'clear'` marks it cleared); never keeps blank text; a text already kept for the
  key is kept once, at its latest time. Then the caps, oldest first. It answers null when it keeps and drops nothing,
  and the store then writes nothing.
- `versionsOf(versions, key, now)`: the live versions of a note, newest first. `deletedNotes(versions, notes, now)`:
  per key with no stored note, its newest live version when it is cleared, with `daysLeft` (at least 1, as the trash).
- `lastRevision(versions, key)`: the revision a note written again after a clear goes on from, so a revision never goes
  back and a page holding the old note cannot take it for newer.
- `linesGone(version, current)`: the non-blank lines of a version the current text lacks, counted as a multiset.
- `parseNoteVersions(raw)` and `NOTE_VERSIONS_VERSION` for the file.
- Import: `parseNoteFile` reads `updated` too. `ImportRow` becomes
  `{ name, key, title, status, actions, action }`: `status` is `new`, `edited` (the note is as it was at that export,
  the file differs), `diverged` (the note changed since, or the file names no export time), `same` (the note already
  holds the file's text) or `unmatched`; `actions` are the choices offered (`add`, `replace`, `skip`), `action` the
  default: `add` for `new` and `diverged`, `replace` for `edited`, `skip` otherwise. `add` is not offered when the
  joined text would pass the note's limit, and then `diverged` defaults to `skip`.
- `IncomingFile` gains an optional `action`; `importRows` honours it when the row offers it. `withImported(note,
  body)` joins: the note's text, a blank line, `---`, a blank line, the file's text.

### Port and store

- `NotesStore` gains `versions(owner)` and `changeVersions(owner, change)`; the contract suite: no versions at first,
  a change sees what is stored and its result reads back, a reader's copy is their own, another owner's are apart.
- `plan-data/fs`: `note-versions.json` beside `notes.json` (`people/<owner>/` for others), `{ version, versions }`;
  `write`, `remove` and `changeVersions` hold `notes.lock` beside them (`holdLock`), because the MCP server now writes
  too. A broken file reads as no versions.

### Service

- `put` keeps the replaced text first (`changeVersions` with `keepVersion`), then writes. A blank text keeps it as
  `'clear'` and removes the note. A note written where none is stored goes on from `lastRevision`.
- `versions(actor, key)` and `deleted(actor)`: the owner's; anyone else reads none.
- `restore(actor, key, revision)`: writable host only; `not-found` for a version that is not there (or no longer); text
  equal to the note's changes nothing; otherwise a `'force'` save of the version's text over the note, keeping the
  note's `created` (or the version's when the note is gone). No revision of the note is asked: nothing it replaces is lost.
- `applyImport`: per row, `replace` is a `'force'` save of the file's text, `add` a `'save'` of the joined text (the
  file's alone for a new note), `skip` nothing. It answers the rows with the action taken.

### Web

- Server functions `getNoteVersions(key)`, `getDeletedNotes()`, `restoreNote({ key, revision })`; the planner's
  `NotesSource` gains `versions`, `deleted` and `restore`.
- `POST /api/notes-import` takes `action` per file; the preview answers the new rows.

### Planner: History in the card

"История" sits beside "Изменить" for the owner; it opens in place of the note (and closes the editor, which saves
first). The list loads when it opens.

```
Заметки                                        [История] [✎ Изменить]
┌ История заметки ───────────────────────────────────────── [×] ┐
│ Версия сохраняется не чаще раза в 5 минут и хранится 30 дней.   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ ● Сегодня, 14:32                        2 строки, которых нет сейчас │
│ │ ○ Сегодня, 13:58                                          │   │
│ │ ○ 12 дек, 18:10 · очищена               5 строк, которых нет сейчас │
│ └──────────────────────────────────────────────────────────┘   │
│ Сегодня, 14:32                                                  │
│ ## Сделано                                                      │
│ - 13:40 собрал агента локально                                  │
│ - 14:05 задеплоил в Cloud Run                                   │
│                                          [Восстановить эту версию] │
└─────────────────────────────────────────────────────────────────┘
```

- The rows are a list of radio-like buttons (`aria-pressed`), newest first; the first is picked when it opens. Each
  names the time the text was written (`updated`), "очищена" for a cleared one, and the count of its lines the note no
  longer has. Its preview is the rendered text.
- Restore: "Восстановить эту версию" stores it; the note shows it at once; the line under the button says
  «Восстановлено. Прежний текст — в истории.» and the list reloads with it.
- Empty: «Версий пока нет. Версия сохраняется не чаще раза в 5 минут и хранится 30 дней.»
- Read only: the list and the preview, no Restore. A failure: «Не удалось: {reason}» in an alert, with Retry for the
  list.
- Phone: the list and the preview stack; rows wrap; nothing scrolls sideways.

### Planner: Deleted notes in the Notes dialog

Under the notes, after «Удалённые занятия», loaded when the dialog opens:

```
Удалённые заметки · хранятся 30 дней
┌───────────────────────────────────────────────────────────────┐
│ ▸ ● Деплой агентов ADK (2/3) · 9 дек                             │
│   удалена 14 дек · ещё 30 дн.                     [Восстановить] │
│ ▸ Занятия больше нет                                             │
│   удалена 1 дек · ещё 17 дн.                      [Восстановить] │
└───────────────────────────────────────────────────────────────┘
```

- Each row folds open to the rendered text. A note whose session is gone reads «Занятия больше нет». Restore puts it
  back in its course (or under «Удалённые занятия»), and the row leaves the list.
- Empty: the section is not shown. Read only: no Restore.

### Planner: the import preview

```
Что сделает импорт
Деплой агентов ADK (2/3)   изменён только файл                [Заменить ▾]
Деплой агентов ADK (1/3)   заметка тоже менялась              [Добавить под чертой ▾]
Деплой агентов ADK (3/3)   новая заметка                      [Добавить ▾]
Тулзы ADK                  уже есть
stray.md                   нет такого занятия
[Импортировать: 3]
```

- A `select` per file that has a choice, labelled «Что сделать с «{title}»», with the row's `actions`: «Заменить»,
  «Добавить под чертой» («Добавить» for a new note), «Пропустить». The count on Import follows the choices.
- Under the list: «Заменяется только заметка, не менявшаяся с этого экспорта; прежний текст остаётся в истории.»
- Done: «Импортировано: {count}».

### Agents

- `add_to_note` in `apps/mcp`: `{ uid, section, text, title?, locale? }` over `NotesService.append`, not read only,
  not destructive. `get_notes` stays.
- The guide (`plan-domain/protocol/guide.ts`): an agent may add one line with `add_to_note` or
  `POST /api/notes/append` when the person asks for it or agrees; it never rewrites or clears a note.

### Rules (`docs/specs/session-notes.md`)

New: NOTE-version-kept, NOTE-version-forced, NOTE-version-days, NOTE-version-cap, NOTE-clear-bin, NOTE-restore,
NOTE-revision-goes-on, NOTE-history-card, NOTE-deleted-dialog, NOTE-import-replace-unchanged, NOTE-import-add,
NOTE-import-same, NOTE-import-choice, NOTE-agents-append, NOTE-one-writer-at-a-time. The rule that agents only read is
deleted; NOTE-import-preview loses "a stored file replaces the note's text"; the two questions leave Open.

## Left to the builder

- Exact names, the layout of the History panel and the dialog section within the app's design system.
- Whether the list of versions caches between openings (it does not: it loads each time it opens).

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Each with its cost if wrong.

1. **A version is the text a save replaces,** not the text it writes, so the state before a pause is always kept. Cost:
   the newest typing is not a version until the next save 5 minutes on; it is the note itself.
2. **The 5-minute gap counts from when the newest version was kept;** typing within it keeps nothing. Cost: an
   overwrite within 5 minutes of the last version loses what was written in between.
3. **A restore, an import that replaces and a clear keep the replaced text whatever the gap,** so each can be undone.
   Cost: a few versions closer than 5 minutes.
4. **Caps: 60 versions a note, 2 MiB of text in all,** oldest first, besides the 30 days. Cost: a note edited for more
   than five hours in 30 days loses its oldest versions early; a long bin may lose its oldest entry early.
5. **The bin is a cleared version,** shown under Deleted notes while the note is gone. Writing the note again takes it
   out of the bin; its text stays in History. Cost: a note cleared and retyped is not listed under Deleted notes.
6. **No "Delete for good".** Cost: a text the person wants gone stays up to 30 days in `note-versions.json`.
7. **A restore asks for no revision;** it keeps what it replaces. Cost: a restore made while another screen was typing
   wins, and that screen's next save meets a conflict.
8. **A note written again after a clear goes on from its last revision.** Cost: none seen; it fixes a page that kept
   the old note showing over the new one.
9. **"Unchanged since that export" compares the instants of `updated`.** A file without `updated`, or one whose time
   another tool rewrote, counts as changed on both sides and is added under the divider. Cost: an extra merge to tidy.
10. **The divider is a bare `---`,** no label. Cost: the person tells the joined part by its place, not by a name.
11. **"Same" includes a note that already holds the file's text,** so a second import of one file adds nothing. Cost: a
    file whose text is a part of the note is never added, which is what one wants.
12. **Add is not offered when the joined note would pass 65,536 characters;** such a changed file defaults to Skip.
13. **Agents add a line when the person asks or agrees** (the guide); `add_to_note` takes the Mac's fields and the
    heading language defaults to Russian, the plan's. Cost: a line under an English note's new heading in Russian
    when the note has no heading yet and the agent passes no `locale`.
14. **Every write of notes takes `notes.lock`,** now that the MCP server writes. Cost: a write waits for one in another
    process, at most a few milliseconds.
15. **Versions and restore have no HTTP route,** only server functions for the planner. Cost: a future client (the
    Mac) needs a route added.

Added after review, 2026-12-14:

16. **A choice left as previewed is not sent;** the server decides it again at Import. Cost: a file previewed as
    Replace is added instead when the note changed in between, which is the point.
17. **A text already kept is kept once, at its latest time.** Cost: the History no longer shows when a text was
    first replaced, only when it last was.
18. **A broken notes or versions file is copied to `<file>.corrupt`** before a write replaces it; only the latest
    broken copy is kept. Cost: an older broken copy is overwritten by a newer one.
19. **A file whose note changed during an import is marked failed and the rest go on.** Cost: the person picks that
    file again; the preview shows what it would do then.
