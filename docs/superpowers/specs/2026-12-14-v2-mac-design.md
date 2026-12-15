# v2: the Mac menu-bar app (W4)

Status: directed by the owner on 2026-12-14 through the v2 index (`2026-12-14-v2-design.md`, rulings 13 and 20, D2).
Size: the Mac app alone (`apps/apple`), its rules (`docs/specs/desktop-app*.md`), its README and the guide's untold
list. No server, protocol or web change.

## Intent

The rulings, 2026-12-14, "as recommended":

- **13.** "The Mac notes panel takes a link from the front tab of Safari and Chromium browsers; the clipboard stays and
  covers Firefox."
- **20.** "MAC-row-time (b): a session row's small time follows the time-shown setting, as the floating timer does."
- **D2.** "The phone is a real surface; reached over Tailscale; the Mac stays awake on power." This workstream builds
  the last clause; W9 builds the phone.

What that means. While reading a page, the learner presses ⌃⌥N and the panel already holds that page's link, named by
its title, added under Resources with one press. Firefox, which has no scripting way to read its tab, keeps the
clipboard. The time in a timed row reads as the floating timer's, so the two never disagree. And the Mac that holds
the server does not fall asleep by itself on mains power, so the phone finds the planner over Tailscale.

## Goals

1. **The front tab's link, shown before it is added.** The panel's link line names the page (title — host) and adds
   it under Resources, with the title, in one press (⌘L).
2. **The browser that was in front before the panel opened** is the one asked: Safari, or a Chromium browser (Google
   Chrome, Arc, Microsoft Edge, Brave, and Chromium and Vivaldi, which share the dictionary), any release channel.
3. **macOS asks once per browser, on a press of the person's.** Opening the panel never brings up the system's
   question; the link line offers "Взять ссылку" and the question comes from that press.
4. **A refusal falls back to the clipboard and says how to allow it**, with a button that opens System Settings at
   Privacy & Security → Automation.
5. **The clipboard stays**: when no tab gives a link, the line offers the clipboard's web address. The clipboard is
   read only on the press, so opening the panel brings up no paste alert.
6. **The App Intent "Add a link to the session's note"** takes the link given, else the front browser's tab, else the
   clipboard's.
7. **The row's time follows the time-shown setting** (ruling 20).
8. **Stay awake on power**: a switch in Settings, on by default; while it is on and the Mac runs on mains power, the
   Mac does not idle-sleep. The display may. Released on battery and when switched off.
9. **Every new string in ru, en and es** (`Mac/Localizable.xcstrings`; the permission prompt's reason in
   `Mac/InfoPlist.xcstrings`).

## Non-goals

- Reading Firefox's tab. It has no AppleScript dictionary; the accessibility tree is the only other way and needs a
  far wider permission.
- Reading tabs of a browser behind others, or every tab. One link: the front tab of the browser that was in front.
- Keeping the Mac awake on battery, with the lid closed, or waking it for the phone ("Wake for network access" is
  the system's own setting).
- Asking whether the server is this Mac. The switch is the person's.
- Any change to the server, the notes protocol or the stopwatch protocol.

## Anti-goals

- A system question the person did not ask for: no Automation prompt as the panel opens, no paste alert as it opens.
- A link added without being seen first.
- A typed line lost by adding the link.
- A main thread held by a browser that does not answer: the read runs on a thread of its own, given up on at 2.5 s.
- A power assertion that outlives its reason: on battery, switched off or quit, it is gone.

## Constraints

- MAC-no-plan-rules: the app still decides nothing about the plan. The link goes to the server as one Resources line
  (`POST /api/notes/append`, MAC-note-server-appends).
- No third-party packages; one type per file; pure logic in `FocusKit` with Swift Testing; strings in the catalogs.
- Signing: the app is signed ad hoc, without App Sandbox or the hardened runtime. Outside the hardened runtime no
  entitlement gates Apple Events; `NSAppleEventsUsageDescription` is all macOS needs to ask. The entitlement
  `com.apple.security.automation.apple-events` is needed only if the hardened runtime is turned on.
- The rules: `desktop-app.md` holds 45 rules, its size. The note rules move to `desktop-app-notes.md` (prefix MAC,
  like `desktop-app-mark.md`), where the new ones join them.

## Approaches

**Reading the tab.**

1. **AppleScript through `NSAppleScript`, after a permission check with `AEDeterminePermissionToAutomateTarget`
   (picked).** The check answers allowed, not asked, refused or not running without asking; only a press asks. The
   script uses each browser's dictionary terms (`current tab`/`name` for Safari, `active tab`/`title` for Chromium),
   inside `with timeout of 1 second`, on a thread of its own with an overall deadline (call 7).
2. Raw Apple Events built with `NSAppleEventDescriptor`. Off the main thread, but every object specifier is
   four-character codes per browser, harder to read and to check. Declined.
3. Scripting Bridge. Dynamic properties by name, lazily fetched, poorly typed in Swift. Declined.
4. The accessibility API (the address bar's value). Needs Accessibility, a far wider permission than Automation, and
   reads the field, not the page's title. Declined.

**Which browser.** The app in front when the panel opens is the menu-bar app itself when the panel came from the
menu (its popover activates the app). So the app remembers the last other app that became active
(`NSWorkspace.didActivateApplicationNotification`); the browser asked is the front app when it is not this one, else
that last one.

**Reading the clipboard.** `NSPasteboard.detectedPatterns(for: [\.probableWebURL])` says whether a web address is
there without reading it, so no paste alert comes up as the panel opens; the press reads it.

**Awake.** An IOKit assertion `kIOPMAssertPreventUserIdleSystemSleep` (the display may still sleep), taken and
released by a small state machine over the switch and the power source, which `notify_register_dispatch` on
`kIOPSNotifyPowerSource` reports. Declined: running `caffeinate` (a process to manage) and changing `pmset` (needs
admin and outlives the app).

## The design

### The panel's link line

One line between the note's text and the section picker, shown only when it has something to say. Its states, from
`LinkOffer.pick` in FocusKit:

| Front browser said | Clipboard has a web address | The line |
|---|---|---|
| a tab with a web address | either | the tab: title — host, «Добавить в Ресурсы» |
| not asked yet | either | «Взять ссылку» from that browser; the press asks macOS once |
| refused | yes | how to allow it, and the clipboard's link with «Добавить в Ресурсы» |
| refused | no | how to allow it |
| nothing (no window, not a page, no answer, not a browser) | yes | the clipboard's link |
| nothing | no | no line |

The tab, in Safari (the browser's icon at the left):

```
┌ Добавить в заметку ────────────────────────────────────────┐
│ ADK: tools (2/3)                                            │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ ## Сделано                                              │ │
│ │ - 10:42 разобрал function tools                         │ │
│ └─────────────────────────────────────────────────────────┘ │
│ ╭─────────────────────────────────────────────────────────╮ │
│ │ [S] Function tools — Agent Development Kit              │ │
│ │     google.github.io            [Добавить в Ресурсы ⌘L] │ │
│ ╰─────────────────────────────────────────────────────────╯ │
│ [Сделано | Главное | Вопросы | Дальше | Ресурсы]            │
│ Строка в заметку                                            │
│                                      [Отмена]  [Добавить]   │
└─────────────────────────────────────────────────────────────┘
```

The press sends the link under Resources with the tab's title, cut to 200 characters (the server takes 512); the
server writes `[title](url)`. While the tab is read the line says «Ищу вкладку…» with a spinner, and the rest of the
panel works. The line's one action always takes ⌘L: Добавить в Ресурсы, Взять ссылку, or Открыть настройки when it
stands alone (⇧⌘L beside a link to add). The panel then
closes, unless a line is typed: then it stays, the typed line kept, and the link line reads «Добавлено в Ресурсы».

Not asked yet:

```
│ ╭─────────────────────────────────────────────────────────╮ │
│ │ [S] Ссылка из открытой вкладки Safari                   │ │
│ │     macOS спросит разрешение один раз.   [Взять ссылку] │ │
│ ╰─────────────────────────────────────────────────────────╯ │
```

Refused, with a link on the clipboard (the fallback):

```
│ ╭─────────────────────────────────────────────────────────╮ │
│ │ [S] Нет доступа к вкладкам Safari. Разрешите: Системные │ │
│ │     настройки → Конфиденциальность и безопасность →     │ │
│ │     Автоматизация → Learning Curve.  [Открыть настройки]│ │
│ │ 🔗  Ссылка в буфере обмена      [Добавить в Ресурсы ⌘L] │ │
│ ╰─────────────────────────────────────────────────────────╯ │
```

Firefox in front, or nothing readable, with a link on the clipboard:

```
│ ╭─────────────────────────────────────────────────────────╮ │
│ │ 🔗  Ссылка в буфере обмена      [Добавить в Ресурсы ⌘L] │ │
│ ╰─────────────────────────────────────────────────────────╯ │
```

The clipboard's link is not shown before the press: showing it means reading it, and reading it as the panel opens
brings up macOS's paste alert. Its press reads it, checks it is one web address (`ClipboardLink`) and adds it; when it
is not, the panel says «В буфере обмена нет веб-адреса.» and beeps.

The footer's «Вставить ссылку» goes: the link line covers the clipboard with one press instead of two. A link the line
does not offer can still be pasted into the line with ⌘V and added under Resources.

### The App Intent

«Добавить ссылку в заметку сессии»: the link given; else the front browser's tab (asking macOS once, since the person
ran it); else the clipboard's web address; else it fails with «Ни во вкладке, ни в буфере обмена нет веб-адреса.»
The tab's title goes with its link, unless a title is given. The clipboard is read only when no tab gave a link.

### The row's time (ruling 20)

The timed row's small time is `reading.shownTime(for: face, counting:)`, the floating timer's and the menu-bar
label's: time left on a face that empties or with «Оставшееся время», time passed with «Прошедшее время», and a
break always counts down.

### Settings → General

```
Сон
  [✓] Не засыпать на зарядке
      От сети Mac не уснёт сам, и телефон достанет планировщик через Tailscale; экран может гаснуть.
```

On by default. While on and on mains power, the app holds the assertion «Learning Curve keeps the planner reachable»
(seen in `pmset -g assertions`).

### Where the code goes

- `FocusKit/Notes`: `Browser` (bundle ID → dialect and script), `BrowserTab` (a tab's web address and title, its
  caption), `Automation` and `TabReading` (what macOS and the script answered), `LinkOffer` (the line's state),
  `IntentLink` (the intent's order). All tested.
- `FocusKit/Power`: `PowerSource` and `AwakeHold` (when to take and release the assertion). Tested.
- `Mac/Notes`: `FrontApp` (the app in front before this one), `FrontBrowser` (its name and icon), `TabReader`
  (permission on a thread of its own, then the script), `ClipboardProbe`, `LinkSources` (the sources a picture
  poses), `LinkLine` (the view), `NoteEntry` and `NoteEntryView` changed, `AddLinkToSessionNote` changed.
- `Mac/Power/AwakeOnPower.swift`: the assertion and the power source.
- `Config/Mac-Info.plist`: `NSAppleEventsUsageDescription`; `Mac/InfoPlist.xcstrings` its ru, en, es.
- `Mac/Debug/Snapshots.swift`: `note-<state>.png` for each state of the link line, posed without a browser.

### Rules

`docs/specs/desktop-app-notes.md` (new, prefix MAC) takes the four note rules from `desktop-app.md`.
The panel and intents rules lose Paste link and the clipboard order, so they take new IDs, MAC-note-opens and
MAC-note-shortcuts; MAC-note-intent-link says the order.
New: MAC-note-front-tab, MAC-note-browsers, MAC-note-ask, MAC-note-refused, MAC-note-clipboard, MAC-note-one-press,
MAC-note-intent-link. In `desktop-app.md`:
MAC-row-time becomes holds (b) and moves to The timer; a Power group gets MAC-awake-on-power and MAC-awake-released.

## Left to the builder

- Exact layout of the link line within the panel's 440 points; the icon (the browser's own, or a link symbol).
- The script's text per dialect; names and files of the types.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Each with its cost if wrong.

1. **"In front before the panel" is the front app if it is not this one, else the last other app to be active.**
   Opening the panel from the menu after a while asks the browser last used. Cost: the link of a page left minutes
   ago is offered; it is shown before it is added.
2. **The intent asks macOS when the browser was never asked** (the person ran it), but the panel waits for a press.
   Cost: a Shortcut run in Safari brings up the question once.
3. **Browsers: Safari and Safari Technology Preview; Google Chrome (stable, Beta, Dev, Canary), Arc, Microsoft Edge
   (all channels), Brave (all channels), Chromium, Vivaldi.** Opera and others fall to the clipboard. Cost: a missing
   browser needs one bundle ID added.
4. **«Вставить ссылку» is gone**; the link line offers the clipboard's link when no tab does. Cost: with a tab on
   offer, a different link on the clipboard needs ⌘V into the line and the Resources section.
5. **The clipboard's link is not shown before the press** (macOS's paste alert). Cost: the person adds it without
   seeing its address in the panel; the note shows it after.
6. **After a link is added the panel closes unless a line is typed.** Cost: adding a link and then a line needs ⌃⌥N
   again.
7. **The tab is read off the main actor, with an overall deadline of 2.5 seconds** (changed after review one, which
   found the first build ran `NSAppleScript` on the main thread, three events of up to 3 seconds each). The script is
   two reads in one `tell`, each `with timeout of 1 second`, run by `NSAppleScript` on a thread of its own
   (`BlockingWork`), one script at a time; the panel shows «Ищу вкладку…» and gives up at the deadline, leaving the
   thread to finish unheard. Picked over `/usr/bin/osascript` in a `Process` killed at the deadline: the script stays
   in the app's own process, so the Allow is the app's without relying on macOS attributing a child process to it,
   and AppleScript has been safe off the main thread since Mac OS X 10.6 as long as a script object is not shared.
   One event (`properties` of the tab) was not used: Safari's tab does not promise that record. Cost: a browser
   that answers after 2.5 seconds is treated as having no page, and the clipboard is offered.
8. **No entitlement file**: the app runs without the hardened runtime. Cost: turning the hardened runtime on later
   needs `com.apple.security.automation.apple-events`, or every read is refused.
9. **Ad hoc signing and the Allow.** macOS keys the Automation permission to the app's signature, and an ad hoc
   signature changes with each build. Cost: after a rebuild of develop's copy, macOS may ask again once per browser.
10. **Stay awake holds whatever server the app follows**, even a remote one. Cost: a Mac that only views a server
    elsewhere stays awake on power until the switch is turned off.
11. **A UPS running on its battery counts as battery**; an unknown power source counts as mains (a Mac without a
    battery). Cost: a desktop Mac on a UPS during a power cut may idle-sleep.
12. **The assertion's name is English and not translated**: it is read in `pmset` and Activity Monitor, not in the
    app.
13. **The section «Сон» in Settings → General** holds the switch, apart from «Запуск». Cost: none beyond a heading.
14. **Not run against a real browser.** The scripts compile against Safari, Chrome, Chrome Canary and Edge
    (`osacompile`), and every answer they can give is tested, but no Apple Event was sent while building: that would
    have brought up macOS's question. Cost: a dictionary difference shows only on the owner's first Take the link.
