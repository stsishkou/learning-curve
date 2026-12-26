# Notes while the timer runs: what the app has, how others do it, what to change

Researched 2026-12-21 (Europe/Minsk). A research agent read this repository, then vendor help pages, changelogs,
developer documentation and one open-source project's source with WebSearch and WebFetch. Nothing in the app was
changed, and no plan data went into a web query. It answers the owner's ask of 2026-12-21: while the timer is set, add
notes during learning or reading, with very clear UX and very fast access by a hot key or the pointer, as competitors
do. It builds on [`session-notes-research.md`](session-notes-research.md) (where notes live, the export format, quick
capture on the Mac, §3) and does not repeat it.

Legend: **(d)** = read today on the page that owns the claim; **(s)** = a search snippet of the vendor's own page, the
page itself refused the fetch; **(k)** = knowledge, not re-verified today; **inferred** = a reading of the facts, not a
fact. Claims about this repository cite the file.

## 1. Short answer

1. **Most of this is already built.** A session has one Markdown note; the Focus page shows a one-line field while a
   session is timed; the Mac app has a note panel on ⌃⌥N and a row action; Shortcuts has two intents; agents have
   `add_to_note`. The ask is therefore about reach and friction, not a new store or protocol (§2).
2. **Four things stand between "reading" and "typing" today** (§2.5): the Mac hot key is off until switched on; its
   panel is a form (title, the whole note, a link line, a five-way section picker) that brings the app forward; the
   floating timer, the one thing always under the pointer, has no way to add a note; the web field has no key and
   exists only on the Focus page.
3. **The fast products share one shape** (§4): one chord from anywhere, a small panel with the cursor already in one
   field, no choice to make first, Enter keeps it, the panel goes and the work underneath is where it was. The line
   lands on the thing being timed, stamped by the product.
4. **The closest analogue to studying a course is the in-player note** of LinkedIn Learning and Udemy: a field beside
   the lesson, Enter saves, the product stamps the position in the lesson. Here the position is the stopwatch's time.
5. **Recommendation: design A (§5), "one line, one key, everywhere the timer is"**: slim the existing Mac panel to a
   single line that does not take the front app, put a note button on the floating timer, give the Focus page's field
   a key, and let a prefix choose the section on the server. No new store, no new protocol message, no native code in
   the desktop window.

## 2. What the repository has today

### 2.1 What a note is attached to

A note is a **session's** Markdown text, kept by the server apart from the plan, one per session: every sitting of a
split session shares it, under the uid of the first sitting (`docs/specs/session-notes.md`, NOTE-one-per-session;
`packages/plan-domain/src/notes/note.ts`). It is not attached to a calendar or a week (the week reviews are
`weekNotes` in `edits.json`, a different thing; root `CLAUDE.md`). It is never a `PlanChange`, so undo does not reach
it (NOTE-apart-from-plan). It lives in the untracked `packages/plan-data/data/notes.json` behind the `NotesStore` port,
with versions for 30 days in `note-versions.json` (`docs/architecture.md`, "session notes").

A note has five sections, each a `##` heading in ru, en or es: Done, Key notes, Questions, Next, Resources
(`packages/plan-domain/src/notes/sections.ts`). A client never sends a whole note to add to it: it posts one **line**
as `{ uid, section, text, title?, locale? }` to `POST /api/notes/append`, and the server places it at the end of its
section (NOTE-server-places, `apps/web/src/routes/api/notes_.append.ts`, `packages/plan-domain/src/notes/protocol.ts`).
A Done line is written as `- HH:MM text` with the Minsk wall-clock time (NOTE-done-time, `sections.ts` line 123); a
Resources line that is a web address becomes a link. No other section is stamped, and nothing stamps the stopwatch's
elapsed time.

### 2.2 Does a running timer know its session?

Yes. The stopwatch holds `watch.uid`, "what is being timed", with `startedAt`, `banked` and `began`
(`packages/plan-domain/src/focus/state.ts`), and `elapsedAt(watch, at)` gives its time at any moment. The snapshot a
screen reads also carries `current`, the session due now when nothing is timed
(`packages/plan-domain/src/focus/snapshot.ts`). So a line added "now" can always be addressed to a session by uid, and
the server could compute the elapsed time for it without any client's help.

### 2.3 Where notes show and are written

| Surface | What is there | Source |
|---|---|---|
| Focus page (web, and so the desktop window) | `TimedNoteLine`: one field under the watch, shown only while this session is timed; Enter adds a line under Done; the field stays for the next line and says "added" for 2.5 s. `LastTimeNote` shows the previous part's Next. After Finish, `FinishNotePrompt` asks one line (Enter keeps, Esc skips) | `modules/planner/src/widgets/session-notes/ui/NoteLine.tsx`, `modules/planner/src/pages/focus/ui/FocusPage.tsx` lines 926 and 989; NOTE-focus-line, NOTE-after-finish |
| Session card (planner) | the full Markdown editor, autosave 800 ms after typing stops, History, the connected sessions' notes | `modules/planner/src/widgets/session-notes/ui/SessionNotes.tsx`, `NoteEditor.tsx`; NOTE-autosave |
| Notes dialog | every note by course, Deleted notes, export and import | `NotesDialog.tsx` |
| Mac menu-bar app | a note panel for one line: ⌃⌥N, or "Add to the note…" in a session row's menu | `apps/apple/Mac/Notes/NotePanelController.swift`, `apps/apple/Mac/Sessions/SessionMenu.swift` line 26; `docs/specs/desktop-app-notes.md` |
| Shortcuts and Spotlight | "Add to the session's note", "Add a link to the session's note" | `apps/apple/Mac/Notes/AddToSessionNote.swift`, `AddLinkToSessionNote.swift`; MAC-note-shortcuts |
| MCP | `get_notes`, `add_to_note` (a line only; no tool rewrites a note) | NOTE-agents-append |

### 2.4 The Mac app, the desktop window, the keys

- **Global hot keys exist, through Carbon.** `GlobalHotKey` registers ⌃⌥P (the timer's main press) and ⌃⌥N (the note
  panel) with `RegisterEventHotKey`; the file's comment says why: Carbon's hot keys ask no permission, a monitor of
  every key would (`apps/apple/Mac/Shortcuts/GlobalHotKey.swift`). **⌃⌥N is off until the person turns it on in
  Settings** (MAC-note-hot-key, `apps/apple/Mac/Settings/AppSettings.swift` line 32).
- **The note panel is a titled window that brings the app forward.** `NotePanelController.show` builds an `NSPanel`
  with `[.titled, .closable]` at `.floating` level, centres it, calls `NSApp.activate()` and makes it key; `close` is
  `orderOut` and nothing hands the keyboard back to the app that was in front. Its view shows the session's title, the
  whole note in a scroll view, the link line, a segmented picker of the five sections (Done first), a text field of
  1 to 4 lines that has the cursor, and Cancel and Add (`apps/apple/Mac/Notes/NoteEntryView.swift`). Return adds and
  closes; Esc cancels.
- **The floating timer is a non-activating panel that can take typing, and has no note action.** `FloatingPanel` is
  `[.borderless, .nonactivatingPanel]` with `becomesKeyOnlyIfNeeded = true` and `canBecomeKey` true, "the minutes of a
  long run are typed here" (`apps/apple/Mac/FloatingTimer/FloatingPanel.swift`). Its right-click menu offers the
  timer's actions, Hide, Open the planner and Settings, not a note (`apps/apple/Mac/FloatingTimer/TimerMenu.swift`).
- **The desktop window holds no native command.** It shows the server's page; the page is granted nothing
  (WIN-no-native, `docs/specs/planner-window.md`), and no global-shortcut plugin is among its dependencies. What it
  can do for notes is exactly what the web page does.
- **Keys taken in the web app.** Every page: `E` (expand), `Shift+F` (full screen). The planner page also: `⌘/Ctrl K`
  and `/` (search), `⌘/Ctrl Z`, `⌘/Ctrl Shift Z`, `N` (new event), `H`, `C`, `T`, `D`, `W`, `M`, `Y`, `L`, `F`, `5`,
  `X`, `K`, `+`, `-`, `=`, `?`, arrows, `Alt`+arrows, `Delete`, `Shift Enter`, `Esc`
  (`modules/planner/src/pages/planner/model/build-actions.tsx`, `PlannerPage.tsx` lines 737 and 1817). The Focus page
  registers only `E` and `Shift+F` (`FocusPage.tsx` line 318). A page-level shortcut does not fire while a field has
  the cursor (`packages/ui/src/shortcuts.ts` line 19), and every single-character one obeys the letter keys switch
  (`docs/specs/keys.md`, KEY-switch-off).

### 2.5 The gaps, measured against the ask

| Step | Today | Cost |
|---|---|---|
| Mac, from a browser or a PDF | ⌃⌥N, type, Return: already one chord and one Return, **once the hot key is switched on** | off by default, so most days the path is: menu-bar icon, row menu, "Add to the note…" |
| Mac, what appears | a form with five parts; the app comes forward | reads as a dialog, not a jot; the front app loses the keyboard and nothing in the code gives it back (not tested by hand today) |
| Mac, by the pointer | nothing on the floating timer | the pointer path is three clicks through the menu bar |
| Web, on the Focus page | click the field, type, Enter | no key; fine by pointer |
| Web, on the calendar or the timeline with a timer running | none; open the session's card and write in the editor | several clicks |
| Section | Done unless picked (Mac); always Done (Focus page) | a question or a key idea asked mid-reading lands under Done |
| Stamp | wall-clock time on Done lines only | no "25 minutes in", the analogue of a video timestamp |

## 3. How other products do it

Each row is what the vendor's own page says. "Keys" counts presses from reading in another app to a typing cursor.

### 3.1 Timers and time trackers

| Product | Trigger | What appears | Save and dismiss | Where it lands, stamp | Source |
|---|---|---|---|---|---|
| Timing (Mac) | ⌃⌥⌘T starts or stops a timer "in any app"; **add ⇧ to edit the running or latest timer**; menu-bar item shows "Edit Running Timer…" while one runs | the Start Timer dialog, "What are you going to do?", with project, title and notes | not stated | the running time entry's title and notes | (d) [Timing settings][timing-settings], [time entries][timing-entries]. The settings page names no default; the time-entries page names ⌃⌥⌘T |
| Toggl Track (Mac) | two user-set global shortcuts: show or hide the app, continue or stop the timer; or click the timer | "a popup window appears where you're able to edit the description, project, tags, duration…"; a mini-timer (⇧⌘M) can be pinned on top | not stated | the running entry's one description; `@` adds a project, `#` a tag while typing | (d) [Toggl macOS app][toggl-mac]. No default global chord, and no global key that opens the description |
| Session (Mac, iOS) | "Global keyboard shortcuts (Mac)" since v2.0; a menu-bar item; a mini player "always on top" since v2.12 | an intention field before, notes during, a reflection after | ⌘Enter "will start Session and submit reflection" | the session; notes also go into the calendar event and the Shortcuts output | (d) [changelog][session-log], [site][session], [Mac guide][session-mac]. The exact keys, and whether a global key reaches the notes field, are not on any page read |
| Sunsama | `F` on a task enters focus mode; starting a task's timer enters it too | "Focused and minimal view of just the task", where you can add "subtasks, notes, comments" and run the timer | not stated | the task's notes | (d) [Sunsama focus mode][sunsama-focus] |
| Super Productivity (open source) | in app: `N` opens the task's notes panel, `Alt+N` adds a new note, `Shift+N` opens project notes. Global: `globalAddNote`, `globalAddTask` and `globalToggleTaskStart` exist and **default to null**; only show/hide has a default (`Ctrl+Shift+X`) | the task's notes panel, or a note dialog | not read | the task, or the project's notes | (d) [default config in source][sp-config] |
| Pomofocus, Flow | none found on the product's own page | — | — | — | (d) [Pomofocus][pomofocus], [Flow][flow]: neither page mentions notes or shortcuts |

Dropped for want of a first-party page that states the behaviour: Forest, Focusmate, Be Focused, Rize, Centered, Amie.

### 3.2 Quick capture in note and task apps

| Product | Trigger | What appears | Save and dismiss | Where it lands | Source |
|---|---|---|---|---|---|
| Things | Ctrl Space, from anywhere; Ctrl ⌥ Space with Autofill | the Quick Entry pop-over; Autofill puts a link to the page, mail or file in view into the notes | ⌘Return saves and closes; Esc dismisses and discards | a new to-do (the page does not say which list) | (d) [Things Quick Entry][things-qe]. Autofill needs a helper app installed from Settings |
| Drafts | ⇧⌘2 by default, reassignable; "Capture" in its menu-bar menu | a window that "floats over other applications" | ⌘Return saves as a new draft; the window keeps its text until saved or cleared, so it can be opened and closed freely | a new draft | (d) [Drafts capture window][drafts-capture] |
| Apple Notes Quick Note | hold Fn or Globe and press Q; or the pointer in the bottom-right hot corner, then a click; in Safari, Share, "Add to Quick Note", or Control-click selected text | a small note window | saved as typed | the Quick Notes folder; "Always resume to last Quick Note" is on unless deselected | (d) [Apple Notes guide][quicknote] |
| Raycast Notes | a hot key the person assigns (the manual suggests ⌥N); an optional menu-bar toggle button | the Notes window; ⌘N a new note, ⌘P the list | Esc "moves focus away from the window instead of closing it" | the current note | (d) [Raycast manual][raycast]. That it floats and auto-saves is (k), not on the page |
| Obsidian + QuickAdd | a command, given an in-app hot key | a prompt for one value | Enter | "Capture to active file", or the daily note, top or bottom or after a heading; a format such as `- {{DATE:HH:mm}} {{VALUE}}` writes `- 09:42 Called the bank` | (d) [QuickAdd Capture][quickadd], [Obsidian daily notes][obs-daily]. Obsidian's own hot keys are in-app; no system-wide key is documented |

Dropped: OmniFocus Quick Entry (its manual page returned 404), Bear, Tot, Notion, Logseq (the docs site is a
single-page app the fetch could not read), Heptabase, Capacities, Reflect, Mem, Alfred.

### 3.3 Notes while reading or watching

| Product | Trigger | What appears | Save | Where it lands, stamp | Source |
|---|---|---|---|---|---|
| LinkedIn Learning | the Notebook tab beside the video, a box "Type your note here to save for later..." | an inline field; the video keeps playing | "Hit Enter on your keyboard to save the note to your notebook" | the course's notebook, by chapter; each note shows the video time it was written at; Download gives notes, timestamps and video titles as text | (d) [LinkedIn Learning help][lil-notes]. Whether a click on a note jumps to that moment is not stated |
| Udemy | a notes button by the player; the key `b` or `n` while watching | a note field at the current position | Save | the course's Notes tab; the note keeps the timestamp, and a click on it returns to that point; up to 1,000 characters | (s) [Udemy help][udemy-notes]: the page answered 403, the text is the search result's |
| Coursera | "Save Note" under the video; select a phrase in the transcript, then the "Save Note" pop-up | a screenshot or a highlight goes to the notes, where a comment can be added; "Without pausing the video" | one click | the course's notes page; a sidebar shows the lecture's notes | (d) [Coursera blog, 9 Sep 2019][coursera-notes]. Old; the current player was not checked |
| Readwise Reader | arrows move the focus by paragraph; `H` highlights it; then `N` adds a note, `T` a tag; `Shift+N` a document note | a note field on the highlight, or the Notebook tab in the right sidebar | Enter saves, Shift+Enter breaks the line | the highlight, or the document | (d) [Readwise docs][readwise] |
| Hypothesis | select text: "a small menu called the Adder pops up with two buttons: Annotate and Highlight" | a card in the sidebar | Highlights "saved right away, with no need to Post"; an annotation is posted | the passage, or a Page Note for the whole page | (d) [Hypothesis help][hypothesis] |
| Zotero | select text: "a popup will appear with a selection of colors"; later "Add Note from Annotations" | the highlight, then a note built from all of them | one click | the item's child note | (d) [Zotero reader][zotero] |

Dropped: Kindle and Apple Books (the Books page read was only a contents list), Notion Web Clipper, LiquidText,
MarginNote, YouTube note extensions.

### 3.4 Timestamped logging

- **A clock time at the start of each bullet** is what QuickAdd's own example produces (`- 09:42 Called the bank`) (d)
  [QuickAdd][quickadd]. This repository's Done line already has that shape (§2.1).
- **A position in the material** is what LinkedIn Learning and Udemy stamp (§3.3).
- Interstitial journaling (a time and a sentence at each change of task) is the habit both serve; its original article
  answered 403 and is (k). Otter, Notability's Note Replay and Granola stamp notes against a recording; none of their
  help pages could be read today (403, 404, or only marketing posts), so they are (k) and nothing here rests on them.

### 3.5 What the platforms allow

- **macOS, a global key without a permission.** `NSEvent.addGlobalMonitorForEvents` only observes, and "Key-related
  events may only be monitored if accessibility is enabled or if your application is trusted for accessibility access"
  (d) [Apple, NSEvent][ns-monitor]. Carbon's `RegisterEventHotKey` is what this app uses and it asks nothing; that it
  needs no permission is this repository's working code and comment, not a sentence found in Apple's documentation
  today (`apps/apple/Mac/Shortcuts/GlobalHotKey.swift`).
- **macOS, a panel that takes typing without taking the front app.** `.nonactivatingPanel`: "The window is a panel or
  a subclass of NSPanel that does not activate the owning app" (d) [Apple, style mask][ns-nonactivating]. With
  `becomesKeyOnlyIfNeeded`, "If the panel is a non-activating panel, then it becomes key only if the hit view returns
  true from needsPanelToBecomeKey" (d) [Apple, NSPanel][ns-keyonly]. The floating timer here is already such a panel
  and already takes typed minutes (§2.4), so the mechanism is proven in this codebase.
- **macOS, `MenuBarExtra`.** A window style "displays a popover-like window from the menu bar icon that contains
  standard controls"; the page says nothing of hot keys (d) [Apple, MenuBarExtra][menubarextra].
- **Tauri 2.** The global-shortcut plugin registers a chord from Rust or from JavaScript; from the page it needs the
  capabilities `global-shortcut:allow-register` and its siblings, and "No features are enabled by default" (d)
  [Tauri][tauri-gs]. Registering in Rust alone would keep WIN-no-native's letter; see §5.3.
- **The web page.** It hears keys only while it has focus. The Keyboard API maps layouts and can lock keys for
  "a fullscreen immersive experience"; it gives nothing outside the page (d) [MDN Keyboard API][mdn-keyboard]. A web
  app manifest's `shortcuts` are links in the app icon's menu, not keys (d) [MDN manifest shortcuts][mdn-shortcuts].
  Document Picture-in-Picture opens "an always-on-top window that can be populated with arbitrary HTML content" where
  the page can "respond to user input events … as you would do normally"; MDN marks it limited availability (d)
  [MDN Document PiP][mdn-dpip], [using it][mdn-dpip-using]. That it is Chromium-only and needs a click to open is (k).

## 4. The patterns, and what makes the fast ones fast

| Pattern | Who | Keys to a cursor | Choice before typing | Lands on | Stamp | Fits here |
|---|---|---|---|---|---|---|
| **A. Global chord, small floating panel, Return keeps and leaves** | Things, Drafts, Apple Quick Note, Timing (⇧ on the timer chord) | 1 chord | none | an inbox, the last note, or the running entry | none | the Mac app: ⌃⌥N exists |
| **B. A field inside the timer's own view** | LinkedIn Learning, Udemy, Sunsama focus mode, Session | 0 to 1 (a click or a letter) | none | the lesson or task in view | position in the lesson | the Focus page: `TimedNoteLine` exists |
| **C. Edit the running entry** | Toggl Track, Timing | 1 chord or a click on the timer | none, but the whole entry opens | the entry's description | none | the session card's editor |
| **D. Selection pop-up** | Hypothesis, Zotero, Coursera transcript, Safari to Quick Note | select, 1 click | highlight or annotate | the passage | position | not here: the app does not render what is read |
| **E. Context filled in for you** | Things Autofill, Safari "Add to Quick Note" | the same chord with one more modifier | none | the note, with a link | none | the Mac panel's link line exists |
| **F. The product stamps the line** | QuickAdd format, LinkedIn Learning, Udemy | 0 | none | — | clock time or position | Done lines get the clock time; elapsed time is missing |

The rules the fast ones keep (inferred from the rows above):

1. **One press from anywhere, on by default or offered at first run.** Things, Drafts and Apple ship a default chord.
   Toggl and Super Productivity leave theirs unset, and a key nobody set is a feature nobody has.
2. **The cursor is already in the one field.** No first click, no tab stop before it.
3. **No choice comes first.** None of the fast panels asks where the line goes; the target is the running or last
   thing. Routing, where it exists, is typed inside the text (Toggl's `@` and `#`).
4. **Return keeps it; the product does the stamping.** Enter in LinkedIn Learning and Readwise; ⌘Return in Things and
   Drafts, whose fields are multi-line.
5. **The work underneath is not disturbed.** The video keeps playing (LinkedIn Learning, Coursera); Drafts keeps
   unsaved text if the panel is dismissed; Raycast's Esc gives the keyboard back without closing.
6. **The pointer has its own way in, next to the clock.** A hot corner (Apple), a menu-bar item (Timing, Drafts,
   Raycast), the timer itself (Toggl), a button by the player (Udemy, Coursera).
7. **The line lands where the review happens,** on the running entry or lesson, not in a general inbox to be filed.

Against these, this app already keeps 3 (on the Focus page), 4 and 7, and breaks 1 (off by default), 2 and 3 (the Mac
panel's picker and parts), 5 (the Mac panel brings the app forward) and 6 (nothing on the floating timer).

## 5. Candidate designs

All three keep the store, `POST /api/notes/append` and the rule that the server places the line. None makes a note a
`PlanChange` or touches the stopwatch's state.

### 5.1 Design A: one line, one key, everywhere the timer is (recommended)

| Surface | Change |
|---|---|
| Mac menu-bar app | The ⌃⌥N panel becomes **one line**: a borderless, non-activating key panel near the top centre of the screen (the kind `FloatingPanel` already is), showing the session's name as a caption and a single field with the cursor in it. Return sends and closes; Esc closes and keeps the unsent text for the next opening; the app in front never changes. The section picker, the note's text and the link line move behind one key (Tab or ⌘↓ "more"), so today's panel survives as the expanded state. **The floating timer gains a pencil button** on hover and "Add to the note…" in its menu, opening the same line. Settings offers ⌃⌥N at first run instead of leaving it off unseen |
| Web, Focus page | A key puts the cursor in `TimedNoteLine`; Esc in the field gives the focus back to the page. The field's placeholder shows the key. Nothing else changes: Enter already adds and the field already stays for the next line |
| Desktop window | Nothing of its own: it shows the Focus page and gets the key with it. From another app the person presses ⌃⌥N, which the menu-bar app hears |
| Server and domain | A **prefix chooses the section**, read on the server so no client holds the rule: `?` Questions, `!` Key notes, `>` Next, a bare web address Resources, anything else Done. It is one pure function in `plan-domain/src/notes` beside `appendTo`, used when the client sends no section (the field becomes optional in `NoteAppend`), with the fixtures and the Swift decoder changed together |

Trade-offs: the smallest change, and it removes every broken rule of §4 except the web's reach beyond the Focus page.
The Mac panel must be rebuilt as a non-activating panel, and the link line (which needs the front browser, already
read before the app comes forward) must keep working in the expanded state. A prefix is invisible until learned; the
placeholder has to teach it.

Needs in this codebase: `apps/apple/Mac/Notes/NotePanelController.swift` and `NoteEntryView.swift` (the panel's
shape), `apps/apple/Mac/FloatingTimer/TimerMenu.swift` and the hover controls, `AppSettings` (the first-run offer),
strings in `Mac/Localizable.xcstrings` in three languages; `modules/planner/src/pages/focus/ui/FocusPage.tsx`
(`useShortcuts`) and `NoteLine.tsx` (a ref and Esc), messages in three languages; `plan-domain/src/notes` (the prefix
rule, `parseNoteAppend`, fixtures) and `apps/apple/FocusKit`; the rules MAC-note-opens, MAC-note-hot-key and
NOTE-focus-line in `docs/specs/`; the guide through the `guide-coverage` skill, since a protocol and the Mac app
change.

### 5.2 Design B: A, plus the stopwatch's time on every line

As A, and the server stamps each Done line with the stopwatch's elapsed time as well as the clock, for example
`- 14:32 · 0:25 text`, the analogue of LinkedIn Learning's and Udemy's video time.

Trade-offs: a note then reads as a timeline of the sitting, and "25 minutes in" survives a pause, which the clock time
does not. But the line's format is parsed nowhere today and is read by the owner, by export and by agents, so a second
number is noise unless it is used. It also couples two areas that are apart by rule: inside `plan-domain` the areas
depend one way (core ← focus, core ← notes; root `CLAUDE.md`), so `notes` may not import `focus`. The service can stay
within that rule by reading the focus state itself and passing a number into the pure function, but `NotesService`
then needs the focus port, and the MCP server, which writes notes without the stopwatch's file, would stamp nothing.

### 5.3 Design C: a note line wherever the planner is open, and a hot key in the desktop window

As A, and: while a session is timed, every page of the web app (calendar, timeline, dashboard) offers the line, from a
key and from a small control near the timer's chip; an optional Document Picture-in-Picture mini timer carries the
field over other windows; the desktop window registers a global chord through Tauri's plugin.

Trade-offs: the widest reach, and the only design that helps a person with no Mac app. It collides with three stated
rules. The app bar is one and identical on every page, and page-only controls live in the page (the owner's standing
rule), so a field in the bar that appears only while timed needs a ruling. The desktop window holds no native command
and "the web app must not learn that it exists" (root `CLAUDE.md`, WIN-no-native): a chord registered in Rust could
only show the window on `/focus`, it could not put the cursor in the field without the page being told, and it would
duplicate the chord the menu-bar app already owns, with two apps competing for it. Document Picture-in-Picture is
limited availability on MDN, so Safari and Firefox would get nothing. On the planner page `N` already means New event,
so the key would have to differ from the Focus page's or be a chord.

### 5.4 Recommendation

**Build A.** The reasons, in order:

1. Reading happens in another app: a browser tab on the course, a PDF, a video. Only the menu-bar app can hear a key
   there, and it already does. The web page cannot (§3.5), and the desktop window should not (§5.3).
2. The store, the endpoint, the hot key, the panel, the link line and the Focus field exist. A is a change of shape
   and defaults, and it removes each friction listed in §2.5 for the Mac and the Focus page.
3. The prefix keeps rule 3 of §4 (no choice before typing) without losing the five sections, and it puts the rule on
   the server, where NOTE-server-places already puts the layout, so the menu-bar app still holds no planning rule.
4. B's elapsed stamp is cheap to add later behind the same function if the owner wants a timeline; C's extra reach
   costs three rulings and serves the case (planner in front, timer running, not on the Focus page) that matters least
   while reading.

Conflicts with stated rules that A still has to respect: every new string goes into `Mac/Localizable.xcstrings` and
the three message files; a single-letter key on the Focus page falls under the letter keys switch (KEY-switch-off) and
must be listed in the page's shortcuts; the notes protocol's parser, fixtures and the Swift decoder change together;
the Mac targets (`swift-test`, `xcode-build`) run by hand, since CI does not run them.

## 6. Questions only the owner can answer

1. **Is ⌃⌥N on from the first run,** or offered once and left off until accepted? Today it is off and unseen.
2. **One line or a growing field** in the Mac panel: Return sends (LinkedIn Learning, Readwise) or ⌘Return sends and
   Return breaks the line (Things, Drafts)?
3. **Prefixes or a picker.** Are `?`, `!`, `>` acceptable as the way to reach Questions, Key notes and Next, with Done
   as the default, or should the default be Key notes while reading (a thought, not a thing done)?
4. **Which key on the Focus page.** `N` is free there but means New event on the planner page; is one letter with two
   meanings on two pages acceptable, or should it be a chord that could later work on every page?
5. **Should the floating timer's note button show always or on hover,** given how small the clung timer is?
6. **Is the stopwatch's time wanted on a line** (design B), and if so in place of the clock time or beside it?
7. **Does the line belong on the calendar and timeline pages** while a timer runs (the part of design C that needs a
   ruling on the one app bar)?
8. **Should a selection in the front browser travel with the line,** as Safari's "Add to Quick Note" does? It would
   need the Automation permission the link line already asks for, and one more script per browser.

## 7. What could not be verified first-hand

- **Udemy**: the help page answered 403; the `b`/`n` key, the timestamp, the click that returns to the moment and the
  1,000 characters are from the search result's text of that page. The announcement page also answered 403.
- **Coursera**: only a 2019 blog post was read; the current player and whether a note carries a video time were not.
- **LinkedIn Learning**: that a click on a note jumps to its moment is not on the help page.
- **Session**: no page read names its global keys, says whether one reaches the notes field, or describes writing
  notes during a session beyond changelog lines.
- **Timing**: the settings page names no default chord; ⌃⌥⌘T comes from the time-entries page. Whether notes can be
  edited while a timer runs is implied by "Edit Running Timer…", not stated.
- **Toggl Track**: a search result attributes "Ctrl-E opens the running entry in an edit popup" to Toggl's newer
  documentation; the macOS help page read today does not list it.
- **Things**: which list a Quick Entry to-do lands in; that Quick Entry works with Things in the background is implied.
- **Drafts**: whether Esc dismisses the capture window and whether focus returns to the previous app.
- **Raycast Notes**: that the window floats above other apps and auto-saves; whether focus returns on close.
- **Carbon `RegisterEventHotKey` needs no permission**: this repository's code and comment, and the absence of a
  requirement like the one Apple states for global monitors; no Apple page read today says it in words.
- **The Mac note panel does not return focus to the app that was in front**: read from the code (`NSApp.activate()`
  on show, `orderOut` on close), not tried by hand.
- **Document Picture-in-Picture** needing a user gesture and being Chromium-only, and the **Keyboard API**'s browser
  support and its full-screen condition for locking keys: MDN's pages were read, their compatibility tables were not.
- **Not sourced at all, and left out of the tables**: Forest, Focusmate, Be Focused, Rize, Centered, Amie, Flow's
  notes, OmniFocus (404), Bear, Tot, Notion, Logseq, Heptabase, Capacities, Reflect, Mem, Alfred, Kindle, Apple Books,
  LiquidText, MarginNote, YouTube note tools, Otter (403), Notability (404), Granola (marketing posts only), and the
  original interstitial journaling article (403).

## Sources

[timing-settings]: https://timingapp.com/help/settings
[timing-entries]: https://timingapp.com/help/time-entries?lang=en
[toggl-mac]: https://support.toggl.com/en-us/article/toggl-track-desktop-app-for-macos-1669b8x/
[session]: https://www.stayinsession.com/
[session-log]: https://www.stayinsession.com/changelog
[session-mac]: https://www.stayinsession.com/learn/getting-started-with-session-on-mac
[sunsama-focus]: https://help.sunsama.com/docs/focus-mode
[sp-config]: https://raw.githubusercontent.com/johannesjo/super-productivity/master/src/app/features/config/default-global-config.const.ts
[pomofocus]: https://pomofocus.io/
[flow]: https://www.flow.app/
[things-qe]: https://culturedcode.com/things/support/articles/2249437/
[drafts-capture]: https://docs.getdrafts.com/docs/extensions/capture-window
[quicknote]: https://support.apple.com/guide/notes/apdf028f7034/mac
[raycast]: https://manual.raycast.com/notes
[quickadd]: https://quickadd.obsidian.guide/docs/Choices/CaptureChoice
[obs-daily]: https://obsidian.md/help/plugins/daily-notes
[lil-notes]: https://www.linkedin.com/help/learning/answer/a703842
[udemy-notes]: https://support.udemy.com/hc/en-us/articles/360038492834-How-to-Create-And-Use-Notes
[coursera-notes]: https://blog.coursera.org/ready-for-retention-presenting-a-unified-note-taking-experience/
[readwise]: https://docs.readwise.io/reader/docs/faqs/highlights-tags-notes
[hypothesis]: https://web.hypothes.is/help/annotation-basics/
[zotero]: https://www.zotero.org/support/pdf_reader
[ns-monitor]: https://developer.apple.com/documentation/appkit/nsevent/addglobalmonitorforevents(matching:handler:)
[ns-nonactivating]: https://developer.apple.com/documentation/appkit/nswindow/stylemask-swift.struct/nonactivatingpanel
[ns-keyonly]: https://developer.apple.com/documentation/appkit/nspanel/becomeskeyonlyifneeded
[menubarextra]: https://developer.apple.com/documentation/swiftui/menubarextra
[tauri-gs]: https://v2.tauri.app/plugin/global-shortcut/
[mdn-keyboard]: https://developer.mozilla.org/en-US/docs/Web/API/Keyboard_API
[mdn-shortcuts]: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/shortcuts
[mdn-dpip]: https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API
[mdn-dpip-using]: https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API/Using
