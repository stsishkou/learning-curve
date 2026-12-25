# The planner's desktop window

A Tauri app that shows the planner in its own window. It holds no server, no copy of the plan and no planning rule: the
window loads the planner from an address that is fixed when the app is built. Its rules are
`docs/specs/planner-window.md`.

```
src-tauri/
  build.rs            checks the address and fixes it into the binary
  src/address.rs      which address a build may carry
  src/link.rs         the link scheme: what a link asks for, and the planner's page for it
  src/outside.rs      which pages leave the window for the browser
  src/lib.rs          the app: one window, one instance, links, hide on close, reload, downloads
  tauri.conf.json     the bundle, the scheme; no capability, so the planner's page has no native command
ui/                   the window's own page while the planner does not answer: plain HTML, tested with node --test
```

How it fits with the web app and the menu-bar app: `docs/architecture.md`, "Clients of one server".

## Rules that shape the code

- WIN-address. The address is read once, in `build.rs`. Nothing at run time can change it: not a setting, not a link.
- WIN-link. `link.rs` reads only `event` from a link. Do not add a parameter that names a place to go.
- WIN-no-native. No capability and no `invoke_handler`. `capabilities: []` in the config is not a lock: it means
  "every file in `src-tauri/capabilities/`", and `tauri add <plugin>` writes one. A test fails when that folder
  exists. A feature that seems to need a command belongs in the server.
- WIN-outside, WIN-safe-out. `outside.rs` decides for every page: stay, browser or nothing. `lib.rs` only obeys it.
- WIN-unreachable, WIN-kept-target. Every way to the planner goes through `ui/index.html?to=…`, which waits for the
  server; `lib.rs` never navigates the window to the server directly.

## Build and run

Needs Rust (`rustup`, stable) and Xcode's command-line tools. Start the planner first (`pnpm run dev`).

```sh
pnpm exec nx run @lc/desktop:test    # the crate's tests and the page's
pnpm exec nx run @lc/desktop:dev     # the window, over http://localhost:3000
```

These targets are not part of `pnpm run build`, `pnpm run test` or CI. The page in `ui/` is shown in the component
stand under "Desktop window" (`docs/component-stand.md`).

## The app in /Applications

```sh
pnpm exec nx run @lc/desktop:install-local   # a debug bundle over http://localhost:3000, copied to /Applications
LC_DESKTOP_URL=https://… pnpm exec nx run @lc/desktop:app   # a release bundle for a deployed planner
```

macOS delivers a `learningcurve-planner://` link, and the menu-bar app's "is it running" check, only to the bundle in
`/Applications`: `dev` is for work on the shell itself. Both bundles share one bundle id, so install one at a time.
`app` fails unless `LC_DESKTOP_URL` is an `https` address (WIN-address).

## Known limits

- **Calendar sign-in happens in the browser.** Google refuses to sign in inside an embedded web view, and the sign-in
  page is another site, so WIN-outside sends it to the default browser. The server keeps the sign-in's state and the
  tokens, so it completes there; reload the window (⌘R) to see the connected calendar.
- **Downloads** go to `~/Downloads` (WIN-download). macOS asks once for access to that folder. A failed save says
  nothing; a file landing there has not been seen yet.
- **The Reload item is in English**, as is the rest of Tauri's default menu.
- **Colours of the window's own page** follow the system's light or dark setting, not the planner's theme switch.

## Not here yet

Signing in to a deployed planner (designed with the deployment); Windows and Linux bundles; code signing and
notarization; a translated menu.
