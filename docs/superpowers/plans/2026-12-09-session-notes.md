# Session notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One Markdown note per study session, kept in a store of its own, written from the planner, Focus and the
Mac menu bar, read back where the next part starts and where a module is reviewed, exported and imported as Markdown
files with front matter.

**Architecture:** Rules in a new domain entry `@lc/plan-domain/notes`; a `NotesStore` port and `NotesService` in
`plan-service`; `notes.json` written by `plan-data/fs`; thin routes and server functions in `apps/web`; a
`features/session-notes` slice in the planner module composed by the pages through slots; a read tool in `apps/mcp`;
a notes client, panel and App Intents in `apps/apple`.

**Tech Stack:** TypeScript 7 (strict), React 19, TanStack Start, Vitest, CodeMirror 6, react-markdown 10, Swift 6 /
SwiftUI / AppIntents.

**Spec:** `docs/superpowers/specs/2026-12-09-session-notes-design.md`; background `docs/session-notes-research.md`.

## Global Constraints

- A note's key is the session's group key, `groupKey(e)` = `e.from ?? e.uid`. Only `isSession` events have notes.
- Markdown is CommonMark plus GFM task lists, tables, autolinks and strikethrough; no raw HTML; a single newline is a
  line break (`remark-breaks`).
- Sections, each a `##` heading, in this order: `done`, `key`, `questions`, `next`, `resources`. Headings: ru
  `Сделано`, `Главное`, `Вопросы`, `Дальше`, `Ресурсы`; en `Done`, `Key notes`, `Questions`, `Next`, `Resources`; es
  `Hecho`, `Ideas clave`, `Preguntas`, `Siguiente`, `Recursos`. Recognised in any of the three, case-insensitive.
- A note is at most 65,536 characters (`NOTE_MAX_LENGTH`).
- Notes never enter `PlanEdits`, `PlanHistory`, the `.ics` feed or a synced calendar.
- Export path: `<course-slug>/<YYYY-MM-DD-HHmm>-<title-slug>.md`; a note whose session is gone: `_removed/<key-slug>.md`.
- Front matter keys, flat, in this order, absent ones left out: `uid`, `title`, `course`, `course_id`, `kind`, `date`,
  `start`, `end`, `timezone`, `done`, `actual_minutes`, `began`, `unfinished`, `tags`, `links`, `created`, `updated`,
  `removed`.
- UI strings in ru, en, es (`packages/i18n/messages/*.json`); Mac strings in `Localizable.xcstrings` in ru, en, es.
- No `as`, `!`, `any`; `exactOptionalPropertyTypes`; modules take data and callbacks as props.
- Dependencies through the pnpm catalog: `react-markdown` 10.1.0, `remark-gfm` 4.0.1, `remark-breaks` 4.0.0,
  `@codemirror/lang-markdown` 6.5.2.

## Review Focus

- A note saved from the Mac while the planner's editor holds an older revision: the editor must not overwrite it
  silently; it shows the newer one and keeps the typed text (service test: stale revision → conflict with the stored
  note; UI: conflict state in the editor hook test).
- A heading typed in another language or case (`## next`, `## Дальше`) still receives appends (domain test).
- A session split after its note was written: both sittings show the one note (domain test: `noteKeyOf` of a sitting
  with `from`).
- A note of a removed session is still listed and exported under `_removed/` (domain export test).
- Markdown with `<script>` or a `javascript:` link renders inert (Markdown component test).

---

### Task 1: Domain entry `@lc/plan-domain/notes`

**Files:**
- Create: `packages/plan-domain/src/notes/{index,note,sections,connected,export,import}.ts` and a test per file.
- Modify: `packages/plan-domain/package.json` (exports `./notes`), `docs/architecture.md` (the entry and its arrow:
  core ← notes).

**Interfaces (Produces):**
- `type NoteSection = 'done' | 'key' | 'questions' | 'next' | 'resources'`; `NOTE_SECTIONS: readonly NoteSection[]`.
- `type NoteLocale = 'ru' | 'en' | 'es'`; `noteHeading(section, locale): string`.
- `interface SessionNote { key: string; markdown: string; created: string; updated: string; revision: number }`.
- `NOTE_MAX_LENGTH = 65_536`; `parseNotes(raw: unknown): SessionNote[]` (drops unreadable entries).
- `noteKeyOf(e: PlanEvent): string` (= `groupKey`).
- `sectionOf(markdown, section): string` — the section's body, trimmed; `''` when absent.
- `appendTo(markdown, section, line, locale): string` — line appended at the end of the section; a missing heading is
  made in the language of the note's first known heading, else `locale`, and placed before the next section in
  `NOTE_SECTIONS` order that exists, else at the end.
- `noteLine(section, text, at: number, title?: string): string` — Done: `- HH:MM text` (Minsk); Resources: a URL as
  `- [title](url)` or `- <url>`; else `- text`. Continuation lines indented two spaces.
- `connectedKeys(plan, uid): string[]` — group keys in order of first start, of the sessions of the same module: same
  calendar and `moduleOf(e)` equal, where `moduleOf` is `topicOf` with a review's `Повтор: ` taken off (keeping a
  leading `Course — `). Empty for a non-session.
- `fromLastTime(plan, notes, uid): { key: string; title: string; start: string; text: string } | null` — the `next`
  section of the latest connected session that starts before this one's group and has one.
- `noteFiles(plan, notes): { path: string; text: string }[]` — export, unique paths (`-2`, `-3` on a clash).
- `parseNoteFile(text): { uid: string | null; title: string | null; body: string }`.
- `importRows(files: { name: string; text: string }[], plan, notes): ImportRow[]`, `ImportRow = { name: string; key:
  string | null; title: string; status: 'new' | 'changed' | 'same' | 'unmatched' }`.

- [ ] Tests first (`notes/*.test.ts`), using `session()`-style events and `fixturePlan` where it fits. Pin: appending
  to Done gives `## Done\n\n- 18:42 ran it` in an empty note (en); a second append lands under the first line, not
  after a following `## Next`; `## next` and `## Дальше` both receive a `next` append; a missing Next is inserted
  before an existing Resources; `sectionOf` stops at the next `#`/`##` heading and keeps `###` lines; `noteKeyOf` of a
  sitting is its root's uid; `connectedKeys` of part 2 lists part 1, both sittings of part 2 as one key, part 3 and
  the module's reviews; a lone session lists itself; `fromLastTime` skips an earlier note with an empty Next;
  `noteFiles` writes the front matter keys in order, quotes strings with JSON, leaves dates bare, puts a removed
  session's note in `_removed/`; `parseNoteFile` reads `uid` quoted or bare, CRLF included, and a file without front
  matter as `uid: null`; `importRows` marks new, changed, same, unmatched.
- [ ] Run `pnpm exec nx run @lc/plan-domain:test` → the new tests fail; implement; they pass.
- [ ] Commit `feat(plan-domain): session notes, their sections and the Markdown files they export`.

### Task 2: Store, service and server

**Files:**
- Create: `packages/plan-service/src/ports/notes.ts`, `packages/plan-service/src/services/notes.ts` + test,
  `packages/plan-service/src/testing/contracts/notes.ts`, `packages/plan-data/src/fs/notes.ts`,
  `apps/web/src/server/notes.ts`, `apps/web/src/routes/api/notes.ts`, `notes_.session.ts`, `notes_.append.ts`,
  `notes-export.ts`, `notes-import.ts`.
- Modify: ports index (`PlanPorts.notes`), `services/create.ts` (`PlanServices.notes`), `testing/memory.ts` and
  `testing/index.ts`, `plan-data/src/fs/index.ts` and `local/index.ts`, `fs.test.ts`, `.gitignore`
  (`packages/plan-data/data/notes.json`), `apps/mcp` composition if it builds ports by hand.

**Interfaces:**
- `NotesStore { read(owner): Promise<SessionNote[]>; write(owner, note, expected): Promise<Result<void,'conflict'>>;
  remove(owner, key, expected): Promise<Result<void,'conflict'>> }` — `expected` is the stored revision, 0 for none.
- `NotesService`:
  - `list(actor): Result<NotesView, PlanFailure>`, `NotesView = { notes: SessionNote[]; canWrite: boolean }` — the
    plan's owner only (a person whose id is the plan's owner); anyone else gets `{ notes: [], canWrite: false }`.
  - `session(actor, uid): Result<{ key; title; note: SessionNote | null }, PlanFailure>` — `not-found` for no session.
  - `save(actor, key, markdown, revision): Result<SessionNote | null, PlanFailure>` — `forbidden` unless `owner`
    access; `invalid` over `NOTE_MAX_LENGTH` or for a key that is neither a session's nor a stored note's; `conflict`
    on a stale revision; blank markdown removes the note and answers null.
  - `append(actor, uid, section, text, options: { title?: string; locale?: NoteLocale }): Result<SessionNote,…>` —
    the line from `noteLine` at `clock.now()`; retried once on a conflict.
  - `exportFiles(actor)`, `previewImport(actor, files)`, `applyImport(actor, files)` → `ImportRow[]` (apply replaces
    the body of new and changed rows).
- Routes: `GET /api/notes` → `NotesView`; `PUT /api/notes` `{ key, markdown, revision }` → `{ ok, note }` or 409
  `{ ok: false, note }`; `GET /api/notes/session?uid=` → `{ key, title, note }`; `POST /api/notes/append`
  `{ uid, section, text, title?, locale? }` → `{ ok, note }`; `GET /api/notes-export` → zip (`jszip`);
  `POST /api/notes-import` `{ files, apply? }` → `{ rows }`.
- Server functions `getNotes`, `saveNote`, `appendNote`, `previewNotesImport`, `applyNotesImport`.

- [ ] Contract suite `describeNotesStore` (empty at first; written note reads back; stale write stores nothing;
  remove; another owner sees none; a read is the reader's own), run by the memory and fs adapters; fs: a broken
  `notes.json` reads as none.
- [ ] Service tests over `createMemoryPorts`: owner reads and writes; a reader of a public plan sees none and is
  `forbidden` to write; stale revision → conflict; blank → removed; append to a sitting writes the root's note with
  the time from the clock; append creates the note; over-long → invalid; import preview and apply.
- [ ] Implement; `pnpm run check` and `pnpm run test` pass; commit
  `feat(plan-service): keep session notes in a store of their own` and `feat(web): serve session notes`.

### Task 3: Planner — Markdown, the notes panel in the event card

**Files:**
- Create: `modules/planner/src/shared/ui/Markdown.tsx` (+ test), `modules/planner/src/features/session-notes/`
  (`model/use-notes.ts`, `model/types.ts`, `ui/NoteEditor.tsx`, `ui/SessionNotes.tsx`, `ui/NoteText.tsx`, stories,
  `index.ts`).
- Modify: `features/edit-event/ui/EventDialog.tsx` (description through `Markdown`; a `notes?: ReactNode` slot under
  it; in the expanded card the slot gets the width), `pages/planner/ui/PlannerPage.tsx` (`abilities.notes`, composes
  `SessionNotes` into the slot), `apps/web/src/routes/index.tsx` (loader and ability), catalog and
  `modules/planner/package.json`, `packages/i18n/messages/*.json`.

**Interfaces:**
- `NotesSource` (module API): `{ notes: readonly SessionNote[]; canWrite: boolean; save(key, markdown, revision):
  Promise<NoteSaved>; append(uid, section, text): Promise<SessionNote>; exportUrl?: string; previewImport(files):
  Promise<ImportRow[]>; applyImport(files): Promise<ImportRow[]> }`, `NoteSaved = { ok: true; note: SessionNote |
  null } | { ok: false; note: SessionNote | null }`.
- `useNotes(source)` → `{ byKey: ReadonlyMap<string, SessionNote>; save; append; … }`, merging a newer revision from
  props over its own.
- `SessionNotes({ plan, event, notes, expanded })`: From last time, the note (rendered, Edit), Connected notes
  (folded). `NoteEditor`: CodeMirror markdown, saves 800 ms after typing stops and on unmount, conflict shown with
  "Keep mine" / "Take theirs".

- [ ] `Markdown` test: `**b**` renders `<strong>`; `<script>` renders as text; a `javascript:` link has no href; a
  single newline is a `<br>`.
- [ ] Stories: a card with a note, with From last time, with connected notes, editing, a conflict.
- [ ] `pnpm run check`, `pnpm run test`, `pnpm run build`; a look in a browser on port 3231; commit
  `feat(planner): Markdown notes in the event card, with the notes of connected sessions`.

### Task 4: Focus

**Files:** `modules/planner/src/pages/focus/ui/FocusPage.tsx`, `apps/web/src/routes/focus.tsx`, the notes slice.

- [ ] From last time under the title; while the session is timed, one field appending to Done; after Finish, one
  field: Next mid-module, Key notes at the module's last part (the last connected key), Enter saves, Esc skips.
- [ ] Story for the prompt after Finish; checks; commit `feat(planner): notes in Focus: from last time, a line while
  timed, one after Finish`.

### Task 5: The Notes dialog

**Files:** `features/session-notes/ui/NotesDialog.tsx` (+ story), `PlannerPage.tsx` (⋮ menu, command palette).

- [ ] Notes by course then session (title, day, first lines), notes of removed sessions apart with Delete; a row
  opens the session's card; Export (download of `exportUrl`); Import: pick `.md` files or a `.zip` (read with
  `jszip` in the browser), preview rows, Apply.
- [ ] Checks; commit `feat(planner): a Notes dialog with export and import`.

### Task 6: MCP

**Files:** `apps/mcp/src/tools.ts`, `apps/mcp/src/server.ts` (+ test), `packages/plan-domain/src/protocol/guide.ts`.

- [ ] `get_notes({ uid?, course? })` answers the notes of a session's module, of a course, or all, each with its
  title and day; a guide line: notes are the person's own words; read them for reviews; never write one unless the
  person dictates it. Server test lists the tool and reads a note. Commit `feat(mcp): read session notes`.

### Task 7: Mac app

**Files:** `FocusKit/Sources/FocusKit/Protocol/SessionNote.swift`, `Client/NotesClient.swift` (+ tests),
`Mac/Notes/{NotePanelController,NotePanel,NoteModel}.swift`, `Mac/Shortcuts/` (a second hot key), `Mac/Intents/`
(two App Intents), Settings, the row menu, `Localizable.xcstrings`, `docs/specs/desktop-app.md`.

- [ ] `NotesClient.note(for uid)` → `GET api/notes/session?uid=`; `append(uid, section, text)` →
  `POST api/notes/append`; decode tests against a JSON sample shared with the TypeScript tests.
- [ ] Panel: the note's text (plain), a section picker (Done default), one field, Enter appends; "Add link from
  clipboard" appends the clipboard's URL to Resources; aims at the timed session, else the row it was opened from.
- [ ] ⌃⌥N, off by default, switch in Settings; App Intents `AddToSessionNote(text, section)` and
  `AddLinkToSessionNote(url)`, aimed at the timed session, else today's next open one.
- [ ] Rules `MAC-note-opens`, `MAC-note-hot-key`, `MAC-note-shortcuts`, `MAC-note-server-appends` with pins;
  `swift-test` and `xcode-build`; commit `feat(apple): add to a session's note from the menu bar`.

### Task 8: Spec and guide

- [ ] `docs/specs/session-notes.md` (NOTE-* rules with pins, rule-specs skill), the guide (guide-coverage skill),
  `check-guide.mjs` and `check-specs.mjs` pass; commit `docs: rules and the guide for session notes`.
