# A desktop version of the planner

The owner wants the planner as a desktop app **next to** the web app, not instead of it: the same planner in its own
window, with its own icon, while the browser version keeps working. The menu-bar app (`apps/apple`) stays what it is,
with one change: where it opens the planner. While the desktop app is running, a link from the menu-bar app opens
there; while it is not, the link opens in the browser as today.

The server is not part of the desktop app. In development the planner's server is the local one (`pnpm run dev`, with
the MCP server and the API beside it); once the planner is deployed, production builds talk to the deployed server.
Today only the local one exists.

## Goals

- A separate desktop app, `apps/desktop`, that shows the planner in its own window.
- A development build shows the local planner; a production build shows the deployed one.
- The menu-bar app opens the planner in the desktop app when that app is running, and in the browser otherwise.
- A link to one session (`?event=<uid>`) lands on that session in either place.

## Non-goals

- Working without a server, or offline.
- A server, a copy of the plan, or any planning rule inside the desktop app.
- A tray icon, a floating timer or reminders in the desktop app: those are the menu-bar app's.
- Auto-update, notarization, an installer for other people. The app is built and run on this Mac.
- Windows and Linux builds now. Nothing in the design may rule them out later.

## Anti-goals

- The menu-bar app starting the desktop app by itself. It only uses one that is already running.
- A second place where the server's address is typed and can drift. The address is fixed when the app is built.
- A link that can make the desktop app load an arbitrary site.

## Constraints

- A new application lives in its own worktree and branch (`feat/desktop-app`, from `develop`).
- `apps/apple`: Swift 6, no third-party packages, one type per file, strings in ru, en and es. Its behaviour is ruled
  by `docs/specs/desktop-app.md`: the rule changes before the code.
- The workspace layer rule: `apps/desktop` is `type:app`. It imports no workspace package, because the page comes
  from the server.
- Rust is not installed on this Mac. Tauri needs it (`rustup`), and that install is part of the work.
- Like `apps/apple`, the desktop app is not built by `pnpm run build`, `pnpm run test` or CI.
- The guide (`apps/docs`) follows the code: a new app is told there or put on the `guide-coverage` skill's untold list.

## Approaches

**Which shell.** (a) An installed web app from Safari or Chrome: no code, but not a separate app the menu-bar app can
tell apart from the browser. (b) A second Swift target with the system web view: no new toolchain, Mac only.
(c) Tauri: a small app, cross-platform later, needs Rust. (d) Electron: carries its own browser and Node, about
150 MB. The owner picked **(c) Tauri**.

**Where the server is.** (a) Bundled inside the desktop app: self-contained, but it would hold its own copy of the plan
beside `packages/plan-data/data`, the menu-bar timer would die when the app quits, and a deployed server leaves nothing
to bundle. (b) The app starts the local server when nothing answers: process-starting code that is dead weight after a
deploy. (c) A window over an address fixed at build time: development → the local dev server, production → the deployed
server. The owner picked **(c)**: the local server is alive whenever development is, and production builds go to
deployed servers.

**When the menu-bar app uses the desktop app.** (a) When it is installed: the menu-bar app would launch it. (b) When it
is running: links follow where the owner already works. The owner picked **(b)**.

## The desktop app (`apps/desktop`, `@lc/desktop`)

- Tauri 2. One window titled "Learning Curve" that loads the planner from the server's address. The window's size and
  place are kept between runs.
- **The address is fixed at build time.** There are three ways to run it:
  - `nx run @lc/desktop:dev` (`tauri dev`) loads `http://localhost:3000`, for working on the shell itself. It is not a
    bundled app: links and the menu-bar app's check are not expected to reach it.
  - `nx run @lc/desktop:build-local` builds a bundled `Learning Curve.app` that loads `http://localhost:3000`. **This is
    the app the owner uses until the planner is deployed**, and the one the hand checks below run against. It does not
    start the planner: `pnpm run dev` is already running in development.
  - `nx run @lc/desktop:build` builds the same bundle for a deployed planner. It reads the address from the environment
    variable `LC_DESKTOP_URL` and fails with a clear message when it is unset or is not an `https` address.
  - Both bundles have the same bundle id and link scheme, so the menu-bar app knows one desktop app. Only one of them
    is installed at a time (my call: two ids would make the menu-bar app choose between them for no gain).
- **Signing in is out of scope.** No deployed planner and no accounts exist yet (MAC-sign-in is still planned). The
  production build is "check the address and build"; how the window signs in is designed with the deployment.
- **The page gets no native powers.** The remote page is given no Tauri commands; the web app does not know it runs in a
  desktop window and is not changed.
- **One instance.** Starting the app again, or opening a link, brings the running one forward.
- **Links in.** The app registers the scheme `learningcurve-planner`:
  - `learningcurve-planner://open` shows the window on the planner.
  - `learningcurve-planner://open?event=<uid>` shows the window on `<address>/?event=<uid>`, the same address the
    menu-bar app opens in the browser.
  - A link carries no address and no path. Anything else in it is ignored, and an unknown link only brings the window
    forward.
- **Links out.** A link to another site (a course page, a module page) opens in the default browser, not in the window.
- **Closing the window** hides it and the app keeps running, as Mac apps do; ⌘Q quits. A link or a click on the Dock
  icon shows the window again. So "running" for the menu-bar app means "not quit".
- **When the server does not answer**, the window shows a bundled page: the address it tried, and a Retry button. It
  retries by itself every few seconds. Text in ru, en and es, picked by the system language.
- **Its rules get their own spec**, `docs/specs/planner-window.md`, with the prefix `WIN` (the `rule-specs` skill):
  the address is built in, one instance, a link carries no address, links out go to the browser, closing hides, the
  page shown when the server does not answer. `docs/specs/desktop-app.md` stays the menu-bar app's.
- "Another site" for links out is anything off the built-in address's origin.
- Bundle id `com.learningcurve.planner`. The icon is the menu-bar app's curve (`apps/apple/Config/AppIcon.swift` draws
  it; export the sizes Tauri needs from it).

## The menu-bar app (`apps/apple`)

- New rule in `docs/specs/desktop-app.md`, written before the code:
  **MAC-open-planner** — While the desktop app is running, "open the planner" and "open this session" open in it;
  otherwise they open in the browser. The menu-bar app never starts the desktop app.
- `FocusKit/Client/PlannerLink.swift`: a pure function from (the server's address, an optional event uid, whether the
  desktop app is running) to the URL to open: the `learningcurve-planner://open…` link, or the `http(s)` address as
  `AppSettings.planner(event:)` builds it today. Tested in `FocusKitTests`; the rule pins to those tests.
- `Mac/`: one small type asks the system whether an app with the bundle id `com.learningcurve.planner` is running
  (`NSRunningApplication`) and opens what `PlannerLink` answers. The four places that open the planner today
  (`StatusMenu`, `TimerMenu`, `SessionRow`, `SessionMenu`) go through it.
- No new setting and no new string. MAC-link still holds: nothing new reaches the menu-bar app.
- The two apps can point at different servers (the menu-bar app's address is typed in its Settings, the desktop app's is
  built in). This is accepted: in development both are `localhost:3000`, and a production desktop build is paired with a
  menu-bar app set to the same deployed address.

## Workspace

- `apps/desktop/package.json` (`@lc/desktop`, `nx.tags: ["type:app", "scope:desktop"]`, `@tauri-apps/cli` as a dev
  dependency through the catalog), `apps/desktop/src-tauri/` (the Rust crate, `tauri.conf.json`, the bundled
  "not reachable" page), `apps/desktop/README.md`.
- Nx targets `dev`, `build` and `test` (`cargo test`), run on demand only. `scripts/check-graph.ts` must still pass.
- `CLAUDE.md`, `docs/architecture.md` (the apps table and the tree) and the guide or the `guide-coverage` untold list
  name the new app in the same change.

## Added at approval (2026-12-07)

The owner approved the design and added five requirements. The reading of each is the writer's, to be corrected:

- **Separation of concerns.** The shell knows the address, the window and links; the web app knows the planner; the
  menu-bar app knows the stopwatch and where to open the planner. None reaches into another: no shared code between
  the Rust crate, the Swift package and the web app beyond the two link formats, each written down in its spec.
- **More than one app.** The repository now holds several clients of one server (web, desktop window, menu-bar app, a
  watch app later). `docs/architecture.md` gets a short section naming each client, what it owns, and how one opens
  another (the link schemes), so the next client is added by the same pattern. In the menu-bar app the choice of where
  to open the planner is one type, so another target is one more case and not another `if` at four call sites.
- **Skills.** A project skill for the desktop window (`.claude/skills/planner-window`): when to open it, how to build
  and run the three targets, the rules that shape the code, what to verify by hand. `guide-coverage` and `rule-specs`
  learn the new app and its spec. Written with the `writing-skills` discipline.
- **Documentation.** `CLAUDE.md`, `docs/architecture.md`, `apps/desktop/README.md`, `apps/apple/README.md`, both specs,
  and the guide (`apps/docs`): a chapter or a section on the desktop window, not only a line on the untold list.
- **The stand follows.** What the desktop app draws itself, the "not reachable" page, is shown in the component stand
  (`apps/stand`, `docs/component-stand.md`) in its states and three languages, so it is reviewed where every other
  piece of UI is. The builder finds how the stand takes a page that is plain HTML inside the Rust crate; if it cannot
  without breaking the layer rule, the page is shown through a story that loads the same file, and that is said in
  the stand's document.

## Checks

- Rust unit tests: a link becomes the right address (`open`, `open?event=`, a link with extra parts, an unknown link);
  the build-time address is refused when it is missing or not `https`.
- Swift tests for `PlannerLink`: running and not running, with and without an event, an event uid that needs escaping.
- By hand, with `pnpm run dev` up and the `build-local` bundle: the window shows the planner; an edit made in the browser shows in the
  window after a reload and the other way round; with the desktop app running, the menu-bar app's four places open in
  it and a session link opens that session's dialog; after ⌘Q the same four open the browser; with the dev server
  stopped the window shows the "not reachable" page and recovers when the server is back.
- `pnpm run check`, `pnpm exec nx run @lc/apple:swift-test`, `pnpm exec nx run @lc/apple:xcode-build`,
  `node .claude/skills/guide-coverage/scripts/check-guide.mjs`.

## Left to the builder

- How Tauri 2 is configured for a remote page in development and in a build (`devUrl`, a remote `frontendDist`, or a
  window created in Rust with an external URL), and how the bundled page takes over when the server does not answer.
  Check the current Tauri documentation rather than memory.
- The plugins for the link scheme, the single instance and the window's kept size, and their versions.
- **To verify early, because they may change the design:** in the window, do downloads work (the calendar export, the
  zip), and does connecting Google or Outlook work? Google refuses sign-in inside embedded web views. If either fails,
  that action opens in the default browser; the server keeps the tokens, so the window sees the connection after a
  reload. Report what was found before building around it.
- The wording of the "not reachable" page.
