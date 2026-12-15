# v2: the phone and honest dates (W9)

Status: directed by the owner on 2026-12-14 through the v2 index (`2026-12-14-v2-design.md`, D2 and D12). Size: Stage 1
items 7–9 of `docs/competitive-direction.md` §5, each S: ph P1, ph P2 and Q7. A doc and a read-only check for the
reach, one widget in two layouts on the Plan page, and one pace in `plan-domain` with the screens that show it.

## Intent

The rulings, 2026-12-14, "as recommended":

- **D2.** "The phone is a real surface; reached over Tailscale; the Mac stays awake on power." W4 built the last
  clause (MAC-awake-on-power); this workstream builds the first two.
- **D12.** "Keep 50/90; a queue order apart from the Calendars list; **по плану** dates below 6 logged sessions; worked
  hours after four full weeks." Stage 1 item 9 is Q7 of `docs/queue-forecast-research.md`: "Below `MIN_LOGGED`: dates
  at ×1 labelled **по плану**, no range … From 6: the range, **по всем курсам** while borrowed. The single date on
  Progress takes the same pooled pace as its range." The other three parts are recorded here and in the rules as
  rulings for Stages 2–3; Q7 needs none of them.

What that means. On the phone, in Safari, the owner opens one private address and lands on the session now or next,
with **Начать в фокусе** and **Выполнено** under the thumb, and today's list with a tick on every open session. On
Progress, a course shows one forecast: its date and its range come from the same logged sessions, and while there are
too few of those anywhere, the date says **по плану** instead of looking measured.

## Goals

1. **Reach (P1).** The planner opens on the phone at `https://<mac>.<tailnet>.ts.net`, through `tailscale serve` on
   the Mac: HTTPS, only the owner's devices, the server itself on loopback. A doc says how, a read-only check says
   whether it is so, and the dev server answers that host.
2. **The phone home (P2).** Below `md` (701 px) the Plan page opens on **Сейчас** and **Сегодня**, above the plan's
   heading, the countdown, the notices and the toolbar. It is the side panel's `NowNext` in a second layout, not a
   copy: one component, placed twice, one shown at a width.
3. **The smallest step to a tick.** **Сейчас** has **Начать в фокусе** (opens Focus with the stopwatch started) and,
   for a session of today, **Выполнено**. Every open session in **Сегодня** has a tick of its own. On the phone every
   control is at least 44 × 44 px, nothing needs hover, and the page keeps inside the safe area.
4. **One pace (Q7).** A course's date and its range take one pace from one pool of logged sessions: its own from 6,
   else every course's. The whole plan's date and range do the same.
5. **По плану.** While every course together has fewer than 6 logged sessions (in the last 183 days), every forecast
   date is the plan's at ×1, labelled **по плану**, with no range.
6. **Every place a forecast is shown says which pace it took** (below, "Where a forecast shows").
7. **The rest of D12 recorded**: 50 % and 90 % as a rule that holds; the queue order and worked hours as planned
   rules.

## Non-goals

- Install, a manifest, offline reading (P3), server push (P4), an iPhone app (P5, D3).
- The running stopwatch inside **Сейчас** (its time from the server's clock, Пауза and Готово there). **Начать в
  фокусе** opens Focus, which already shows the server's stopwatch. Bringing the stopwatch onto the Plan page needs the
  focus stream passed into it; left for P2's next step.
- Swipes on rows (rb K4) and a bottom tab bar: the one-bar rule stands (one sticky bar, the same on every page).
- The Mac app's day rule MAC-day-done ("the next day's sessions when the day is done"): **Сегодня** stays today;
  tomorrow's first session is **Дальше**.
- A week line («7,5 ч из 12 ч») in the phone home: Insights already has the week; added when the home grows.
- One simulation for all courses (Q1), hours really worked (Q8), the queue (C1, C11). Q7 is their first step.
- Any `tailscale` command run on this machine that changes its configuration. Tailscale is not installed here.

## Anti-goals

- **Nothing that opens the server to the internet.** No Funnel, no `0.0.0.0` by default, no port forward. The check
  fails on Funnel and warns when the server listens beyond loopback.
- **The web app never asks which client it is in.** The phone home follows the width alone; the desktop window, a
  phone's Safari and a laptop's Chrome get the same page.
- **A ×1 date that reads as measured.** A date the logged time does not back says **по плану**.
- **Two dates for one course that disagree because they took different paces.**
- **Secrets in the repo**: no tailnet name, no address, no key; the doc says `<mac>.<tailnet>.ts.net`.

## Constraints

- Layers: the pace rule lives in `@lc/plan-domain/insights` (`forecast.ts`); widgets read it. Modules take no server
  data beyond their props.
- `NowNext` is a widget of `@lc/planner`; the Plan page places it. No route, no new ability.
- Strings in ru, en and es. Rule changes go into `docs/specs/` first, status `planned`.
- W5 is restyling done, skipped and missed rows in `NowNext` on its own branch; this change keeps the row's marks as
  they are and adds the tick beside them, so the merge keeps both.

## Approaches

**Reach.** (1) **Tailscale Serve to loopback (picked)**: HTTPS from a Let's Encrypt certificate for the `ts.net`
name, open only to the owner's tailnet, nothing new to run, free; the server listens on `127.0.0.1` so Serve is the
only way in from another device. (2) Cloudflare Tunnel with Access: a public address behind a sign-in; needs a domain
and Access tokens for the Mac app. Kept as the fallback in the doc. (3) The LAN at `http://<mac>.local:3000`: no HTTPS,
so no install or push later, and open to anyone on the Wi-Fi. Declined. (4) Hosting: a second home for the plan.
Declined until the Mac's uptime fails (P7).

Two facts the doc rests on, read in the code: the built server (`pnpm start`, Nitro's node server through `srvx`)
listens on every interface unless `HOST` (or `NITRO_HOST`) names one; the dev server (`vite dev`) answers only
`localhost` and IP hosts unless `server.allowedHosts` names more, and hands out raw workspace files through `/@fs/` to
any host it answers. So the phone reaches the built server only (call 11).

**The phone home.** (A) **A responsive order of the Plan page (picked)**: S; the page renders `NowNext` a second time
at its top, shown below `md`, and hides the side panel's below `md`. Both are the same component with a `layout`
prop, so they cannot drift. (B) Its own route (`/today`) that a manifest could open: M, a second page to keep in step,
and nothing yet to open it (P3 is not built). (C) One instance moved by CSS `order` through `display: contents` on the
body and the aside: one DOM node, but the page's root would turn flex below `md`, changing every margin between the
heading, the runway, the notices and the toolbar. Declined.

**One pace.** (A) **One pool per course, shared by the date and the range (picked)**: `forecastPools(plan, now)` in
`forecast.ts` reads the logged sessions once (the same horizon and sitting rule as the range), and both
`paceForecast` and `finishRange` take each course's pool from it. (B) Show the range's 50 % date as the date: one
number, but the Monte Carlo would run in the stat tiles and in every focus snapshot. Declined: (A) removes the
disagreement Q7 names, and on the owner's data the date at the shared pace falls within the range (measured below).

## The design

### Reach (P1)

`docs/phone.md`, linked from `docs/deployment.md` and the architecture's table of clients:

1. Tailscale on the Mac and the iPhone, one tailnet; MagicDNS and HTTPS certificates on in the admin console.
2. The server on loopback: `pnpm run build`, then `HOST=127.0.0.1 pnpm start` (or `pnpm run dev`, which is
   loopback already and now answers `*.ts.net`).
3. `tailscale serve --bg http://localhost:3000`: the address is printed, `https://<mac>.<tailnet>.ts.net`.
4. On the iPhone: the Tailscale app with VPN On Demand off the home Wi-Fi; open the address in Safari.
5. The Mac stays awake on power: the menu-bar app's switch (MAC-awake-on-power), on by default.
6. `pnpm run phone:check` says whether each holds, read-only.
7. What does not work from the phone address: connecting Google or Outlook (their callbacks are registered for the
   Mac's address); do it on the Mac. Undo: `tailscale serve --https=443 off`.

`scripts/phone-check.ts` (Node, no dependency): finds the CLI (`tailscale` on the path, else the app's), reads
`tailscale status --json` and `tailscale serve status --json`, and `lsof` for the port's listeners. The verdicts are a
pure function, tested with `node --test`: Serve on 443 to this port, Funnel off, the server answering, nothing
listening beyond loopback. Exit 1 on a failure; it never changes anything.

### The phone home (P2)

At 375–700 px wide the page reads, from the top: the app's bar (unchanged), **Сейчас**/**Дальше** with **Сегодня**,
then the plan's heading, the countdown line, the notices, the toolbar, the calendar and Insights. From 701 px nothing
moves: the side panel is where it is today.

The card is `NowNext` with `layout="home"`: 15 px titles, 44 px controls, and a link **К календарю ↓** to the toolbar.
In the side panel it is `layout="panel"`: today's sizes, with the tick and the second button added.

**State 1: a session now** (11:20; «ADK: tools (2/3)» 11:00–12:30; a gym slot done at 8:00; HF LLM at 15:00):

```
┌─────────────────────────────────────────┐
│ ● СЕЙЧАС ⓘ                 ещё 1 ч 10 мин │
│ ● ADK: tools (2/3)                       │
│   сегодня, 11:00–12:30                   │
│   ▓▓▓▓▓░░░░░░░░░░░░░░░░                  │
│ ┌──────────────────┐ ┌────────────────┐ │
│ │ ⏱ Начать в фокусе │ │  ✓ Выполнено   │ │
│ └──────────────────┘ └────────────────┘ │
│ ─────────────────────────────────────── │
│ СЕГОДНЯ                                  │
│  •  Зал                       ✓ 08:00    │
│ (◯) ADK: tools (2/3)          сейчас  ⋯  │
│ (◯) HF LLM: attention (1/4)   15:00   ⋯  │
│                          К календарю ↓  │
└─────────────────────────────────────────┘
```

`(◯)` is the tick: a ring in the course's colour on a 44 px target, «Выполнено: ADK: tools (2/3)» to a screen reader.
It opens the dialog that asks how long the session took, as **Выполнено** in the menu does today. `⋯` keeps
Пропустить, Перенести в ближайшее свободное время, and on the phone Начать в фокусе (the row's timer button stays in
the panel only). A gym slot is not a session: a dot, no tick, no menu.

**State 2: next later today** (9:00):

```
│ ДАЛЬШЕ ⓘ                         через 2 ч │
│ ● ADK: tools (2/3)                       │
│   сегодня, 11:00–12:30                   │
│ [ ⏱ Начать в фокусе ] [ ✓ Выполнено ]    │
│ СЕГОДНЯ                                  │
│ (◯) ADK: tools (2/3)          11:00   ⋯  │
│ (◯) HF LLM: attention (1/4)   15:00   ⋯  │
```

**State 3: nothing today** (Sunday 10:00; next on Monday):

```
│ ДАЛЬШЕ ⓘ                       через 1 д │
│ ● ADK: tools (3/3)                       │
│   пн, 15 дек., 11:00–12:30               │
│ [ ⏱ Начать в фокусе ]                    │
│ СЕГОДНЯ                                  │
│ На сегодня ничего не запланировано.      │
```

**Выполнено** is offered in **Сейчас** only for a session of today: ticking a session days ahead stays in its menu.

**State 4: all done** (18:00; both sessions ticked):

```
│ ДАЛЬШЕ ⓘ                      через 17 ч │
│ ● HF LLM: attention (2/4)                │
│   вт, 16 дек., 11:00–12:30               │
│ [ ⏱ Начать в фокусе ]                    │
│ СЕГОДНЯ                       всё сделано │
│ (✓) ADK: tools (2/3)          ✓          │
│ (✓) HF LLM: attention (1/4)   ✓          │
```

A missed session (over, not done) keeps its tick and its menu, so it can be ticked late, and the day is not "всё
сделано" while one is open. With nothing ahead for three weeks the card says «В ближайшие три недели ничего не
запланировано», as today, and no **Сегодня**.

**Начать в фокусе** now starts the stopwatch as Focus opens (`focus(uid, true)`), in both layouts; the row's timer
button still only opens Focus. Focus already refuses to drop time held by another session (`useStartAsked`).

Safe area: the root already pads top and bottom by the insets (`viewport-fit=cover`); left and right join them, so a
phone held sideways keeps the bar and the cards clear of the notch.

### Q7: one pace, and по плану

Each course's **pool** is its logged sessions of the last 183 days, a session in sittings counted once:

| Logged, all courses | Logged, this course | Date | Range | Label |
|---|---|---|---|---|
| fewer than 6 | — | the plan at ×1 | none | **по плану** |
| 6 or more | fewer than 6 | every course's pace | every course's | **по темпу всех курсов** |
| 6 or more | 6 or more | its own pace | its own | none: its pace is in **Темп** |

A forecast over several courses (the whole plan, the burn-up) is **по плану** when every course's is, **по темпу всех
курсов** when any one borrows, and its own otherwise.

**Progress, «Прогноз по вашему темпу», before** (HF LLM not started, 17 sessions logged in another course):

```
Курс     Темп               Осталось   По плану   Прогноз
HF LLM   —                  35 ч       22 февр.   22 февр.
         темп — с 6 записанных                    ✓ в срок
                                                  50 % — к 19 февр. · 90 % — к 22 февр. · по всем курсам
                                                  цель: дедлайн 1 мар.
```

The date took ×1; the range took every course's ×0,95.

**After** (6 or more logged in all; the dates are illustrative):

```
HF LLM   —                  35 → 33 ч  22 февр.   20 февр.
         темп — с 6 записанных                    ▲ запас 9 дн.
                                                  50 % — к 19 февр. · 90 % — к 22 февр.
                                                  по темпу всех курсов
                                                  цель: дедлайн 1 мар.
```

**After, with fewer than 6 logged anywhere:**

```
HF LLM   —                  35 ч       22 февр.   22 февр.
         темп — с 6 записанных                    ✓ в срок
                                                  по плану
                                                  цель: дедлайн 1 мар.
```

**Where a forecast shows**, found by every caller of `paceForecast` and `finishRange`:

| Place | Shows | After |
|---|---|---|
| Progress, «Прогноз по вашему темпу» | per course: date, Прогноз к цели, range | one pool; the label line |
| Progress, the line under that table | «Дедлайн «…», 1 мар.: …» | «… · по плану» when it is |
| Progress, tile «До дедлайна» | «прогноз к цели: …» for the nearest deadline | «прогноз по плану: …» when it is |
| Progress, burn-up | the dashed forecast line and the 50–90 % band | one pool; legend «Прогноз по плану» when it is |
| MCP `get_accuracy` | `forecastFinish`, `range` per course | one pool; `forecastBasis` added |
| Focus snapshot `progress.finish` | the whole plan's date; the Mac's DayDoneView (`HintLines`) counts it against the plan's end: «Days over: N», «Days to spare: N» | one pool, so a course with too few of its own runs at every course's pace there too; while too few are logged in all (`pace` null) the line says the missed sessions moved on, not «at this pace» (corrected after review: the first draft said no screen shows it) |

Not forecasts, and unchanged: **до {date}** on Курсы and in the planner's course progress (the plan's last session),
the countdown, the Timeline's lanes and course panel, Reschedule's «закончится».

The help note of the card says the rule: «Темп появляется, когда у 6 занятий курса отмечено время; до этого прогноз
берёт темп всех курсов, а пока во всех курсах их меньше 6 — идёт по плану.»

### Rules

- `docs/specs/schedule.md` (SC), a Forecast group: SC-forecast-one-pool, SC-forecast-plan, SC-forecast-pool-named,
  SC-forecast-50-90 (holds, D12), SC-queue-order and SC-forecast-worked-hours (planned, D12).
- A new `docs/specs/phone.md` (prefix PH): PH-reach-serve, PH-loopback, PH-no-funnel, PH-built-only, PH-dev-closed; PH-home-first,
  PH-one-widget, PH-width-only, PH-now-actions, PH-tick, PH-tick-mark, PH-touch, PH-safe-area, PH-day-empty,
  PH-day-done.

### Where the code goes

- `packages/plan-domain/src/insights/forecast.ts`: `PaceBasis`, `forecastPools`; `paceForecast` gains `basis`;
  `finishRange` takes the same pools. `accuracy-report.ts`: `forecastBasis`.
- `modules/dashboard`: `PaceForecast`, `StatTiles`, `BurnUp`, `DashboardPage` read `basis`.
- `modules/planner/src/widgets/now-next`: `layout`, the tick, **Выполнено**, the empty and done lines.
- `modules/planner/src/pages/planner/ui/PlannerPage.tsx`: the home at the top below `md`; the side panel hidden there.
- `packages/ui/src/theme.css`: the left and right insets. `apps/stand/.storybook/preview.tsx`: 375 and 390 viewports.
- `apps/web/vite.config.ts`: `server.fs.deny`. `scripts/phone-check.ts` and its test; `pnpm run phone:check`.
- `docs/phone.md`, `docs/architecture.md` (clients), `docs/deployment.md` (a link), the guide's coverage and untold.

## Left to the builder

- The ring's exact drawing and the done glyph; the spacing of the home layout.
- The names of the strings and of the helpers.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Of the four named, this list holds «по плану» counting all courses together: call 1, below 6 logged sessions in every
course together (SC-forecast-plan).

Each with its cost if wrong.

1. **"Below 6 logged sessions" counts every course together**, as Q7 reads ("From 6: the range, по всем курсам while
   borrowed"). A course not started borrows once the plan has 6. Cost: if the ruling meant a course's own 6, a course
   not started shows a borrowed date where **по плану** was wanted; the switch is one line in `forecastPools`.
2. **The date stays the date at the pace, not the range's 50 % date.** Cost: the two can still differ by a day or two
   where a few long sessions spill past their day; on the owner's data the date falls inside the range.
3. **The Plan page reorders below `md`; no route of its own.** Cost: a Home Screen icon (P3) opens the Plan page, not
   a page of its own; the home is already its first screen.
4. **Two instances of `NowNext`, one shown per width.** Cost: both render (a handful of rows); a test that counts
   them must scope to the visible one.
5. **Начать в фокусе starts the stopwatch** in both layouts, where it used to only open Focus. Cost: a person who
   pressed it to look gets a running stopwatch, paused or reset in one press there.
6. **The tick is a ring at the start of the row**, in the course's colour, in both layouts; it opens the time dialog,
   as **Выполнено** does today. Cost: a tick that asks a question is a tap more than a bare tick.
7. **On the phone the row's timer button moves into its menu**; the panel keeps it. Cost: one more tap to time a
   session that is not the one in **Сейчас**.
8. **Выполнено in Сейчас only for a session of today.** Cost: taking tomorrow's session ahead stays in the row menu
   of the calendar or the card.
9. **Сегодня stays today**, without MAC-day-done's "tomorrow when the day is done". Cost: after the last session the
   phone shows tomorrow's first in **Дальше** but not tomorrow's list.
10. **No week line and no running stopwatch in the phone home** (non-goals). Cost: the week's hours are a scroll
    away in Insights; the running time is one tap away in Focus.
11. **The phone reaches the built server only** (the conductor's ruling after review; it replaces "the dev server
    allows `*.ts.net`"). The review fetched `/@fs/…/plan.json` through a `ts.net` Host: the dev server hands out any
    workspace file, `data/local.json` with the calendar refresh tokens included. So the dev server admits no tailnet
    host, `phone:check` fails on a port where `/@vite/client` answers (PH-built-only), and `server.fs.deny` keeps the
    plan data beside `plan.json` and `.claude` out of `/@fs/` even on localhost (PH-dev-closed). `plan.json` stays
    readable: the server imports it as the bundled plan, and the full `plan-data/data/**` deny broke every page.
    Cost: trying a change on the phone needs `pnpm run build` and a restart, not a reload.
12. **`HOST=127.0.0.1` is the doc's advice, not a default in code.** Cost: a built server started without it still
    listens on every interface; `phone:check` warns.
13. **50 % and 90 % stay** (D12) as a rule; the queue order and hours worked are `planned` rules, not code.
14. **The tick's ring is a mark, drawn in the course's derived colour** (found while building: in the stored colour
    the owner's dark red course drew a ring of 1.4:1 on the dark card, a pale blue one 2.2:1 on the light card). Before
    the merge with v2 the ring mixed the hue 40 % toward the ink; v2's look (LOOK-mark-contrast) derives every mark's
    colour per theme for 3:1, so the ring takes that instead (PH-tick-mark). Cost: none known; the ring matches the
    course's dot.
15. **PH-reach-serve says what `phone:check` holds**, not that the phone reaches the Mac: Tailscale is not installed
    on the machine this was built on, so the end-to-end reach is unverified until the owner runs it. Cost: none in
    code; the first real run may need a fix to `docs/phone.md`.
