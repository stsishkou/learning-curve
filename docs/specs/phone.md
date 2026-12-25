# Phone rules

Reviewed: 2026-12-24 at dad2209. Prefix: PH. Why and how: `docs/phone.md` and `docs/phone-reach-research.md`. Course colours: `look.md` (LOOK). Intent
and open items: `docs/superpowers/specs/2026-12-14-v2-phone-design.md`.

The phone is another browser on the one server: these rules cover how it reaches the server and what the Plan page
shows first at a phone's width. What a session's card, Focus and the calendar do on a phone is theirs, and the
stopwatch's rules are in the tests of `packages/plan-domain/src/focus/`.

## Terms

- **phone width**: a viewport narrower than the `md` breakpoint, 701 px.
- **home**: `NowNext` in its `home` layout, at the top of the Plan page.
- **side panel**: `NowNext` in its `panel` layout, in the Plan page's side column.
- **open session**: a session that is neither done nor skipped.
- **tick**: the control on a row of **Сегодня** that marks its session done.
- **device**: a browser that pressed **Notify this device** and is kept with its push address, language and lead.
- **due**: a reminder is due from its time (`reminderAt`: the start less the event's own lead, else the device's) until
  the occurrence starts; a done session, a day without hours and an event with its reminder off have none.

## Reach

- **PH-reach-serve** (holds) `pnpm run phone:check` passes only while Tailscale runs with HTTPS certificates and Serve
  sends the Mac's `ts.net` name to the port the planner listens on, at an address it listens on.
  Pin: `scripts/phone-check.test.ts` "passes with Serve on 443 to the planner on loopback and Funnel off (PH-reach-serve, PH-loopback)"
  Pin: `scripts/phone-check.test.ts` "fails when Serve sends to 127.0.0.1 and the planner listens on [::1] only, as `vite dev` does"
  Pin: `scripts/phone-check.test.ts` "fails when Serve sends nothing to the port, or nothing listens on it"
  Pin: `scripts/phone-check.test.ts` "fails while the tailnet has no HTTPS certificates"
- **PH-no-funnel** (holds) `pnpm run phone:check` fails while Funnel is on for the Mac.
  Pin: `scripts/phone-check.test.ts` "fails while Funnel is on, in the background or in a foreground session (PH-no-funnel)"
  Why: Funnel puts the planner, which has no sign-in, on the internet.
- **PH-loopback** (holds) `pnpm run phone:check` warns while the server listens on an address other than loopback.
  Pin: `scripts/phone-check.test.ts` "warns, without failing, while the planner listens beyond loopback (PH-loopback)"
  Why: the built server listens on every interface unless `HOST` names one, which opens it to the Wi-Fi.
- **PH-built-only** (holds) `pnpm run phone:check` fails while the port it checks is the Vite dev server,
  or gives no answer that tells.
  Pin: `scripts/phone-check.test.ts` "fails while the planner on the port is the Vite dev server, behind Serve or not (PH-built-only)"
  Why: the dev server hands out raw workspace files through `/@fs/`, the calendar apps' refresh tokens among them.
- **PH-dev-closed** (holds) The dev server answers no host but `localhost` and IP addresses, and its `/@fs/` refuses
  the plan data beside `plan.json` and `.claude`.
  Pin: `scripts/phone-check.test.ts` "admits no tailnet host and keeps the plan data and .claude out of /@fs/ (PH-dev-closed)"
  Why: `plan.json` stays readable because the server imports it as the bundled plan.

## The home

- **PH-home-first** (holds) At phone width the Plan page shows the home above the plan's heading, the countdown,
  the notices and the toolbar, and does not show the side panel; from `md` up it shows the side panel and not the
  home.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PhoneOpensOnNowAndToday: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const DesktopKeepsTheSidePanel: Story"
- **PH-one-widget** (holds) The home and the side panel are one component, `NowNext`, in two layouts.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PhoneOpensOnNowAndToday: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const DesktopKeepsTheSidePanel: Story"
- **PH-width-only** (holds) Which layout shows depends on the viewport's width alone, never on which client the page
  runs in.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` "mb-4 md:hidden print:hidden"
  Why: the web app does not learn whether it runs in a phone's browser, the desktop window or a laptop's tab.
- **PH-now-actions** (holds) **Сейчас** offers **Начать в фокусе**, which opens Focus with the stopwatch started,
  and, for an open session of today, **Выполнено**.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeSessionNow: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeNothingToday: Story"
- **PH-tick** (holds) Every open session in **Сегодня** has a tick of its own, which asks how long the session
  took, as **Выполнено** does.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeNextLaterToday: Story"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const PanelTick: Story"
- **PH-tick-mark** (holds) A tick's ring is a mark: it is drawn in its course's derived colour, so it keeps 3:1
  against the card in both themes whatever colour the course has (LOOK-mark-contrast).
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const TickKeepsItsContrast: Story"
  Why: drawn in the stored colour, the owner's dark red course gave a ring of 1.4:1 on the dark card.
- **PH-touch** (holds) Every control of the home is at least 44 × 44 px, help marks and the unfinished sessions'
  actions included, and none is reached only by hover.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "async function touchTargets(canvasElement: HTMLElement, width: number)"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeWithHelpOn: Story"
  Pin: `modules/planner/src/features/backlog/ui/UnfinishedRow.stories.tsx` "export const ListOnAPhone: Story"
- **PH-notice-touch** (holds) Under 768 px every control of the attention row takes a finger: its line is 44 px tall,
  and each bar's links and ✕ keep their look while their hit area grows to 44 × 44 px around them (`hit-44`); the
  backlog chips are 44 px tall.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheAttentionRowTakesAFinger"
  Pin: `packages/ui/src/theme.css` "@utility hit-44 {"
- **PH-targets** (holds) On every page a pointer target is at least 24 × 24 px, and at least 44 × 44 px under a coarse
  pointer or a phone's width for the app bar's sections and gear, the buttons and links of a row and the Focus
  buttons; a small control keeps its look and its hit area grows (`hit`), and the time pickers' parts of Settings are
  24 px, so its pages need no sideways scroll at 390 px. A check box or a radio inside a label keeps its drawn size:
  the label is the target.
  Pin: `packages/ui/src/theme.css` "@utility hit {"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheAttentionRowTakesAFinger"
  Why: Settings had 85 of 160 controls under 24 px (`docs/product-gaps-research.md` §2, 10 and 11).
- **PH-hit-unclipped** (holds) A control with `hit` neither truncates nor hides overflow on its own box, and neither does the track it sits in: its text is cut in an inner span, so the hit area is not clipped back to the box.
  Pin: `packages/ui/src/segmented.stories.tsx` "export const ATruncatingTrackKeepsEveryHitArea"
  Why: the date label and the side panel tabs were 28 to 31 px high on a phone, not 44 (layout audit, 24 Dec).
- **PH-menu-scroll** (holds) A menu taller than the room above or below its button scrolls inside itself and stays inside the window.
  Pin: `packages/ui/src/menu.stories.tsx` "export const ATallMenuScrollsInsideItself"
  Why: the phone's more menu was 748 px tall in an 844 px window and its last entries could not be reached.
- **PH-month-dots** (holds) At phone width a month's day shows one dot per event in its course's colour, six at most and then the count, in place of titled chips, and the month has no sideways scroll.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const APhoneMonthIsDotsAndFits"
  Why: the month asked for 640 px, so a 390 px phone scrolled it sideways (layout audit, 24 Dec).
- **PH-tablet-fits** (holds) From `md` up the week grid and the tables of Progress share the width they have and the app bar keeps its sections whole; their phone minimum, and the scrolling bar, hold only below `md`.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx` "max-md:min-w-(--lc-grid-min)"
  Pin: `packages/ui/src/app-bar.tsx` "md:flex-none md:overflow-visible"
  Why: at 768 px the week scrolled 44 px sideways and, at larger text, the app bar's sections 55 px under the next chip.
- **PH-installable** (holds) The app is an installable web app: the root page links a manifest whose `display` is
  `standalone`, whose `start_url` is `/` so that the visit picks its language as any first visit does, and whose icons
  include a maskable one drawn from the Mac app's icon; it links an Apple touch icon and names a theme colour for each
  colour scheme. It registers no service worker at load, so nothing is cached and nothing works offline; the worker of
  PH-push-worker is registered only by the press that turns reminders on.
  Pin: `apps/web/public/manifest.webmanifest` "standalone"
  Pin: `apps/web/public/manifest.webmanifest` "maskable"
  Pin: `apps/web/src/routes/__root.tsx` "rel: 'manifest'"
  Why: the owner's phone ran the planner as a browser tab (`docs/product-gaps-research.md` §2, 5).
- **PH-bar-sections** (holds) Under 768 px the app bar holds the four sections and the settings alone, the same on
  every page; Expand and Full screen move into the settings, so no page pushes a section out of the row, and at
  375 px the four Russian names fit without scrolling; the row's end fades only while there is more to scroll.
  Pin: `apps/web/src/shell/ShellBar.tsx` "size-9 justify-center p-0! max-md:hidden"
  Pin: `apps/web/src/shell/ShellBar.tsx` "max-md:px-1.5 max-md:text-[0.78125rem]"
  Pin: `packages/ui/src/app-bar.stories.tsx` "export const PhoneSectionsThatFitDoNotFade"
  Why: on the Focus page Expand and Full screen pushed «План» out of the row (final review, 15 Dec).
- **PH-safe-area** (holds) The page keeps its content inside the safe area on all four sides.
  Pin: `packages/ui/src/theme.css` "padding-left: env(safe-area-inset-left, 0px);"
- **PH-day-empty** (holds) **Сегодня** with no timed event today says «На сегодня ничего не запланировано».
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeNothingToday: Story"
- **PH-day-done** (holds) **Сегодня** whose sessions are all done or skipped, none missed, says so in the close
  under its rows (REW-close-says), not in its heading.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeAllDone: Story"

## Reminders with the app closed

- **PH-push-keys** (holds) The server can send a push only when `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and a
  `VAPID_SUBJECT` that is a `mailto:` or `https:` address are all set; without them Settings shows nothing about it and
  no tick sends.
  Pin: `packages/plan-service/src/services/push.test.ts` "a due session sends one push to each device, once, and a device the push service lost is dropped"
  Pin: `packages/plan-data/src/webpush/index.ts` "export function webPushFrom"
  Why: a host that did not ask for it must not show a control that cannot work (`docs/product-gaps-research.md` §2 row 5, §4 B1; 2026-12-24).
- **PH-push-owner** (holds) Only a caller who may edit the plan sees the control or can keep or remove a device.
  Pin: `packages/plan-service/src/services/push.test.ts` "a due session sends one push to each device, once, and a device the push service lost is dropped"
  Pin: `apps/web/src/routes/settings.tsx` "owner ? pushReminders : undefined"
- **PH-push-press** (holds) **Notify this device** asks the browser's permission and registers the worker on that press
  and not before; pressed again as **Stop notifying this device** it removes the device and its subscription.
  While the browser waits for its push service the button is off and a line says so.
  Pin: `apps/web/src/shell/PushReminders.tsx` "setPhase('working')"
  Pin: `apps/web/src/shell/PushReminders.tsx` "await Notification.requestPermission()"
  Pin: `modules/planner/src/pages/settings/ui/SettingsPage.stories.tsx` "export const DeviceRemindersSitBesideTheLead: Story"
  Why: an iPhone delivers Web Push only to an app on the Home Screen, and only after a permission asked from a press.
- **PH-push-iphone** (holds) The control's text says that on an iPhone it works after **Add to Home Screen**, and in a
  browser without push it says so instead of offering the press.
  Pin: `packages/i18n/messages/en.json` "first add the planner to the Home Screen"
- **PH-push-due** (holds) The open tab and the server decide whether a reminder is due with the same function,
  `reminderAt`, and the server sends each device what is due at its own lead.
  Pin: `modules/planner/src/features/reminders/model/use-reminders.ts` "reminderAt(o, lead)"
  Pin: `packages/plan-service/src/services/push.test.ts` "a due session sends one push to each device, once, and a device the push service lost is dropped"
- **PH-push-once** (holds) A device gets a reminder once per session start, and the sent keys are kept with the device,
  so a restart sends nothing again.
  Pin: `packages/plan-service/src/services/push.test.ts` "a due session sends one push to each device, once, and a device the push service lost is dropped"
  Pin: `packages/plan-service/src/testing/contracts/push.ts` "a device is listed in order, changed in place and gone once removed"
- **PH-push-gone** (holds) A device whose push service answers 404 or 410 is removed; any other failure keeps it and is
  tried again on the next tick while the session is ahead.
  Pin: `packages/plan-service/src/testing/contracts/push.ts` "the push service’s answer is told apart as sent, gone or failed, and nothing throws"
  Pin: `packages/plan-service/src/services/push.test.ts` "a due session sends one push to each device, once, and a device the push service lost is dropped"
- **PH-push-tag** (holds) The worker shows a reminder under the tag `<uid>-<start>`, the tag of the tab's own
  notification, so a device with the tab open shows one notification, whichever comes second.
  Pin: `apps/web/public/sw.js` "tag: `${reminder.uid}-${reminder.s}`"
  Pin: `modules/planner/src/features/reminders/model/use-reminders.ts` "tag: `${next.o.uid}-${next.o.s}`"
  Why: a tab that defers to push would show nothing while the server is down; sharing the tag fails safe.
- **PH-push-worker** (holds) The one worker shows the title as the app shows it, the time and the course in the language
  kept with the device, opens or focuses the planner on `/<locale>/?event=<uid>` on a press, and caches nothing and
  handles no fetch event; the notification of a meeting on a session is `conflicts.md` (CF-push-worker).
  Pin: `apps/web/public/sw.js` "self.addEventListener('notificationclick'"
  Why: the dev server, the desktop window and the stale-build reload must behave as if there were no worker.
