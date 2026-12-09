---
name: planner-window
description: The planner's desktop window in learning-curve (apps/desktop, a Tauri shell in Rust) and how the clients of the one server open each other. Use it before changing apps/desktop, the window's own page in apps/desktop/ui, either link scheme (learningcurve-planner:// or learningcurve://), where the Mac menu-bar app opens the planner, or when adding another client of the server (a watch app, a mobile shell), and when a change to the web app assumes it runs in a browser tab (downloads, sign-in redirects, new windows, links to other sites).
---

# Planner window

The desktop window is the web app in a window of its own: a shell that loads the planner from a server address fixed
when the shell is built. It holds no server, no copy of the plan, no rule and no UI of the planner. This skill keeps
that true as the shell and the other clients grow.

The rules are in `docs/specs/planner-window.md` (prefix WIN) and `docs/specs/desktop-app.md` (MAC-open-planner). The
reasons are in `docs/superpowers/specs/2026-12-07-desktop-app-design.md`, the layout in `apps/desktop/README.md`, and the
picture of all clients in `docs/architecture.md`, "Clients of one server". Read the rules the task touches there; this
skill does not repeat them.

## Before you change anything, place the change

| The change is about | It belongs in | Not in |
|---|---|---|
| What the planner shows or does | `apps/web`, `modules/*`, the server | the shell |
| The window, the Dock, menus, links, downloads, which sites stay inside | `apps/desktop/src-tauri` | the web app |
| What the window shows before the server answers | `apps/desktop/ui` | a React component |
| Where the menu-bar app opens the planner | `apps/apple` (`PlannerOpener`, `FocusKit/Client/PlannerURL.swift`) | the shell |
| Something the page "needs from the desktop" | a server route over a use case | a Tauri command (WIN-no-native) |

If the web app would have to ask "am I in the desktop window?", stop: the design says it never learns that. Bring the
need to the owner as a question on the spec.

## Steps

1. **Read the WIN rules the task touches and their pins.** A rule changes before the code it covers, by the
   `rule-specs` skill.
2. **Write the test first** where one can reach: `address.rs`, `link.rs`, `outside.rs` (Rust unit tests),
   `ui/page.test.js` (`node --test`), `PlannerURLTests.swift`. Window-system behaviour in `lib.rs` has no test: it is
   pinned to its line and checked by hand (below).
3. **Run** `pnpm exec nx run @lc/desktop:test`, and after a change in `apps/apple`
   `pnpm exec nx run @lc/apple:swift-test && pnpm exec nx run @lc/apple:xcode-build`.
4. **Check by hand on the installed bundle**: `pnpm exec nx run @lc/desktop:install-local`, with `pnpm run dev` up. A
   link and the menu-bar app's "is it running" check reach only the bundle in `/Applications`, never `dev`.
5. **Finish** with `node .claude/skills/rule-specs/scripts/check-specs.mjs`, `pnpm run check`, and the `guide-coverage`
   skill's check. A change to the page in `ui/` also runs `pnpm run stand:test`: the stand frames that page.

## The hand checks

Do the ones the change can have touched, and say in the report which were done.

- `open 'learningcurve-planner://open'` with the app quit starts it on the planner; with its window closed, the window
  comes back on the page it had.
- `open 'learningcurve-planner://open?event=<a uid from GET /api/plan>'` opens that session's dialog.
- The same link with `&to=https://example.com` still shows the planner.
- A course link inside a session opens the default browser, and the window stays on the planner.
- ⌘W hides the window and the app keeps running; the Dock icon shows it again; starting the app twice leaves one.
- With the dev server stopped, ⌘R shows "can't reach" with the address; when the server is back the same page returns
  by itself.
- Export in the planner saves a file to `~/Downloads`.
- The keys and clicks the planner owns still reach the page: in the week, `⌘` + click two events and `Alt` + → moves
  both, `Shift` + drag over empty time draws a box, and Esc clears; then undo the move. A menu item with one of
  these as its accelerator would take it from the page.
- In an event's dialog the date's calendar and the time's list open and pick, and the toolbar title opens a month.
- With the desktop app running, the menu-bar app's "Open the planner" (status menu, timer menu, Today, the list) and a
  session's "Open in the planner" (row and menu) show the window; after ⌘Q of the desktop app they open the browser
  and do not start it.

## Traps

- **A name in the link.** Never add a link parameter that names an address, a path or a page. `event` is the only
  one, and `link.rs` has a test that fails when `to` or `address` is read.
- **A second address.** The address comes from `build.rs` alone. A setting, an environment variable read at run time or
  an address passed from the menu-bar app all reopen the question the design closed.
- **Navigating straight to the server.** Go through `ui/index.html?to=…` (`open` in `lib.rs`), or a dead server shows a
  blank webview instead of WIN-unreachable.
- **A blank window in `dev`.** The window's own page loads from `outside::OWN_BASE` (`tauri://localhost/`) in every
  build, so `dev` runs `tauri dev --no-dev-server`. Without the flag the CLI, finding no `devUrl`, serves `ui/` from
  `http://127.0.0.1:1430` and starts the window there; `outside::route` calls that address another site, refuses it
  and the window stays white with no error. A `devUrl` in `tauri.conf.json` breaks it the same way.
- **Testing a link against `dev`.** macOS delivers the scheme to the bundle in `/Applications`; an old bundle there
  answers instead of your build. Reinstall first.
- **A target named `build`.** Root `pnpm run build` runs every project's `build`; the bundles are `app` and `app-local`
  on purpose.
- **A native date or time input.** WebKit in the window drew them with no calendar button and no time picker, so
  the planner uses the kit's `DateField`, `TimeField` and `MonthPicker` (React Aria; `docs/date-time-picker-research.md`).
  A new `type="date"` or `type="time"` brings the gap back.
- **Screens.** A screenshot of the window is taken only after checking the window is frontmost; anything else on the
  owner's screen is not ours to capture.

## Open items

- Sign-in to a deployed planner inside the window: designed with the deployment (MAC-sign-in is its sibling).
- Windows and Linux bundles: nothing rules them out; `own_page` in `lib.rs` already knows their page address.
- Not yet clicked through by hand (7 Dec 2026): a link to another site inside the planner, a download landing in
  `~/Downloads`, calendar sign-in from the window, a session link arriving while the server is down, and the
  menu-bar app's five places. Strike each from this list when it has been seen to work.
- The Reload item and Tauri's default menu are in English.
