# Guide Visuals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the guide what chapters 25 onwards need: a commit per chapter, diagrams drawn from checked data, and
pictures of the Mac app made by one command.

**Architecture:** The catalogue entry of a chapter gains an optional `pin` and `pictures`; everything that defaulted to
`PINNED_COMMIT` asks `chapterPin(id)`. A diagram is typed data in `apps/docs/src/content/diagrams/`, drawn as SVG by one
component and checked by `check-syllabus.ts` (a label that names code must occur in the file it cites, at the chapter's
pin). A picture is a pair of PNGs (light, dark) in `apps/docs/src/content/shots/` with a manifest; an Nx target on
`@lc/apple` makes them from the app's `-snapshots` mode against a stub server that serves a protocol fixture.

**Tech Stack:** TypeScript 7, React 19, MDX, Tailwind 4, `tsx --test` (node:test), Node 26, Swift 6 (launch arguments
only), Nx `run-commands`.

**Spec:** `docs/superpowers/specs/2026-12-06-guide-extension-design.md`, "Guide machinery" (stage 2 of "Order of work").

## Global Constraints

- Branch `feat/guide-visuals`, in the worktree. Stage by path; never `packages/plan-data/data`.
- `apps/docs` imports only `@lc/docs-contract` and `@lc/ui`. No new dependency anywhere.
- No `any`, no `as`, no `!`; `exactOptionalPropertyTypes`: an optional prop is `name?: T | undefined`.
- Interface strings in `apps/docs/messages/{ru,en,es}.json`, all three; run `pnpm --filter @lc/docs check:i18n`.
- The contract changes by a minor version: `DOCS_CONTRACT` and `packages/docs-contract/package.json` become `1.1.0`,
  with a `CHANGELOG.md` entry.
- Diagram data is English, as the syllabus data is; a caption comes from MDX. A label that names code is never
  translated (`translate="no"`).
- Everything must render inside the remote's shadow root and resolve from where the manifest was loaded.
- The 24 existing chapters must build byte-for-byte as before where their content is concerned: none gets a `pin`.
- Follow the `guide-coverage` skill: its map, untold list and report are updated in this branch.
- Before finishing: `pnpm run check`, `pnpm --filter @lc/docs test`, `pnpm --filter @lc/docs build`,
  `pnpm exec nx run @lc/docs-contract:test`, `pnpm run docs:test`.

## Rulings carried from the spike (6 Dec)

- Pictures are reproducible when the app talks to a stub that serves `packages/plan-domain/src/focus/fixtures/*.json`:
  43 of 44 files were byte-identical across two runs. "Today" comes from the snapshot's `now`, so no clock is needed.
- The app reads the person's saved settings. The target passes every setting a picture shows as a launch argument
  (`-address`, `-face`, `-grouping`, `-mode`, `-tint`, `-counting`, `-ahead`, `-showsTime`, `-dark`,
  `-AppleLanguages`), so a picture does not depend on whose Mac made it.
- `settings.png` differs between runs (live connection figures, a clock-difference warning). It is not used by the
  guide until the snapshot mode can pose that section; that is an untold item, not part of this plan.
- The architecture map's new nodes and its layout move to the chapters that add them (25 and 29): the map has no
  visible change until a chapter with those numbers exists.

## Review Focus

1. A chapter without a `pin` (all 24 today): every link, fence and check resolves exactly as before.
2. A diagram label that names code whose text is not in the cited file at the pin: the check fails and names the
   diagram, the label and the file.
3. A chapter that names a diagram or a picture that does not exist: the check fails; the page never renders a hole.
4. A picture inside the remote in a host on another origin and path: its URL resolves from the remote, not the host.
5. The guide's own theme switch (light, dark, system) picks the matching picture, on the site and in a host.

## File Structure

```
packages/docs-contract/src/catalog.ts        pin, pictures, chapterPin()
packages/docs-contract/src/index.ts          DOCS_CONTRACT 1.1.0
apps/docs/src/app/pin.tsx                    the pin of the chapter being rendered, as context
apps/docs/src/content/diagrams/types.ts      Diagram, Label
apps/docs/src/content/diagrams/index.ts      DIAGRAMS, the registry
apps/docs/src/content/diagrams/labels.ts     codeLabels(diagram): pure, shared by the check
apps/docs/src/components/Diagram.tsx         one component, two kinds
apps/docs/src/components/diagram-layout.ts   pure geometry
apps/docs/src/content/shots/                 <name>-light.png, <name>-dark.png, manifest.json
apps/docs/src/content/shots.ts               SHOTS: name → { light, dark } URLs; the manifest's type
apps/docs/src/components/Shot.tsx            a picture in the guide's scheme
apps/docs/src/app/scheme.ts                  useScheme(): 'light' | 'dark'
apps/docs/scripts/check-syllabus.ts          pins, diagrams, pictures
apps/docs/scripts/*.test.ts                  tsx --test
apps/apple/scripts/focus-stub.mjs            serves one fixture as GET /api/focus and as the event stream
apps/apple/scripts/shots.mjs                 runs the app, copies the named pictures, writes the manifest
apps/apple/project.json                      target `shots`
```

---

### Task 1: A pin per chapter in the contract

**Files:** Modify `packages/docs-contract/src/catalog.ts`, `src/index.ts`, `src/index.test.ts`, `package.json`,
`CHANGELOG.md`.

**Interfaces — Produces:**
- `ChapterEntry.pin?: string | undefined` (a full or short sha), `ChapterEntry.pictures?: readonly string[] | undefined`.
- `chapterPin(id: ChapterId): string`: the entry's `pin`, else `PINNED_COMMIT`.
- `chapterPictures(id: ChapterId): readonly string[]`: the entry's `pictures`, else `[]`.
- `sourceUrl` is unchanged.

- [ ] **Step 1:** Add to `index.test.ts`: `chapterPin('scaffold')` equals `PINNED_COMMIT`; `chapterPictures('scaffold')`
  equals `[]`; every chapter's `pin`, when present, matches `/^[0-9a-f]{7,40}$/`. Run
  `pnpm exec nx run @lc/docs-contract:test`; expected: FAIL, `chapterPin` is not exported.
- [ ] **Step 2:** Implement. Read the entries through `const entries: readonly ChapterEntry[] = CHAPTERS`, since no
  literal entry has the optional fields yet.
- [ ] **Step 3:** `DOCS_CONTRACT = '1.1.0'`, the package version, and a `## 1.1.0` entry: "`pin` and `pictures` on a
  chapter (both optional), `chapterPin`, `chapterPictures`." Run the test; expected: PASS.
- [ ] **Step 4:** Commit `feat(docs-contract): a chapter may name the commit it is written against`.

### Task 2: Every default reads the chapter's pin

**Files:** Create `apps/docs/src/app/pin.tsx`. Modify `apps/docs/mdx.config.ts`, `scripts/check-syllabus.ts`,
`src/components/SourceLinks.tsx`, `src/components/ChapterView.tsx`, `src/routes/$locale/decisions.tsx` (if it renders
`SourceItem`), `package.json` (`test`). Test: `apps/docs/scripts/pin.test.ts`.

**Interfaces — Consumes:** `chapterPin`. **Produces:**
- `PinContext` and `usePin(): string` in `src/app/pin.tsx`; default value `PINNED_COMMIT`.
- `pinOfProse(path: string): string`, exported from `mdx.config.ts`: the pin of the chapter whose id is the file's
  base name (`…/en/mac-app.mdx`), else `PINNED_COMMIT` (`integration.mdx`).
- `apps/docs` `test` script: `tsx scripts/check-syllabus.ts && tsx --test scripts/*.test.ts`.

- [ ] **Step 1:** Write `scripts/pin.test.ts`: `pinOfProse('/x/en/shipping.mdx')`, `pinOfProse('/x/en/integration.mdx')`
  and `pinOfProse('')` all equal `PINNED_COMMIT`. Run `pnpm --filter @lc/docs exec tsx --test scripts/pin.test.ts`;
  expected: FAIL.
- [ ] **Step 2:** In `mdx.config.ts`, `remarkRepoCode` and the Shiki transformer use the pin of the file being
  compiled where they use `PINNED_COMMIT`. The remark plugin takes the path from its `file` argument; it writes the
  resolved commit into the fence's meta (`at=<sha>`) when the fence named none, so the transformer needs no path.
- [ ] **Step 3:** In `check-syllabus.ts`, `checkFile` and `sourceFileExists` take the chapter's pin.
- [ ] **Step 4:** `ChapterView` provides `PinContext` with `chapterPin(chapter.id)`; `FileLink` and `SourceItem` read
  `usePin()`. Where decisions of many chapters are listed, each chapter's group provides its own.
- [ ] **Step 5:** Run `pnpm --filter @lc/docs test` and `pnpm --filter @lc/docs build`; expected: the syllabus line
  "24 chapters, every reference resolves", the pin test passes, the build succeeds. Compare one built chapter page
  with a build from `develop` (`dist/client/en/chapters/shipping/index.html`): the same links.
- [ ] **Step 6:** Commit `feat(docs): read a chapter's own commit wherever the pinned one was the default`.

### Task 3: Diagrams from checked data

**Files:** Create `src/content/diagrams/{types,index,labels}.ts`, `src/components/{Diagram.tsx,diagram-layout.ts}`.
Modify `src/components/mdx.tsx`, `src/content/syllabus/types.ts`, `src/components/ChapterView.tsx`,
`scripts/check-syllabus.ts`, `messages/*.json`, `src/styles/content.css` if needed. Test:
`scripts/diagram.test.ts`.

**Interfaces — Produces:**

```ts
/** Prose, or a name from the code: `text` must occur in `file` at the pin of every chapter that shows the diagram. */
export type Label = string | { text: string; file: string }

export interface SequenceDiagram {
  kind: 'sequence'
  title: string
  actors: readonly { id: string; label: Label }[]
  /** Top to bottom. `reply` draws a dashed arrow back. */
  messages: readonly { from: string; to: string; label: Label; note?: string | undefined; reply?: boolean | undefined }[]
}

export interface TopologyDiagram {
  kind: 'topology'
  title: string
  /** Left to right */
  lanes: readonly { id: string; label: string }[]
  nodes: readonly { id: string; lane: string; label: Label; detail?: string | undefined }[]
  /** `runtime`: over the network, drawn dashed, as on the architecture map */
  edges: readonly { from: string; to: string; label?: Label | undefined; runtime?: boolean | undefined }[]
}

export type Diagram = SequenceDiagram | TopologyDiagram
```

- `DIAGRAMS: Readonly<Record<string, Diagram>>` in `diagrams/index.ts`, empty for now; `isDiagramName(name)`.
- `codeLabels(diagram: Diagram): readonly { text: string; file: string }[]` and
  `danglingRefs(diagram: Diagram): readonly string[]` (a message, node or edge that names an unknown actor, lane or
  node) in `labels.ts`.
- `Syllabus.diagrams?: readonly string[] | undefined`: shown on the chapter page above "The story", under a section
  titled by the new message `section_picture` ("At a glance" / «Вкратце» / "De un vistazo").
- MDX: `<Diagram name="…">caption</Diagram>`. An unknown name throws at render, which fails the build.
- `sequenceLayout(diagram, width)` and `topologyLayout(diagram, width)` in `diagram-layout.ts` return plain
  positions (`{ actors: {id,x}[], rows: {y, x1, x2}[], height }`, `{ nodes: {id,x,y,w,h}[], height }`).

- [ ] **Step 1:** Write `scripts/diagram.test.ts`:
  - `codeLabels` returns only the object labels, from actors, messages, nodes and edges, in that order;
  - `danglingRefs` names `message 2: unknown actor "srv"` and `edge 1: unknown node "db"` for a diagram that has them,
    and `node "api": unknown lane "x"`;
  - `sequenceLayout` puts actors at equal steps inside the width and gives each message its own row, top to bottom;
  - `topologyLayout` puts every node inside its lane's column and no two nodes of a lane on one row.
  Run it; expected: FAIL.
- [ ] **Step 2:** Implement `types.ts`, `labels.ts`, `index.ts`, `diagram-layout.ts`; run; expected: PASS.
- [ ] **Step 3:** Implement `Diagram.tsx` in the manner of `ArchitectureMap.tsx`: `<figure class="lc-card">`, an SVG
  with `role="img"` labelled by the title, theme classes (`fill-surface`, `stroke-line`, `fill-ink`, `fill-muted`,
  `stroke-focus` dashed for `runtime` and `reply`), code labels in the mono face with `translate="no"`, a
  `<figcaption>` for the children, and an `sr-only` ordered list that says each message or edge in words.
- [ ] **Step 4:** In `check-syllabus.ts`: for each chapter, the diagrams in `syllabus.diagrams` plus those its English
  MDX names (`/<Diagram\s+name="([^"]+)"/g`): unknown name → problem; `danglingRefs` → problems; for each code label,
  the file must exist at the chapter's pin and contain the text, else
  `<chapter>: diagram <name>: "<text>" is not in <file> at <pin>`. Cover the last with a test of the pure function
  `labelProblems(chapter, name, diagram, read)` where `read(file)` is injected.
- [ ] **Step 5:** `pnpm --filter @lc/docs test`, `check:i18n`, `build`; expected: all pass.
- [ ] **Step 6:** Commit `feat(docs): diagrams drawn from data whose code labels the checker reads`.

### Task 4: Pictures in the guide's scheme

**Files:** Create `src/app/scheme.ts`, `src/content/shots.ts`, `src/content/shots/manifest.json` (`[]`),
`src/components/Shot.tsx`. Modify `src/components/mdx.tsx`, `src/components/ChapterView.tsx`,
`scripts/check-syllabus.ts`, `messages/*.json`. Test: `scripts/shots.test.ts`.

**Interfaces — Produces:**
- `manifest.json`: `{ name: string; made: string; sources: string[] }[]`: the commit the picture was made at and the
  files it shows.
- `SHOTS: Readonly<Record<string, { light: string; dark: string }>>` built with
  `import.meta.glob('./shots/*.png', { eager: true, query: '?url', import: 'default' })`; `shotNames(files)` is the
  pure half (pairs `<name>-light.png` with `<name>-dark.png`, and reports a name with one half).
- `useScheme(): 'light' | 'dark'`: reads the scheme the element is rendered in from a probe whose colour is
  `light-dark(rgb(0 0 0), rgb(255 255 255))`, and follows changes of the `color-scheme` meta and of
  `prefers-color-scheme`. Renders `light` on the server.
- `<Shot name="…" alt="…">caption</Shot>` in MDX; `chapterPictures(id)` are shown on the chapter page under the
  stories section's sibling, titled by the new message `section_pictures`.

- [ ] **Step 1:** Write `scripts/shots.test.ts` for `shotNames`: pairs are found; `a-light.png` alone gives
  `incomplete: ['a']`. Run; expected: FAIL. Implement; expected: PASS.
- [ ] **Step 2:** Implement `scheme.ts`, `Shot.tsx` (both `<img>` sizes come from the file; `loading="lazy"`;
  `decoding="async"`; rounded, bordered, never wider than its column).
- [ ] **Step 3:** In `check-syllabus.ts`: each of a chapter's pictures (catalogue and English MDX `<Shot name=`) has
  both files and a manifest entry.
- [ ] **Step 4:** `pnpm --filter @lc/docs test`, `check:i18n`, `build`; expected: all pass.
- [ ] **Step 5:** Commit `feat(docs): show a picture in the scheme the guide is read in`.

### Task 5: Pictures of the Mac app from one command

**Files:** Create `apps/apple/scripts/focus-stub.mjs`, `apps/apple/scripts/shots.mjs`. Modify
`apps/apple/project.json`, `apps/apple/README.md` ("Looking at the app without a screen"),
`apps/docs/src/content/shots/*`, `.claude/skills/guide-coverage/scripts/{lib,lib.test,check-guide}.mjs`.

**Interfaces — Produces:**
- `node apps/apple/scripts/shots.mjs` (Nx: `pnpm exec nx run @lc/apple:shots`, which depends on `xcode-build`).
- Pictures, each `-light.png` and `-dark.png`: `mac-menu-plan` (from `menu-day.png`), `mac-menu-today`
  (`menu-today.png`), `mac-menu-today-done` (`menu-today-done.png`), `mac-timer-ring`, `mac-timer-grid`,
  `mac-timer-hourglass`, `mac-timer-digits` (`timer-<face>.png`), `mac-label` (`label.png`).
- Manifest entries with `made` = `git rev-parse HEAD` and `sources` = the Swift folders each shows
  (`apps/apple/Mac/MenuBar`, `apps/apple/Mac/Sessions`, `apps/apple/Mac/Today`, `apps/apple/Mac/FloatingTimer`,
  `apps/apple/FocusKit/Sources/FocusKit/Faces`).
- In the skill's script: `stalePictures(manifest, pins, changedSince)` → notes
  `picture <name> was made at <sha>, not at the pin of <chapter>` and
  `picture <name>: <n> commit(s) since it was made touch what it shows`.

- [ ] **Step 1:** `focus-stub.mjs <fixture> <port>`: `GET /api/focus` answers the fixture; `GET /api/focus/events`
  sends it once as `event: focus` and stays open; anything else is 404. Binds `127.0.0.1` only.
- [ ] **Step 2:** `shots.mjs`: starts the stub on a free port with `snapshot-progress.json`; for `-dark NO` and
  `-dark YES` runs the built app's binary with the arguments of "Rulings carried from the spike", waits until the
  expected files exist (at most 20 s), stops the app; copies and renames into `apps/docs/src/content/shots/`; rewrites
  the manifest entries it owns (names starting `mac-`), keeping others; exits 1 with the missing file names when a
  picture did not appear. It refuses to run when the working tree has changes under `apps/apple` (the manifest's
  commit would lie), unless `--allow-dirty`.
- [ ] **Step 3:** Run it twice; expected: the same 16 files, `git status` shows no change after the second run. Open
  two of them and look: the menu in English with the fixture's sessions, the right scheme.
- [ ] **Step 4:** Add failing tests for `stalePictures` to `lib.test.mjs`, implement, wire into `check-guide.mjs`;
  `node --test …/lib.test.mjs` passes; the report shows no picture note (no chapter declares one yet).
- [ ] **Step 5:** Commit `feat(apple): make the guide's pictures of the Mac app with one command`.

### Task 6: Say how to use them, and keep the skill true

**Files:** Modify `apps/docs/README.md` ("Layout", "Writing a chapter"), `.claude/skills/guide-coverage/SKILL.md`,
`coverage.md`, `untold.md`.

- [ ] **Step 1:** README: the `pin` of a chapter, `Diagram` and `Shot` in the MDX list, the two new content folders,
  and the command that makes pictures.
- [ ] **Step 2:** Skill: drop the "no chapter has a pin of its own yet" paragraph in favour of how to re-pin (change
  `pin`, run `pnpm --filter @lc/docs test`, fix what it names, run `@lc/apple:shots` when the chapter has pictures);
  name the kinds "diagram" and "picture" in the map's lead; add `apps/apple/scripts` is already under the Mac row.
  Untold gains, under "Not ranked yet": "A posed Settings picture (area: Mac app)" with the spike's finding.
- [ ] **Step 3:** Run every command of "Global Constraints, Before finishing"; expected: all pass.
- [ ] **Step 4:** Commit `docs: how a chapter names its commit, draws a diagram and shows a picture`.
