# Planner window rules

Reviewed: 2026-12-07 at a07271d. Prefix: WIN. Why and how: `apps/desktop/README.md`. Intent and open items:
`docs/superpowers/specs/2026-12-07-desktop-app-design.md`.

These rules cover the planner's desktop window in `apps/desktop`: the address it shows, its own page, the links into it
and out of it, and its life as an app. What the planner itself does belongs to the server and the web app. Where the
menu-bar app opens the planner is MAC-open-planner in `desktop-app.md`.

## Terms

- **window**: the one window of the desktop app, which shows the planner.
- **address**: the scheme, host and port of the server whose planner the window shows.
- **local build**: a build for this machine, made with the `local` feature.

## The address

- **WIN-address** (holds) The address is fixed when the app is built: a local build shows `http://localhost:3000`
  unless told another address, and any other build fails unless it is given an `https` address with no path, query,
  fragment or user.
  Pin: `apps/desktop/src-tauri/src/address.rs` "fn a_local_build_defaults_to_the_local_planner"
  Pin: `apps/desktop/src-tauri/src/address.rs` "fn a_production_build_refuses_http"
  Pin: `apps/desktop/src-tauri/src/address.rs` "fn a_path_a_query_and_user_info_are_refused"
  Why: an address typed in a second place drifts from the menu-bar app's, and a link could then be made to change it.
- **WIN-local-http** (holds) Plain `http` is accepted only in a local build and only for `localhost` or `127.0.0.1`.
  Pin: `apps/desktop/src-tauri/src/address.rs` "fn local_http_is_only_for_this_machine"

## The window's own page

- **WIN-unreachable** (holds) While the server does not answer, the window shows the address it tried and a retry
  button, and tries again by itself every five seconds.
  Pin: `apps/desktop/ui/page.test.js` "a server that is down shows its address and is tried again"
  Pin: `apps/desktop/ui/page.test.js` "the button tries at once, and not twice while one try is out"
- **WIN-kept-target** (holds) When the server answers again, the window opens what was asked for before it stopped
  answering.
  Pin: `apps/desktop/ui/page.test.js` "the linked session survives the wait"
- **WIN-languages** (holds) The window's own page is in Russian, English or Spanish by the system language, and in
  English otherwise.
  Pin: `apps/desktop/ui/page.test.js` "language follows the system and falls back to English"
  Pin: `apps/desktop/ui/page.test.js` "every language has every text"

## Links

- **WIN-link** (planned) The link `learningcurve-planner://open` shows the window on the planner, and with
  `?event=<uid>` on that session; nothing else in a link is read.
  Open: `docs/superpowers/plans/2026-12-07-desktop-app.md`, Task 3
- **WIN-outside** (planned) A link to another site opens in the default browser, never in the window.
  Open: `docs/superpowers/plans/2026-12-07-desktop-app.md`, Task 3

## The app

- **WIN-one** (planned) A second start or a link brings the running app forward instead of starting another.
  Open: `docs/superpowers/plans/2026-12-07-desktop-app.md`, Task 3
- **WIN-close** (planned) Closing the window hides it and the app keeps running until it is quit; the Dock icon or a
  link shows the window again.
  Open: `docs/superpowers/plans/2026-12-07-desktop-app.md`, Task 3
- **WIN-no-native** (planned) The planner's page is given no native command.
  Open: `docs/superpowers/plans/2026-12-07-desktop-app.md`, Task 3
