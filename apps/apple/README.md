# Learning Curve for Apple devices

A menu-bar app for the Mac that shows the planner's shared stopwatch: today's sessions, a small floating timer, start,
pause and finish. It holds no stopwatch of its own. The server does, so the Focus page and this app always show the same
one (`docs/architecture.md`, "A screen for the stopwatch").

```
FocusKit/                 a Swift package every Apple app shares
  Sources/FocusKit/
    Protocol/             the Codable types of the stopwatch protocol
    Client/               HTTP, the event stream, the server's address, the link scheme
    Stopwatch/            the reading of a snapshot at a moment, and the model a screen observes
    Sessions/             the list in groups, the plan cut down to one day, and what its numbers hint at
    Faces/                the ring, the grid, the hourglass, the tide, the candle, the sundown and the fuse, each a Canvas; the digits face draws none
    Cling/                where the floating timer clings to the screen
    Reminders/            which reminder is due, how loud its mark is, where it sits and how it hops
    Notes/                the notes client, and which browser tab or clipboard link the note panel offers
    Power/                when the Mac is kept awake
    Design/               the time's text and shared sizes
  Tests/FocusKitTests/    Swift Testing
Mac/                      the macOS app, by feature
Config/Mac-Info.plist     the link scheme, local-network HTTP and why the app asks to read a browser
Config/AppIcon.swift      draws the icon into Mac/Assets.xcassets: the curve with a glowing mark at its head
LearningCurve.xcodeproj   one target; Mac/ is a synchronized folder, so a new file needs no project edit
```

## Build and run

Needs Xcode 27 and macOS 27. Nothing else: no packages are fetched.

```sh
pnpm exec nx run @lc/apple:swift-test     # the package's tests
pnpm exec nx run @lc/apple:xcode-build    # the app, into apps/apple/DerivedData
open apps/apple/DerivedData/Build/Products/Debug/LearningCurve.app
```

Start the planner first (`pnpm run dev`). The app talks to `http://localhost:3000` until another address is set in its
Settings. It is signed to run on this Mac only. These targets are not part of `pnpm run build` or `pnpm run test`: CI
runs on Linux.

## Rules

- **What the app does is in `docs/specs/desktop-app.md`.** Each behaviour is a rule there, with the test that holds it.
  Change the rule before the code it covers. Four of the rules shape the code:
  - MAC-no-plan-rules. The app computes only `elapsedAt` and the `start` and `pause` cases of the reducer, in `Stopwatch/Elapsed.swift`, and which reminder is due, in `Reminders/ReminderBoard.swift`.
  - MAC-shared-fixtures. The tests read `packages/plan-domain/src/focus/fixtures/*.json` where they lie.
  - MAC-server-clock. Times are read against `snapshot.now`.
  - MAC-link. The link is the only way into the app; there is no server inside it.
- Every string a person reads is in `Mac/Localizable.xcstrings` in ru, en and es; the key is the English text.
- No third-party packages. One type per file.

## Where the planner opens

Every "open the planner" and "open in the planner" goes through `Mac/Planner/PlannerOpener.swift` (MAC-open-planner):
while the desktop window (`apps/desktop`) is running the planner opens there, through its link
`learningcurve-planner://open[?event=<uid>]`; otherwise it opens in the browser at the server's address. The app
never starts the desktop window. Which URL that is, `FocusKit/Client/PlannerURL.swift` decides, with tests.

## Today and Plan

The menu has two views. **Plan** is the list: today as the plan holds it, the open sessions and the days ahead.
**Today** shows the day alone, with how much of it is done. Once nothing of the day is open it shows what the day came
to, the last two weeks as a chart and up to three hints (`Sessions/DayHint.swift`), and ends with a choice: rest, or
take a session of the next day. A session taken that way is started with `pull`: the planner moves it to now and
moves the rest of its course up behind it (`pullStep` in `plan-domain/src/focus`), so the app still decides nothing
about the plan. The hints read the snapshot's `progress`; a planner older than that field gives the view without them.

## The reminder mark

While an event with a reminder is about to start, or a block is ending, a small breathing mark sits at a random place
of the desktop and grows louder as the time runs out; the pointer opens its card and a click does what it reminds of.
The card can put the event off (Later), or put it off and push what it would then lie over (Shift later); the server
works out both. Each put-off of the same day is longer than the last, and past the evening's study hours Later goes to
the next free slot of another day: the snapshot's `putOff` says which, so the button names it before the press. The card is short by default, and a switch in its head opens it in full, with the event's details
and a line per control that says what it does. Its head lies over the mark, so the switch stays under the pointer
whichever way the card opens (`FocusKit/Reminders/CardPlace.swift`). The panel is never the active window, so
SwiftUI's own hover does not work there: the controller hands the card the pointer's place, and each control lights
up by its own frame (`MarkHoverButton.swift`). Its rules are `docs/specs/desktop-app-mark.md`. It lives in two clear windows (`Mac/ReminderMark/MarkPanelController.swift`): a small
one that lets every click through until the pointer is on the mark, and one over the whole screen, shown only while a
hop draws its path. The blur under the mark is the system's (`BackdropBlur.swift`), cut to the look's shape; its
strength cannot be set, so the breath shows in size, density and glow.

A debug build poses a mark without a plan: `-markLeft 45` gives one with 45 seconds to its zero (`-markLead` sets the
lead, `-markX` and `-markY` the place).

## Session notes

A session's note lives on the server, in Markdown, beside the plan. The app never writes one: it sends one line with
its section (`POST /api/notes/append`) and the server puts it under its heading, with the time on a Done line and a
link's title as a Markdown link. Three ways in, each for the session timed now or due now:

- ⌃⌥N, off until turned on in Settings, or **Add to the note…** in a row's menu: a small panel in front of every app,
  with the sections, one line, and a link line;
- the App Intents **Add to the session's note** and **Add a link to the session's note**, for Shortcuts, Spotlight
  and a key of the person's own.

The link line offers the front tab of the browser the person was in (`Mac/Notes/FrontApp.swift`: the front app, or
the last other one when the menu's popover brought this app forward, or the one in front at launch), shown as its
title and host, and adds it under Resources with one press or ⌘L, its title cut to 200 characters. ⌘L is the line's
one action in every state. Safari and the Chromium browsers (Chrome, Arc, Edge, Brave, Chromium, Vivaldi) are
read through Apple Events: `Mac/Notes/TabReader.swift` asks macOS first with `AEDeterminePermissionToAutomateTarget`
without letting it ask the person, and only **Take the link**, or the link intent, lets macOS ask, once per browser.
The script, two reads of a second each, runs on a thread of its own (`FocusKit/Notes/BlockingWork.swift`), never on
the main actor that also draws the menu-bar clock and the floating timer: the line says it is looking meanwhile, and
a browser that has not answered in 2.5 seconds is given up on.
A browser that was refused gets a line that says where to allow it (Privacy & Security → Automation) and opens that
pane. Firefox has no scripting dictionary, so it, a refused browser and a window with no web page fall back to the
clipboard: `NSPasteboard.detectedPatterns` tells the panel a web address is there without reading it, and only the
press reads it, so no paste alert comes up as the panel opens. The intent takes the link given, else the front tab,
else the clipboard (`FocusKit/Notes/IntentLink.swift`). Which browser, what its script answered and what the line
offers are decided in `FocusKit/Notes`, with tests; the rules are `docs/specs/desktop-app-notes.md`.

The app is signed ad hoc and runs without the hardened runtime, so `NSAppleEventsUsageDescription` (translated in
`Mac/InfoPlist.xcstrings`) is all macOS needs; with the hardened runtime it would also need the entitlement
`com.apple.security.automation.apple-events`. macOS keys its Allow to the signature, which an ad hoc build changes: a
rebuilt app may be asked again, once per browser.

## Staying awake on power

**Stay awake on power** in Settings → General, on by default, keeps the Mac from idle sleep while it runs on mains
power, so the phone still reaches the planner over Tailscale; the display may sleep, and a closed lid still sleeps.
`Mac/Power/AwakeOnPower.swift` holds an IOKit assertion (`PreventUserIdleSystemSleep`, named "Learning Curve keeps the
planner reachable" in `pmset -g assertions`) and follows the power source through `kIOPSNotifyPowerSource`; when to
take and release it is `FocusKit/Power/AwakeHold.swift`, with tests (MAC-awake-on-power, MAC-awake-released).

## Looking at the app without a screen

A debug build launched with `-snapshots <folder>` writes pictures of its own views there every two seconds
(`Mac/Debug/Snapshots.swift`): `timer-*.png`, `menu-*.png` (`menu-today.png` and `menu-today-done.png` for the day's view), `label.png`, `settings-<tab>.png`, `mark-<look>-<stage>.png`, and the card short and full: `mark-card.png`, `mark-card-session.png`, `mark-card-long.png` (a long title),
`mark-card-session-up.png` (opened upward), each also with `-full`, and the note panel in each state of its link line,
posed without a browser: `note-looking.png`, `note-tab.png`, `note-ask.png`, `note-refused.png`, `note-refused-clipboard.png`,
`note-clipboard.png`. Add `-AppleLanguages "(en)"` to
see another language and `-dark YES` to see them in the dark.

The guide's pictures of the app are made from that mode by one command:

```sh
pnpm exec nx run @lc/apple:shots
```

It builds the app, starts `scripts/focus-stub.mjs` (a server that answers the Focus protocol with one fixture, on the
loopback address), runs the app against it in the light and in the dark with every setting given as a launch argument,
and files the views the guide shows in `apps/docs/src/content/shots/` with the commit they were made at. The same
commit gives the same files, byte for byte. It refuses to run over uncommitted changes in `apps/apple`. `settings.png`
is not among them: it shows live connection figures.

## Not here yet

The pixel hourglass and the sand strip of the web page; a watch app (a second target over `FocusKit`); signing in. A
device token, once the server has accounts, is read from the Keychain (`Client/DeviceToken.swift`) and sent as a bearer
header.
