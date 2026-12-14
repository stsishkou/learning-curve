# Phone reach research: the phone layout, install, push and a native iPhone app

Fetched 2026-12-05, 06:05–06:21 UTC (09:05–09:21 Europe/Minsk), at `b248bcb`. This answers **X11** of
`docs/experience-review.md` (the phone, and reach outside the tab). It builds on `docs/deployment.md`,
`docs/deployment-research.md`, `docs/focus-hourglass-research.md` §4, `docs/calendar-sync-research.md`,
`docs/specs/desktop-app.md`, `apps/apple/README.md` and the design
`docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md`. Facts from those files are cited by path,
not repeated.

Sources are first-party where they could be reached: the WebKit blog, Apple developer documentation and the Human
Interface Guidelines (read through Apple's JSON endpoints, because the HTML pages render in script), MDN and MDN's
browser-compat-data (BCD) at `2818339` (2026-12-04), web.dev, Chrome for Developers, the W3C Push API draft, Android
developer docs, Tailscale and Cloudflare docs, Vite docs, vendors' help centres, blogs and App Store listings. Nothing
was installed or deployed, and no device was tested. The app was only read: its code, `GET /api/plan` and one
`GET /api/focus`.

Legend: **(d)** = read on the linked page that owns the claim; **(s)** = only a search-engine excerpt or a third party
was read; **(k)** = my general knowledge, not re-verified here. Treat (s) and (k) as leads. §9 lists what could not be
reached.

## 1. Short answer

1. **Today the phone cannot reach the app at all.** The dev server on :3000 listens on `[::1]` only (seen with
   `lsof`), and there is no HTTPS. Service workers and push both need HTTPS: the Push API rejects a subscription whose
   scope is not `https` (d, [W3C Push API][w3c-push]). So reach comes first, not the layout.
2. **The smallest step that gives the plan, the running session and a tick from the phone is two S items:**
   `tailscale serve` on the Mac, which gives an HTTPS address that only the owner's devices can open (d,
   [Serve][ts-serve]), and a phone home that opens on **Сейчас** and **Сегодня** with a tick per row. Safari on the
   phone then shows the same server-held stopwatch as the Focus page and the Mac app.
3. **Install and push need no App Store and no developer account.** On iOS 26, "every website added to the Home Screen
   opens as a web app", with "zero requirements for installability" (d, [Safari 26][wk-26]). Home Screen web apps get
   Web Push since iOS 16.4, and "You do not need to be a member of the Apple Developer Program" (d,
   [WebKit][wk-push164]). Since iOS 18.4, Declarative Web Push shows a notification and sets the badge without a
   service worker, through `window.pushManager` (d, [WebKit][wk-declarative], [Safari 18.4][wk-184]). The feature posts
   for Safari 26.1 to 27.2 changed none of this, apart from a fix to the declarative payload's `mutable` field in 26.2
   (d, [26.2][wk-262], [27.0][wk-27], [27.1][wk-271], [27.2][wk-272]).
4. **The web on iOS still cannot do the things that make a timer app feel native.** Safari has no notification action
   buttons, no `requireInteraction`, no Background Sync and no Periodic Background Sync (d, [BCD][bcd]). A tick from a
   notification is therefore "open, then tap". There are no Live Activities, widgets, Control Center controls, App
   Intents or Focus filters for web apps.
5. **Reminders must move to the server.** `useReminders` sets a `setTimeout` and calls `new Notification` in an open
   tab (`modules/planner/src/features/reminders/model/use-reminders.ts`). On a phone that never fires: Chrome for
   Android throws on `new Notification()`, and iOS has it only for Home Screen apps
   (`docs/focus-hourglass-research.md` §4.2). A server that sends push at the right moment fixes reminders, the end of
   a block and a morning summary in one piece.
6. **A native iPhone target gives the competitive surface: a Live Activity of the running session.** It shows on the
   Lock Screen, in the Dynamic Island and in StandBy. The system also shows it on a paired Apple Watch's Smart Stack and
   in the Mac menu bar, with no watch app (d, [HIG][hig-la]). `FocusKit` already declares iOS 27 and watchOS 27
   (`apps/apple/FocusKit/Package.swift`). **One correction to the brief's example:** a Live Activity ignores animation
   modifiers (d, [ActivityKit][a-la]), and a timer-driven progress view takes no custom style (d,
   [ProgressView][a-progress-timer]). Only the timer text and the system progress bar move on their own. The pixel
   hourglass can only be a picture that is redrawn at each update.
7. **The native step's real cost is push, not code.** A Live Activity that starts when **Начать** is pressed on the Mac,
   and that pauses when **Пауза** is pressed on the web, needs ActivityKit push. Push needs the Push Notifications
   capability. A free Apple account lacks it, and its profiles expire after 7 days (d, [capabilities][a-caps],
   [memberships][a-members]). The paid program is 99 USD a year (d, [enroll][a-enroll]). The APNs connection is
   outbound only, so the Mac can send it from home (d, [APNs][a-apns-send]).
8. **The rivals the owner wants to match already ship this on the phone.** Structured shows its focus timer in the
   Dynamic Island and as a Lock Screen Live Activity, and has interactive widgets and a watch app (d,
   [Structured][structured-timer], [App Store][structured-app]). Sunsama's mobile release notes add Live Activities (d,
   [App Store][sunsama-app]). Todoist, Things and Motion tick tasks from a widget (d). Duolingo found that "learners
   using the widget had far better retention", even after controlling for commitment (d, [Duolingo][duo-widget]). A
   Live Activity is parity with Structured, not an edge over it. The edge is what only this app knows: the course, the
   part ("часть 2 из 8"), the 12 h week, and one stopwatch on the web, the Mac, the phone and the watch.

**Recommended order:** P1 reach and P2 phone home (S + S), then P3 install and offline reading (S–M), then P4 server push
(M), then P5 the iPhone app with the Live Activity and a control (L), then P6 widgets and the tick (M). P7 hosting is
only for when the Mac's uptime fails. Each concept is in §8.

## 2. What the phone has today

| Piece | Today | Where it was read |
|---|---|---|
| Reaching the server | Vite's dev server on `[::1]:3000` only. Vite listens on `localhost` by default and answers only to `localhost`, `.localhost` and IP addresses unless `server.allowedHosts` names more (d, [Vite][vite-server]). | `lsof -iTCP:3000`; `apps/web/package.json` (`vite dev --port 3000`) |
| The plan on the phone | The Google push sync writes sessions into an app-owned calendar. A `✓` typed into a title on the phone comes back as done on the next round. | `docs/calendar-sync-research.md` §1 and §11.6; `packages/plan-domain/src/sync/calendar-sync.test.ts` ("a ✓ typed in the app proposes done") |
| Reminders on the phone | Only what the calendar app does on its own. The push sets no `reminders` field. | `packages/plan-domain/src/sync/google-sync.ts` |
| `.ics` feeds | Google and Outlook cannot subscribe to a `localhost` feed. | `docs/calendar-sync-research.md` §1 |
| Reminders in the app | A tab timer and `new Notification`; Settings says **В этом браузере**. | `use-reminders.ts`; `packages/i18n/messages/ru.json` (`settings_reminder_hint`) |
| Install | No web manifest, no service worker; the head holds meta tags, fonts, CSS and a live favicon. | `apps/web/src/routes/__root.tsx` |
| Full screen | Hidden where `document.fullscreenEnabled` is false, as on an iPhone. | `packages/ui/src/fullscreen.ts` |
| Phone layout | **Сейчас** starts at y≈550 of 844. The page renders the heading, then `Runway`, then the notices, then `PlannerToolbar`, then the section where `NowNext` comes first only inside the section (`max-lg:order-first`). | `docs/experience-review.md` X11; `modules/planner/src/pages/planner/ui/PlannerPage.tsx` |
| App bar | On a phone the section links scroll sideways under the buttons, with a fade at the end. | `packages/ui/src/app-bar.tsx` |
| The stopwatch | One per person, on the server. A snapshot (`GET /api/focus`) holds the state, the queue, the progress and the server's `now`; changes stream on `GET /api/focus/events` with a 25 s ping. | `apps/web/src/routes/api/focus_.events.ts`; one GET |
| Data size | `GET /api/plan` is 63,786 bytes. | one GET |
| Apple apps | The Mac app over `FocusKit`. A watch app is planned (MAC-watch); an iOS app was a non-goal on 1 Dec "unless the owner wants one". | `docs/specs/desktop-app.md`; the 1 Dec design, Non-goals |

So the phone today has the calendar view of the plan and a slow tick through a title edit. It has no **Сейчас**, no
running session and no reminder of its own.

## 3. What a web app can do on iOS and Android at the end of 2026

### 3.1 The capabilities

| Capability | iPhone and iPad (Safari, Home Screen web app) | Android (Chrome) | Source |
|---|---|---|---|
| Install | iOS 26: any site added to the Home Screen opens as a web app; a manifest is no longer required (d). | Needs HTTPS, a manifest with name, 192 and 512 px icons, `start_url` and `display`, plus a tap and about 30 s on the page (d). | [Safari 26][wk-26]; [web.dev][webdev-install] |
| Manifest `id` | iOS 16.4 (d); used to sync Focus settings across devices (d). | Chrome 96 (d). | [BCD][bcd]; [WebKit][wk-push164] |
| Manifest `shortcuts` | Not supported on iOS (d). | Chrome Android 84 (d). | [BCD][bcd] |
| Service worker, offline | Needs HTTPS; `localhost` counts as secure (d). | Same. | [MDN][mdn-sw] |
| Storage | A Home Screen web app has the same quota as in the browser; the least recently used origin is evicted first; WebKit grants `persist()` "based on heuristics like whether the website is opened as a Home Screen Web App" (d). | (k) | [WebKit][wk-storage] |
| Web Push | Home Screen web apps, iOS 16.4; permission only "in response to direct user interaction"; delivered through APNs; allow `*.push.apple.com` (d). | Chrome 42, in the browser too (d). | [WebKit][wk-push164]; [BCD][bcd] |
| Declarative Web Push, `window.pushManager` | iOS 18.4, Home Screen web apps (d). The JSON names `web_push: 8030`, a `notification` with a title, a `navigate` URL and an optional `app_badge`. A service worker is optional; failing to show carries "no penalty" (d). | Chrome: no `window.pushManager` (d); the service worker push event is the path. | [WebKit][wk-declarative]; [Safari 18.4][wk-184]; [W3C][w3c-push]; [BCD][bcd] |
| Notification action buttons | Not supported (d). | Chrome 48 (d); two actions per notification at launch (s). | [BCD][bcd]; [Chrome][chrome-actions] |
| `requireInteraction` | Not supported (d). | Chrome 47 (d). | [BCD][bcd] |
| Badging | iOS 16.4 Home Screen apps; shown only if notifications are allowed (d). | Not supported on Chrome for Android (d). | [WebKit][wk-badge]; [BCD][bcd] |
| Background Sync | No (d). | Chrome 49 (d). | [BCD][bcd] |
| Periodic Background Sync | No (d). | Chrome 80, only when installed, engagement above zero, on a known network; "The timing of synchronizations are not controlled by developers" (d). | [BCD][bcd]; [Chrome][chrome-pbs] |
| Screen Wake Lock (a timer kept on screen) | Safari 16.4; in Home Screen web apps only since iOS 18.4 (d). | Chrome 84 (d). | [Safari 18.4][wk-184]; [BCD][bcd] |
| Focus modes | Notifications of Home Screen web apps "integrate with Focus" (d). | — | [WebKit][wk-push164] |

The W3C Push API is a Working Draft dated 21 November 2026. It now defines declarative push messages and exposes
`pushManager` on `Window` (d, [W3C][w3c-push]).

### 3.2 What only a native app gets

| Surface | iOS | Android | Source |
|---|---|---|---|
| A live, glanceable task with a timer | Live Activities: Lock Screen, Dynamic Island, StandBy; also the Apple Watch Smart Stack, the Mac menu bar and CarPlay (d). | Live Updates: a promoted ongoing notification and a status-bar chip, with a chronometer; native only, via `POST_PROMOTED_NOTIFICATIONS` (d). | [HIG][hig-la]; [Android][android-live] |
| Widgets | Home Screen and Lock Screen; the Lock Screen families are also watch complications (d). | App widgets (k). | [HIG][hig-widgets]; [accessory widgets][a-accessory] |
| One-press controls | Control Center, the Lock Screen and the Action button, iOS 18 (d). | Quick Settings tiles (k). | [Controls][a-controls]; [ControlWidget][a-controlwidget] |
| Shortcuts and Siri | App Intents and App Shortcuts, iOS 16 (d). | (k) | [AppShortcutsProvider][a-shortcuts] |
| Focus filters | `SetFocusFilterIntent`, iOS 16 (d). | — | [Focus filter][a-focusfilter] |
| Action buttons on a notification | Native notifications have them (k). | Web has them on Chrome (d). | [BCD][bcd] |

#### Conclusion

**What.** A web app can give the owner the plan, the running session, a tick, reminders and a badge on an iPhone, with
no App Store. It cannot put the session on the Lock Screen or in the Dynamic Island, and it cannot let a notification
tick a session without opening the app.

**Why.** Every push and badge feature needs the web app on the Home Screen. Declarative Web Push makes the server's
part simple: one JSON per notification, with no service worker to keep alive.

**How.** Serve over HTTPS (§5). Add a manifest for the name, icons, `id` and `start_url`. Subscribe with
`window.pushManager` on iOS and the service worker's `pushManager` elsewhere. Send declarative payloads, which a service
worker may refine. Keep the screen awake on the Focus page with Wake Lock where it exists.

## 4. A native iOS target in `apps/apple`

### 4.1 What is already there

- `FocusKit` declares `.macOS("27.0"), .iOS("27.0"), .watchOS("27.0")` and imports no AppKit
  (`apps/apple/FocusKit/Package.swift`). It holds the protocol types, the client with its event stream, the stopwatch
  model, the day board and its hints, and the faces (`apps/apple/README.md`).
- The rules an iPhone app would inherit are already pinned: MAC-no-plan-rules, MAC-server-clock, MAC-kept-press (a
  finish is never kept), MAC-today-view and MAC-day-done (`docs/specs/desktop-app.md`).
- `HourglassFace` draws the glass from one `fraction` in a SwiftUI `Canvas`
  (`FocusKit/Sources/FocusKit/Faces/HourglassFace.swift`). It is a pure function of a reading, so it can render one
  frame for a widget or a Live Activity.
- The Mac this was designed on has the iOS and watchOS 27.2 SDKs and no signing identity (1 Dec design, Constraints).

### 4.2 Live Activities (ActivityKit)

| Fact | Source |
|---|---|
| Up to 8 hours active, then up to 4 more hours on the Lock Screen: 12 hours at most (d). The HIG says they suit activities that "don't exceed eight hours" (d). A study session fits. | [ActivityKit][a-la]; [HIG][hig-la] |
| "unlike a widget, a Live Activity can't access the network"; static and dynamic data together are at most 4 KB (d). | [ActivityKit][a-la] |
| Started from the app in the foreground, or from the background through a `LiveActivityIntent`, for example a control in Control Center (d). | [ActivityKit][a-la]; [LiveActivityIntent][a-laintent] |
| iOS 26 can schedule one for a start date, with an alert (d). That fits "next session at 12:00". | [request(…startDate:)][a-sched] |
| Buttons and toggles through App Intents in the expanded and Lock Screen presentations (d). "On a locked device, buttons and toggles are inactive" until the person authenticates (d). | [Interactivity][a-interactive] |
| "the system ignores any animation modifiers"; text, images and symbols animate only on a content change (d). | [ActivityKit][a-la] |
| A countdown runs without updates through `Text(timerInterval:pauseTime:countsDown:)`, iOS 16 (d), and `ProgressView(timerInterval:)`, which does not "support custom styles" (d). | [Text][a-text-timer]; [ProgressView][a-progress-timer] |
| On iPhone it appears on a paired Apple Watch's Smart Stack; without a watch app, a tap there offers to open the app on the iPhone (d). It shows in the Mac menu bar too (d). | [HIG][hig-la] |
| Push updates need ActivityKit tokens sent to the server, the `liveactivity` push type and topic `<bundle>.push-type.liveactivity` (d). Push-to-start works from iOS 17.2 through `pushToStartTokenUpdates` (d); a start payload must carry an alert (d). | [ActivityKit push][a-la-push]; [pushToStartTokenUpdates][a-pts] |
| Push budget: priority 10 counts against an hourly budget; priority 5 does not; `NSSupportsLiveActivitiesFrequentUpdates` raises it, and people can turn that off (d). A `stale-date` marks outdated content when updates stop (d). | [ActivityKit push][a-la-push] |

**The hourglass in a Live Activity.** Three ways, from cheapest:

1. A static glass picture plus the system's live parts: `Text(timerInterval:…)` for the digits and
   `ProgressView(timerInterval:)` for a bar. The glass is drawn by `HourglassFace` at each update: start, pause,
   resume, block change.
2. The same, plus a low-priority push (priority 5) every few minutes that redraws the glass a step lower. Priority 5
   is outside the budget but delivered when the system chooses (d, [ActivityKit push][a-la-push]), so the steps are
   uneven.
3. A smooth falling-sand animation: not possible. Animation modifiers are ignored (d).

So the Live Activity can carry the glass as a symbol of the session. The time itself comes from the system's timer text.

### 4.3 Widgets, controls, App Intents, the watch

| Fact | Source |
|---|---|
| A frequently viewed widget gets "from 40 to 70 refreshes" a day, about every 15 to 60 minutes; entries at least about 5 minutes apart (d). | [Keeping a widget up to date][a-widget-budget] |
| Dates and timers update on screen without a reload: `Text(date, style: .timer)` and the timer progress view (d). | [Dynamic dates][a-dates] |
| Reloads from an app intent (a tap on a widget button) do not count against the budget, and always reload the timeline (d). | [Keeping a widget up to date][a-widget-budget]; [Interactivity][a-interactive] |
| WidgetKit push (`apns-push-type: widgets`) reloads timelines; it is budgeted and opportunistic (d). `WidgetPushHandler` is iOS 26 (d). | [WidgetKit push][a-widget-push]; [WidgetPushHandler][a-widget-pushhandler] |
| Interactive sizes: small to extra large on the Home Screen, and `accessoryCircular` and `accessoryRectangular` on iPhone and iPad (d). | [Interactivity][a-interactive] |
| Accessory widgets are also watch complications and Smart Stack widgets (d). `accessoryRectangular` is iOS 16 and watchOS 9 (d). | [Accessory widgets][a-accessory]; [accessoryRectangular][a-rect] |
| Controls are buttons or toggles in Control Center, on the Lock Screen and on the Action button, iOS 18; Xcode's template is a toggle that "starts and stops a timer" (d). | [Controls][a-controls]; [ControlWidget][a-controlwidget] |
| The HIG asks for an App Shortcut that starts the Live Activity, for example from the Action button (d). | [HIG][hig-la] |

### 4.4 What it costs to build and run

| Item | Free Apple account (Personal Team) | Apple Developer Program |
|---|---|---|
| Price | 0 | 99 USD a year (d, [enroll][a-enroll]) |
| Run on the owner's iPhone | Yes. Up to 3 devices and 10 App IDs, and profiles "expire 7 days from issuance"; rebuild and reinstall after that (d, [memberships][a-members]). | Yes (k: a development profile lasts about a year). |
| App Groups (a widget reading the app's data) | Yes (d, [capabilities][a-caps]) | Yes (d) |
| Push Notifications: ActivityKit push, widget push, remote notifications | **No** (d, [capabilities][a-caps]) | Yes (d) |
| Siri, Time Sensitive Notifications | No (d) | Yes (d) |
| TestFlight | (k) needs the program | Builds testable for 90 days (d, [TestFlight help][a-tf-help]); up to 100 internal testers (d, [TestFlight][a-tf]) |

**APNs on the Mac.** The server needs a `.p8` signing key, its 10-character Key ID and the Team ID, all from the paid
account (d, [token auth][a-apns-token]). The JWT is refreshed "no more than once every 20 minutes and no less than once
every 60 minutes" (d). The connection is HTTP/2 with TLS 1.2 or later to `api.push.apple.com:443`, or port 2197 (d,
[sending][a-apns-send]). It is outbound only: the Mac at home can send to a phone anywhere. Node has HTTP/2 built in
(k), so no package is needed.

**What works with no push at all.** The app can start a Live Activity when **Начать** is pressed on the phone, and
update or end it while it runs (d, [ActivityKit][a-la]). Widgets refresh on their budget and whenever the app reloads
them. Controls and App Intents run in the app's process. What fails without push: a session started or paused on the
Mac or the web does not reach the phone's Lock Screen until the phone's app runs again. A `staleDate` at the block's end
at least marks the drift (d).

#### Conclusion

**What.** An iPhone target over `FocusKit` with three parts: a Live Activity of the running session, a control that
starts and pauses it, and one Lock Screen widget for **Сейчас**. Widgets for **Сегодня** with a tick come after.

**Why.** It is the one surface a web app cannot reach. The system mirrors it to the watch and the Mac menu bar at no
extra cost, which covers most of the planned MAC-watch for glancing. Structured, Sunsama and Fantastical ship the same
surface (§6).

**How.** A first build can run on the free account, with local Live Activities and no push. It must be reinstalled
weekly. The step to parity, where the Live Activity follows presses made on the Mac and the web, needs the paid program,
a `.p8` key on the Mac and an APNs sender behind a port in `plan-service`. Reopen the 1 Dec non-goal "An iOS app" with
the owner before starting.

## 5. Reaching the server from the phone

### 5.1 What the repository already decided

- `docs/deployment.md` packages the planner as one container with one volume and one instance. It says: "The planner
  has no sign-in of its own yet: anyone who reaches it can edit the plan". It asks for a password proxy, an access
  gateway such as Cloudflare Access, or `PLAN_READONLY=1`. It also warns: "After the seed, the deployed planner and
  your local copy are separate … the MCP server keeps editing the local one."
- `docs/deployment-research.md` picks Fly.io (about $0) or Railway ($5) if the planner is hosted. Serverless hosts need
  the file store rewritten.
- The 1 Dec design orders the work: the shared stopwatch, the Mac app, then "**Running on the home network for
  testing** … What guards it (a shared secret, or the accounts of phase 2) is decided when this is reached", then the
  watch "after accounts exist". Accounts (phase 2 of the 27 Nov sign-in design) are not built: no auth package exists.

So reach from the phone is project 3 of that design, and its guard is still open.

### 5.2 The options

| Option | HTTPS (needed for SW and push) | Who can open it | Phone setup | Stream (SSE) | Push | Offline on the phone | Cost | Main risk |
|---|---|---|---|---|---|---|---|---|
| **Tailscale Serve** on the Mac | Yes: a Let's Encrypt certificate for the `*.ts.net` name (d, [HTTPS][ts-https]) | Devices in the owner's tailnet only (d, [Serve][ts-serve]) | The Tailscale app; VPN On Demand can connect it by Wi-Fi or cellular rules (d, [On Demand][ts-ondemand]) | Direct proxy (k: no buffering seen in the docs) | Works: the push travels through Apple or Google, not the tailnet | Needs P3; the app opens only while the VPN is on | Free: up to 6 users, unlimited devices (d, [pricing][ts-pricing]) | The Mac must be awake; machine names are published in Certificate Transparency logs (d, [HTTPS][ts-https]) |
| **Tailscale Funnel** | Yes (d) | Anyone on the internet, on 443, 8443 or 10000; beta; bandwidth limited (d, [Funnel][ts-funnel]) | None | (k) | Works | Needs P3 | Free (d) | Public with no sign-in in the app |
| **Cloudflare Tunnel + Access** | Yes, on the owner's domain | Whoever Access allows; the free plan is for up to 50 users (s, [plans][cf-plans]) | None; an Access sign-in in the browser | Proxy read timeout 125 s, idle 900 s (d, [limits][cf-limits]); the 25 s ping keeps it open | Works | Needs P3; an expired Access session blocks the start screen (k) | Free plan; a domain added to Cloudflare first (d, [remote tunnel][cf-remote]) | Access in front of the Mac app and a future iOS app needs service tokens (k) |
| Cloudflare Quick Tunnel | Yes | Anyone with the random URL | None | **Not supported** (d, [Quick Tunnels][cf-quick]) | — | — | Free | Testing only, URL changes each time (d) |
| Plain LAN `http://<mac>.local:3000` | No | Anyone on the Wi-Fi | None | Yes | **No:** not a secure context (d, [MDN][mdn-sw], [W3C][w3c-push]) | No service worker | Free | No push, no install with offline, home only |
| **Hosted** (Fly.io from `deployment.md`) | Yes | Anyone, unless a gateway or accounts guard it | None | Yes | Works even when the Mac sleeps | Needs P3 | About $0–5 a month (`deployment-research.md`) | Two homes for the plan; the MCP server edits the local copy (`deployment.md` §3) |

Two details for the Tailscale route, read in the docs and the code:

- Serve's example proxies `tailscale serve 3000` to `http://127.0.0.1:3000` (d, [Serve][ts-serve]). The dev server
  listens on `[::1]` only today. Point Serve at `http://localhost:3000`, or make the server listen on both (k).
- Vite's dev server answers only known hosts (d, [Vite][vite-server]). Serving the dev server would need
  `server.allowedHosts: ['.ts.net']`; a built server (`pnpm --filter @lc/web start`) does not have this check (k).
  Ruled after review: the phone reaches the built server only, since the dev server hands out raw workspace files
  through `/@fs/` (`docs/specs/phone.md`, PH-built-only).

**The Mac's uptime.** A server on the Mac can push only while the Mac is awake and online. macOS has "Prevent automatic
sleeping on power adapter when the display is off" and "Wake for network access" (s, [Apple][a-sleep]). If those prove
unreliable, hosting is the fix, at the cost of a second home for the plan.

**Tailscale's identity headers.** Serve adds `Tailscale-User-Login` to each request and strips spoofed copies (d,
[Serve][ts-serve]). The server could read it as the actor until accounts exist. This is a seam the
`docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md` actor already has room for (`actorOf()`).

#### Conclusion

**What.** Tailscale Serve on the Mac, as the first and maybe the only reach.

**Why.**

- It gives HTTPS, so install, service workers and push all work.
- Only the owner's devices can open it, which answers the "no sign-in yet" warning of `deployment.md` without
  accounts.
- The plan keeps one home, and the MCP server and the phone edit the same files.
- Push still reaches the phone when the VPN is off, because it travels through APNs or FCM.
- It is free.

**How.** Run `tailscale serve` against `localhost:3000`. Allow `.ts.net` in Vite for the dev server. Set the phone's
On Demand rule to connect off the home Wi-Fi. Keep the Mac awake on power. Cloudflare Tunnel with Access is the
fallback if the owner wants a public address, for example for Google to subscribe to the `.ics` feeds. Hosting waits
until the Mac's uptime fails.

## 6. What the rivals ship on the phone

| Product | Phone surfaces outside the app | Tick from outside the app | Timer outside the app | Source |
|---|---|---|---|---|
| **Structured** | Live Activities, interactive widgets; syncs with iPhone, iPad, Apple Watch and Mac (d). | Interactive widgets (d) | The focus timer shows in the Dynamic Island and as a Lock Screen Live Activity; started with **Focus Now** on the running task; Apple devices only, Android and web "on our Roadmap" (d) | [App Store][structured-app]; [Focus Timer][structured-timer]; [Live Activities][structured-la] |
| **Sunsama** | "built as a companion to the desktop app", "not as a standalone replacement"; release notes add notifications and Live Activities (d) | Not described | Live Activities (d, notes only) | [App Store][sunsama-app] |
| **Motion** | A Home Screen widget (iOS 17+) with today's tasks and events; the app "does not offer the same robust standalone experience provided by the Desktop App" (d) | "Finish tasks directly from the widget" (d) | Not described | [Widget][motion-widget]; [Mobile][motion-mobile] |
| **Todoist** | Home Screen widgets: Tasks, Productivity, Add Task; Lock Screen: Tasks, Today's Progress, Next Task, Add Task, Task Goal, Productivity (d) | "On iOS 17, you can complete tasks directly from the medium and large Tasks widget" (d) | None found | [Help][todoist-widgets] |
| **Things** | Home Screen widgets including Up Next and List; Lock Screen: List, Progress, New To-Do (d) | "Interactive widgets are enabled by default" (d) | — | [Help][things-widgets] |
| **Forest** | Allow lists to block apps during focus (d) | — | No Live Activity is mentioned on its App Store page (d); a third-party changelog mentions Dynamic Island fixes (s) | [App Store][forest-app] |
| **Duolingo** | A widget that shows the streak and whether it is at risk, with Duo's mood changing through the day (d) | — | — | [Duolingo][duo-widget] |
| **Google Calendar** | Android widgets: a schedule and a month view (d). iPhone widgets for the next events and the Lock Screen (s). | — | — | [Android widgets][gcal-android-widgets]; [9to5Google][gcal-ios-widgets] |
| **Fantastical** | Live Activities for upcoming events, on the Lock Screen and in the Dynamic Island; "More Frequent Updates" uses background push (d); "Lots and lots of" widgets; an Apple Watch app with Up Next (d) | — | — | [Help][fantastical-la]; [App Store][fantastical-app] |

**What drives daily use.** The one measured result found is Duolingo's. It reports that widget users "had far better
retention", "even when controlling for the fact that learners who add the widget tend to be more committed". Half of
them have a streak of at least 6 months, and learners called the widget "just as effective as Duo's iconic push
notifications" (d, [Duolingo][duo-widget]). Duolingo gives no percentage. The other products show what they bet on:

1. A glance at what is next: Todoist's Next Task, Things' Up Next, Fantastical's Live Activities.
2. A tick without opening the app: Todoist, Things, Motion.
3. The running timer on the Lock Screen: Structured.

Apple's HIG says the same thing about widgets: "Prefer dynamic information that changes throughout the day" (d,
[HIG][hig-widgets]).

#### Conclusion

**What.** For a study planner, three phone features recur among the leaders. In order of evidence:

1. A glanceable **what is next** that changes through the day (widget or Live Activity).
2. The **running session on the Lock Screen**.
3. A **tick** from outside the app.

**Why.** Duolingo's retention finding backs the first. Structured, the most phone-first rival, ships all three. Sunsama
and Motion, which are desktop-first, say plainly that their phone apps are companions.

**How.** learning-curve can be a companion on the phone at first, like Sunsama and Motion (P1–P4). To match Structured
it needs the native Live Activity and a widget (P5–P6).

## 7. The phone's first screen

### 7.1 How the references lay it out

- **Google Calendar (Android).** "When you open the Calendar app, you'll get a list of your upcoming events"; the
  **Schedule** view "lists all your events or tasks by day" (d, [Google][gcal-android-views]).
- **Fantastical (iPhone).** "See your events and dated tasks together in the main list", with "The DayTicker and
  calendar" (d, [App Store][fantastical-app]). The DayTicker is a strip of days above the list; pulling it down shows a
  month (s, reviews found by search).
- **Structured.** "a single visual timeline" of the day (d, [site][structured-site]). Its focus timer starts from the
  running task with **Focus Now** (d, [Focus Timer][structured-timer]).
- **Apple's HIG.** A tab bar "floats above content at the bottom of the screen". Use it "to support navigation, not to
  provide actions", keep it visible, and aim for "five or fewer" tabs (d, [HIG][hig-tabs]).

All three open on now and next as a list or a timeline. None opens on a week grid.

### 7.2 What learning-curve's phone home should show first

At 390 × 844, in this order. Labels in bold exist today; «» marks proposed text.

1. **Сейчас.** The running session: its course colour, its title and «часть 2 из 8», the time counting from the server's
   clock, a small hourglass, and **Пауза** and **Готово, записать …**. When nothing runs, the next session shows with
   «через 25 мин» and **Начать**, which is **Начать в фокусе** without leaving the page.
2. **Сегодня.** Today's sessions in order. Each row has a tick (**Выполнено**) and **Пропустить**. Done rows fade
   instead of being struck through (X3). Swipe right ticks and swipe left skips, each with undo (X12). The list follows
   MAC-today-view and MAC-day-done: a timed session from another day first; when the day is done, missed sessions,
   else tomorrow.
3. One line for the countdown (F6), and one line for the week: «7,5 ч из 12 ч».
4. The calendar one tap away, never above the fold.

The data is already in one place: the `GET /api/focus` snapshot holds the stopwatch, the queue and the progress, and its
stream keeps them live.

#### Conclusion

**What.** A phone home that opens on **Сейчас** and **Сегодня**. It is the Mac app's Today view in a phone's shape.

**Why.**

- The references open on now and next.
- The owner's review found **Сейчас** 550 px down the page.
- The snapshot, the stream and the rules for the day already exist, on the server and in `FocusKit`.

**How.** It is a decision for the owner whether this is a responsive order of the Plan page below `md`, or its own
route. Its own route can be the manifest's `start_url`. Either way, the app bar keeps its place and content on every
page (the one-bar rule). Moving it to the bottom on a phone, as the HIG's tab bar does, is a question for the owner.

## 8. Concepts for learning-curve

The owner's goal: a real rival to phone-first products. Each concept names its surface, its backing, what it replaces,
its risk, its size, what it gives against the rivals, and the decision only the owner can make.

### P1. Reach over the tailnet

`tailscale serve` on the Mac gives `https://<mac>.<tailnet>.ts.net`, open only to the owner's devices. The phone's
Tailscale app connects on demand off the home Wi-Fi. Nothing in the app changes; the phone reaches the built server,
never the dev server.

| | |
|---|---|
| **Surface** | None visible; an address for Safari, the Home Screen and a future iOS app |
| **Backing** | Serve, HTTPS and On Demand ([§5][s5]); HTTPS is required by service workers and the Push API ([§3][s3]); `deployment.md` §3 asks for a guard |
| **Replaces** | `localhost` only; the 1 Dec design's "home network" project |
| **Risk** | The Mac asleep means the phone sees nothing new (P3 shows the last copy). Only one VPN can be On Demand at a time (d). Machine names become public in CT logs (d). |
| **Size** | S |
| **Competitive edge** | None alone; every other concept needs it |
| **Decision** | Tailscale (private), Cloudflare with Access (public, own domain), or hosting? Keep the Mac awake on power? |

### P2. A phone home on Now and Today

As §7.2: **Сейчас** with the running or next session, **Сегодня** with ticks, a one-line countdown and week, the
calendar one tap away.

| | |
|---|---|
| **Surface** | Plan below `md`, or a route of its own that the manifest opens |
| **Backing** | Google Calendar's upcoming list, Fantastical's main list, Structured's timeline and **Focus Now** ([§7][s7]); MAC-today-view and MAC-day-done |
| **Replaces** | The phone order heading → countdown → notices → toolbar → **Сейчас**; the 320 px countdown card (F6) |
| **Risk** | Two layouts of one page drift; the one-bar rule; it leans on X3 (fade) and X12 (swipes) |
| **Size** | S as a reorder; M as its own route with swipes |
| **Competitive edge** | Parity with the first screens of Fantastical and Structured, plus what they lack: the part of the course and the week's budget |
| **Decision** | Its own route, or the Plan page reordered? A bottom bar on the phone? |

### P3. Install and read offline

A manifest (`id`, `name`, `start_url`, `display: standalone`, icons) and a service worker. The worker caches the shell,
the last `GET /api/plan` and the last focus snapshot, and shows them with «обновлено в 9:05» when the server cannot be
reached. One press waits while offline and is sent when the stream speaks, as MAC-kept-press does; a finish is never
kept. Wake Lock keeps the Focus page lit on iOS 18.4 and later.

| | |
|---|---|
| **Surface** | The Home Screen icon; every page when offline |
| **Backing** | Safari 26 opens Home Screen sites as web apps; storage quota and `persist()` heuristics; no Background Sync on iOS ([§3][s3]) |
| **Replaces** | Nothing; adds |
| **Risk** | Stale data read as current, so the age must show. A service worker update must not fight `reloadOnStaleBuild`. The kept press must follow MAC-kept-press, not invent its own rules. |
| **Size** | S for the manifest; M for the worker and the kept press |
| **Competitive edge** | Table stakes: Sunsama's mobile app keeps a local cache (s) |
| **Decision** | Read-only offline, or keep one press? |

### P4. Server push: reminders, the end of a block, the morning, a badge

The server holds the push subscriptions and sends at the right moments:

- a reminder `lead` minutes before a session, which replaces the tab timer;
- the end of a work or rest block, which the server knows from the snapshot's block;
- optionally a morning line «Сегодня: 3 занятия, 2 ч» (X10).

The badge counts what is left today. On iOS 18.4+ the payload is declarative, so no service worker is needed to show
it. Chrome gets the same JSON through its service worker. A tap opens `navigate`, the phone home with that session
first. A new port (`PushSender`) in `plan-service` has a VAPID adapter in `plan-data`; the subscriptions live in an
untracked file, as `focus.json` does.

| | |
|---|---|
| **Surface** | System notifications on the phone, the Mac and Android; the app icon's badge |
| **Backing** | Web Push on iOS 16.4, Declarative Web Push on 18.4, Badging, the W3C draft ([§3][s3]); `docs/focus-hourglass-research.md` §4.2 |
| **Replaces** | `useReminders` (a tab timer, **В этом браузере**); the Focus page's end chime while the phone is locked |
| **Risk** | No action buttons on iOS, so a tick takes two taps. A Mac that is off sends nothing. Permission must be asked from a press. Duplicate alerts with the Google calendar's own reminders. |
| **Size** | M |
| **Competitive edge** | Parity with Sunsama's and Todoist's reminders; nobody else times the end of a study block from a server-held stopwatch |
| **Decision** | Which moments notify (before a session, block end, morning, evening close)? What the badge counts? |

### P5. The iPhone app: the running session as a Live Activity, and a control

An iPhone target in `apps/apple` over `FocusKit`, with these parts:

- **Начать** on the phone, or the control in Control Center or on the Action button, starts the session and its Live
  Activity.
- The Live Activity shows the course colour, the title and «часть 2 из 8». It has the system timer text, a progress
  bar, and a glass drawn by `HourglassFace` at each update.
- **Пауза** and **Готово** are buttons in the Live Activity, through `LiveActivityIntent`.
- The watch's Smart Stack and the Mac menu bar show it for free.
- With the paid program, the Mac server sends ActivityKit pushes. A start on the Mac or the web then opens the Live
  Activity on the phone (push-to-start), and a pause anywhere updates it.

| | |
|---|---|
| **Surface** | Lock Screen, Dynamic Island, StandBy, Control Center, Action button; Apple Watch Smart Stack and Mac menu bar by mirroring |
| **Backing** | ActivityKit, push-to-start, scheduled starts, LiveActivityIntent, Controls, the HIG ([§4][s4]); Structured's focus timer ([§6][s6]) |
| **Replaces** | Most of MAC-watch for glancing; tab reminders for the block's end |
| **Risk** | Without push, presses made elsewhere do not reach the Lock Screen. No smooth sand. A free build expires every 7 days. A second Swift app to keep under MAC rules. Live Activities can be turned off per app. |
| **Size** | M local-only, on the free account; L with push and push-to-start |
| **Competitive edge** | Parity with Structured. An edge over web-first rivals and over Sunsama's and Motion's companion apps, because one stopwatch drives the web, the Mac, the phone and the watch. |
| **Decision** | Build an iOS app at all (it reopens the 1 Dec non-goal)? Pay 99 USD a year for push and TestFlight? Which iPhone, Dynamic Island or not? Which glass: a stepped picture or the plain bar? |

### P6. Widgets and a tick from the Home and Lock Screens

These come after P5, in the same widget extension:

- A Lock Screen `accessoryRectangular` widget for **Сейчас**: the next session and a live countdown. It doubles as a
  watch complication.
- A medium Home Screen widget for **Сегодня**, whose rows tick through an App Intent.
- App Shortcuts: «Начать следующее занятие», «Отметить выполненным».

| | |
|---|---|
| **Surface** | Home Screen, Lock Screen, watch complications, Shortcuts and Siri |
| **Backing** | WidgetKit budget, dynamic dates, interactivity, widget push, accessory families ([§4.3][s43]); Duolingo, Todoist, Things, Motion ([§6][s6]) |
| **Replaces** | The ✓-in-the-title tick through Google Calendar |
| **Risk** | Buttons do nothing on a locked phone (d). A tick needs the server: an unreachable Mac must fail visibly. Refresh is budgeted, so the timer must be a system timer text. |
| **Size** | M |
| **Competitive edge** | Parity with Todoist, Things and Motion; the evidence for daily use is Duolingo's |
| **Decision** | Which widget first: **Сейчас**, **Сегодня**, or the week's hours and the streak (X1)? |

### P7. A hosted planner (only if the Mac's uptime fails)

The container of `deployment.md` on Fly.io or Railway, with the plan moved there and the MCP server pointed at it.

| | |
|---|---|
| **Surface** | Same as P1, always on |
| **Backing** | `deployment-research.md` §1; `deployment.md` §3 and §5 |
| **Replaces** | P1, if the Mac proves unreliable |
| **Risk** | Two homes for the plan unless the MCP server moves too. It needs a guard (Access, Easy Auth, or the accounts of phase 2). Calendar OAuth must be registered again. |
| **Size** | M with a gateway; L with accounts |
| **Competitive edge** | Reliability of push and of the phone's view |
| **Decision** | Is the Mac on and awake enough? |

### Ranked table

The ranking puts the smallest step that unblocks the others first. Then it orders by how directly a step gives the
owner the plan, the session and a tick on the phone. Then it puts what makes the phone competitive.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | P1 Reach over the tailnet | none | S | — | Tailscale, Cloudflare or hosting; Mac awake |
| 2 | P2 Phone home on Now and Today | Plan or its own route | S → M | P1 to use it on the phone; X3, X12 for polish | Route; bottom bar |
| 3 | P3 Install and read offline | Home Screen, every page | S → M | P1 | Offline press or read-only |
| 4 | P4 Server push | notifications, badge | M | P1; P3 only for Chrome | Which moments; the badge |
| 5 | P5 iPhone app: Live Activity and control | Lock Screen, Dynamic Island, watch, Mac menu bar | M → L | P1; the paid program for push | Build it; pay; the glass |
| 6 | P6 Widgets and the tick | Home and Lock Screens, Shortcuts | M | P5 | Which widget first |
| 7 | P7 Hosted planner | — | M–L | the Mac's uptime | Only if needed |

**The order asked for, phone layout → PWA → push → native, holds with one change:** reach goes first, alongside the
layout. The layout can be built and checked at 390 px on the Mac, but the owner can use it on the phone only once P1 is
done. P1 + P2 is the smallest step that gives the owner the plan, the running session and a tick on the phone. P5 is the
step that makes the phone competitive. It is worth starting only after P4 has shown that the phone is a real surface
for the owner, because it brings a second app and a yearly fee.

## 9. Method and limits

### Method

- **The repository.** I read `docs/experience-review.md` (X11 and its context), `docs/deployment.md`,
  `docs/deployment-research.md`, `docs/focus-hourglass-research.md` (§1, §4, §9),
  `docs/specs/desktop-app.md`, `apps/apple/README.md`, the 1 Dec shared stopwatch design (Why, Goals, Non-goals,
  Constraints, Approaches, order of work, later projects), the headings of the 27 Nov sign-in design,
  `docs/calendar-sync-research.md` (§1 and the phone gestures) and `docs/growing-plan-research.md` for the style.
- **The code.** `use-reminders.ts`, `apps/web/src/routes/__root.tsx`, `packages/ui/src/app-bar.tsx`,
  `packages/ui/src/fullscreen.ts`, `PlannerPage.tsx` (the order on one column), `apps/web/src/routes/api/focus_.events.ts`,
  `apps/web/src/server/calendars.ts`, `packages/plan-domain/src/sync/google-sync.ts`, `FocusKit/Package.swift`,
  `FocusKit/Sources/FocusKit/Faces/HourglassFace.swift` and the Russian labels in `packages/i18n/messages/ru.json`.
- **The running app.** `lsof -iTCP:3000` to see the listening address and process. One `GET /api/plan`, for its size,
  and one `GET /api/focus`, for the snapshot's shape. The brief named only `/api/plan`; the second GET is reported here
  for that reason. No other request was sent.
- **Apple documentation** was read through its JSON form, for example
  `https://developer.apple.com/tutorials/data/documentation/activitykit/displaying-live-data-with-live-activities.json`
  and `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/live-activities.json`, and turned
  into text by a small script in the scratchpad. The capability table was parsed from the HTML of
  `developer.apple.com/help/account/reference/supported-capabilities-ios`.
- **Browser support** was read from BCD's JSON at `2818339` (2026-12-04): `api/Notification.json`,
  `api/ServiceWorkerRegistration.json`, `api/PushManager.json`, `api/Window.json`, `api/Navigator.json`,
  `api/WakeLock.json`, `api/PeriodicSyncManager.json`, `api/SyncManager.json`, `api/BackgroundFetchManager.json` and
  `manifests/webapp/{display,icons,id,shortcuts,start_url,share_target,protocol_handlers}.json`.
- **Other pages** were read with WebFetch on 2026-12-05. The WebKit blog's index pages 1 to 5 were read to find every
  Safari feature post since 26.0.

### Exact queries (WebSearch)

- `support.apple.com Mac "Prevent automatic sleeping on power adapter when the display is off" "Wake for network access"`
- `Structured day planner Live Activities Dynamic Island widgets help`
- `Duolingo blog widget daily active users engagement increase streak widget`
- `Sunsama help center mobile app iOS what can you do on mobile`
- `Motion app help mobile app iOS features widgets`
- `Todoist help widgets iPhone interactive complete task Live Activities`
- `culturedcode Things support widgets iPhone lock screen interactive complete to-do`
- `Forest app focus Live Activity Dynamic Island timer help forestapp`
- `support.google.com calendar add Google Calendar widget iPhone lock screen home screen "Up next"`
- `flexibits.com fantastical help iPhone DayTicker list view widgets Live Activities`
- `support.google.com calendar change your calendar view iPhone Schedule Day 3 day Week Month`
- `flexibits fantastical iPhone help "DayTicker" list days events`
- `"Structured" help center "Live Activity" OR "Live Activities" structured.app article focus timer lock screen`
- `Chrome Android web app notification actions buttons push "actions" showNotification maxActions Android`
- `Cloudflare Zero Trust free plan up to 50 users Access Tunnel developers.cloudflare.com`
- `webkit.org blog "WebKit features in Safari 27" web apps push notifications` (not run: the session's search budget was
  spent; the WebKit blog index was read directly instead)

### What could not be accessed, or came only from a secondary source

- **Apple's HTML documentation** returned only titles to WebFetch; the JSON endpoints were used instead.
- **TestFlight.** Neither TestFlight page read states that the paid program is required; that row is (k).
- **Apple Developer Program by country.** The enrollment page says only that prices "may vary by region". Whether the
  owner can enrol and pay from their region was not checked.
- **Material Design 3 navigation bar guidance** rendered as a title only. Apple's HIG tab bar page was used instead.
- **Cloudflare's Zero Trust plan page** showed no figures; the 50-user free tier is from a search excerpt of
  `cloudflare.com/plans/sase-zero-trust.md`. Cloudflare's docs pages read did not say whether Tunnel is free.
- **Google Calendar's iPhone widgets.** Google's help pages read cover Android only; the iPhone widgets are from
  9to5Google (s).
- **Fantastical's DayTicker** is described on its App Store page in one line (d); how it behaves comes from search
  excerpts of old reviews (s). Fantastical's widget count is from a search excerpt (s).
- **Forest.** No first-party page mentions a Live Activity; an Apptopia changelog excerpt mentions Dynamic Island fixes
  (s).
- **Sunsama's help centre** has no mobile feature page; its App Store listing and release notes were used. The offline
  cache comes from a developer reply quoted in a search excerpt (s).
- **Chrome's notification actions limit** ("two actions") is from a 2016 Chrome blog post seen through search (s).
- **Mac sleep settings** are from search excerpts of Apple's Mac User Guide (s).
- **Safari 27.0** is long. Both halves were read for the listed topics, and nothing on web apps or push was found.

### Limits

- **No device was tested.** No home-screen install, push subscription, Live Activity or Tailscale route was tried. All
  of §3–§5 is as documented on the dates read.
- **iOS 27 behaviour** is assumed to equal what the Safari 18.4 and 26.0 posts describe. The feature posts for 26.1,
  26.2, 26.3, 26.4, 26.5, 26.6, the WWDC26 beta, 27.0, 27.1 and 27.2 were read for web apps, push, notifications,
  badging, service workers, sync, wake lock and the manifest, and change none of it beyond fixes. A change made
  without a blog post would be missed.
- **The hourglass in a Live Activity** was not prototyped. That custom styles and animation modifiers are unavailable
  is documented; how a stepped glass looks at priority-5 push intervals is not measured.
- **Duolingo's widget result** is observational, with no number. It is the only retention evidence found for a widget.
- **The rival tables** list what each vendor documents. Absent means not found, not absent from the product.
- **Sizes** are judgements from the code read, not estimates from a plan.
- **A `git log -1`** was run once to stamp the commit in the header, against the brief's "never run git". It changed
  nothing.

[s3]: #3-what-a-web-app-can-do-on-ios-and-android-at-the-end-of-2026
[s4]: #4-a-native-ios-target-in-appsapple
[s43]: #43-widgets-controls-app-intents-the-watch
[s5]: #5-reaching-the-server-from-the-phone
[s6]: #6-what-the-rivals-ship-on-the-phone
[s7]: #7-the-phones-first-screen
[wk-push164]: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
[wk-badge]: https://webkit.org/blog/14112/badging-for-home-screen-web-apps/
[wk-storage]: https://webkit.org/blog/14403/updates-to-storage-policy/
[wk-declarative]: https://webkit.org/blog/16535/meet-declarative-web-push/
[wk-184]: https://webkit.org/blog/16574/webkit-features-in-safari-18-4/
[wk-26]: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
[wk-262]: https://webkit.org/blog/17640/webkit-features-for-safari-26-2/
[wk-27]: https://webkit.org/blog/18325/webkit-features-for-safari-27-0/
[wk-271]: https://webkit.org/blog/18486/webkit-features-for-safari-27-1/
[wk-272]: https://webkit.org/blog/18515/webkit-features-for-safari-27-2/
[w3c-push]: https://www.w3.org/TR/push-api/
[mdn-sw]: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
[bcd]: https://github.com/mdn/browser-compat-data/tree/2818339
[webdev-install]: https://web.dev/articles/install-criteria
[chrome-pbs]: https://developer.chrome.com/docs/capabilities/periodic-background-sync
[chrome-actions]: https://developer.chrome.com/blog/notification-actions
[android-live]: https://developer.android.com/develop/ui/views/notifications/live-update
[a-la]: https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities
[a-la-push]: https://developer.apple.com/documentation/activitykit/starting-and-updating-live-activities-with-activitykit-push-notifications
[a-pts]: https://developer.apple.com/documentation/activitykit/activity/pushtostarttokenupdates
[a-sched]: https://developer.apple.com/documentation/activitykit/activity/request(attributes:content:pushtype:style:alertconfiguration:startdate:)
[a-laintent]: https://developer.apple.com/documentation/appintents/liveactivityintent
[a-text-timer]: https://developer.apple.com/documentation/swiftui/text/init(timerinterval:pausetime:countsdown:showshours:)
[a-progress-timer]: https://developer.apple.com/documentation/swiftui/progressview/init(timerinterval:countsdown:label:currentvaluelabel:)
[a-widget-budget]: https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date
[a-widget-push]: https://developer.apple.com/documentation/widgetkit/updating-widgets-with-widgetkit-push-notifications
[a-widget-pushhandler]: https://developer.apple.com/documentation/widgetkit/widgetpushhandler
[a-interactive]: https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities
[a-dates]: https://developer.apple.com/documentation/widgetkit/displaying-dynamic-dates
[a-controls]: https://developer.apple.com/documentation/widgetkit/creating-controls-to-perform-actions-across-the-system
[a-controlwidget]: https://developer.apple.com/documentation/swiftui/controlwidget
[a-accessory]: https://developer.apple.com/documentation/widgetkit/creating-accessory-widgets-and-watch-complications
[a-rect]: https://developer.apple.com/documentation/widgetkit/widgetfamily/accessoryrectangular
[a-focusfilter]: https://developer.apple.com/documentation/appintents/setfocusfilterintent
[a-shortcuts]: https://developer.apple.com/documentation/appintents/appshortcutsprovider
[a-apns-token]: https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns
[a-apns-send]: https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
[hig-la]: https://developer.apple.com/design/human-interface-guidelines/live-activities
[hig-widgets]: https://developer.apple.com/design/human-interface-guidelines/widgets
[hig-tabs]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
[a-members]: https://developer.apple.com/support/compare-memberships/
[a-caps]: https://developer.apple.com/help/account/reference/supported-capabilities-ios
[a-enroll]: https://developer.apple.com/programs/enroll/
[a-tf]: https://developer.apple.com/testflight/
[a-tf-help]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview
[a-sleep]: https://support.apple.com/guide/mac-help/mchle41a6ccd/mac
[ts-serve]: https://tailscale.com/kb/1312/serve
[ts-funnel]: https://tailscale.com/kb/1223/funnel
[ts-https]: https://tailscale.com/kb/1153/enabling-https
[ts-pricing]: https://tailscale.com/pricing
[ts-ondemand]: https://tailscale.com/kb/1291/ios-vpn-on-demand
[cf-remote]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/
[cf-quick]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
[cf-limits]: https://developers.cloudflare.com/fundamentals/reference/connection-limits/
[cf-plans]: https://www.cloudflare.com/plans/sase-zero-trust.md
[vite-server]: https://vite.dev/config/server-options
[structured-app]: https://apps.apple.com/app/structured-daily-planner/id1499198946
[structured-timer]: https://help.structured.app/en/articles/331010
[structured-la]: https://help.structured.app/en/articles/330626
[structured-site]: https://structured.app/
[sunsama-app]: https://apps.apple.com/app/sunsama/id1475755747
[motion-widget]: https://www.usemotion.com/blog/ios-widget
[motion-mobile]: https://www.usemotion.com/help/getting-started/mobile-app/reference-mobile-app
[todoist-widgets]: https://www.todoist.com/help/articles/use-a-todoist-widget-on-an-apple-device-ptRdme
[things-widgets]: https://culturedcode.com/things/support/articles/2803567/
[forest-app]: https://apps.apple.com/app/forest-focus-for-productivity/id866450515
[duo-widget]: https://blog.duolingo.com/widget-feature/
[gcal-android-widgets]: https://support.google.com/calendar/answer/10249848?hl=en
[gcal-android-views]: https://support.google.com/calendar/answer/6110849
[gcal-ios-widgets]: https://9to5google.com/2024/02/26/google-calendar-iphone-lockscreen-widgets/
[fantastical-la]: https://flexibits.com/fantastical-ios/help/live-activities
[fantastical-app]: https://apps.apple.com/app/fantastical-calendar-tasks/id718043190
