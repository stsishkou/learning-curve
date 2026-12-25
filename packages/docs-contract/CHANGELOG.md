# @lc/docs-contract changelog

The contract between the docs remote (`lc_docs`) and its hosts. It follows semver:

- **major**: a host built against the old version can break (a removed or renamed method, event or id, a changed
  argument). The remote is deployed under a new path (`/remote/v2/`) next to the old one.
- **minor**: something new a host may use (a chapter, a feature id, an event, an optional option).
- **patch**: no change a host can see.

## 1.3.0

- Part 8, `clients`, and chapters 28 to 30: `shared-stopwatch`, `protocol-in-swift`, `mac-app`. Chapter 30 is the
  first to name pictures.

## 1.2.0

- Part 7, `seams`, and chapters 25 to 27: `service-layer`, `contract-suites`, `container`.
- The feature id `plan-service`.

## 1.1.0

- A chapter may name the commit it is written against (`pin`) and the pictures that show what it builds
  (`pictures`); both are optional. `chapterPin(id)` and `chapterPictures(id)` read them.

## 1.0.0

- `lc_docs/help` exports `{ version, createDocsHost }`.
- `DocsHost`: `open`, `close`, `update`, `on`, `destroy`.
- Events: `docs:ready`, `docs:open`, `docs:navigate`, `docs:close`, `docs:language-changed`, `docs:error`.
- Context: `locale` (`ru`, `en`, `es`), `theme` (`inherit`, `light`, `dark`), `tokens`, `featureId`, `siteUrl`.
- `docsPageUrl(siteUrl, locale, target)`: the static page for a target, for a host's fallback link.
- Catalog: 6 parts, 24 chapters, 46 feature ids, `featureOfPath`, `chaptersForFeature`, `sourceUrl`, `commitUrl`.
