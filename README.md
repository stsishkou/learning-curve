# learning-curve

Personal study plan as code: a schedule database (`packages/plan-data/data/plan.json`), a viewer built on
[TanStack Start](https://tanstack.com/start), two-way sync with Google Calendar and Outlook, and `.ics` export.

The repository is an [Nx](https://nx.dev) + pnpm workspace: a thin app in `apps/web`, feature modules in
`modules/`, shared packages in `packages/`. See [docs/architecture.md](docs/architecture.md).

All apps, how they connect and how to run each: [The apps and how they connect](#the-apps-and-how-they-connect).

## Quick start

Requires Node 26 or later and pnpm 12. Node 26 ships without corepack, so install pnpm with
`npm install --global pnpm@12`. Docker, Rust and Xcode are needed only by the scenarios that name them.

```bash
pnpm install --frozen-lockfile   # exactly what pnpm-lock.yaml names; fails if package.json and the lockfile disagree
pnpm run dev                     # leave it running; open http://localhost:3000
```

Plain `pnpm install` is for changing a dependency: it rewrites `pnpm-lock.yaml`, and the change is committed with it.

## Local development, step by step

One loop for every change. Steps 1 and 2 are once per machine; the rest repeat.

| # | Step | Command | What to know |
|---|---|---|---|
| 1 | Tools | `npm install --global pnpm@12` | Node 26 or later. Rust, Xcode and Docker only for the desktop window, the menu-bar app and the container |
| 2 | Install | `pnpm install --frozen-lockfile` | also installs the commit hook and compiles the translations |
| 3 | Start the planner | `pnpm run dev` | http://localhost:3000; leave it running. It hot-reloads every module and package |
| 4 | Start what the change touches | see the table below | each in its own terminal |
| 5 | Change the code | | where a file goes: [docs/architecture.md](docs/architecture.md). After changing the courses or the schedule rules: `pnpm run plan` |
| 6 | Check | `pnpm run fmt && pnpm run check` | formatting, types, lint, layers, translations |
| 7 | Test | `pnpm run test`, and `pnpm run stand:test` after a UI change | which test covers what: [Testing](#testing) |
| 8 | Commit | `git commit` | [Conventional Commits](https://www.conventionalcommits.org) (`feat: …`, `fix: …`); a hook refuses anything else |
| 9 | Push | `git push` | work lands on `develop`, `main` moves by release. GitHub then runs the checks: [What CI runs](#what-ci-runs) |

Step 4, by what you are working on:

| Working on | Start | Opens at |
|---|---|---|
| A page of the planner | nothing more | http://localhost:3000 |
| One component on its own | `pnpm run stand` | http://localhost:6006 |
| The guide | `pnpm run docs` | http://localhost:3100 |
| The desktop window | `pnpm exec nx run @lc/desktop:dev` | its own window, over port 3000 |
| The menu-bar app | `pnpm exec nx run @lc/apple:xcode-build`, then open the built app | the menu bar |

The dev server works on your real plan in `packages/plan-data/data`. To try something without touching it:
`cp -R packages/plan-data/data /tmp/plan-copy && PLAN_DATA_DIR=/tmp/plan-copy pnpm run dev`.

Setup of each app, and what it needs installed: [Scenarios on this machine](#scenarios-on-this-machine).

## Environments

The planner runs in four ways. Each row is a separate environment, with its own way to start and its own settings.

| Environment | Start | The plan it uses | Settings come from | Use it to |
|---|---|---|---|---|
| Development | `pnpm run dev` | `packages/plan-data/data` | variables before the command: `PLAN_READONLY=1 pnpm run dev` | use the planner daily, develop, debug |
| The build, on this machine | `pnpm run build && pnpm start` | the same folder | the same way: `PLAN_READONLY=1 pnpm start` | check the planner as it ships |
| Docker, on this machine | `docker compose up -d --build`, then the seed once | its own volume, apart from the folder above | `planner.env`, a copy of `planner.env.example` | test the image |
| Deployed | [docs/deployment.md](docs/deployment.md) | the server's volume | `planner.env` on your own server, the host's secrets elsewhere | reach the planner from anywhere; not in use yet |

The first three all listen on port 3000, so stop one before starting another. To keep two, move one:
`PORT=3001 pnpm start` or `PLANNER_PORT=8080 docker compose up -d`. The desktop window and the menu-bar app
expect port 3000.

- **Start**: [Scenarios on this machine](#scenarios-on-this-machine).
- **Develop**: [Local development, step by step](#local-development-step-by-step) and [Scripts](#scripts).
- **Test**: [Testing](#testing).
- **Debug**: [Debugging](#debugging).
- **Deploy**: [Deployment](#deployment) and [docs/deployment.md](docs/deployment.md).
- **Every setting**: [Settings that connect them](#settings-that-connect-them).

Re-balancing a calendar solves an integer program on the server with [HiGHS](https://highs.dev). It comes
through the `highs` package, which is WebAssembly, so there is nothing else to install, and the browser never
loads it. The production build copies the package beside the server
(`apps/web/.output/server/node_modules/highs`), so ship that folder with the rest of `.output`.

`pnpm run dev` updates live: a change in any module or package hot-reloads in the browser, and editing
`packages/i18n/messages/*.json` recompiles the translations without a restart. Events edited in the viewer are
written to `packages/plan-data/data/edits.json` at once.

## The apps and how they connect

The planner (`apps/web`) is the one server: it holds the plan and the stopwatch. Every other app is a client of it or
stands beside it. Why: [docs/architecture.md](docs/architecture.md), "Clients of one server".

| App | What it is | Connects to |
|---|---|---|
| Planner, `apps/web` | the web app and its server | the plan's files in `packages/plan-data/data` |
| Desktop window, `apps/desktop` | the planner in its own window (Tauri) | the planner, at an address fixed when it is built |
| Menu-bar app, `apps/apple` | the stopwatch in the Mac menu bar (Swift) | the planner's `/api/focus`, at the address in its Settings |
| MCP server, `apps/mcp` | the plan's tools for an assistant | the plan's files directly, not the planner |
| Guide, `apps/docs` | how the app was built | nothing; the planner's docs button loads it |
| Component stand, `apps/stand` | every UI component on its own | nothing |

- The browser and the desktop window show the same planner, plan and stopwatch.
- "Open the planner" in the menu-bar app opens the desktop window if that app is running, otherwise the browser.
- No command starts everything. Start what the scenario needs.

### Scenarios on this machine

**Use the planner in a browser**

```bash
pnpm install --frozen-lockfile
pnpm run dev            # leave it running; open http://localhost:3000
```

Every scenario below needs this running, except the guide, the stand and "Run the planner as it ships", which takes
its place on the same port.

**Use the planner as a desktop app**

Once on a machine, Rust and Xcode's command-line tools; `pnpm install` brings neither:

```bash
xcode-select --install
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh     # Rust stable, from https://rustup.rs
. "$HOME/.cargo/env"                                               # or open a new terminal: puts cargo on the PATH
```

```bash
pnpm exec nx run @lc/desktop:install-local     # once, and again after changing apps/desktop
open "/Applications/Learning Curve Planner.app"
```

`cargo: command not found` from any `@lc/desktop` target means Rust is missing or this terminal was opened before it
was installed. The window shows "Can't reach the planner" until `pnpm run dev` is up, then loads by
itself. More: [apps/desktop/README.md](apps/desktop/README.md).

**Use the menu-bar timer**

```bash
pnpm exec nx run @lc/apple:xcode-build         # once, and again after changing apps/apple
open apps/apple/DerivedData/Build/Products/Debug/LearningCurve.app
```

Needs Xcode 27 and macOS 27. Quit the running app before opening a new build. More:
[apps/apple/README.md](apps/apple/README.md).

**Let an assistant change the plan**

Nothing to start: the assistant runs `pnpm run mcp` itself through `.mcp.json`. Reload the planner to see its changes.

**Read the guide or the component stand**

```bash
pnpm run docs           # http://localhost:3100
pnpm run stand          # http://localhost:6006
```

**Show the guide inside the planner (the docs button)**

```bash
pnpm run docs:build
pnpm --filter @lc/docs preview     # leave it running on port 4310, beside pnpm run dev
```

**Run the planner as it ships**

Stop `pnpm run dev` first: both ways below use port 3000.

```bash
pnpm run build && pnpm start                       # production build, http://localhost:3000, the same plan as dev
```

Or in Docker (Docker Desktop, or Docker Engine with Compose 2.24 or later), with its own data on a volume:

```bash
cp planner.env.example planner.env                 # optional: the container's settings
docker compose up -d --build                       # http://localhost:3000
docker compose --profile seed run --rm seed        # once: copies your plan into the volume
```

Before the seed the container shows the plan built into the image, without editing controls. More, and how to test the
image: [docs/deployment.md](docs/deployment.md).

### Scenarios with a deployed planner

Not in use yet: today everything runs locally. `<address>` is the planner's public `https` address. The whole path,
stage by stage: [Deployment](#deployment).

1. **Deploy the planner**: one container, one volume, HTTPS. Steps: [docs/deployment.md](docs/deployment.md).
2. **Browser**: open `<address>`.
3. **Desktop window**: build it for that address and install it in place of the local one.

   ```bash
   LC_DESKTOP_URL=<address> pnpm exec nx run @lc/desktop:app
   # the app is in apps/desktop/src-tauri/target/release/bundle/macos/; move it to /Applications
   ```

4. **Menu-bar app**: Settings → General → **Server address** → `<address>`. Use the same address as the desktop window.
5. **Guide and stand**: published to GitHub Pages on every push to `main`. For the docs button, set `DOCS_REMOTE_URL`
   on the planner (`planner.env.example`).
6. **MCP server**: still edits the local files only, not the deployed planner.

Signing in to a deployed planner from the desktop window or the menu-bar app is not built yet.

### Settings that connect them

All are optional. In development and for `pnpm start`, put a variable before the command
(`PLAN_READONLY=1 pnpm run dev`). In Docker, set it in `planner.env`. On a hosted service, set it in the service's
variables or secrets.

| Setting | Where | What it does |
|---|---|---|
| `PLAN_DATA_DIR` | planner, MCP server | another folder for the plan's files, as an absolute path (default: `packages/plan-data/data`; `/data` in the container) |
| `PLAN_READONLY=1` | planner, MCP server | switches writing off |
| `PORT` | planner, built (`pnpm start`, the container) | the port it listens on (default 3000) |
| `PLANNER_PORT` | `docker compose` | the port of this machine that reaches the container (default 3000) |
| `DOCS_REMOTE_URL` | planner | where the docs button finds the guide (default in development: port 4310; no button in a build without it) |
| `DOCS_SITE_URL` | planner | the guide's own address, when it is not two levels above `DOCS_REMOTE_URL` |
| `BUSY_ICS_URL` | planner | the secret iCal address of your own calendar, in place of the one saved in the planner |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OUTLOOK_CLIENT_ID`, `OUTLOOK_CLIENT_SECRET` | planner | the calendar apps' OAuth clients, in place of the ones saved in the planner |
| `PLANNER_DOMAIN`, `PROXY_USER`, `PROXY_PASSWORD_HASH` | the `proxy` service of `compose.yaml` | HTTPS and a password in front of a deployed planner: [docs/deployment.md](docs/deployment.md) |
| `LC_DESKTOP_URL` | desktop window, at build time | the planner's address; must be `https` |
| **Server address** | menu-bar app, Settings → General | the planner's address (default `http://localhost:3000`) |

The guide's own build settings (`DOCS_BASE`, `DOCS_ORIGIN`, `DOCS_STAND_URL`) are in
[apps/docs/README.md](apps/docs/README.md).

### Clean up

Do only the rows you need. None of them touches the plan in `packages/plan-data/data`, except the one marked.

| To remove | Run |
|---|---|
| A running dev server, guide or stand | `Ctrl+C` in its terminal |
| The desktop app | quit it (⌘Q), then `rm -rf "/Applications/Learning Curve Planner.app"` |
| The desktop app's window state and web data | `rm -rf ~/Library/{"Application Support",WebKit,Caches}/com.learningcurve.planner` |
| The menu-bar app | quit it from its menu; it was never installed, it runs from `apps/apple/DerivedData` |
| The menu-bar app's settings | `defaults delete com.learningcurve.mac` |
| The planner's container, keeping its data | `docker compose down` |
| The container **and its data** (the volume's copy of the plan) | `docker compose down -v` |
| Build output | `rm -rf apps/web/.output apps/*/dist apps/desktop/src-tauri/target apps/apple/DerivedData` |
| Nx's cache | `pnpm exec nx reset` |
| Installed packages | `rm -rf node_modules apps/*/node_modules modules/*/node_modules packages/*/node_modules` |
| Rust, if it was installed only for the desktop app | `rustup self uninstall` |

After removing build output, the desktop and menu-bar apps need their build command again before they open.

## Scripts

Run from the repository root; Nx runs the task in every project that has it and caches the result.

| Command | What it does |
|---|---|
| `pnpm run dev` | Dev server on port 3000 with hot reload |
| `pnpm run build` / `pnpm start` | Production build (Nitro) into `apps/web/.output`, with a per-project log, and the Node server |
| `pnpm run stand` / `pnpm run stand:build` | The component stand (Storybook) on port 6006, and its static build in `apps/stand/dist`: see [docs/component-stand.md](docs/component-stand.md) |
| `pnpm run stand:test` | Every story as a test in headless Chromium: it renders, its interactions pass, axe finds no accessibility violation |
| `pnpm run docs` / `pnpm run docs:build` | The guide on port 3100 with hot reload, and its static build with the federation remote: see [apps/docs/README.md](apps/docs/README.md) |
| `pnpm run docs:test` | Builds the guide and its test host, then Playwright loads the docs remote inside the host |
| `pnpm run mcp` | The MCP server over stdio, for an assistant: see [For language models and tools](#for-language-models-and-tools) |
| `pnpm run docker:smoke` | Builds the planner's Docker image and checks it in throwaway containers (`--proxy` adds the HTTPS proxy): see [docs/deployment.md](docs/deployment.md) |
| `pnpm run plan` | Rebuilds `plan.json` from the course content, schedule rules and manual edits |
| `pnpm run plan --ics` | Same, plus writes `packages/plan-data/exports/*.ics` and import instructions |
| `pnpm run test` | Vitest unit tests in every project that has them: the rules, the use cases, the adapters, the modules, the MCP server and the guide's citations. The calendar sync runs against a fake Google and a fake Outlook, never the real ones |
| `pnpm run check` | The layer check of the dependencies, typecheck, lint, Feature-Sliced check, translation check and format check |
| `pnpm run affected` | Typecheck, lint, Feature-Sliced check, translation check and build, only for projects changed since `main` |
| `pnpm run typecheck` | `tsc --noEmit` (TypeScript 7) in every project |
| `pnpm run lint` | [Oxlint](https://oxc.rs/docs/guide/usage/linter.html) (type-aware, React, accessibility, workspace boundaries) and [Steiger](https://github.com/feature-sliced/steiger) (layers inside modules) |
| `pnpm run fmt` / `pnpm run fmt:check` | [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html): formatting, import order and Tailwind class order |
| `pnpm run check:i18n` | Fails on missing or empty translations, mismatched variables, missing plural forms and unused messages |
| `pnpm run graph` | Opens the project dependency graph |

One project: `pnpm exec nx run @lc/planner:typecheck`. Add `--skip-nx-cache` to force a rerun.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat: …`, `fix: …`, `build: …`);
a Husky `commit-msg` hook checks them with commitlint.

## Develop and test

### Testing

No test needs the dev server, and none touches your plan or a real Google or Outlook account.

| Kind | What it proves | Command | Takes | In CI |
|---|---|---|---|---|
| Static checks | layers, types, lint, translations, formatting | `pnpm run check` | seconds | yes |
| Unit tests | the plan's rules, the use cases, the adapters (calendar sync against a fake Google and a fake Outlook), the modules' logic, the MCP server, the guide's citations | `pnpm run test` | about 15 s | **no**, except the guide's |
| Story tests | every story of every component renders, its interactions pass and axe finds no accessibility violation, in the light and the dark theme | `pnpm run stand:test` | about 1 min | yes |
| Guide tests | the built guide loads inside a host page; every story a chapter cites exists | `pnpm run docs:test` | about 1 min | yes |
| Image test | the Docker image starts, seeds, writes and sits behind the proxy | `pnpm run docker:smoke` | about 1 min, after the first build | no |
| Desktop window | its Rust rules and its own page | `pnpm exec nx run @lc/desktop:test` | | no |
| Menu-bar app | its Swift package | `pnpm exec nx run @lc/apple:swift-test` | | no |

Story and guide tests drive a headless Chromium. Install it once:
`pnpm --filter @lc/stand exec playwright install chromium` and
`pnpm --filter @lc/docs-harness exec playwright install chromium`.

**What to run**

| When | Run |
|---|---|
| Before every commit | `pnpm run fmt && pnpm run check && pnpm run test` |
| After a change to anything on screen | also `pnpm run stand:test` |
| After a change to the courses or the schedule rules | `pnpm run plan && pnpm run check && pnpm run test && pnpm run build` |
| After a change to the guide, or to a story a chapter cites | `pnpm run docs:test` |
| After a change to the `Dockerfile`, `compose.yaml` or the `Caddyfile` | `pnpm run docker:smoke --proxy` |
| After a change to `apps/desktop` or `apps/apple` | that app's test above, then its build |

**Where a new test goes**

| What changed | Where its test goes |
|---|---|
| A rule in `plan-domain` | a `*.test.ts` beside the file, with the fixtures of `@lc/plan-domain/fixtures` |
| A use case in `plan-service` | beside the service, over `createMemoryPorts()` from `@lc/plan-service/testing` |
| An adapter in `plan-data` | the port's contract suite (`describePlanRepository`, `describeSyncStateStore`, …) plus its own cases; Google and Outlook against their fakes |
| A component, widget or page | a story in the module; the stand turns every story into a test |
| The guide or its remote | the chapter's citations (`pnpm --filter @lc/docs test`), and the remote in the test host |
| The Docker image, `compose.yaml` or the `Caddyfile` | a check in `scripts/docker-smoke.sh` |

#### What CI runs

Two workflows run on every pull request and on every push to `main` and `develop`.

| Workflow | Steps | Fails when |
|---|---|---|
| CI (`.github/workflows/ci.yml`) | the format check; `pnpm run affected` (types, lint, layers, translations and build of the projects changed since the last green run); `pnpm run stand:test` | code is unformatted, does not compile or lint, or a story test fails |
| Docs (`.github/workflows/docs.yml`) | the guide's citations; the guide's build; the stand's build and the stories the chapters cite; the guide in its test host; from `main`, publishing to GitHub Pages | a chapter cites a commit, a file or a story that is gone, or the guide does not load |

CI does not run `pnpm run test`, the image test, or the desktop and menu-bar apps' tests: run those here before a push.

**A story test that fails only sometimes.** Run its file alone: `pnpm --filter @lc/stand exec vitest run tooltip`
(add `VITE_STAND_THEME=dark` before it for the dark theme). If it passes alone, it is waiting too briefly for
something the full run makes slow: wait for the thing itself with `waitFor`, not for a fixed pause, and hover with
`hoverForTip` from `@lc/ui/testing` when the story expects a tooltip.

### Debugging

| What | How |
|---|---|
| A page in the browser | the browser's developer tools; `pnpm run dev` serves source maps |
| The server, in development | `pnpm --filter @lc/web exec node --inspect node_modules/vite/bin/vite.js dev --port 3000` in place of `pnpm run dev`, then attach to port 9229 (`chrome://inspect`, or the editor's "Attach to Node.js"). Routes and server functions run in a worker thread of that process: pick it in the debugger's list of threads |
| The server, built | `pnpm exec nx run @lc/web:build`, then `cd apps/web && node --inspect .output/server/index.mjs` |
| Without touching your plan | `cp -R packages/plan-data/data /tmp/plan-copy`, then `PLAN_DATA_DIR=/tmp/plan-copy pnpm run dev` |
| What the server holds | `curl -s localhost:3000/api/plan` and `curl -s localhost:3000/api/focus`; the files are in `packages/plan-data/data` |
| One test file | `pnpm --filter @lc/plan-domain exec vitest run src/core/changes.test.ts`; without `run` it watches the file |
| One story | `pnpm run stand`, open the story, and read its `Interactions` and `Accessibility` panels |
| The container | `docker compose ps` (should say `healthy`), `docker compose logs -f planner`, `docker compose exec planner sh`; symptoms and fixes: [docs/deployment.md](docs/deployment.md), Troubleshooting |
| The desktop window | `pnpm exec nx run @lc/desktop:dev`; in this debug build a right click → `Inspect Element` opens the web inspector |
| The menu-bar app | open `apps/apple/LearningCurve.xcodeproj` in Xcode and run it there; launch arguments for posing its views: [apps/apple/README.md](apps/apple/README.md) |
| The MCP server | `pnpm exec nx run @lc/mcp:test`; stdout carries the protocol, so print to stderr only |
| A result that looks stale | add `--skip-nx-cache` to the command, or clear the cache with `pnpm exec nx reset` |

### Where the how-to lives

- [docs/architecture.md](docs/architecture.md): the layers, what may import what, and **Adding things**, the steps for a
  use case, a kind of edit, a port, an adapter, a page, a module or a server function.
- [docs/deployment.md](docs/deployment.md): the container on this machine, on your own server or a hosted service,
  with updates, backups and troubleshooting.
- [docs/specs/README.md](docs/specs/README.md): the rules a feature must keep, each pinned to its test.
- A `README.md` in every project under `apps/`, `modules/` and `packages/`: what it is, its public entry, how to run
  and test it.
- [docs/component-stand.md](docs/component-stand.md): the stand and how to add a story.
- [docs/rebalancing.md](docs/rebalancing.md): how a calendar is re-balanced.
- [CLAUDE.md](CLAUDE.md): the project's rules in short, for coding agents and people alike.

## Deployment

Not deployed yet: today everything runs on this machine. The path has six stages, and each is checked before the
next. Commands, hosts and troubleshooting are in [docs/deployment.md](docs/deployment.md); the section of each stage
is named in the last column.

| # | Stage | Command | Done when | In the doc |
|---|---|---|---|---|
| 1 | Run the build here | `pnpm run build && pnpm start` | the planner works on port 3000 without the dev server | |
| 2 | Run the container here | `docker compose up -d --build`, then `docker compose --profile seed run --rm seed` once | `docker compose ps` says `healthy` and an edit survives a restart | 1 |
| 3 | Test the image | `pnpm run docker:smoke --proxy` | every check passes | 2 |
| 4 | Decide who may reach it | a password in front (`PROXY_USER`, `PROXY_PASSWORD_HASH`), an access gateway, or `PLAN_READONLY=1` | one of the three is chosen: the planner has no sign-in of its own | 3 |
| 5 | Put it on a server | clone, fill `planner.env`, `docker compose up -d --build`, copy the plan in and seed, `docker compose --profile proxy up -d` | `https://<your-domain>` asks for the password and shows your plan | 4, or 5 for a hosted service |
| 6 | Move the calendars and the clients | register the `https` callbacks and connect Google and Outlook in the deployed planner, disconnect them here; then the steps of [Scenarios with a deployed planner](#scenarios-with-a-deployed-planner) | an edit on the server reaches the calendar once, not twice | 3 |

What a server must give the planner: one container, one volume at `/data`, one instance (no replicas), HTTPS in
front. Afterwards: updating, backing up and restoring the volume are in section 6 of the doc.

Not built yet: a sign-in of the planner's own, signing in from the desktop window or the menu-bar app, and the MCP
server reaching a deployed planner (it edits the local files).

## What the viewer does

- **Views**: week grid (drag to move, drag the bottom edge to resize; drag across an empty part of a day to draw a
  new event, or double-click a slot: the form opens beside it and the dashed block follows what you type), month,
  one day, the whole year, and the whole plan as a list. `24 hours` shows the full day, `Expand` gives the
  calendar the whole window and `Full screen` the whole screen (where the browser allows it), `Work week` leaves
  Monday to Friday, and the two magnifiers change the time scale.
  The year view shades each day by its study hours. An event's dialog opens beside the event.
- **Quick event**: type a line with a time into the command search, such as `Разбор завтра 14:00 1ч` or
  `Review friday 18:30 30 min`, and it is offered as a new event. A day (today, tomorrow, a weekday, `23.11`) and
  a length are optional; Russian, English and Spanish words are known.
- **Second time zone**: `⋮` → `Second time zone` puts the clock of another zone next to the plan's Minsk time in
  the hour column. The choice is kept in the browser.
- **Dates**: the `Dates` tab of the side card is a month to jump with: a day or an ISO week number opens it.
- **Your real calendar behind the plan**: `Integrations` → `My calendar behind the plan` takes the secret iCal
  address of a work or personal calendar (Google: calendar settings → `Secret address in iCal format`; Outlook:
  `Publish` a calendar and copy the ICS link). Its busy time is then drawn in grey behind the week and day views,
  and the overlap warning names it. Nothing of it is stored in the plan or exported. The address is kept in the
  untracked `packages/plan-data/data/local.json`, or set with `BUSY_ICS_URL` on a host without a writable checkout;
  the browser only ever learns its host. The compact grid keeps the plan's hours: `24 hours` shows the whole day.
  Titles of that calendar are shown to anyone who can open the planner, so set it only where that is you.
- **Google Calendar and Outlook, kept in step**: `Integrations` → `Google Calendar` or `Outlook Calendar` writes the
  plan into calendars of its own in your account and keeps them up to date with every change, see
  [Keeping the plan in Google Calendar or Outlook](#keeping-the-plan-in-google-calendar-or-outlook).
- **Reminders**: `⋮` → `Reminders` shows a system notification ten minutes before each start, while the planner
  is open in a tab.
- **Today**: `/focus` (the `Today` tab) is one session and a stopwatch, with the day beside it: everything that starts
  today by its hour, the free time between, what is left, a tick on each open session, and one press that moves the last
  one to a later day. When a session starts 20 minutes late or more, the day offers to move what it now runs into. `Finish` marks the session done and logs
  the time it really took, in quarter-hour steps. The stopwatch is kept by the server, so every window and
  device that shows it shows the same one, and it survives a reload. The timer has five faces, chosen
  behind the hourglass button on the card with the break rhythm (25 + 5, 50 + 10, your own minutes, or none): a
  pixel hourglass in the course's colour, a grid of one square a minute, a strip of sand, a ring, or the digits
  alone. The hourglass and the ring count down the planned session or the work block, so their big number is the
  time left; the grid, the strip and the digits alone count up. When the time runs out it chimes once; taking the
  break pauses the stopwatch, `Later` starts another block, and both survive a reload. The tab title shows the
  minutes left. The glass can be kept still (it also keeps still when the system asks for reduced motion), and a
  press on it starts and pauses. `Expand` (`E`) and `Full screen` (`Shift F`) make the face and the digits the
  centre of the screen, as large as it allows, with the queue still beside them. How the glass was chosen: [docs/focus-hourglass-research.md](docs/focus-hourglass-research.md).
- **The plan's name**: click the title to rename the plan (Enter saves, Escape cancels). It is one history step,
  and the plan's own download (`<Title>.json`) and the combined `.ics` are named after it.
- **Your own calendars and events**: `＋ Calendars` renames and recolors any calendar and adds new ones;
  `＋ Event` creates an event in any of them.
- **One calendar at a time**: a click on a calendar chip hides or shows it; the eye that appears on the chip
  (or a double click, or `Only …` in the command search) leaves it as the only one, and `Show all` brings the
  rest back. It works the same with the calendar expanded.
- **Moving things**: every event can be dragged, in the week and in the month: a repeat asks whether to move this
  one, this and the following ones, or all of them, and an all-day one moves between days. Both edges resize. Held at the top or the bottom of the hours on screen, an event (or a
  new one being drawn) scrolls the hidden hours in and then makes the day an hour longer at a time, so there is no
  need to switch to `24 hours` first. On a touch screen rest a finger on the event first. With the keyboard: `Alt`
  + arrows move the focused event, `Alt Shift ↑ ↓`
  change its length, `Delete` removes it; the event card has the same steps as buttons.
- **Several events at once**, in the week, the work week, the day and the month: `⌘`/`Ctrl` or `Shift` + click
  picks an event or takes it out, `Shift` + drag over empty time picks every event the box touches, and
  `Shift Enter` picks the focused one. A bar over the calendars line counts them and moves them by `−1 day`,
  `+1 day` or `+7 days`; dragging any of them, or `Alt` + arrows on one, moves them all and keeps their gaps, as
  one undo step. A repeat in the group moves only on that day, without asking. `Esc`, the bar's `✕`, a plain
  click, another week or view, and undo clear the selection. The bar's `?` (in help mode) repeats all of this.
- **Trash**: any event or calendar can be removed, and a calendar can be cleared. What is removed waits in the
  trash for 30 days and can be restored; one repeat of a series can be skipped instead of deleting the series.
- **Progress**: mark a session done in its card. The side panel shows the session in progress or the next one
  with a countdown, the week's budget, a ring per course, and a map of all weeks (red bar = over the budget).
- **Plan files**: `Plan file` opens a reader on the plan: an overview, every event with search, and the file
  itself as colored JSON with line numbers, sections that fold (`Collapse sections` leaves the outline) and find. Choose or drop another `plan.json` to read it, see how it differs
  from the project plan, and open it for editing. Those changes stay in the browser until you download the file.
- **A library of plan files**: the `Library` tab of the reader keeps plan files with their versions on this
  computer (`packages/plan-data/data/library/`, not committed). `Save as a new file` stores the plan on screen;
  `Save a version here` adds a version to a file (up to 30 are kept, and saving an unchanged plan adds nothing).
  Each version can be viewed, compared with the one before it (`What changed`) or deleted; a file can be renamed,
  deleted, or opened with `Edit`, after which the bar on top saves your changes back as a new version.
- **Working with an AI chat**: the `AI chat` tab gives a brief to copy into any chat (the rules of the plan, how
  to add a course, how to name events and make them repeat, how to answer, and the plan itself) and takes the
  answer back. The chat answers with an *update*, a short JSON list of changes; the tab shows what it would add,
  remove and change, warns about weeks filled past the budget and about the rules it breaks (a session on a
  holiday or a weekend, at the same time as another, after its course's deadline, a finished one moved), and applies it as steps of the history that Undo
  takes back. An update is all or nothing: when one change does not fit, the tab says which, in words to send
  back to the chat. Ready requests fill the text for the common cases (a new course, days off, catching up, a
  lighter week, marking what is done, a weekly habit); `Copy and open` puts the brief on the clipboard and opens a
  new conversation in Claude, ChatGPT or Gemini; a single change of an update can be unticked before applying;
  when an answer does not fit, `Copy a request to fix it` gives the line to send back. `Connect a tool instead of
  copying` holds an instruction for an agent with HTTP access and the MCP entry.
  See [For language models and tools](#for-language-models-and-tools).
- **Progress dashboard**: `/dashboard` (the `Progress` tab) shows how much is done, whether that is ahead of or
  behind the plan, hours added up against the plan, the load of every week by calendar against the budget, and
  a bar per course. Every chart has a hover readout and the same numbers as a table. `Study streak` counts the
  study days in a row on which something was done (a day with no session does not break the run) and draws every
  day of the plan as a cell: done, missed or still ahead. `Expand` (`E`) spreads the charts across the whole
  window and `Full screen` (`Shift F`) across the whole screen.
- **History**: every change is a step you can take back and redo: `↶` `↷` in the toolbar, `Ctrl/⌘ Z` and
  `Ctrl/⌘ Shift Z`, or the `History` window (`H`), where any point of the timeline can be picked. The last 100
  steps are kept in `packages/plan-data/data/history.json`, which is local and not committed.
- **Real pace**: a session marked done shows `Time spent` in its card, in quarter-hour steps; without it the
  session counts as planned. From that the planner works out a pace per course (real hours per planned hour) and
  the dashboard's `Forecast at your pace` shows when the rest of each course will really be finished and how
  that sits against the nearest deadline. In the calendar such a session keeps its planned slot and shows
  what happened in it: the part it did not need is dashed, a session that ran over gets a hatched tail, and a
  timer next to its times (and `took …` in the list) gives the real length. The slot is not shortened, because
  the pace is the difference between the two.
- **Goals and the week review**: under the weekly budget the side panel lists the goals the schedule implies:
  the modules whose last session falls in the week on screen, what the month asks of each course, and how far
  the certificates are. They tick themselves as sessions are marked done. `Week review` sums the week up: hours
  done against the plan, the time they really took, goals met, sessions missed (with a way to catch up) and the
  goals of the next week.
- **Overlaps**: the event form and the event card name what else is planned for the same time. It is a warning:
  free time and all-day events block nothing, and two things at once can still be saved.
- **Reviews**: when every session of a module is done, a bar above the calendar offers three short reviews, one,
  three and seven days later, each in the first free half hour of its day. `Plan the reviews` adds them as one
  history step; they are sessions like any other (they count toward the budget and can be marked done), and the
  cross declines them for that module.
- **Catching up**: when sessions in the past are not done, a bar above the calendar offers to mark them done or
  to catch up. `Catch up` (also in the `⋮` menu) compares whole scenarios side by side: leave the plan, push
  every open session to the next study days (same weekly load, later end), or make the missed sessions up in the
  Saturday buffers and an extra hour a day (same end, heavier weeks). Each shows the day the plan ends, the room
  before the nearest deadline and the heaviest week, and is applied as one history step. In the week and day
  views the missed sessions are also listed under the bar as chips: drag one onto a slot of the grid to give it
  that time (its length stays), or click it to pick a time in its dialog. An event can be duplicated to the next
  day from its dialog.
- **Reschedule**: `⋮` → `Reschedule` has two modes.
  - `Move` shifts every session that is not done, from a chosen day, in every calendar or in the ones picked. It
    shifts by days and by hours; `+1 h`, `−1 h`, `+1 day`, `+1 week` and `−1 week` fill both in.
  - `Re-balance` spreads one calendar's open sessions over the study days ahead instead, from the course's first
    open session: it changes the rhythm and the end, never the start. It aims at one of two things. `Pace` keeps
    a pace, from one session every three study days to three a day; it starts at the course's own pace, which the
    dialog names. `Finish by` spreads the sessions evenly up to a day, which starts at the day before the
    calendar's deadline, or at the course's last session; another day there leaves the deadline as it is.
    The study hours, and whether a week may go over the budget, are part of the request.

  While the inputs change, the dialog shows when the course ends, its heaviest week and how many sessions move.
  When it cannot do better, it says why ("the weeks of 11 Jan – 7 Feb are full"). `What if it were different?` puts
  the answer aside: change a setting, and both stand in one table beside the plan as it is. Apply stores the result as one
  history step. Each calendar can have its own deadline, set, moved or cleared in the same dialog and kept as the
  calendar's milestone. Catch up uses the nearest one. How the re-balance chooses, with a worked example:
  [docs/rebalancing.md](docs/rebalancing.md).
- **Countdown**: the bar above the calendar counts the days to one course's deadline and names the course and the
  day under the number. `Set up` on it chooses what to count to: the nearest deadline of any course, or a course of
  your choice, and sets, moves or clears that course's deadline day. The choice is kept in the plan (an undoable
  step of the history), so the goals, the days-left tile and the forecast on Progress count to the same deadline.
  With nothing to count to, the bar offers to set a deadline instead of disappearing.
- **Courses**: `/timeline` (the `Courses` tab) is a lane per course, in its colour: its sessions from the first
  to the last (done, open, missed), the spare days before its deadline (◆) or the late ones after it, and today.
  The whole plan fits the width; `Month` and `Week` zoom in and scroll (the mouse wheel, Shift + wheel or a swipe,
  or grab the empty days and drag), keeping the day in the middle of the view; `Today` jumps back. `Expand` (`E`)
  gives the chart the whole window and `Full screen` (`Shift F`) the whole screen; the how-to under the title folds
  away. Drag a lane to move its
  open sessions by whole weeks, its end to re-balance the course to finish by that day, ◆ to move the deadline; the
  end and ◆ also move with the arrow keys and Enter. Or pick a course and change it on the panel beside the chart,
  which shows its dates, deadline and spare days now and in the draft; `More options…` opens Reschedule for it.
  Nothing is stored on a drop: changes gather in a draft drawn over the plan as it is (a dashed line where the
  course was, moved sessions ringed, the days it moves by), and the bar at the bottom counts the courses and
  sessions it changes and the rules it breaks. `Review` lists every session old → new, `Discard` drops the draft and
  `Apply` stores it in one go, each change a history step, with Undo for all of them. A re-balance is worked out on
  the server while the course says so; Apply waits for it. Leaving for another section with a draft asks first.
  Under the chart stand the room before each deadline (how many more sessions of the course still fit, within the study
  time and the budget) and the order of the courses; `New course` and `Courses and labels` open here too.
- **Settings**: `/settings`, from ⚙ on every page, has the plan's limits, this browser's choices, the calendar
  connections, the addresses given to others and the plan file. ⚙ itself keeps the language, the theme and the switches.
- **Controls**: the toolbar keeps the view switch, the week navigation (the title opens a date picker), search,
  undo/redo and `＋ Event`; History, Trash, Reschedule, Calendars and Shortcuts live in the `⋮` menu, which
  on a phone also holds search, undo/redo and the view toggles.
- **The list**: a filter leaves what is open, done or overdue, and each day shows its hours of study. On an
  editable plan the rows have checkboxes: the ticked events can be marked done or not done, moved a day back, a
  day or a week forward, or sent to the trash together. A repeat is changed from its own card.
- **A free slot**: the event card of an open session finds the nearest time with no overlaps (repeats and your
  real calendar included), not on a weekend or a holiday and inside the weekly budget, trying the session's own
  hour first and then the times nearest to it; `Move here` takes it. A session that has not started is offered
  a later time only. A move inside the session's own week adds
  nothing to that week, so it is offered even when the week is over the budget. When the first slot inside the
  budget is in a later week than the first free one, the sooner slot is offered too, with the hours its week
  would come to. The card also copies a link to the event and opens Google Calendar with the event filled in.
- **Free windows**: `Insights` → `Week` lists what is left of the study time in the week on screen; a press starts a
  new event there. While a session is held, the windows lie over the side column: drop it on one, and it takes its own
  hour there or the nearest that fits. A window it does not fit is dimmed, and a drop beside the windows moves nothing.
- **Split a long session**: the scissors on the card of a session of an hour or more cut it in two on the half
  hour, the second part right after the first, to drag to another time. Both keep the title and notes; a lab, a
  repeat and a finished session stay whole. A chat does the same with `event.split`, on any days.
- **Less on screen, and on paper**: `⋮` → `Hide what is done` (key `X`) leaves the finished sessions out of the
  day, week and month views. `Print or PDF` prints the calendar alone, whole, without the toolbars and the side
  panel. The month view shows the hours of study of each day.
- **Help marks**: the `?` button in the header of every page (in the `⋮` menu on a phone and in the expanded
  calendar) shows a question mark next to the main features; a click on a mark opens a short note about the thing
  beside it. The choice is kept in the browser.
- **Icons only**: the `T` button next to `?` (in the `⋮` menu on a phone and in the expanded calendar) hides the
  word of every button that has an icon, so a toolbar takes less room. The word stays the button's name for a
  screen reader, and its tooltip shows it. Tooltips come a moment after the pointer rests on a button, at once
  along a toolbar and when the keyboard reaches it. The choice is kept in the browser.
- **Keyboard**: `Ctrl/⌘ K` or `/` searches events and commands (including the theme and the language), `?` lists
  the shortcuts: `D` `W` `M` `Y` `L` for the views, `5` for the work week, `+` `-` for the time scale, `E` to
  expand and `Shift F` for full screen, and the keys that pick and move several events.

Everything changed in the viewer is stored in `packages/plan-data/data/edits.json` (event patches, calendars,
added events, the trash) and applied on top of the generated schedule, so `pnpm run plan` never loses it.

## Languages

The interface is in Russian (`/ru/…`, the default), English (`/en/…`) and Spanish (`/es/…`), built with
[Paraglide JS](https://paraglidejs.com). Plan content (event titles, descriptions, calendar notes) and the
exported files are Russian only.

A URL without a language prefix redirects to `/ru/…`. The `/api/…` endpoints have no prefix.

- Messages live in `packages/i18n/messages/{ru,en,es}.json`; `packages/i18n/project.inlang/` holds the locale list and compiler options.
- `packages/i18n/src/paraglide/` is generated and git-ignored: never edit it.
- Dates and hours are formatted per locale in `packages/i18n/src/format.ts`.
- To review translations side by side, open the repo in [Fink](https://fink.inlang.com) or use the Sherlock
  extension in VS Code.

Styling is [Tailwind CSS](https://tailwindcss.com) v4; the color tokens and theme are in `packages/ui/src/theme.css`.

## How the plan is made

1. **Content** — `packages/plan-content/src/content.ts`: every course is a queue of sessions (title, 1 h or 2 h, description).
   Calendars and their colors are defined here too.
2. **Rules** — `packages/plan-content/src/schedule.ts` (`DEFAULT_CONFIG`): date ranges, holidays, slots, weekly budget.
   - Certificates: weekdays 12:00–14:00 from 23 Nov; a 2 h challenge lab always starts at 12:00.
   - From 4 Jan: 11:00 HF LLM → Practical Python, 12:00 HF Agents, Mon/Wed 13:00 Practical Python.
   - Saturday 10:00–12:00 buffer (free time), gym Tue/Thu 08:30–10:30 (recurring).
3. **Database** — `pnpm run plan` writes `packages/plan-data/data/plan.json`. The app, the API and the export all read this file.
   The script warns if any week goes over the budget.

To change the plan: edit content or rules → `pnpm run plan` → check it in the viewer → export.
You can also open any `plan.json` in the viewer (`Plan file`) without changing the project.

## Importing into a calendar

Use `Integrations` → `Export to calendar` in the viewer (separate calendars as a zip or one `.ics` each, or
everything as one `.ics` for a single calendar), or `pnpm run plan --ics`. Pick the calendar app under `Where to`
(Google Calendar, Outlook, Apple Calendar or another) and the dialog shows the import steps for it; the choice is
remembered. `Mark finished sessions` puts a ✓ before the title of every done session and stops it blocking time;
when its real length was logged, its notes start with it, `✓ 1:15 / 1:00` (took / planned). `Add a reminder` puts a
10-minute alarm on every timed session that is not done; the calendar app decides whether to keep it.

1. Create the calendars marked "создать календарь" (Gemini Certs, Practical Python, Личное).
2. Delete old future events from existing calendars, otherwise you get duplicates.
3. Import each `.ics` into the calendar with the same name:
   - Google Calendar: Settings → Import & export → Import.
   - Outlook: Add calendar → Upload from file.

## Keeping the plan in Google Calendar or Outlook

The planner can write the plan into Google Calendar, Outlook (Microsoft 365 or Outlook.com) or both, so a phone
shows it without importing or subscribing to anything. Each plan calendar becomes a calendar of its own in your
account, named the same. Remove an imported or subscribed copy of the plan first, or it shows twice. Both apps are
set up and watched from `Integrations` in the header (also in the `⋮` menu), which shows how each stands next to
the busy-time overlay and the export.

What goes where, the same for both apps:

- **Plan → app**: every change saved in the planner or through `POST /api/plan-update`, undo and redo included,
  is sent right away; a change made by `pnpm run plan` or the MCP server goes with the next round. A round runs when
  the planner opens, when it is shown again after a minute away, about every ten minutes while it is open, and on
  `Sync now`. A done session gets ✓ before its title, stops blocking time and starts its notes with how long it took.
- **App → plan**: an edit made in the app is taken into the plan by itself, like one made in the planner: a ✓
  typed before a title (or taken away), a new title, a single session moved, one repeat of a series moved or
  deleted, and a deleted session, which goes to the trash. Each is a step of the history marked with the calendar
  icon and the app's name, and a bar offers `Undo` for the latest ones; undoing writes the plan's version back.
- **Decisions**: an edit to something the planner changed too since it was last sent (the time of a session moved in
  both places, say) or one the plan cannot take waits in a bar over the calendar, `Changes from your calendars that
  need a decision`, and is left alone in the app until you pick `Keep plan` or `Use Google's` / `Use Outlook's`. A
  cleared title, a whole series moved in the app and notes edited there are not taken: the plan's version is written
  back the next time that event changes.

Each app needs an OAuth client of your own, made once; its dialog walks through it, each step with a link to its
page of the provider's console and the value to paste there. The client and the sign-in are kept in the untracked
`packages/plan-data/data/local.json`, readable only by you; `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and
`OUTLOOK_CLIENT_ID` / `OUTLOOK_CLIENT_SECRET` set the clients instead. What was written to each app and the changes
waiting for you are in the untracked `data/sync.json`. `Disconnect` signs out and leaves the calendars in the app;
connecting again picks them up. The app chooses the calendars' colours. Nothing is synced where the plan cannot be
edited (`PLAN_READONLY=1`).

Under `From the app`, a connection can also show the account's own calendars beside the plan, read-only. Their busy
events block placement (re-balance, a free slot, the MCP tool) and never count toward the budget, and neither the AI
chat nor the MCP server sees their titles. The web server reads them every ten minutes into the untracked
`data/account-calendars.json`; nothing is shown where the plan is read-only. Outlook reads with the sign-in it syncs
with; Google asks for a second sign-in that may read.

### Google Calendar

The app sees only the calendars it made (scope `calendar.app.created`) and your address, which names the connection;
it reads your other calendars only once you allow it under `From the app`. About ten minutes:

1. [Turn on the Google Calendar API](https://console.cloud.google.com/flows/enableapi?apiid=calendar-json.googleapis.com);
   Google offers to make a project for it.
2. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), `Get started`: any app name, your
   address as the support and contact address. As the audience, pick `Personal` when it is offered: only your own
   account can sign in, with no weekly sign-out and no verification (it cannot be changed later). Otherwise pick
   `External`, and under `Audience` either `Publish app` (Google shows an "unverified app" screen at sign-in:
   `Advanced` → `Go to …`) or add your account as a test user, which Google signs out every 7 days; the planner
   then asks to connect again, and nothing is lost meanwhile.
3. Under [Data access](https://console.cloud.google.com/auth/scopes), `Add or remove scopes`, paste
   `https://www.googleapis.com/auth/calendar.app.created` under `Manually add scopes`, add it to the table and save.
   To show your own calendars under `From the app`, add `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
   and `https://www.googleapis.com/auth/calendar.events.readonly` the same way.
4. Under [Clients](https://console.cloud.google.com/auth/clients), `Create client` of type **Web application**, with
   the address you open the planner at plus `/api/google/callback` (`http://localhost:3000/api/google/callback` for
   `pnpm run dev`) as its authorized redirect URI. Download the JSON Google offers: the secret is shown only then.
5. In the dialog, load that JSON (or paste the client ID and secret) and press `Save and connect`, then allow access
   on Google's page. The dialog says so when the file lacks the redirect URI of the page you are on.

### Outlook

Microsoft has no scope limited to the calendars an app made, so the app is granted `Calendars.ReadWrite` on the
whole account; the planner only ever reads and writes the calendars it made. About five minutes, in
[Microsoft Entra](https://entra.microsoft.com), with a work, school or personal Microsoft account:

1. Under App registrations, `New registration`, any name. For `Supported account types`, pick the option that
   includes personal Microsoft accounts.
2. In the same form, under `Redirect URI`, choose `Web` and enter the address you open the planner at plus
   `/api/outlook/callback` (`http://localhost:3000/api/outlook/callback` for `pnpm run dev`), then `Register`.
3. Under `Certificates & secrets`, add a `New client secret` and copy its **Value** (not the Secret ID): it is shown
   only once.
4. In the dialog, paste the `Application (client) ID` from the registration's `Overview` and the secret, press
   `Save and connect`, then allow access on Microsoft's page.

With a work or school account, an administrator may have to approve the app first. A Microsoft account without an
Outlook mailbox has no calendars to write to, and the dialog says so. Outlook cannot bring back a cancelled repeat
of a series, so undoing one deletes the series and writes it again.

## API

| Route | Response |
|---|---|
| `GET /api/plan` | The plan as JSON |
| `GET /api/ics/:calendarId` | One calendar as `.ics` (`certs`, `hfllm`, `hfagents`, `pypy`, `journey`, `personal`); add `?download=1` for an attachment, `?done=1` to mark finished sessions, `?alarm=10` for a reminder that many minutes before each start |
| `GET /api/ics/all` | Every calendar's events in one `.ics`; `?calendars=certs,hfllm` narrows it |
| `GET /api/shared/:secret.ics` | The calendar as an address from **Share the calendar** shows it: by default only when you are busy. Needs no sign-in |
| `GET /api/ics-zip` | All calendars in one zip |

Once deployed on a public URL, `/api/ics/:calendarId` can be added in your own Google Calendar or Outlook as a
subscription ("From URL"). It carries every title, so give others an address from **Share the calendar** (⚙ → All settings) instead:
it says only that you are busy until you allow more ([docs/specs/share.md](docs/specs/share.md)). The calendar then updates itself after each deploy, with no re-import and no duplicates.
Subscribed calendars are read-only; Outlook refreshes them about every 3 hours, Google does not say. Every event
carries its version (`SEQUENCE`, `LAST-MODIFIED`), counted up with each change in the untracked
`packages/plan-data/data/sync.json`, and a client that sends back the `ETag` gets `304` while nothing changed.
[docs/calendar-sync-research.md](docs/calendar-sync-research.md) compares the ways of keeping a calendar in step.

## For language models and tools

The plan is described so that a model can change it without guessing. Three documents come from
`packages/plan-domain` and are the same wherever they are served:

- **The guide** (`planGuide`): Markdown generated from the plan itself, with its calendars, the hours planned per
  week, the rules (budget, holidays, what is done stays), how to name things, how to add a course, how to mark a
  repeat and how to answer. It opens with the contract in five lines, its examples are dated from today, and the
  brief puts the plan in `<plan>` tags, the request in `<request>` tags after it and the contract once more at the
  end. Why: [docs/llm-integration-research.md](docs/llm-integration-research.md).
- **The schemas** (`PLAN_SCHEMA`, `UPDATE_SCHEMA`): JSON Schema of the plan file and of an update, with a
  description on every field.
- **The update** (`parseUpdate`, `previewUpdate`): `{ "summary": "…", "changes": [ … ] }`. The changes are the same
  `PlanChange` values the viewer stores, among them `course.add` (a calendar with all its sessions) and
  `events.add`; a new event may carry `"rrule": "FREQ=WEEKLY;BYDAY=TU,TH"`. The whole update is checked before any
  change is stored. Its preview lists the rules of the plan it breaks (`ruleWarnings`): they warn, the person decides.

| Way in | What it gives |
| --- | --- |
| `Plan file` → `AI chat` | Copy the brief, paste the answer, preview, apply. No network: the clipboard only |
| `GET /api/plan-guide` | The guide; `?brief=1` adds the plan, `&descriptions=1` keeps event notes |
| `GET /api/plan-schema` | `{ plan, update }`: both JSON Schemas |
| `GET /api/plan-accuracy` | How logged times compare with the plan, per course and kind, with each course's finish range; `?calendar=` keeps one course |
| `POST /api/plan-update` | Takes an update as JSON or as the text of a chat answer; `?dry=1` only reports what it would do. 422 names the change at fault, 403 on a read-only host |
| `GET /api/focus` | The shared Focus stopwatch and today's queue: everything a screen draws |
| `POST /api/focus` | One press (`start`, `pause`, `reset`, `finish`, `restore`, `rhythm`, `break`, `skip`) naming the revision it saw; 409 with the current snapshot when the stopwatch moved meanwhile |
| `GET /api/focus/events` | Server-sent events: the snapshot again after every change of the stopwatch or the plan |
| `pnpm run mcp` | An MCP server over stdio: tools `get_guide`, `get_plan`, `get_accuracy`, `get_notes`, `get_brief`, `preview_update`, `apply_update`, `rebalance_calendar`; resources `plan://guide`, `plan://plan`, `plan://schema/plan`, `plan://schema/update`; prompt `change_plan` |

`rebalance_calendar` works out a re-balance of one calendar and changes nothing itself. It returns the moves as
an update to pass to `preview_update` and `apply_update`, with the same report the dialog shows.

`.mcp.json` registers the MCP server for Claude Code in this repository, started by `scripts/mcp.sh`, which finds
nvm's Node when the app was not opened from a terminal. For another client, run
`pnpm --silent run mcp` from the repository root (`--silent` keeps stdout for the protocol). `pnpm run test`
checks that the schemas, the examples of the guide and the parser agree.

Every open page follows the plan on disk: a change made in another tab or window, the AI chat, the MCP server, a
calendar sync or `pnpm run plan` shows on the planner, the timeline, Focus and Progress within two seconds, without
a reload. A page out of sight checks again when it comes back.

## Structure

```
apps/web/                    TanStack Start shell: routes, server functions, /api/*; builds the services once
  src/routes/                index.tsx (planner; ?week=YYYY-MM-DD&view=day|week|month|year|list), timeline.tsx,
                             focus.tsx, dashboard.tsx, api/ (plan, plan-update, plan-accuracy, plan-schema,
                             plan-guide, focus, ics, ics-zip, calendar sign-in)
apps/mcp/                    the MCP server over stdio
apps/docs/                   the guide: a static site and the docs remote
apps/docs-harness/           a minimal host that tests the docs remote
apps/stand/                  the component stand (Storybook)
apps/apple/                  the Mac menu-bar app that shows the shared stopwatch (Swift; built with Xcode, not pnpm)
apps/desktop/                the planner's desktop window (Tauri, Rust): a window over the server's address
modules/planner/             Today, Plan, Courses and Settings pages, Feature-Sliced layers inside
modules/calendar-export/     export dialog
modules/dashboard/           progress page
packages/plan-domain/        the rules, pure TypeScript: core, insights, protocol, ics, sync, rebalance, focus, fixtures
packages/plan-content/       the courses (content.ts) and the schedule (schedule.ts)
packages/plan-service/       ports, use cases, failures as values; ./testing for tests
packages/plan-data/          the adapters (files, iCal, HiGHS, Google, Outlook), data/, and `pnpm run plan`
packages/docs-contract/      the docs remote's public contract
packages/remote-host/        loading a federated module into a React host
packages/i18n/               messages, Paraglide output, format.ts
packages/ui/                 the UI kit and the theme
```

The rules for what may import what are in [docs/architecture.md](docs/architecture.md).

Times are stored as Europe/Minsk wall-clock strings (`2026-11-23T12:00`, UTC+3, no DST) and handled as
UTC-naive values, so the server and any browser agree regardless of their own time zone.
