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

- **WIN-link** (holds) The link `learningcurve-planner://open` shows the window on the planner, and with
  `?event=<uid>` on that session; nothing else in a link is read.
  Pin: `apps/desktop/src-tauri/src/link.rs` "fn an_event_is_read"
  Pin: `apps/desktop/src-tauri/src/link.rs` "fn nothing_else_in_a_link_is_read"
  Pin: `apps/desktop/src-tauri/src/link.rs` "fn other_links_are_not_ours"
  Pin: `apps/desktop/src-tauri/src/link.rs` "fn an_empty_or_huge_event_opens_the_planner"
  Why: a link that could name an address would let any web page point the window at another site.
- **WIN-outside** (holds) A link to another site opens in the default browser, never in the window.
  Pin: `apps/desktop/src-tauri/src/outside.rs` "fn another_port_scheme_or_host_goes_out"
  Pin: `apps/desktop/src-tauri/src/outside.rs` "fn the_planner_and_the_apps_own_page_stay"
  Pin: `apps/desktop/src-tauri/src/outside.rs` "fn a_name_that_looks_like_the_apps_own_page_is_another_site"
- **WIN-safe-out** (holds) Only an `http`, `https` or `mailto` link reaches the default browser; a link to a file, an
  app or any other scheme does nothing.
  Pin: `apps/desktop/src-tauri/src/outside.rs` "fn only_web_and_mail_links_reach_the_browser"
  Why: the system opens a file or a custom scheme without asking, which is more than the page could do in a browser tab.
- **WIN-new-window** (holds) A page that asks for a new window gets none: the planner's own page opens in the window,
  another site in the default browser.
  Pin: `apps/desktop/src-tauri/src/outside.rs` "fn a_new_window_stays_only_for_the_planner"

## The app

- **WIN-one** (holds) A second start or a link brings the running app forward instead of starting another, and a
  second start leaves the window on the page it shows.
  Pin: `apps/desktop/src-tauri/src/lib.rs` "tauri_plugin_single_instance::init(|app, _, _| show(app, None))"
- **WIN-close** (holds) Closing the window hides it and the app keeps running until it is quit; the Dock icon or a
  link shows the window again.
  Pin: `apps/desktop/src-tauri/src/lib.rs` "api.prevent_close();"
  Pin: `apps/desktop/src-tauri/src/lib.rs` "if let RunEvent::Reopen { .. } = event {"
- **WIN-no-native** (holds) The planner's page is given no native command.
  Pin: `apps/desktop/src-tauri/src/lib.rs` "fn the_planners_page_is_granted_nothing"
  Why: an empty capability list in the config means every file in `src-tauri/capabilities/`, so that folder must not exist.
- **WIN-reload** (holds) Reload (⌘R) opens the page the window shows through the window's own page, so a reload while
  the server does not answer lands on WIN-unreachable and returns to that page.
  Pin: `apps/desktop/src-tauri/src/lib.rs` "fn reload(app: &AppHandle)"
- **WIN-download** (planned) A file the planner offers to save is saved to the Downloads folder under a name no file
  there has.
  Open: built (`.on_download` in `lib.rs`) and seen to start a save; a file landing in Downloads has not been seen yet
  Why: the webview drops every download unless the app handles them, and nothing says so.
