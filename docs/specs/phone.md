# Phone rules

Reviewed: 2026-12-14 at 347bcb5. Prefix: PH. Why and how: `docs/phone.md` and `docs/phone-reach-research.md`. Intent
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

- **PH-reach-serve** (planned) The phone reaches the planner at the Mac's `ts.net` name over HTTPS, through
  `tailscale serve` to the server on this Mac.
  Open: `docs/phone.md`
- **PH-no-funnel** (planned) `pnpm run phone:check` fails while Funnel is on for the Mac.
  Open: `scripts/phone-check.ts`
  Why: Funnel puts the planner, which has no sign-in, on the internet.
- **PH-loopback** (planned) `pnpm run phone:check` warns while the server listens on an address other than loopback.
  Open: `scripts/phone-check.ts`
  Why: the built server listens on every interface unless `HOST` names one, which opens it to the Wi-Fi.
- **PH-dev-host** (planned) The dev server answers a request for a `ts.net` host.
  Open: `apps/web/vite.config.ts`

## The home

- **PH-home-first** (planned) At phone width the Plan page shows the home above the plan's heading, the countdown,
  the notices and the toolbar, and does not show the side panel; from `md` up it shows the side panel and not the
  home.
  Open: `PlannerPage.stories.tsx`
- **PH-one-widget** (planned) The home and the side panel are one component, `NowNext`, in two layouts.
  Open: `PlannerPage.tsx`
- **PH-width-only** (planned) Which layout shows depends on the viewport's width alone, never on which client the page
  runs in.
  Open: `PlannerPage.tsx`
  Why: the web app does not learn whether it runs in a phone's browser, the desktop window or a laptop's tab.
- **PH-now-actions** (planned) **Сейчас** offers **Начать в фокусе**, which opens Focus with the stopwatch started,
  and, for an open session of today, **Выполнено**.
  Open: `NowNext.stories.tsx`
- **PH-tick** (planned) Every open session in **Сегодня** has a tick of its own, which asks how long the session
  took, as **Выполнено** does.
  Open: `NowNext.stories.tsx`
- **PH-touch** (planned) Every control of the home is at least 44 × 44 px, and none is reached only by hover.
  Open: `NowNext.stories.tsx`
- **PH-safe-area** (planned) The page keeps its content inside the safe area on all four sides.
  Open: `packages/ui/src/theme.css`
- **PH-day-empty** (planned) **Сегодня** with no timed event today says «На сегодня ничего не запланировано».
  Open: `NowNext.stories.tsx`
- **PH-day-done** (planned) **Сегодня** whose sessions are all done or skipped, none missed, says «всё сделано».
  Open: `NowNext.stories.tsx`
