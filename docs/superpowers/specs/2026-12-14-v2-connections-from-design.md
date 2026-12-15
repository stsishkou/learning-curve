# v2 W8: calendar connections, phase 2 — from the app

Status: designed 2026-12-14 for workstream W8 of `2026-12-14-v2-design.md`, on `feat/v2-connections-from`. It builds
ruling 23 of that index: phase 2 of `2026-12-10-calendar-connections-design.md` "as proposed". It builds on that
design (its words, use cases 6, 8 and 11, rules 2, 3, 5, 11 and 12, its constraints and calls) and on
`2026-12-10-integration-errors-design.md` (failures say what to do, and the dialogs explain what each choice does). The
research behind it is `docs/external-calendars-research.md` (§3.4, §5.1, §6 questions 7–10).

## Intent

The owner, 2026-12-10: "share events FROM outlook/google and sync them so Planner able to see all updates from
provider (for selected calendars if possible)". On 2026-12-14 every open question took its recommended mark, and
ruling 23 says: "Calendar connections phase 2 ("From the app") as proposed". The 12-10 design's own calls are now the
owner's rulings, among them:

- From events show in week, day and month; they are read every 10 minutes; they block placement, the MCP server's
  re-balancing included, and never count toward the budget; the AI chat and the MCP tools never get their titles; they
  are not shown where the plan is read-only.
- From lists the account's own calendars only; calendars others shared with it wait for a later, separate consent.
- Google's wider access is asked only when From is first used for that connection, as a second sign-in.

What success looks like (use case 6): in the work connection, under From Outlook, the owner ticks "Calendar". Its
meetings appear in week, day and month as read-only blocks in that calendar's colour, under "Other calendars" in the
calendar row, and keep study sessions away from their times. A meeting cancelled in Outlook leaves the planner within
minutes.

## Goals

1. **The account's own calendars are listed** in a connection's dialog under "From Outlook" / "From Google", each with
   its name and colour, the planner's copies and calendars others shared left out.
2. **Google asks for reading only when it is needed.** A Google connection whose sign-in reaches only the calendars the
   planner made says so in its From section and offers "Allow reading your calendars", a second sign-in for the read
   scopes; a later sign-in of that connection asks for them again, so reading is never lost by reconnecting.
3. **A reader on a 10-minute cycle**, behind a new port (`AccountReader`) with a contract suite run against a memory
   adapter and the Graph and Google adapters over the fakes. What it reads is kept on disk beside `sync.json`, written
   only by `plan-data/fs`, so the MCP process and a restarted server have it.
4. **Other calendars in the grids.** Week, day and month draw the events of the shown calendars read-only, in the
   calendar's colour; a click opens a read-only card that names the connection. The calendar row gets an "Other
   calendars" group with show and hide, kept per browser as the plan calendars' are.
5. **They take time and nothing else.** Their busy events block re-balance (dialog and MCP), the free slot, the
   unfinished row and the overlap warning; a busy whole day is a blocked day; free events block nothing. They never
   count toward the week's hours or budget and never enter the plan, its history or another connection.
6. **Titles stay in the planner's own screens.** The MCP tools and the AI chat never get them: the server hands
   placement untitled blocks, and nothing of them is in the plan.
7. **Failures are values with instructions**, in the integration-errors style: a read that fails keeps the last events
   and the dialog says what happened and what to do.

## Non-goals

- Calendars other people shared with the account (`Calendars.Read.Shared`, Google's non-owned calendars): a later,
  separate consent (the 12-10 call).
- The research's list of iCal addresses (its rank 1); the one busy address stays as it is.
- The list, the timeline and the year view drawing From events (the ruling names week, day and month).
- Webhooks or push: the server is on `localhost`; reading is polling.
- Editing an account calendar's event from the planner, or making a plan event from it, beyond "Keep as time away" on
  a busy whole day, which busy time already has.
- A colour picker for other calendars: they take the app's colour.

## Anti-goals

- An account calendar's event written into the plan, sent to another connection, or counted as study.
- A title of an account calendar's event reaching an agent through any tool, prompt or answer.
- Any write into an account calendar (From only reads).
- A tick kept for a calendar the connection cannot read.

## Constraints

- Layers as `docs/architecture.md` says: the From rules (what a calendar or an event of an app means, no echo, the
  read window, the stored shape) in `plan-domain/sync`; the use cases in `plan-service` against ports; Graph and
  Google calls in `plan-data`; the planner fed by props. Failures are values.
- `sync.json` and `local.json` written before this change load without loss; only `packages/plan-data/src/fs` writes
  them and the new file.
- The ports keep taking the owner (SYNC-host).
- Strict TypeScript; UI text in ru, en and es; the guide kept in step (guide-coverage: a new port is a "yes").
- No real account can be signed in from here: every adapter is verified against `FakeGoogle` and `FakeOutlook`, which
  grow the calls this needs and behave as the providers document them.

## Approaches

### Where reading happens

1. **A cycle in the web server, the result on disk, the grids and placement read the disk (picked).** The 12-10 design
   says "every 10 minutes while the server runs" and "kept on disk ... so the MCP process and a restarted server have
   them". The web server reads; the MCP server only reads the file.
2. **Reading inside the page's sync loop** (`useCalendarSync`, every 10 minutes while the planner is open). No timer
   on the server, but the MCP's re-balance would see nothing new while the planner is closed.
3. **Turning account calendars into the busy feed** (`BusyService`). Placement would need no change, but the grids
   would lose the calendar, its name and colour, and "Other calendars" would have nothing to list.

### Where it is kept

1. **A file of its own beside `sync.json`, `account-calendars.json`, one part per connection (picked),** read and
   written through two new methods of `SyncStateStore`. A round replaces its `sync.json` part whole; a part of the same
   file written by a read would race it.
2. A part of `sync.json`: rejected for that race and the file's growth.

### What the choice holds

1. **`choices.shown`, the account calendar ids, beside the TO choice in the connection's `sync.json` part (picked).**
   One Save keeps both; it is no `PlanChange`, no step of history, and survives Disconnect, as phase 1's choice does.
2. A list in `local.json`: it is the host's secret file, and the choice is no secret.

### How the grids get the events

1. **A server function per stretch, as the busy layer has (`getOtherCalendars(from, to)`), answering the shown
   calendars and their events in it (picked).** The page reads again when a stretch changes or a status says a newer
   read happened.
2. Loading a year into the page with the plan: heavy, and stale until a reload.

## The design

### Words

The 12-10 words hold. Added for this phase:

- **shown calendar**: an account calendar ticked under From in a connection that is signed in.
- **other calendar**: a shown calendar as the planner draws it, under "Other calendars".
- **read**: one pass over a connection's account: list its calendars, read the events of the shown ones in the read
  window, keep what was found.
- **read window**: from the Monday five weeks before today to 53 weeks after today.

### The connection dialog: From

The TO section stays as phase 1 built it. Under it, in the same dialog and the same Save:

```
ИЗ OUTLOOK                       показываются в планировщике, только чтение
  ☑ ● Calendar                                     основной
  ☐ ● Birthdays
  ☐ ● Праздники Беларуси
  Отмеченные календари видны в неделе, дне и месяце как «Другие календари»:
  учёба не ставится на их время, в бюджет они не входят.
  ⓘ Что значит «показывать»                                   (свёрнуто)
     · События видны в неделе, дне и месяце, только для чтения: менять их можно в Outlook.
     · Перебалансировка, «Найти время» и ряд «Не сделано» не ставят учёбу на их время;
       событие со статусом «свободен» ничего не занимает.
     · Они не входят в недельный бюджет и в часы учёбы.
     · ИИ-чат и MCP не видят их названий.
     · Планировщик читает их каждые 10 минут, пока работает сервер, и по «Синхронизировать».
     · Скрыть календарь можно в ряду календарей: он пропадёт с сетки, но продолжит занимать время.
     · Снимите галочку или отключите аккаунт — события уйдут из планировщика; в Outlook ничего не меняется.
───────────────────────────────────────────────────────────────
                                          [Отключить]  [Сохранить]
```

- The list is the account's own calendars as last read, the default one first and marked «основной», the planner's
  copies and calendars others shared left out. Each row has the app's colour.
- Nothing is ticked at first (use case 5). A save that only changes From asks nothing: no copy is deleted.
- Before the first listing: «Загружаем список календарей…» in place of the list.
- In the choice step of a new connection the From section is there too, under the TO list, and the same Save keeps
  both.

**A Google connection that cannot read yet** (its sign-in has `calendar.app.created` only):

```
ИЗ GOOGLE                        показываются в планировщике, только чтение
  Сейчас планировщик видит в Google только календари, которые создал сам.
  Чтобы показывать здесь ваши календари, Google спросит разрешение читать их:
  это второй вход, только для чтения. Синхронизация плана не меняется.
  [Разрешить чтение календарей]
```

The button goes to `/api/google/connect?connection=<id>&read=1`: Google's page asks for
`calendar.calendarlist.readonly` and `calendar.events.readonly` beside what the connection already has. It comes back
to this dialog, now with the list. A tick can never be kept for a connection that cannot read: the service drops it.

**The second sign-in ended without reading** (the person unticked it on Google's granular page), sign-in end
`no-read`:

```
  Google не дал читать ваши календари: на его странице снята галочка.
  Синхронизация плана работает как раньше. [Разрешить чтение календарей]
```

**A read failed** (the last events stay and are still shown and still block):

```
  ⚠ Не удалось прочитать календари Outlook · me@work.example: нет связи.
    Показаны события, прочитанные 15 дек 09:40. Планировщик попробует снова сам.
  ⚠ Календаря «Birthdays» больше нет в Outlook · me@work.example. Снимите с него галочку.
  ⚠ Google не дал прочитать ваши календари. [Разрешить чтение календарей]
```

`reconnect`, `client`, `api-off` and `mailbox` keep phase 1's notes, since a read and a round share the sign-in.

### Integrations

A connection's row adds «· 1 показывается в планировщике» when it shows calendars (the 12-10 sketch).

### The grids

Week and day, timed:

```
 10:00 ┃▌Стендап                      ┃   ← заливка 14 % цвета календаря,
       ┃▌                             ┃     полоса слева его цветом; за событиями плана
 11:00 ┃  ADK: tools (2/3)            ┃   ← сессия плана поверх
```

- An other calendar's event is a light block in its colour, behind the plan's events, with a thin edge mark in its
  colour over them (as the busy layer has in grey). A free event is outlined, not filled.
- It is a button: Tab reaches it, Enter or a click opens its card. It cannot be dragged, resized, picked or used to
  create an event under it.
- Whole-day events are chips in the all-day row in the calendar's colour.

Month: each day lists the other calendars' events after the plan's, as a line with a coloured ring, counted in
«и ещё N»; a click opens the card.

The card (a small dialog, read-only):

```
Стендап                                                     ✕
вт, 15 дек · 10:00–10:30
● Calendar · из Outlook · me@work.example
Только для чтения: событие меняется в Outlook. Учёба на это время не ставится,
в бюджет оно не входит.
                                   [Сохранить как время вне учёбы]   ← только для занятого
                                                                        целого дня, где план можно менять
```

The calendar row: after the plan's chips, a divider, a small «Другие календари» and one chip per other calendar
(colour dot, name; its tooltip «Calendar · из Outlook · me@work.example»). A click hides or shows it on the grids, kept
per browser; a hidden other calendar still takes its time. No eye for "only this", no manage chip.

Where the plan is read-only (a reader, or `PLAN_READONLY`), the server answers no other calendars, and nothing is
drawn.

### The server

- **Domain, `plan-domain/sync/accounts.ts`:** `AccountCalendar {id, name, color, main}`, `AccountEvent {title, s, e,
  allDay?, free?}` in Minsk wall-clock ms, `AccountRead` (the stored part: the listing, events by calendar, the window,
  when it was read, the problem and the calendars that failed), `parseAccountRead`, `readWindow(now)`,
  `ownCalendars(listing, sync)` (no echo: every copy the connection's sync knows is left out), `OtherCalendar` and
  `OtherEvent` for the grids, `blocksOf(events, titled)` turning busy ones into `BusyBlock`s, and the mapping of a
  Google calendar-list entry and event and a Graph calendar and event into these. `SyncChoices` gains `shown`.
- **Port, `ports/calendar.ts`:** `AccountReader { calendars(); events(id, from, to) }` and
  `CalendarConnector.reader(token, timeZone)`; `OAuthConfig.readScope` (absent where the sign-in already reads:
  Outlook's `Calendars.ReadWrite`) and `OAuthConfig.reads(scope)`; `CalendarConnection.reads`. `SyncStateStore` gains
  `accountRead` and `saveAccountRead`.
- **Contract suite, `@lc/plan-service/testing`:** `describeAccountReader(name, make)` over a seeded world: own
  calendars with names and colours, shared ones left out; timed events as Minsk wall clock, sorted, only those that
  touch the window; whole days; free marked, cancelled left out; a weekly series as its repeats; a calendar that is
  gone answers `missing`. Run against `memoryAccountReader`, the Google adapter over `FakeGoogle` and the Outlook
  adapter over `FakeOutlook`.
- **Adapters, `plan-data`:** Google: `calendarList.list` (owner calendars only), `events.list` with `singleEvents`,
  `timeMin`, `timeMax`; Outlook: `GET /me/calendars` (calendars whose owner is the default calendar's owner) and
  `calendarView` with `showAs`. The fakes learn those calls.
- **Store, `plan-data/fs`:** `account-calendars.json` beside `sync.json`, one part per connection, replaced whole.
  `local.json` keeps the granted `scope` of each connection; a connection from before reads as Google without reading,
  Outlook with.
- **Service, `calendar-sync`:** `sync` (Sync now, the page's loop) runs its round and then a read when the last read is
  more than a minute old; `saveChoices` takes `shown` (dropped where the connection cannot read) and reads at once;
  `finishConnect` lists the account before it answers, so the dialog it returns to has the list; `connectAddress`
  takes `reads` for the second sign-in, and a connection that reads asks for reading again on every sign-in; a read
  sign-in that came back without reading ends `no-read`; `readAll` reads every signed-in connection whose last read is
  five minutes old or more and never rejects. `CalendarStatus` gains `reads`, `accountCalendars`, `readAt`,
  `readError` and `readFailed`.
- **Service, `others`:** `shown(actor, from, to)` answers the other calendars and their events in the stretch, for the
  owner only; `otherBlocks(ports, place, from, to)` gives placement the busy ones, untitled. `RebalanceService` adds
  them to the busy feed's blocks, so the dialog and the MCP tool both get them.
- **Web:** `getOtherCalendars` server function; the route passes `abilities.others`; the connect route passes
  `read=1`; `apps/web/src/server/reading.ts` starts the 10-minute cycle once per process.

### The planner

- `abilities.others = { load(from, to) }`; `useOthers` reads the stretch on screen and again when a status's `readAt`
  changes.
- PlannerPage joins the other calendars' busy blocks to the busy feed's for every client placer (free slot, unfinished
  row, overlap warning), draws the events through new `others` props of `WeekGrid` and `MonthGrid`, the card, and the
  chips; hidden other calendars leave the grids only.
- `CalendarChoices` gains the From section; `CalendarSyncDialog` the read notes and the second sign-in link;
  `IntegrationsDialog` the count.

## Rule changes (spec first, status `planned`, then `holds` with pins)

`docs/specs/calendar-sync.md` is at its size: the From rules go into `docs/specs/calendar-sync-from.md`, prefix SYNC,
listed in the index. Planned rules:

- SYNC-from-own, SYNC-from-no-echo, SYNC-from-google-read, SYNC-from-no-read, SYNC-from-tick-reads,
  SYNC-from-cycle, SYNC-from-kept, SYNC-from-failed-keeps, SYNC-from-choice, SYNC-from-shown, SYNC-from-card,
  SYNC-from-hidden-blocks, SYNC-from-blocks, SYNC-from-free, SYNC-from-no-budget, SYNC-from-never-plan,
  SYNC-from-no-titles, SYNC-from-read-only, SYNC-from-disconnect, SYNC-from-explained.

`calendar-sync.md`'s intro sentence "has no rule yet" changes to point at the new file. The skill leaves:
`sync-export.md` (Intent with ruling 23, Now, Open, Lessons), `time-and-room.md` (busy time includes shown
calendars), `placement/README.md` (the busy column of each placer).

## Left to the builder

- Exact wording in ru, en and es within the meanings above.
- The order of rows in the From list beyond "the default first".
- Paging sizes and time-outs of the new calls.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Of the four named, this list holds unanswered invitations blocking study until declined: the first call after the
review of 15 Dec (SYNC-from-free). The colour call holds for the events drawn; the calendar list's rows take the
colour the theme derives, as a course's do (CL-others, its review of 15 Dec).

Each with what it costs if it is wrong.

- **Google's read scopes are `calendar.calendarlist.readonly` and `calendar.events.readonly`** (the research's narrow
  pair), not `calendar.events.owned.readonly`, whose acceptance by `events.list` is not confirmed. Owned calendars are
  chosen by the list's `accessRole`. If wrong: Google's consent page says "View events on all your calendars", wider
  than what is read.
- **The second sign-in asks for everything again** (`openid email`, `calendar.app.created` and the read scopes) rather
  than relying on `include_granted_scopes`. If wrong: none visible; the page lists every scope.
- **A connection that reads asks for reading on every later sign-in.** If wrong: a person who wanted to drop reading
  must remove the app's access in their Google account.
- **The read window is five weeks back to 53 weeks ahead.** Re-balance's horizon is 367 days from its start day. If
  wrong: weeks further back show no other calendars, and a re-balance near the end of the horizon misses the last days.
- **Free events are shown and block nothing** (outlined, not filled); cancelled ones are left out. If wrong: an all-day
  "free" event a person wanted blocking does not block; they can mark it busy in the app.
- **No echo leaves out the copies the connection's sync knows,** by id. If wrong: a copy the planner forgot (one Google
  would not let it delete) is offered unticked in the list.
- **Outlook's own calendars are those whose owner is the default calendar's owner.** If wrong: a calendar Graph lists
  without an owner is left out.
- **The colour is the app's** (Google `backgroundColor`, Outlook `hexColor`); with none, a neutral grey. Both themes use
  it as given, as the 12-10 design asks, not mirrored like course colours (D5). If wrong: a dark calendar colour is
  harder to read in the dark theme. Later narrowed: in the calendar list the box takes the colour the theme derives
  (CL-others).
- **Reading runs in the web server only;** the MCP server reads the file. If wrong: with the web server stopped, the
  MCP's re-balance uses the last read, however old.
- **Sync now and the page's 10-minute loop read too,** at most once a minute; the server's cycle skips a connection read
  in the last five minutes. If wrong: one more read per 10 minutes than needed.
- **Hidden other calendars are kept per browser,** like plan calendars. If wrong: hiding on the phone does not hide on
  the Mac.
- **"Keep as time away" is offered on a busy whole day's card,** as on the busy feed's chips. If wrong: one button
  more on the card.
- **A whole-day event kept as time away stops drawing,** as the busy feed's does; «Личное» shows it. If wrong: the day
  looks the same as before the keep, which can read as the keep not working.
- **The From choice lives in `choices.shown` of the connection's `sync.json` part,** saved with the TO choice by one
  Save. If wrong: none; it moves with the choice.
- **What a read found is kept per plan** (`account-calendars.json` beside that plan's `sync.json`), as the sync state
  is. If wrong: none on this host, where one plan is kept in calendars.

### After the review of 15 Dec

- **An invitation blocks unless the owner declined it:** accepted, tentative and unanswered ones block, as Google and
  Outlook draw them. The reads ask only for the owner's own answer (`attendees(self,responseStatus)`,
  `responseStatus`), never the other attendees. If wrong: a meeting the owner has not answered keeps study off its time
  until they answer it.
- **A whole day kept from an other calendar is named «Занято», its kind's name, unless the person ticks its own** (the
  reviewer's ruling). The tick says first that the name then joins the plan, where the AI chat, MCP, the feed and
  connected calendars see it. A day kept so cannot be told from another kept as «Занято» that day, so either one stops
  the event drawing. If wrong: a person who keeps many such days by name ticks each time; a second outside whole day on
  a day already kept as «Занято» stops drawing and is not offered for keeping.
- **An other event across midnight stretches the hours by its start on its first day and its end on its last,** an
  hour of each at least; the rest is cut at the grid's edge, and a free one stretches nothing. Clipping each day's part
  alone would still open 00–24 for a night flight. If wrong: the middle of a night flight is cut off the grid; its card
  still opens from either end.
- **The page reads the other calendars twice: for the stretch on screen, and for the placers from today to the free
  slot's 28 days and one more.** The busy feed still gives the placers its stretch on screen only, as before phase 2.
  If wrong: a continued sitting booked from a sitting that ends past those four weeks does not see an outside event
  there.
