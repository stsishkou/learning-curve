# Phone rules

Reviewed: 2026-12-15 at 10e142c. Prefix: PH. Why and how: `docs/phone.md` and `docs/phone-reach-research.md`. Course colours: `look.md` (LOOK). Intent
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
- **PH-built-only** (holds) `pnpm run phone:check` fails while the port it checks is the Vite dev server.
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
  24 px, so its pages need no sideways scroll at 390 px.
  Pin: `packages/ui/src/theme.css` "@utility hit {"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheAttentionRowTakesAFinger"
  Why: Settings had 85 of 160 controls under 24 px (`docs/product-gaps-research.md` §2, 10 and 11).
- **PH-installable** (holds) The app is an installable web app: the root page links a manifest whose `display` is
  `standalone`, whose `start_url` is `/` so that the visit picks its language as any first visit does, and whose icons
  include a maskable one drawn from the Mac app's icon; it links an Apple touch icon and names a theme colour for each
  colour scheme. It registers no service worker, so nothing is cached and nothing works offline.
  Pin: `apps/web/public/manifest.webmanifest` "standalone"
  Pin: `apps/web/public/manifest.webmanifest` "maskable"
  Pin: `apps/web/src/routes/__root.tsx` "rel: 'manifest'"
  Why: the owner's phone ran the planner as a browser tab (`docs/product-gaps-research.md` §2, 5).
- **PH-bar-sections** (holds) Under 768 px the app bar holds the four sections and the settings alone, the same on
  every page; Expand and Full screen move into the settings, so no page pushes a section out of the row, and at
  375 px the four Russian names fit without scrolling; the row's end fades only while there is more to scroll.
  Pin: `apps/web/src/shell/ShellBar.tsx` "size-9 justify-center p-0! max-md:hidden"
  Pin: `apps/web/src/shell/ShellBar.tsx` "max-md:px-2 max-md:text-[13px]"
  Pin: `packages/ui/src/app-bar.stories.tsx` "export const PhoneSectionsThatFitDoNotFade"
  Why: on the Focus page Expand and Full screen pushed «План» out of the row (final review, 15 Dec).
- **PH-safe-area** (holds) The page keeps its content inside the safe area on all four sides.
  Pin: `packages/ui/src/theme.css` "padding-left: env(safe-area-inset-left, 0px);"
- **PH-day-empty** (holds) **Сегодня** with no timed event today says «На сегодня ничего не запланировано».
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeNothingToday: Story"
- **PH-day-done** (holds) **Сегодня** whose sessions are all done or skipped, none missed, says so in the close
  under its rows (REW-close-says), not in its heading.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const HomeAllDone: Story"
