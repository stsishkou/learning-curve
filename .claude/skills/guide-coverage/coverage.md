# Coverage

What each area of the repository has in the guide. A row is one area a reader could ask "how was this built?" about:
its paths, the chapters that tell it and the kind of visual those chapters show.

- A new stack, store or deployable gets a row here before its first chapter. Until it has paths or chapters, the cell
  says `none yet`.
- A row with no chapter must have a story in [untold.md](untold.md) that names its area.
- Chapter ids are those of `packages/docs-contract/src/catalog.ts`. The script fails on an id or a path that does not
  exist, and on a chapter no row names.
- The Visuals column names the kinds in use: stories (Storybook, embedded), map (the architecture map), walkthrough,
  terminal, hosting table. A new kind is named here when its first chapter uses it.

## Map

| Area | Stack | Paths | Chapters | Visuals |
|---|---|---|---|---|
| Shell, routes and server functions | React, TanStack Start | `apps/web` | `scaffold`, `first-screen`, `workspace`, `build-time-microfrontends` | stories, map |
| Planner | React | `modules/planner` | `edits-overlay`, `direct-manipulation`, `build-time-microfrontends`, `history`, `planner-grows`, `language-models`, `calendar-sync`, `rebalancing`, `timeline`, `polish-accessibility` | stories |
| Dashboard | React | `modules/dashboard` | `dashboard-module` | stories |
| Calendar export | React | `modules/calendar-export` | `build-time-microfrontends` | stories |
| UI kit | React, Tailwind | `packages/ui` | `tokens-and-themes`, `component-stand`, `polish-accessibility` | stories |
| Component stand | Storybook | `apps/stand` | `component-stand` | stories |
| Languages | Paraglide | `packages/i18n` | `three-languages` | stories |
| Plan rules | TypeScript | `packages/plan-domain` | `plan-as-code`, `edits-overlay`, `packages`, `history`, `rebalancing` | map |
| The owner's courses | TypeScript | `packages/plan-content` | `plan-as-code` | none yet |
| Service layer | TypeScript | `packages/plan-service` | none yet | none yet |
| Stores and adapters | Node | `packages/plan-data` | `packages`, `calendar-sync`, `rebalancing` | map |
| MCP server | Node | `apps/mcp` | `language-models` | map |
| The guide and its remote | React, Module Federation | `apps/docs`, `apps/docs-harness`, `packages/docs-contract`, `packages/remote-host` | `module-federation`, `docs-remote` | map, walkthrough |
| Tooling and guardrails | Nx, Oxlint, Oxfmt | `nx.json`, `.oxlintrc.json`, `steiger.config.ts`, `commitlint.config.js`, `scripts/check-graph.ts` | `guardrails`, `workspace`, `affected-ci` | terminal |
| CI and deployment | GitHub Actions | `.github/workflows`, `docs/deployment.md` | `affected-ci`, `shipping` | hosting table |
| Container and environment | Docker | `apps/web/Dockerfile`, `compose.yaml`, `Caddyfile`, `planner.env.example`, `scripts/docker-smoke.sh` | none yet | none yet |
| Shared stopwatch | TypeScript, SSE | `packages/plan-domain/src/focus`, `modules/planner/src/pages/focus` | none yet | none yet |
| Mac app | Swift, SwiftUI | `apps/apple` | none yet | none yet |
| Database store | none yet | none yet | none yet | none yet |
| API in Python | Python, FastAPI | none yet | none yet | none yet |
