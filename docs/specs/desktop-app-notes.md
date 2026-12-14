# Desktop app rules: session notes

Reviewed: 2026-12-14 at adb3055. Prefix: MAC. Why and how: `apps/apple/README.md`, "Session notes". Intent and open
items: `docs/superpowers/specs/2026-12-09-session-notes-design.md` and `docs/superpowers/specs/2026-12-14-v2-mac-design.md`.

These rules cover how the Mac app in `apps/apple` adds to a session's note: the panel, its link line, the shortcut and
the App Intents. The rest of the app is in `desktop-app.md`, whose terms these rules share; the notes themselves are in
`session-notes.md`.

## Terms

- **panel**: the small window in front of every app that sends one line to a session's note.
- **front browser**: the app in front just before the panel opened or the intent ran, when it is Safari or a Chromium
  browser that MAC-note-browsers names. While this app is in front, it is the last other app that was.
- **front tab**: the tab the front browser shows in its front window.
- **link line**: the line of the panel that offers one web address to add under Resources.

## The panel

- **MAC-note-server-appends** (holds) The app never writes a note. It sends one line with its section, and the server
  places it: under its heading, with the time on a Done line, a link with its title. The notes protocol's fixtures are
  the files in `packages/plan-domain/src/notes/fixtures/`.
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Notes/NoteAppend.swift` "The app never edits a note"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/NotesClientTests.swift` "func aLineIsPostedFlatWithoutTheFieldsItLacks"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/NotesClientTests.swift` "func theSharedFixturesDecode"
- **MAC-note-panel** (holds) ⌃⌥N, or Add to the note in a row's menu, opens the panel for one line of the note of the
  session timed or due now, or of the row's. It shows the note as its Markdown text, and the person picks the
  section. Esc closes the panel.
  Pin: `apps/apple/Mac/Notes/NotePanelController.swift` "A small panel in front of every app for one line of a session's note"
- **MAC-note-hot-key** (holds) ⌃⌥N is off until the person turns it on in Settings. Like ⌃⌥P, it needs no permission
  to watch the keyboard.
  Pin: `apps/apple/Mac/Settings/AppSettings.swift` "⌃⌥N opens a line for the session's note from any app; off until the person turns it on"

## The link line

- **MAC-note-front-tab** (planned) As the panel opens, the link line offers the front tab, shown as its title and
  host, when macOS lets the app read the front browser and the tab is a web page.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The panel's link line"
- **MAC-note-browsers** (planned) The browsers read are Safari and Safari Technology Preview, and the Chromium
  browsers Google Chrome, Arc, Microsoft Edge, Brave, Chromium and Vivaldi, in every release channel. Firefox is not
  one: it has no scripting way to read its tab.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "Calls made while building", 3
- **MAC-note-ask** (planned) The app asks macOS for leave to read a browser only on a press of Take the link in the
  link line, or when the link intent runs; opening the panel never asks.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The panel's link line"
- **MAC-note-refused** (planned) When the person has refused the front browser, the link line says where to allow it
  (System Settings, Privacy & Security, Automation), opens that pane on a press, and offers the clipboard's link
  beside it when there is one.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The panel's link line"
- **MAC-note-clipboard** (planned) When no front tab gives a link, the link line offers the web address on the
  clipboard. The clipboard is read only on the press, so opening the panel brings up no paste alert, and only one web
  address that is all the clipboard holds is a link.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The panel's link line"
- **MAC-note-one-press** (planned) One press of Add to Resources, or ⌘L, adds the link line's link under Resources,
  with the tab's title. The panel then closes, unless a line is typed: that line stays.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The panel's link line"

## Shortcuts

- **MAC-note-intents** (holds) Shortcuts offers Add to the session's note and Add a link to the session's note. Each
  adds to the session timed or due now.
  Pin: `apps/apple/Mac/Notes/AddLinkToSessionNote.swift` "guard let url = link ?? copied else { throw NoteIntentError.noLink }"
- **MAC-note-intent-link** (planned) Add a link to the session's note takes the link given; else the front tab; else
  the web address on the clipboard. The tab's title goes with its link unless a title is given, and the clipboard is
  read only when no tab gave a link.
  Open: `docs/superpowers/specs/2026-12-14-v2-mac-design.md`, "The App Intent"
