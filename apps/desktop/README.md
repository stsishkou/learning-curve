# The planner's desktop window

A Tauri app that shows the planner in its own window. It holds no server, no copy of the plan and no planning rule: the
window loads the planner from an address that is fixed when the app is built. Its rules are
`docs/specs/planner-window.md`.

## Build and run

Needs Rust (`rustup`, stable) and Xcode's command-line tools. Start the planner first (`pnpm run dev`).

```sh
pnpm exec nx run @lc/desktop:test    # the crate's tests
pnpm exec nx run @lc/desktop:dev     # the window, over http://localhost:3000
```

These targets are not part of `pnpm run build`, `pnpm run test` or CI.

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
- **Downloads** go to `~/Downloads` (WIN-download). macOS asks once for access to that folder.
- **The Reload item is in English**, as is the rest of Tauri's default menu.
- **Colours of the window's own page** follow the system's light or dark setting, not the planner's theme switch.
