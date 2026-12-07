# The guide grows past the browser, and a skill that keeps it current

Date: 2026-12-06. Status: approved by the owner on 6 Dec. The owner chose the kind of visuals (diagrams everywhere,
pictures for the Mac app), that a chapter from 25 onwards is updated when its subject changes, and asked that the skill
keep guide updates in step with the code and leave room for continuous improvement. The items under "Calls made for the
owner" were shown as recommendations and accepted together.

## Why

The guide (`apps/docs`) tells how learning-curve was built, in 24 chapters. It stops at the commit it is pinned to,
`7351e1e` of 24 November; `develop` is 406 commits past it. Since then the repository gained a service layer with ports,
a container, a stopwatch held by the server and a Mac app in Swift, and none of them has a chapter. The owner wants the
guide to be an extended learning path: these parts told as chapters with something to look at, the coming move from
JSON files to a database and an API in Python told the same way as it is built, and a way not to forget the guide when
React, Swift, Python, Docker or deployment work lands.

## What is there today

- **Chapters.** `packages/docs-contract/src/catalog.ts` lists 24 chapters in six parts; `apps/docs/src/content/syllabus/`
  holds each chapter's spine as typed data; five chapters also have prose in `src/content/{en,ru,es}/<id>.mdx`.
- **Visuals.** A chapter can show Storybook stories of `apps/stand` in a frame (`StoryEmbed`, 14 chapters cite 33
  stories), the architecture map (`ArchitectureMap`, boxes and arrows per chapter), a walkthrough of a file, a terminal
  and the hosting table. There is no component for a picture or for a diagram of messages over time.
- **Truth by construction.** No code is written by hand: fences are filled from git, and `scripts/check-syllabus.ts`
  fails on a path, a line range or a commit that does not resolve. `scripts/check-stories.ts` fails on a story the stand
  does not have. A reference without `at` is read at `PINNED_COMMIT`.
- **Not in any chapter:** `packages/plan-service` (ports, use cases, `Result`, contract suites; 27–28 Nov),
  `apps/web/Dockerfile` and `compose.yaml` (28 Nov), the shared stopwatch and its protocol (`plan-domain/src/focus`,
  `FocusService`, `/api/focus`; 1 Dec), `apps/apple` (34 commits, 1–3 Dec), and features such as time off.
- **Pictures of the Mac app already have a source.** A debug build launched with `-snapshots <folder>` writes PNGs of
  its own views (`apps/apple/Mac/Debug/Snapshots.swift`), in a chosen language and in light or dark.
- **The migration is already phase 4 of an agreed design.**
  `docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md` names `plan-data/sql` ("plans in a
  database, passing the same port contract suites") and `apps/api` ("a versioned HTTP API over the same services"),
  after accounts (phase 2) and calendars through the sign-in (phase 3). Phase 1 has landed; 2 and 3 have not.
- **Two project skills** keep other knowledge current: `planner-scheduling` (a map with leaves, a check script that
  reports drift) and `rule-specs`.

## Goals

- Six new chapters in two new parts tell what was built after the pin: the service layer, its contract suites, the
  container, the shared stopwatch, the protocol in Swift, and the Mac app.
- Every new chapter has at least one visual a reader can take in before reading: a diagram for each, live stories where
  the subject is React, pictures where it is the Mac app.
- Diagrams are data, drawn by a component in the guide's theme, with every label that names code checked against the
  repository the way file references are.
- Pictures of the Mac app are made by one command from the app's own snapshot mode, and the guide knows which commit
  each was made at.
- A skill, `guide-coverage`, says for any change whether the guide needs an update and what to update, and a script
  reports what the guide has not caught up with.
- The migration's chapters are outlined now and kept in the skill's list of untold stories, to be written with the code.

## Non-goals

- Designing the migration. Which database, what FastAPI owns and how phase 4 moves ahead of phases 2 and 3 belong to a
  design of their own. This document only reserves the chapters.
- Rewriting the 24 existing chapters or moving `PINNED_COMMIT`. They describe the tree at their commit and stay true
  of it.
- Chapters for every feature added since the pin (time off, whole-course editing, the trash). They go on
  the skill's list of untold stories, ranked, and are not written here.
- Russian and Spanish translations of the syllabus data. No chapter has them today; `coverage` reports it.
- A hook that blocks a commit or a session until the guide is updated.

## Anti-goals

- A picture or a diagram that can go stale silently. If the thing it shows changes, a script must be able to say so.
- A chapter that describes code which does not exist yet, or cites a commit by hand without the checker reading it.
- A skill that demands a guide edit on every commit. Most commits change nothing a chapter says; the skill must say
  "nothing to do" quickly and be right.
- A second place that restates rules. The skill points at chapters, specs and `docs/architecture.md`; it copies none.

## Constraints

- `apps/docs` imports only `@lc/docs-contract` and `@lc/ui` (Oxlint). A chapter shows other code by reading git.
- Adding a chapter is a minor version of the docs contract (`DOCS_CONTRACT`, `CHANGELOG.md`). Hosts read the catalogue.
- The guide is also a Module Federation remote inside a shadow root, served from wherever its manifest was loaded.
  Anything a chapter loads (a picture) must resolve from there, not from the site's root.
- Interface strings exist in ru, en and es (`apps/docs/messages`); a chapter's title needs all three (`titles.ts`).
- The Mac app builds only on a Mac with Xcode 27; CI runs on Linux. Pictures are therefore made locally and committed.
- Code comments, commits and docs follow the repository's rules (`CLAUDE.md`); skills follow the shape of the two
  existing ones.

## Approaches

**Where the new chapters go.**

1. *Append parts 7 and 8, chapters 25–30, and later part 9.* Chapter numbers, the map's `since` values and every link
   stay as they are. The story stays in the order things were built. **Chosen.**
2. *Insert into the existing parts* (the service layer into part 3, the container into part 5). Reads well by topic, but
   renumbers chapters 14–24, the map and the titles, and breaks the build order the guide follows.
3. *A second guide for the non-React parts.* Keeps the React guide tight, but doubles the shell, the contract and the
   remote, and splits a story that is one repository's.

**Which tree a new chapter cites.**

1. *An `at` on every reference.* Needs no new machinery. But a reference that forgets `at` to a file which exists at
   the old pin (`docs/architecture.md`, `package.json`) passes the check and quotes the old text: a silent error.
2. *Move `PINNED_COMMIT` forward.* One pin, but every line range of 24 chapters must be checked again by hand.
3. *A pin per chapter:* an optional `pin` on the catalogue entry, used wherever `PINNED_COMMIT` is the default today.
   A chapter is written against one tree and says which. **Chosen.**

**What a visual is outside React** (the owner's choice).

1. Diagrams drawn from data only. 2. Pictures only. 3. *Diagrams everywhere and pictures for the Mac app's surfaces.*
   **The owner chose 3.**

**How the guide is kept current.**

1. *A skill alone,* triggered by its description. Costs nothing, but nothing shows what was missed.
2. *A skill with a coverage map and a report script,* named in `CLAUDE.md`. The script lists what no chapter covers and
   which visuals are older than their subject; it fails only on what is broken. This is how `planner-scheduling` works.
   **Chosen.**
3. *The same, as a gate in `pnpm run check` or a hook.* Nothing is forgotten, but most commits need no guide change, so
   the gate would be noise or would be switched off.

**What happens to a chapter when its subject changes.**

1. *Frozen.* A chapter never changes; what happened later waits for a later chapter. True to "how it was built", but
   a reader of the Mac chapter sees an app that no longer looks like that, and "update the story" means only "add to a
   list".
2. *Re-pinned.* When a change meets the skill's test, that chapter's pin moves to the new tree, the checker says which
   line ranges and labels broke, they are fixed, and its pictures are made again at the new pin. The pin per chapter
   is what makes this one chapter's work. **Chosen for chapters 25 onwards.**
3. *Frozen, with a "since then" list* of later commits under each chapter. Cheap and honest, but the pictures and the
   code still show the old state.

Chapters 1–24 stay on `PINNED_COMMIT` under every option; one of them is re-pinned only when someone chooses to.

## The chapters

Two parts are added to `PARTS`; each chapter gets a catalogue entry with its `pin`, a syllabus, English prose and its
visuals. Titles are working titles.

**Part 7, `seams`: "Seams: a service layer and a container"**

| # | id | Subject | Commits it tells | Visuals |
|---|---|---|---|---|
| 25 | `service-layer` | Ports, use cases, the actor, failures as values; the web routes and the MCP server become thin | `d36a31e`, `18eea25`, `9ea411c`, `4e78c55` | map gains `plan-service` and `plan-content`; sequence: one edit from a route through a use case to a port |
| 26 | `contract-suites` | In-memory adapters, one contract suite per port, the conflict a save must handle, one calendar round across processes | `3c5c673`, `5c35247`, `b56da6e`, `e83923d` | sequence: two writers and a conflict; topology: one suite, two adapters |
| 27 | `container` | The planner in a container: the image, the volume, the seed, the proxy, the smoke test | `31397e8`, `12fc6ad`, `db94db3` | topology: proxy, planner, volume; terminal |

**Part 8, `clients`: "A second client"**

| # | id | Subject | Commits it tells | Visuals |
|---|---|---|---|---|
| 28 | `shared-stopwatch` | The stopwatch moves from `localStorage` to the server: state, commands, a snapshot, events | `b64dda3`, `116499e`, `8a30eb8` | sequence: a press in one screen reaches another; stories of `Planner/Page/FocusPage` |
| 29 | `protocol-in-swift` | The same protocol decoded in Swift: `FocusKit`, shared fixtures, a project Nx runs and pnpm does not see | `a89f0a8`, `2018ac5`, `d4e2d19` | topology: one protocol, two clients; map gains `apps/apple` |
| 30 | `mac-app` | The menu-bar app: the menu's two views, the floating timer and its faces, Settings, the hot key, notifications, three languages | `271e0f7`, `6256706`, `ea786e9`, `0657b92`, `2899e0c`, `31a42c3`, `0b73bf6` | pictures of the menu (Plan, Today, day done), the timer's faces, Settings; sequence: launch, snapshot, event stream |

**Part 9, `database`: "From files to a database" (outlined, not in the catalogue yet)**

| # | Working id | Subject |
|---|---|---|
| 31 | `sql-store` | Plans in a database behind the same ports, proven by the same contract suites; history as rows; import and export |
| 32 | `python-api` | An API in Python (FastAPI) beside the planner, and what it may and may not own |
| 33 | `running-together` | Database, API and planner in one compose file; environment and deploy |

Part 9's chapters enter the catalogue one at a time, each in the change that lands its code. Until then they live in
the skill's list of untold stories. Their numbers and ids are fixed when written, not now.

## Guide machinery

- **A pin per chapter.** `ChapterEntry` gains `pin?: string`. Everything that falls back to `PINNED_COMMIT` falls back
  to the chapter's pin first: `check-syllabus.ts`, the fence filler in `mdx.config.ts` (the chapter is the MDX file's
  name), the source links of the chapter page. The six new chapters share one pin, the commit they are written against.
- **Diagrams.** One component, `Diagram`, usable from MDX and from the chapter page, drawing data from
  `src/content/diagrams/<name>.ts`. Two kinds:
  - `sequence`: actors across the top, messages down the page, each with a label and an optional note.
  - `topology`: boxes in named lanes with arrows, for what runs where.
  A label that names a path, a route or a symbol is marked as code and is not translated; a caption is prose and comes
  from the MDX. Each such label names the file it comes from, and `check-syllabus.ts` fails unless that file exists
  and contains the label's text, at the pin of each chapter that uses the diagram. A renamed route or symbol therefore
  breaks the check when the chapter is re-pinned. It follows the theme, has a text equivalent for a screen reader as the map
  does, and works inside the remote's shadow root.
- **The architecture map** gains `plan-service`, `plan-content` and `apps/apple`. Its entry and package rows are full
  at five boxes, so its layout must grow; how is left to the builder.
- **Pictures.** One component, `Shot`, shows a named picture in the light or the dark to match the guide's theme, with
  alternative text from the MDX. Pictures live with the content, are imported through the bundler so the remote
  resolves them, and are in English only, as code excerpts are.
- **Making the pictures.** An Nx target on `@lc/apple` builds the debug app and runs its snapshot mode twice (light,
  dark) against a planner serving a fixed plan, then copies the named pictures into the guide and writes a manifest:
  for each picture, the Swift files it shows and the commit it was made at. A chapter's pictures are made at that
  chapter's pin, so the picture and the quoted code show the same app.
- **A chapter may declare pictures** the way it declares stories, so the catalogue knows what a chapter shows.

## The skill: `guide-coverage`

Lives in `.claude/skills/guide-coverage/`, in the shape of `planner-scheduling`.

- **`SKILL.md`**: when to use it, the test for "does this change need the guide", the steps, and the map.
- **The test.** A change needs the guide when one of these is true; otherwise the answer is "nothing to do":
  1. it adds a deployable, a language, a store, a port, a protocol or a way to run or ship the app;
  2. it removes, renames or reshapes something a chapter from 25 onwards quotes, a story any chapter embeds, or a
     surface a picture shows;
  3. it reverses a decision a chapter records;
  4. it changes how a reader runs a chapter's checkpoint (a command, an environment variable, a port).
- **What the update is.** For 1: a new chapter, or a line in `untold.md` until it is written. For 2–4 in chapters 25
  onwards: re-pin the chapter, fix what the checker reports, make its pictures again. For 2–4 in chapters 1–24: fix
  only what is broken (a story id), and put the rest in `untold.md`.
- **The map** (`coverage.md`): each area of the repository, the chapters that tell it, and what kind of visual it has.
  One row per stack the owner named: React and stories, Swift, Python, environment and Docker, deployment.
- **Untold** (`untold.md`): stories not written yet, ranked, each with its commits and the visual it would need. It
  starts with part 9 and the features left out above.
- **Lessons** (`lessons.md`): what cost a retry while writing a chapter or making a picture.
- **`scripts/check-guide.mjs`** reports, and fails only on the first four:
  - a path or a chapter the map names that does not exist;
  - a chapter in the catalogue with no row in the map, or missing from a row whose paths hold a feature it builds;
  - a row with no chapter and no story in `untold.md`;
  - a pinned commit the clone does not have;
  - top-level projects (`apps/*`, `modules/*`, `packages/*`) no row covers;
  - pictures made at a commit other than their chapter's pin;
  - for each chapter from 25 onwards, the commits since its pin that touch the files it quotes or its pictures show;
  - commits since the newest chapter pin, grouped by map row, as a count to read before answering the test.
- **`CLAUDE.md`** gets one line naming the skill and when to run it.
- **In the same change as the work.** The skill is opened before the work starts in an area the map covers, not after:
  it names the chapters the change may touch. The guide update, or the new line in `untold.md`, goes in the same
  commit or the same branch as the code, and the work is not called done until the report script has been read.
- **Room to improve, kept by the skill itself.** As `planner-scheduling` does:
  - every time the skill is read for work, one defect seen in it or in a chapter is fixed in the same change (a stale
    line, a vague row, a missing visual);
  - anything that cost a retry goes under Lessons;
  - a new stack, store or deployable gets a new row in the map before its first chapter, so the map can grow a row at a
    time (Python and the database start as rows with no chapter);
  - a new kind of visual is added as a new kind of `Diagram` or a new component, and the map's column of visual kinds
    names it;
  - the test and the report are expected to change: when the report was wrong or noisy, the script is fixed in that
    change, and the reason is one line under Lessons.

## Order of work

Each stage gets its own plan and can ship alone.

1. **The skill**, its map, the untold list and the report script, against the guide as it is. From here on, what the
   later stages add is tracked.
2. **Guide machinery:** the pin per chapter, `Diagram`, `Shot`, the picture target, the map's layout, the contract's
   minor version.
3. **Part 7:** chapters 25–27, in English.
4. **Part 8:** chapters 28–30, in English.
5. **Russian and Spanish prose** of the six chapters. Until then the page shows the English prose with its notice.
6. **Later, with its own design:** the migration, and part 9 chapter by chapter with the code.

## Calls made for the owner

- Six chapters, split as above. The Mac app gets two: one for the protocol in a second language, one for the app.
- The container gets a chapter in part 7 because it landed with the seams; chapter 22 keeps the hosting comparison.
- A pin per chapter rather than an `at` on every reference.
- Pictures in English only, light and dark; Russian and Spanish pages show the English picture.
- Prose for the new chapters in English first; Russian and Spanish as a stage of their own after part 8.
- A diagram label that names code must be found in the file it names, not only the file exist.
- The skill reports and does not block; no hook.
- Part 9 is not shown in the guide until its first chapter is written: no "coming soon" pages.
- The work is done on a branch of its own, in a worktree, since `develop` carries the owner's live plan data.

## Left to the builder

- The layout of the grown architecture map, and how `Diagram` lays out lanes and messages.
- The file format of a diagram and of the picture manifest.
- How the picture target gives the app a fixed plan and a fixed "today", and which pictures chapter 30 needs.
- The exact pin of the six chapters: the newest commit that holds everything they cite when stage 3 starts.
- The colours and Russian and Spanish titles of the two parts.
- Which commits each chapter's steps quote beyond the ones listed.

## Risks

- **A fixed "today" for pictures.** The app reads the day from the server's snapshot; a plan fixture alone does not fix
  the date. If the snapshot mode cannot be given a clock, the pictures differ run to run and the manifest's staleness
  check is the only guard. Settle it with a spike at the start of stage 2.
- **Translating six chapters is as much writing again, twice.** It is stage 5 so that it never holds a chapter back.
- **The migration may not match the outline.** Part 9 is three working titles, not a commitment; the 27 Nov design put
  `apps/api` over the TypeScript services, and an API in Python cannot run those, so its role is decided there.
