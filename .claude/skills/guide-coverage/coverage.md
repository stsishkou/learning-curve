# Coverage

What each area of the repository has in the guide. A row is one area a reader could ask "how was this built?" about:
its paths, the chapters that tell it and the kind of visual those chapters show.

- A new stack, store or deployable gets a row here before its first chapter. Until it has paths or chapters, the cell
  says `none yet`.
- A row with no chapter must have a story in [untold.md](untold.md) that names its area.
- Chapter ids are those of `packages/docs-contract/src/catalog.ts`. A row names every chapter whose `features` there lie
  under its paths, and any other chapter that tells the area. The script fails on an id or a path that does not exist,
  on a chapter no row names, and on a row that misses a chapter which builds one of its features.
- A row may name a chapter and still have a story in [untold.md](untold.md): the Mac app has its chapters, a posed
  picture of its Settings does not exist yet.
- The Visuals column names the kinds in use: stories (Storybook, embedded), map (the architecture map), walkthrough,
  terminal, hosting table, diagram (a sequence or a topology from `apps/docs/src/content/diagrams`), picture (a light
  and a dark file from `apps/docs/src/content/shots`). A new kind is named here when its first chapter uses it.

## Map

| Area | Stack | Paths | Chapters | Visuals |
|---|---|---|---|---|
| Shell, routes and server functions | React, TanStack Start | `apps/web` | `scaffold`, `first-screen`, `workspace`, `build-time-microfrontends`, `three-languages`, `shipping`, `module-federation`, `docs-remote`, `service-layer`, `container`, `shared-stopwatch` | stories, map |
| Planner | React | `modules/planner` | `edits-overlay`, `direct-manipulation`, `build-time-microfrontends`, `history`, `planner-grows`, `language-models`, `calendar-sync`, `rebalancing`, `timeline`, `polish-accessibility`, `first-screen`, `shared-stopwatch` | stories |
| Dashboard | React | `modules/dashboard` | `dashboard-module`, `build-time-microfrontends` | stories |
| Calendar export | React | `modules/calendar-export` | `build-time-microfrontends`, `first-screen`, `calendar-sync` | stories |
| UI kit | React, Tailwind, React Aria | `packages/ui` | `tokens-and-themes`, `component-stand`, `polish-accessibility`, `packages` | stories |
| Component stand | Storybook | `apps/stand` | `component-stand` | stories |
| Languages | Paraglide | `packages/i18n` | `three-languages`, `packages` | stories |
| Plan rules | TypeScript | `packages/plan-domain` | `plan-as-code`, `edits-overlay`, `packages`, `history`, `rebalancing`, `language-models`, `calendar-sync`, `shared-stopwatch`, `protocol-in-swift` | map |
| The owner's courses | TypeScript | `packages/plan-content` | `plan-as-code` | none yet |
| Service layer | TypeScript | `packages/plan-service`, `packages/plan-domain/src/core/backup.ts`, `packages/plan-data/src/fs/backup.ts` | `service-layer`, `contract-suites`, `shared-stopwatch` | diagram, map, walkthrough, terminal |
| Stores and adapters | Node | `packages/plan-data` | `packages`, `calendar-sync`, `rebalancing`, `plan-as-code`, `edits-overlay`, `language-models`, `shipping`, `service-layer`, `contract-suites`, `shared-stopwatch` | map |
| MCP server | Node | `apps/mcp` | `language-models` | map |
| The guide and its remote | React, Module Federation | `apps/docs`, `apps/docs-harness`, `packages/docs-contract`, `packages/remote-host` | `module-federation`, `docs-remote` | map, walkthrough |
| Tooling and guardrails | Nx, Oxlint, Oxfmt | `nx.json`, `.oxlintrc.json`, `steiger.config.ts`, `commitlint.config.js`, `scripts/check-graph.ts` | `guardrails`, `workspace`, `affected-ci` | terminal |
| CI and deployment | GitHub Actions | `.github/workflows`, `docs/deployment.md` | `affected-ci`, `shipping` | hosting table |
| Container and environment | Docker | `apps/web/Dockerfile`, `compose.yaml`, `Caddyfile`, `planner.env.example`, `scripts/docker-smoke.sh` | `container` | diagram, walkthrough, terminal |
| Shared stopwatch | TypeScript, SSE | `packages/plan-domain/src/focus`, `packages/plan-service/src/services/focus.ts`, `apps/web/src/routes/api/focus.ts`, `apps/web/src/routes/api/focus_.events.ts`, `apps/web/src/server/event-stream.ts`, `modules/planner/src/pages/focus` | `planner-grows`, `shared-stopwatch` | stories, diagram, walkthrough, terminal |
| Mac app | Swift, SwiftUI | `apps/apple` | `protocol-in-swift`, `mac-app` | picture, diagram, walkthrough, terminal |
| Session notes | TypeScript, Markdown, Swift | `packages/plan-domain/src/notes`, `packages/plan-service/src/ports/notes.ts`, `packages/plan-service/src/services/notes.ts`, `packages/plan-data/src/fs/notes.ts`, `apps/mcp/src/tools.ts`, `apps/web/src/routes/api/notes.ts`, `apps/web/src/routes/api/notes_.session.ts`, `apps/web/src/routes/api/notes_.append.ts`, `apps/web/src/routes/api/notes-export.ts`, `apps/web/src/routes/api/notes-import.ts`, `modules/planner/src/widgets/session-notes`, `apps/apple/FocusKit/Sources/FocusKit/Notes`, `apps/apple/Mac/Notes` | none yet | none yet |
| Desktop window | Rust, Tauri | `apps/desktop` | none yet | none yet |
| Course intake | TypeScript, Node | `packages/plan-domain/src/intake`, `packages/plan-domain/src/fixtures/intake.ts`, `packages/plan-domain/src/fixtures/intake-pages.json`, `packages/plan-service/src/ports/course-pages.ts`, `packages/plan-service/src/services/intake.ts`, `packages/plan-service/src/testing/pages.ts`, `packages/plan-service/src/testing/contracts/course-pages.ts`, `packages/plan-data/src/course-pages`, `apps/web/src/server/intake.ts`, `modules/planner/src/features/manage-calendars/ui/CourseRead.tsx`, `modules/planner/src/features/manage-calendars/ui/PasteSyllabus.tsx`, `packages/plan-domain/src/intake/paste.ts`, `packages/plan-domain/src/fixtures/pasted-syllabi.ts` | none yet | none yet |
| The phone | Tailscale Serve, Node, Web Push | `docs/phone.md`, `apps/web/public/manifest.webmanifest`, `apps/web/public/sw.js`, `apps/web/src/shell/PushReminders.tsx`, `apps/web/src/server/push.ts`, `apps/web/src/server/reminding.ts`, `packages/plan-service/src/ports/push.ts`, `packages/plan-service/src/services/push.ts`, `packages/plan-service/src/testing/contracts/push.ts`, `packages/plan-data/src/fs/push.ts`, `packages/plan-data/src/webpush`, `scripts/phone-check.ts`, `scripts/phone-check.test.ts` | none yet | none yet |
| Database store | none yet | none yet | none yet | none yet |
| API in Python | Python, FastAPI | none yet | none yet | none yet |
