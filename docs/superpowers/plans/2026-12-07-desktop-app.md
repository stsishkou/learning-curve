# Desktop Window of the Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A separate Tauri app, `apps/desktop`, that shows the planner in its own window, and a menu-bar app that opens the planner there while it runs and in the browser otherwise.

**Architecture:** The Tauri app holds no server and no plan rule. Its window starts on a small bundled page that probes the server address built into the app and replaces itself with the planner when it answers. Rust owns the address, the link scheme, one instance, hide-on-close and sending other sites to the browser; the remote page gets no native access. The menu-bar app gets one pure function (which URL to open) and one type that asks the system whether the desktop app is running.

**Tech Stack:** Tauri 2 (Rust stable via rustup, `@tauri-apps/cli`), plugins `tauri-plugin-single-instance` (feature `deep-link`), `tauri-plugin-deep-link`, `tauri-plugin-window-state`, `tauri-plugin-opener`; plain HTML and JS for the bundled page (`node --test`); Swift 6 / Swift Testing in `apps/apple`; Storybook 10 in `apps/stand`.

**Spec:** `docs/superpowers/specs/2026-12-07-desktop-app-design.md`

**Worktree:** `/Users/Stanislau_Tsishkou/Study/AIJourney/learning-curve__worktrees/desktop`, branch `feat/desktop-app`. All paths below are relative to it.

## Global Constraints

- No server, no copy of the plan, no planning rule in `apps/desktop`. It imports no workspace package (`nx.tags: ["type:app", "scope:desktop"]`); `node scripts/check-graph.ts` must pass.
- The remote page gets no Tauri command: no capability names a remote URL, and the crate registers no `invoke_handler`.
- A link into the desktop app carries no address and no path. Scheme `learningcurve-planner`, bundle id `com.learningcurve.planner`.
- The address is fixed when the app is built: `http://localhost:3000` for `dev` and `build-local`; `LC_DESKTOP_URL` (must be `https`) for `build`.
- `apps/apple`: Swift 6, no third-party packages, one type per file, no new setting, no new string. The rule goes into `docs/specs/desktop-app.md` before the code. The menu-bar app never starts the desktop app.
- The desktop app's own rules live in `docs/specs/planner-window.md`, prefix `WIN`, in the format of the `rule-specs` skill (open it before writing a rule): one sentence, a status, a `Pin:` to the test.
- `apps/desktop` is not part of `pnpm run build`, `pnpm run test` or CI. `pnpm run check` must still pass (Oxlint and Oxfmt see its JS and JSON).
- Text a person reads in the bundled page exists in ru, en and es. Code, docs and commit messages are English; commits are Conventional Commits (`feat(desktop): …`, `feat(apple): …`, `docs: …`), staged by path, never `git add packages` or `git add .`.
- Comments only where they say why.
- Product name `Learning Curve Planner` (ruling: the design says `Learning Curve.app`, but the menu-bar app is `LearningCurve.app` and the two would be indistinguishable in Spotlight). The window's title stays `Learning Curve`.
- Tauri facts checked against the documentation on 2026-12-07: `frontendDist` may be a folder; a remote page has no IPC without a capability with `remote.urls`; schemes are registered under `plugins.deep-link.desktop.schemes`; **on macOS a deep link reaches only a bundled app installed in `/Applications`**; single-instance is registered first; `tauri build` takes `--config <json or file>`, `--debug` and `--features`. Not confirmed there, verify on docs.rs before use: `WebviewWindowBuilder::on_navigation`, new-window handling, `RunEvent::Reopen`, `WindowEvent::CloseRequested` with `prevent_close`.

## Review Focus

1. A link with extra parts (`learningcurve-planner://open?event=a&to=https://evil.example`, `learningcurve-planner://evil.example/x`) must never change which site the window shows. Test in Task 3.
2. An event uid that needs escaping (`a b&c=d#e`, Cyrillic), an empty one and a very long one: the first lands on that event, the other two open the planner's front page. Tests in Tasks 3 and 5.
3. `LC_DESKTOP_URL` given as `https://plan.example.com/`, with a path, with `user:pass@`, or as `http://localhost.evil.example`: a trailing slash is trimmed, the other three are refused. Test in Task 1.
4. A page on the same host but another port or scheme (`http://localhost:6006`, the stand) is another site and opens in the browser. Test in Task 3.
5. A link that arrives while the server is down: when the server comes back the window lands on the linked session, not on the front page. Test in Task 2.

---

### Task 1: The crate, the built-in address, a window on a bundled page

**Files:**
- Create: `apps/desktop/package.json`, `apps/desktop/README.md` (build and run only; Task 6 completes it), `apps/desktop/.gitignore` (`src-tauri/target`, `src-tauri/gen`)
- Create: `apps/desktop/src-tauri/Cargo.toml`, `build.rs`, `tauri.conf.json`, `icons/`, `src/main.rs`, `src/lib.rs`, `src/address.rs`
- Create: `apps/desktop/ui/index.html` (a placeholder line of text; Task 2 replaces it)
- Create: `docs/specs/planner-window.md`
- Modify: `pnpm-workspace.yaml` (catalog: `@tauri-apps/cli`, latest 2.x), `.oxlintrc.json` / Oxfmt ignore if `target` or `gen` are picked up

**Interfaces:**
- Produces, in `src/address.rs` (also compiled into `build.rs` with `#[path = "src/address.rs"] mod address;`):
  - `pub const LOCAL: &str = "http://localhost:3000";`
  - `pub fn checked(given: Option<&str>, local: bool) -> Result<String, String>`: the address with no trailing slash. `local == true` and `given == None` → `LOCAL`. `local == true` accepts `http` only for host `localhost` or `127.0.0.1`, and any `https`. `local == false` requires `given` and `https`. Refused always: a path other than `/`, a query, a fragment, user info, a missing host. The `Err` is the sentence the build prints.
  - `pub fn built_in() -> &'static str`: `env!("LC_DESKTOP_ADDRESS")`, which `build.rs` sets with `cargo:rustc-env` from `checked(env LC_DESKTOP_URL, cfg!(feature = "local"))`; `build.rs` panics with the `Err` text and emits `cargo:rerun-if-env-changed=LC_DESKTOP_URL`.
- Produces: cargo feature `local`; Nx targets on `@lc/desktop`: `dev` (`tauri dev --features local`), `test` (`cargo test --features local` in `src-tauri`, then `node --test ui/` once Task 2 adds it).

- [ ] **Step 1: Install the toolchain.** `rustup` is absent: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y`, then `rustc --version` prints a stable version ≥ 1.94. Xcode is already installed.
- [ ] **Step 2: Write `docs/specs/planner-window.md`** with the header the other specs use (Reviewed, Prefix: WIN) and the rule **WIN-address** (planned): "The address the window shows is fixed when the app is built: the local planner for a local build, and an `https` address named at build time otherwise." Pin it to the tests of Step 3.
- [ ] **Step 3: Write the failing tests** in `src/address.rs`:

```rust
#[test] fn a_local_build_defaults_to_the_local_planner() { assert_eq!(checked(None, true).unwrap(), "http://localhost:3000"); }
#[test] fn a_production_build_needs_an_address() { assert!(checked(None, false).is_err()); }
#[test] fn a_production_build_refuses_http() { assert!(checked(Some("http://plan.example.com"), false).is_err()); assert!(checked(Some("http://localhost:3000"), false).is_err()); }
#[test] fn a_trailing_slash_is_trimmed() { assert_eq!(checked(Some("https://plan.example.com/"), false).unwrap(), "https://plan.example.com"); }
#[test] fn a_port_is_kept() { assert_eq!(checked(Some("https://plan.example.com:8443"), false).unwrap(), "https://plan.example.com:8443"); }
#[test] fn a_path_a_query_and_user_info_are_refused() {
    for bad in ["https://plan.example.com/app", "https://plan.example.com/?a=1", "https://u:p@plan.example.com", "https://", "plan.example.com", ""] {
        assert!(checked(Some(bad), false).is_err(), "{bad}");
    }
}
#[test] fn local_http_is_only_for_this_machine() {
    assert!(checked(Some("http://127.0.0.1:3000"), true).is_ok());
    assert!(checked(Some("http://localhost.evil.example"), true).is_err());
    assert!(checked(Some("http://192.168.1.5:3000"), true).is_err());
}
```

- [ ] **Step 4: Scaffold the crate so the tests compile and fail**, then implement `checked` (parse with the `url` crate, which Tauri already depends on). `tauri.conf.json`: `productName` "Learning Curve Planner", `identifier` "com.learningcurve.planner", `build.frontendDist` "../ui", no `devUrl`, `app.windows` empty (the window is made in Rust), `app.security.capabilities` empty, `bundle.targets` "app". `lib.rs` creates one window labelled `main`, titled "Learning Curve", 1280×860, on `WebviewUrl::App("index.html")`. Icons: render the sizes `tauri icon` needs from the menu-bar app's icon in `apps/apple/Mac/Assets.xcassets` (its largest PNG as the source).
- [ ] **Step 5: Verify.** `pnpm install`; `pnpm exec nx run @lc/desktop:test` → all address tests pass. `LC_DESKTOP_URL=http://x.example cargo build --manifest-path apps/desktop/src-tauri/Cargo.toml` → fails with the `Err` sentence. `pnpm exec nx run @lc/desktop:dev` → a window with the placeholder text. `node scripts/check-graph.ts && pnpm run check` → pass.
- [ ] **Step 6: Set WIN-address to (holds), commit.** `git add apps/desktop docs/specs/planner-window.md pnpm-workspace.yaml pnpm-lock.yaml` (plus any lint config touched); `feat(desktop): a tauri shell with the planner's address built in`.

### Task 2: The bundled page, and the stand that shows it

**Files:**
- Create: `apps/desktop/ui/index.html`, `apps/desktop/ui/page.js`, `apps/desktop/ui/page.css`, `apps/desktop/ui/page.test.js`
- Modify: `apps/stand/.storybook/main.ts` (`staticDirs`: `{ from: '../../desktop/ui', to: '/desktop-window' }`), create `apps/stand/src/story/desktop/PlannerWindow.stories.tsx` (follow the folder convention the neighbouring stories use), `docs/component-stand.md`
- Modify: `docs/specs/planner-window.md`

**Interfaces:**
- Consumes: nothing from Rust but its query string.
- Produces: the page's query, which Task 3 builds: `index.html?to=<percent-encoded absolute planner URL>`. For the stand only: `&lang=ru|en|es` (overrides the system language) and `&state=opening|down` (shows that state and probes nothing).
- Produces, exported from `ui/page.js` (an ES module with `// @ts-check` and JSDoc types):
  - `readQuery(search: string): { to: URL | null, lang: 'ru'|'en'|'es'|null, state: 'opening'|'down'|null }`: `to` is null unless it parses as `http:` or `https:`.
  - `language(preferred: readonly string[], forced: string | null): 'ru'|'en'|'es'`: first of `preferred` whose primary subtag is ru, en or es; `en` otherwise.
  - `texts(lang): { opening, title, detail(address), retry }` with exactly:
    - en: "Opening the planner…", "Can't reach the planner", "Tried {address}. It will try again by itself.", "Try again"
    - ru: "Открываем планировщик…", "Планировщик недоступен", "Адрес: {address}. Попытка повторится сама.", "Повторить"
    - es: "Abriendo el planificador…", "No se puede abrir el planificador", "Dirección: {address}. Se volverá a intentar solo.", "Reintentar"
  - `run(doc, win, probe)`: shows `opening`; calls `probe(to.origin)` (default: `fetch(origin, { mode: 'no-cors', cache: 'no-store' })` with a 4 s abort); on success `win.location.replace(to.href)`; on failure shows `down` with the origin as the address and retries every 5 s and on the button. `to` is kept across retries.

- [ ] **Step 1: Add rules to the spec** (planned): **WIN-unreachable** "While the server does not answer, the window shows the address it tried and a retry button, and retries by itself every five seconds." **WIN-kept-target** "When the server answers again, the window opens what was asked for before it stopped answering." **WIN-languages** "The window's own page is in Russian, English or Spanish by the system language, and English otherwise."
- [ ] **Step 2: Write the failing tests** in `ui/page.test.js` (`node:test`, `node:assert/strict`; `run` gets a fake `doc`, `win` and `probe`, and `mock.timers` for the 5 s):

```js
test('to must be http or https', () => {
  assert.equal(readQuery('?to=javascript%3Aalert(1)').to, null)
  assert.equal(readQuery('?to=http%3A%2F%2Flocalhost%3A3000%2F%3Fevent%3Da%2520b').to.href, 'http://localhost:3000/?event=a%20b')
})
test('language falls back to English', () => {
  assert.equal(language(['de-DE', 'ru-BY'], null), 'ru'); assert.equal(language(['de'], null), 'en'); assert.equal(language(['ru'], 'es'), 'es')
})
test('every language has every text', () => { /* for ru, en, es: four non-empty strings, detail contains the address */ })
test('a server that answers is opened at once', async () => { /* probe resolves → win.location.replace called once with to.href */ })
test('a server that is down shows its address and is tried again', async () => { /* probe rejects → doc shows title and origin; tick 5000 → probe called twice */ })
test('the linked session survives the wait', async () => { /* to = …/?event=u1; probe rejects, then resolves after tick → replace(…/?event=u1) */ })
test('a forced state probes nothing', async () => { /* ?state=down → probe not called */ })
```

- [ ] **Step 3: Run** `node --test apps/desktop/ui/` → fails (module missing).
- [ ] **Step 4: Implement** `page.js`, `index.html` (loads `page.css` and `page.js` as a module, calls `run(document, window)`), `page.css` (centred, system font, follows `prefers-color-scheme`, no external resource). Add `node --test ui/` to the `test` target.
- [ ] **Step 5: The stand.** Add the static folder and one stories file with four stories, each an `<iframe title=… src="/desktop-window/index.html?…">` filling the canvas: Opening (`state=opening&lang=en`), Not reachable in en, ru and es (`state=down&lang=…&to=http%3A%2F%2Flocalhost%3A3000%2F`). Add a short section to `docs/component-stand.md`: the desktop window's page is plain HTML owned by `apps/desktop`; the stand serves the same files as static content and frames them, so no app imports another.
- [ ] **Step 6: Verify.** `pnpm exec nx run @lc/desktop:test` → pass. `pnpm run stand:test` → pass (both themes). `pnpm run stand`, open the four stories and look at each in light and dark. `pnpm exec nx run @lc/desktop:dev` → the window shows "Opening the planner…" forever (no `to` yet: with `to` null the page stays on `opening`; assert that in a test too).
- [ ] **Step 7: Set the three rules to (holds) with their pins, commit:** `feat(desktop): the window's own page while the planner does not answer`.

### Task 3: The shell's behaviour

**Files:**
- Create: `apps/desktop/src-tauri/src/link.rs`, `src/outside.rs`
- Modify: `src/lib.rs`, `Cargo.toml` (the four plugins, latest 2.x; `tauri-plugin-single-instance` with `features = ["deep-link"]`), `tauri.conf.json` (`plugins.deep-link.desktop.schemes: ["learningcurve-planner"]`)
- Modify: `docs/specs/planner-window.md`

**Interfaces:**
- Consumes: `address::built_in()`; the page's `?to=` from Task 2.
- Produces, in `link.rs`:
  - `pub const SCHEME: &str = "learningcurve-planner";`
  - `pub enum Link { Planner, Event(String) }`
  - `pub fn parse(url: &str) -> Option<Link>`: `Some` only for scheme `SCHEME` and host `open` (both compared without case). `Event(uid)` when the query has a non-empty `event` of at most 200 characters after decoding; `Planner` otherwise. Every other part of the link is ignored. `None` for anything else.
  - `pub fn planner_url(address: &str, link: &Link) -> String`: `"{address}/"` or `"{address}/?event={uid percent-encoded}"`.
  - `pub fn page_url(target: &str) -> String`: `"index.html?to={target percent-encoded}"`.
- Produces, in `outside.rs`: `pub fn is_outside(url: &str, address: &str) -> bool`: false for the app's own pages (`tauri:` scheme, or host `tauri.localhost`), and for a URL whose scheme, host and port equal the address's; true otherwise, including a URL that does not parse.

- [ ] **Step 1: Add rules** (planned): **WIN-link** "The link `learningcurve-planner://open` shows the window on the planner, and with `?event=<uid>` on that session; nothing else in a link is read." **WIN-one** "A second start or a link brings the running app forward instead of starting another." **WIN-outside** "A link to another site opens in the default browser, never in the window." **WIN-close** "Closing the window hides it and the app keeps running until it is quit; the Dock icon or a link shows it again." **WIN-no-native** "The planner's page is given no native command."
- [ ] **Step 2: Write the failing tests.**

```rust
// link.rs
#[test] fn open_shows_the_planner() { assert!(matches!(parse("learningcurve-planner://open"), Some(Link::Planner))); }
#[test] fn an_event_is_read() { assert!(matches!(parse("learningcurve-planner://open?event=u1"), Some(Link::Event(u)) if u == "u1")); }
#[test] fn the_scheme_and_host_ignore_case() { assert!(parse("LearningCurve-Planner://OPEN").is_some()); }
#[test] fn nothing_else_in_a_link_is_read() {
    let link = parse("learningcurve-planner://open/x/y?event=a&to=https%3A%2F%2Fevil.example&address=https://evil.example#f").unwrap();
    assert_eq!(planner_url("https://plan.example.com", &link), "https://plan.example.com/?event=a");
}
#[test] fn other_links_are_not_ours() { for bad in ["learningcurve-planner://evil.example/x", "learningcurve://focus?session=u1", "https://plan.example.com", ""] { assert!(parse(bad).is_none(), "{bad}"); } }
#[test] fn an_empty_or_huge_event_opens_the_planner() {
    assert!(matches!(parse("learningcurve-planner://open?event="), Some(Link::Planner)));
    assert!(matches!(parse(&format!("learningcurve-planner://open?event={}", "a".repeat(201))), Some(Link::Planner)));
}
#[test] fn an_event_is_escaped_once() {
    let link = parse("learningcurve-planner://open?event=a%20b%26c%3Dd%23e").unwrap();
    assert_eq!(planner_url("http://localhost:3000", &link), "http://localhost:3000/?event=a%20b%26c%3Dd%23e");
    let ru = parse("learningcurve-planner://open?event=%D1%83%D1%80%D0%BE%D0%BA").unwrap();
    assert_eq!(planner_url("http://localhost:3000", &ru), "http://localhost:3000/?event=%D1%83%D1%80%D0%BE%D0%BA");
}
#[test] fn the_page_carries_the_target() { assert_eq!(page_url("http://localhost:3000/?event=a%20b"), "index.html?to=http%3A%2F%2Flocalhost%3A3000%2F%3Fevent%3Da%2520b"); }

// outside.rs
#[test] fn the_planner_and_the_apps_own_page_stay() {
    assert!(!is_outside("http://localhost:3000/focus?x=1", "http://localhost:3000"));
    assert!(!is_outside("tauri://localhost/index.html?to=x", "http://localhost:3000"));
}
#[test] fn another_port_scheme_or_host_goes_out() {
    for url in ["http://localhost:6006/", "https://localhost:3000/", "http://localhost.evil.example:3000/", "https://www.skills.google/x", "mailto:a@b.c", "not a url"] {
        assert!(is_outside(url, "http://localhost:3000"), "{url}");
    }
}
```

- [ ] **Step 3: Run** `pnpm exec nx run @lc/desktop:test` → the new tests fail; implement `link.rs` and `outside.rs` until they pass.
- [ ] **Step 4: Wire `lib.rs`.** One function `show(app, link: &Link)`: un-hide, un-minimise and focus the `main` window and navigate it to `page_url(planner_url(built_in(), link))`. Then:
  - single-instance registered first; its callback calls `show` with the link found in the arguments, or `Link::Planner`;
  - deep-link `on_open_url` → `parse` each URL → `show`; an unparsed URL only brings the window forward; the URL the app was started with (`get_current`) is handled the same way;
  - the window starts on `page_url(planner_url(built_in(), &Link::Planner))`;
  - window-state plugin, window created hidden and shown after the state is restored;
  - navigation: when `is_outside(url, built_in())`, open it with the opener plugin and refuse the navigation; a new-window request (`target="_blank"`) for an outside URL goes to the opener too, for the planner's own URL it navigates the main window;
  - close request → prevent, hide; Dock reopen → show the window as it was (no navigation);
  - menu: the default app menu plus View → Reload (⌘R) that navigates to the page for the window's current planner URL, so a reload of a dead server lands on the bundled page;
  - no `invoke_handler`, no capability file.
  Verify each API named "not confirmed" in Global Constraints on docs.rs for the installed Tauri version before using it; where one does not exist, find the equivalent and note it in `apps/desktop/README.md`.
- [ ] **Step 5: Verify by hand with `pnpm run dev` up and `nx run @lc/desktop:dev`:** the planner shows; a course link opens the browser; ⌘W hides and the Dock icon brings it back on the same page; stop the dev server and press ⌘R → the "can't reach" page; start it → the planner returns by itself; the window's size and place survive a restart. In the web inspector `window.__TAURI_INTERNALS__?.invoke` on the planner's page is absent or refuses a call (WIN-no-native: pin it to this hand check, named as such in the spec, since no unit test can hold it).
- [ ] **Step 6: Set the rules to (holds) with pins, commit:** `feat(desktop): links in, links out, one instance and a window that hides`.

### Task 4: The bundles, and the two things that may change the design

**Files:**
- Modify: `apps/desktop/package.json` (targets), `apps/desktop/README.md`

**Interfaces:**
- Produces Nx targets:
  - `build-local`: `tauri build --debug --features local --bundles app` → `src-tauri/target/debug/bundle/macos/Learning Curve Planner.app`
  - `install-local`: depends on `build-local`; replaces `/Applications/Learning Curve Planner.app` with that bundle (`ditto`). Needed because macOS delivers a link only to a bundle in `/Applications`.
  - `build`: `tauri build --bundles app`; fails in `build.rs` unless `LC_DESKTOP_URL` is an `https` address.

- [ ] **Step 1: Add the targets.** If `--bundles app` is not accepted by the installed CLI, `bundle.targets: "app"` in the config already limits it: drop the flag.
- [ ] **Step 2: Verify the bundles.** `pnpm exec nx run @lc/desktop:build` with no `LC_DESKTOP_URL` → fails with the address sentence. `LC_DESKTOP_URL=https://plan.example.com pnpm exec nx run @lc/desktop:build` → builds; opening it shows the "can't reach" page with `https://plan.example.com`. `pnpm exec nx run @lc/desktop:install-local`, open the app from `/Applications` → the planner.
- [ ] **Step 3: Verify links** against the installed bundle: `open 'learningcurve-planner://open'` with the app quit → it starts on the planner; with it hidden → the window comes forward; `open 'learningcurve-planner://open?event=<a real uid from GET /api/plan>'` → that session's dialog; `open 'learningcurve-planner://open?event=x&to=https://example.com'` → still the planner; with the dev server stopped, the session link → "can't reach", then the session's dialog once the server is back.
- [ ] **Step 4: Check downloads and calendar sign-in in the window** (the design's "verify early"): the calendar export and any zip download from the planner; the Google and the Outlook connect buttons. For each that fails, the fix is on the shell's side and small: a download handler that saves to `~/Downloads`, and treating the provider's sign-in host as outside so it opens in the browser. Apply it with a test in `outside.rs` or a line in the hand checks, add a `WIN-` rule for it, and write what was found into `apps/desktop/README.md` under "Known limits". If a fix would need a change to `apps/web`, stop and report instead: the design says the web app is not changed.
- [ ] **Step 5: Commit:** `feat(desktop): local and production bundles`.

### Task 5: The menu-bar app opens the planner where it is

**Files:**
- Modify: `docs/specs/desktop-app.md` (first)
- Create: `apps/apple/FocusKit/Sources/FocusKit/Client/PlannerPlace.swift`, `PlannerLink.swift`
- Create: `apps/apple/FocusKit/Tests/FocusKitTests/PlannerLinkTests.swift`
- Create: `apps/apple/Mac/Planner/PlannerOpener.swift`
- Modify: `apps/apple/Mac/MenuBar/StatusMenu.swift:36`, `Mac/FloatingTimer/TimerMenu.swift:17`, `Mac/Sessions/SessionRow.swift:115`, `Mac/Sessions/SessionMenu.swift:28`, `Mac/Settings/AppSettings.swift` (remove `planner(event:)`, now unused)

**Interfaces:**
- Consumes: the link format of Task 3 (`learningcurve-planner://open[?event=<uid>]`).
- Produces:

```swift
/// Where the planner is shown. Another client is one more case here.
public enum PlannerPlace: Sendable { case browser, desktop }

public enum PlannerLink {
    public static let scheme = "learningcurve-planner"
    public static let desktopBundleID = "com.learningcurve.planner"
    /// `.desktop` while the desktop app runs, `.browser` otherwise.
    public static func place(desktopRunning: Bool) -> PlannerPlace
    /// The URL that shows the planner, or the dialog of the event `uid`, in `place`.
    public static func url(base: URL, event uid: String?, in place: PlannerPlace) -> URL
}
```

```swift
// Mac/Planner/PlannerOpener.swift
@MainActor enum PlannerOpener {
    static func open(event uid: String? = nil, settings: AppSettings)
}
```

  `PlannerOpener.open` asks `NSRunningApplication.runningApplications(withBundleIdentifier: PlannerLink.desktopBundleID).isEmpty`, and opens `PlannerLink.url(...)` with `NSWorkspace.shared.open`. If opening the desktop link fails (the app quit in between), it opens the browser URL.

- [ ] **Step 1: Write the rule** in `docs/specs/desktop-app.md`, after MAC-link, as (planned): **MAC-open-planner** "While the desktop app is running, opening the planner or a session from the menu-bar app shows it there, and otherwise in the browser; the menu-bar app never starts the desktop app." with a `Why:` line (links follow where the owner already works) and pins to the tests below.
- [ ] **Step 2: Write the failing tests** (Swift Testing, in the style of `FocusLinkTests.swift`):

```swift
let base = URL(string: "http://localhost:3000")!
@Test func theDesktopIsUsedOnlyWhileItRuns() { #expect(PlannerLink.place(desktopRunning: true) == .desktop); #expect(PlannerLink.place(desktopRunning: false) == .browser) }
@Test func theBrowserGetsTheServersAddress() {
    #expect(PlannerLink.url(base: base, event: nil, in: .browser).absoluteString == "http://localhost:3000")
    #expect(PlannerLink.url(base: base, event: "u1", in: .browser).absoluteString == "http://localhost:3000?event=u1")
}
@Test func theDesktopLinkCarriesNoAddress() {
    #expect(PlannerLink.url(base: base, event: nil, in: .desktop).absoluteString == "learningcurve-planner://open")
    #expect(PlannerLink.url(base: base, event: "u1", in: .desktop).absoluteString == "learningcurve-planner://open?event=u1")
}
@Test func anEventIsEscaped() {
    let url = PlannerLink.url(base: base, event: "a b&c=d#e", in: .desktop)
    #expect(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems == [URLQueryItem(name: "event", value: "a b&c=d#e")])
    #expect(!url.absoluteString.contains(" ") && !url.absoluteString.contains("#"))
}
@Test func anEmptyEventOpensThePlanner() { #expect(PlannerLink.url(base: base, event: "", in: .desktop).absoluteString == "learningcurve-planner://open") }
```

  The browser URL for an event must equal what `AppSettings.planner(event:)` returns today (`base.appending(queryItems:)`); read its exact output before fixing the expected string.
- [ ] **Step 3: Run** `pnpm exec nx run @lc/apple:swift-test` → the new tests fail; implement the two FocusKit types until they pass.
- [ ] **Step 4: Add `PlannerOpener`, route the four call sites through it** (the two that use `@Environment(\.openURL)` drop it when nothing else in the file uses it), remove `AppSettings.planner(event:)`.
- [ ] **Step 5: Verify.** `pnpm exec nx run @lc/apple:swift-test && pnpm exec nx run @lc/apple:xcode-build` → pass. By hand with the Task 4 bundle installed: desktop app running → the status menu, the timer's menu, a session's row and a session's menu all show the desktop window, the last two on that session; after ⌘Q of the desktop app → the same four open the browser and the desktop app does not start; desktop window hidden with ⌘W → it comes forward.
- [ ] **Step 6: Set MAC-open-planner to (holds), update the spec's `Reviewed:` line, commit:** `feat(apple): open the planner in the desktop window while it runs`.

### Task 6: Documentation, the guide and the skills

**Files:**
- Modify: `CLAUDE.md`, `docs/architecture.md`, `apps/desktop/README.md`, `apps/apple/README.md`, `docs/specs/README.md`
- Create: `.claude/skills/planner-window/SKILL.md`
- Modify: `.claude/skills/guide-coverage/` (`coverage.md` or `untold.md`, as the skill says), `.claude/skills/rule-specs/SKILL.md` only if it lists the specs
- Modify or create: the guide chapter in `apps/docs` that the `guide-coverage` skill names

- [ ] **Step 1: Open the `guide-coverage` skill** and do what it says for a new app: a section or chapter on the desktop window (why a window over a built-in address, the link scheme, how the menu-bar app chooses), not only an untold line.
- [ ] **Step 2: `docs/architecture.md`.** Add `desktop` to the apps table and the tree. Add a section "Clients of one server": a table of web, desktop window, menu-bar app and the planned watch app with what each owns (the planner's UI; the address, the window and links; the stopwatch's screens and where the planner opens), what it must not hold, and how one opens another (`learningcurve://focus?session=`, `learningcurve-planner://open?event=`). State the pattern for the next client: its own app directory, its own spec and prefix, a link scheme written in that spec, no shared code across languages beyond the link formats.
- [ ] **Step 3: `CLAUDE.md`.** One bullet for `apps/desktop` in the style of the `apps/apple` one: what it is, that it holds no server or rule, the three targets, the command to run after changing it (`pnpm exec nx run @lc/desktop:test && pnpm exec nx run @lc/desktop:install-local`), that a link is tested only against the bundle in `/Applications`, and that it is outside `pnpm run test`, `build` and CI.
- [ ] **Step 4: READMEs.** `apps/desktop/README.md`: layout, toolchain, the three targets, the rules that shape the code (by `WIN-` id), known limits from Task 4, "Not here yet" (sign-in, Windows and Linux, signing). `apps/apple/README.md`: one paragraph on where the planner opens, and `Planner/` in the tree. `docs/specs/README.md`: list `planner-window.md`.
- [ ] **Step 5: The skill.** Open `superpowers:writing-skills` and write `.claude/skills/planner-window/SKILL.md` in the shape of the project's other skills: a description that says when to use it (before changing `apps/desktop`, either link scheme, where the menu-bar app opens the planner, or the bundled page), the commands, the rules to keep with their ids, the hand checks of Tasks 3 to 5 as a list, and pointers to the spec and the design instead of copies of them.
- [ ] **Step 6: Verify.** `node .claude/skills/guide-coverage/scripts/check-guide.mjs` → read its output and settle what it reports. `pnpm run check`, `pnpm run test`, `pnpm run docs:build` → pass. Run the `rule-specs` skill's check script if it has one for pins.
- [ ] **Step 7: Commit:** `docs: the desktop window in the architecture, the guide and the skills`.
