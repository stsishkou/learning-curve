# Calendar connections, phase 1: connections and what each receives — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Several signed-in accounts per calendar app, each receiving the plan calendars the owner picks, Two-way or
One-way →, with today's single Outlook connection carried over unchanged.

**Architecture:** A *connection* (id, app, account address, refresh token) replaces the app as the unit of sign-in,
tokens and sync state. The first connection of an app keeps the app's name as its id (`outlook`), so today's
`sync.json` part and `local.json` entry are read in place; later ones are `outlook-<random>`. What a connection
receives (`SyncChoices`) lives in its part of `sync.json`; `planPush` and the round read it.

**Tech Stack:** TypeScript 7 strict, Vitest, React 19, TanStack Start, Paraglide, Storybook.

**Spec:** `docs/superpowers/specs/2026-12-10-calendar-connections-design.md` (phase 1 of "Phases").

## Global Constraints

- The repository's `CLAUDE.md`: no `any`, `as`, `!`; failures are values; modules receive data and callbacks as
  props; imports inside a package are relative; UI text in ru, en and es through `m.key()`.
- Words on screen: connection, plan calendar, copy, "⇄ Two-way", "→ One-way" (design, "Words").
- The redirect URI the owner registered (`/api/<app>/callback`) does not change.
- A `sync.json` and `local.json` written before load without loss; only `packages/plan-data/src/fs` writes them.
- The story `planner-features-integrationsdialog--default` stays: chapter 18 embeds it.
- Connections belong to the host (design rule 13); the ports take the owner where `CalendarTokens` already does.

## Review Focus

1. A migrated `outlook` connection with calendars and events in `sync.json` must keep syncing every plan calendar
   Two-way with no choice step and no calendar written again — pinned in Task 4 ("today's files load as the
   connection `outlook`").
2. Signing in to an account that is already connected, from "Add an account", must not make a second connection —
   pinned in Task 4 ("the same account signed in again is the same connection").
3. A colleague's event in a One-way copy must survive every round untouched — pinned in Task 3.
4. A new connection must create nothing in its account before the choice is saved, even when a plan save starts
   `syncAll` meanwhile — pinned in Task 3.
5. A sign-in callback whose `state` was never started must not leave the app's words in any status — pinned in
   Task 3.

---

### Task 1: Connection ids and what a connection receives, in the domain

**Files:**
- Modify: `packages/plan-domain/src/core/provider.ts`, `packages/plan-domain/src/core/index.ts`
- Create: `packages/plan-domain/src/sync/choices.ts`, `packages/plan-domain/src/sync/choices.test.ts`
- Modify: `packages/plan-domain/src/sync/calendar-sync.ts` (`CalendarSync.choices`, `parseCalendarSync`,
  `planPush`), `packages/plan-domain/src/sync/index.ts`
- Test: `packages/plan-domain/src/core/provider.test.ts` (create), `packages/plan-domain/src/sync/calendar-sync.test.ts`

**Interfaces — Produces:**
- `isConnectionId(value: unknown): value is string` — `^(google|outlook)(-[a-z0-9]{6,24})?$`
- `providerOfConnection(id: string): CalendarProvider | null`
- `newConnectionId(provider: CalendarProvider, taken: readonly string[], random: () => string): string` — the
  provider's name when free, else `${provider}-${random()}` until free.
- `type SendMode = 'two-way' | 'one-way'`; `type CalendarChoice = SendMode | 'off'`
- `interface SyncChoices { calendars: Record<string, CalendarChoice>; sendNew: boolean; saved: boolean }`
- `LEGACY_CHOICES: SyncChoices` = `{ calendars: {}, sendNew: true, saved: true }` (a part written before choices)
- `FIRST_CHOICES: SyncChoices` = `{ calendars: {}, sendNew: true, saved: false }` (a new connection)
- `choicesOf(sync: CalendarSync): SyncChoices` — `sync.choices ?? LEGACY_CHOICES`
- `modeOf(choices: SyncChoices, calendar: string): SendMode | null` — the explicit choice, else `two-way` when
  `sendNew`, else null; `off` is null.
- `parseSyncChoices(value: unknown): SyncChoices | undefined`
- `splitOneWay(plan: Plan, choices: SyncChoices, proposals: readonly P[]): { twoWay: P[]; oneWay: P[] }` for
  `P extends { uid: string }` — by the proposal's event's calendar.
- `planPush(plan, state, frozen?, choices?: SyncChoices)` — only calendars with a mode are made or renamed; a state
  calendar without a mode (gone from the plan or `off`) is dropped; events of a calendar without a mode are neither
  written nor removed one by one (the drop forgets them).

- [ ] **Step 1: Write failing tests** — `provider.test.ts`: "a connection id is an app's name, alone or with a
  suffix" (`outlook`, `google-abc123`, rejects `feed`, `outlook-`, `teams`); "the first connection of an app takes its
  name, the next ones a suffix". `choices.test.ts`: "a calendar never chosen follows Send new plan calendars";
  "off is not sent"; "a part written before choices sends everything Two-way"; "choices read from a file drop what is
  not a choice"; "only the proposals of One-way calendars are set aside". `calendar-sync.test.ts`: "an unticked
  calendar is dropped and its events are neither written nor removed one by one"; "a new plan calendar is made only
  where new calendars are sent"; "a One-way calendar is pushed like a Two-way one"; "a sync part keeps its choices".
- [ ] **Step 2:** `pnpm exec vitest run --project @lc/plan-domain` (or `pnpm --filter @lc/plan-domain test`) — FAIL.
- [ ] **Step 3:** Implement the functions above.
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit `feat(sync): connection ids and the calendars a connection receives`.

### Task 2: Ports, memory ports and the contract suite keyed by connection

**Files:**
- Modify: `packages/plan-service/src/ports/calendar.ts`, `packages/plan-service/src/ports/sync-state.ts`,
  `packages/plan-service/src/ports/index.ts`, `packages/plan-service/src/index.ts`
- Modify: `packages/plan-service/src/testing/memory.ts`, `packages/plan-service/src/testing/contracts/sync-state.ts`

**Interfaces — Produces:**
```ts
export interface CalendarConnection {
  readonly id: string
  readonly provider: CalendarProvider
  /** The account's address in the app; null until the app told it */
  readonly account: string | null
  /** When it was signed in; null once disconnected */
  readonly connectedAt: number | null
}
export interface CalendarSignIn {
  readonly configured: (provider: CalendarProvider) => Promise<boolean>
  /** Every connection the host knows, signed in or not, the first of each app first */
  readonly connections: () => Promise<readonly CalendarConnection[]>
  readonly saveClient: (provider: CalendarProvider, id: string, secret: string) => Promise<void>
  /** `connection` null signs in a new account */
  readonly connectAddress: (provider: CalendarProvider, redirect: string, connection: string | null) => Promise<string>
  /** The sign-in started with `state`: the connection it is for (null for a new one); null when none was started */
  readonly pending: (provider: CalendarProvider, state: string) => Promise<{ readonly connection: string | null } | null>
  /** Keeps the account under the connection its address belongs to (design rule 4) and answers that connection */
  readonly finishConnect: (provider: CalendarProvider, code: string, state: string) => Promise<CalendarConnection>
  /** Signs the connection out; it stays known with its account, so its choices come back with it */
  readonly disconnect: (connection: string) => Promise<void>
}
CalendarTokens.token: (owner: UserId, connection: string, renew: boolean) => Promise<string>
CalendarConnector.accountOf: (grant: { readonly access: string; readonly idToken: string | null }) => Promise<string | null>
SyncStateStore.calendarSync(plan, connection: string) / saveCalendarSync(plan, connection: string, sync)
```

- [ ] **Step 1:** Contract suite: rename provider keys to connection ids and add "a second connection of one app
  reads back on its own". Memory ports: `calendarSignIn` answers `configured: false`, `connections: []`, `pending:
  null`, the rest reject as today; `noConnector` gets `accountOf: () => Promise.resolve(null)`.
- [ ] **Step 2:** `pnpm --filter @lc/plan-service test` — the contract suite over memory passes; the service tests
  fail to compile until Task 3 (expected, same branch).
- [ ] **Step 3:** Commit together with Task 3.

### Task 3: The sync service per connection

**Files:**
- Modify: `packages/plan-service/src/services/calendar-sync/service.ts`, `round.ts`, `proposals.ts`
- Test: `packages/plan-service/src/services/calendar-sync/service.test.ts`

**Interfaces — Produces (service):**
```ts
interface CalendarStatus { connection: string; provider: CalendarProvider; account: string | null;
  writable; configured; connectedAt; calendars; events; inbox; lastRound; takenAt; error; errorCalendar;
  signInError; choices: SyncChoices; /** The choice waits to be saved: no round runs */ choosing: boolean }
statuses(actor) // every connection, apps in CALENDAR_PROVIDERS order; an app without one gets a status `{ connection: <app> }`, not connected
status(actor, connection) // not-found for an id no app or connection has
sync / accept / reject / disconnect (actor, connection, …)
saveChoices(actor, connection, choices: { calendars: Record<string, CalendarChoice>; sendNew: boolean }) // saved: true, then a round
connectAddress(actor, provider, redirect, connection: string | null)
finishConnect(actor, provider, answer): Result<{ connection: string }, { failure: CalendarSignInFailure; connection: string }>
```
Behaviour: a round runs only for a connected connection whose `choicesOf(sync).saved`. `finishConnect` asks
`pending(provider, state)` first: none → `failed` for `<provider>` with no words kept (the hardening); on success, a
connection whose part has no choices, no calendars and no `lastRound` gets `FIRST_CHOICES`, otherwise its part is left;
a round starts only when its choices are saved. In `syncRound`: `splitOneWay` the pulled proposals; One-way ones are
put back (`putBack`, widened to `Proposal`), never triaged; inbox items of One-way calendars are put back and leave the
inbox; `planPush` gets `choicesOf(sync)`. `signInWords` stays per app.

- [ ] **Step 1: Write failing tests** in `service.test.ts` (memory app gains several connections and a foreign event):
  "two connections of one app sync on their own"; "a new connection runs no round until its choice is saved, a save
  of the plan included"; "saving the choice sends only the ticked calendars"; "unticking a calendar deletes its copy
  in that connection only"; "a One-way copy gets the plan's version back and nothing reaches the plan or Review";
  "a One-way copy leaves an event the planner did not make alone"; "switching to One-way puts waiting edits back";
  "a sign-in callback for a sign-in never started keeps no words"; "disconnecting one connection leaves the other
  syncing"; "statuses list every connection, and an app without one as not connected"; "choices are no step of the
  plan's history".
- [ ] **Step 2:** `pnpm --filter @lc/plan-service test` — FAIL.
- [ ] **Step 3:** Implement as above; adjust the existing tests to connection ids (the first connection's id is the
  app's name, so most calls keep `'google'`).
- [ ] **Step 4:** Same command — PASS.
- [ ] **Step 5:** Commit Tasks 2 and 3: `feat(sync): several connections per app, each with the calendars it receives`.

### Task 4: The files and the apps — connections in `local.json`, the account address

**Files:**
- Modify: `packages/plan-data/src/fs/calendar-accounts.ts`, `packages/plan-data/src/fs/sync-state.ts`,
  `packages/plan-data/src/fs/index.ts`, `packages/plan-data/src/local/index.ts`
- Modify: `packages/plan-data/src/outlook/index.ts`, `api.ts`, `fake-outlook.ts`; `packages/plan-data/src/google/index.ts`,
  `fake-google.ts`; `packages/plan-domain/src/sync/google-sync.ts` (`GOOGLE_SIGN_IN_SCOPE`)
- Test: `packages/plan-data/src/fs/fs.test.ts`, `outlook*.test.ts`, `google.test.ts`

**Shape of `local.json`:** `{ <app>: { clientId, clientSecret, pending?: { state, verifier, redirect, at,
connection? } }, connections: { <id>: { provider, account, refreshToken?, connectedAt? } } }`. A legacy
`<app>.refreshToken` with no `connections[<app>]` is read as connection `<app>` (account null); the first write of
that connection moves the token into `connections` and clears it from `<app>`.
Choosing the connection on `finishConnect`: the one of that app with the same account (case-insensitive); else the
pending sign-in's connection when its account is null or the same; else `newConnectionId`.
Outlook's `accountOf`: `GET /me/calendar?$select=owner` → `owner.address`. Google: the sign-in scope becomes
`openid email <calendar.app.created>`; `accountOf` reads `email` from the `id_token` payload. A failed `accountOf`
answers null, never fails the sign-in.

- [ ] **Step 1: Write failing tests:** fs — "today's files load as the connection `outlook`" (fixtures
  `{ outlook: { clientId, clientSecret, refreshToken, connectedAt, pending } }` and `sync.json` `{ feed, outlook: {
  calendars, events, inbox, lastRound, error, errorCalendar } }`; the token still works, nothing is lost, and the
  status needs no choice); "a second account of one app is a connection of its own"; "the same account signed in
  again is the same connection"; "disconnecting keeps the connection's account"; "a sign-in started for a
  connection comes back to it". Outlook/Google: "the account address comes from the app at sign-in". Existing app
  tests save the choice right after connecting (a helper).
- [ ] **Step 2:** `pnpm --filter @lc/plan-data test` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command — PASS; `pnpm exec nx run-many -t typecheck -p @lc/plan-domain @lc/plan-service
  @lc/plan-data` green.
- [ ] **Step 5:** Commit `feat(sync): connections kept in local.json, named by the account's address`.

### Task 5: The web app's routes and server functions

**Files:** `packages/plan-service/src/parse.ts` (+ test), `apps/web/src/server/calendars.ts`,
`apps/web/src/routes/api/$provider.connect.ts`, `$provider.callback.ts`, `apps/web/src/routes/index.tsx`

**Interfaces:** `parseConnection(input: unknown): string` (`isConnectionId`); `parseProposalIds` → `{ connection,
ids }`; `parseCalendarChoices(input) → { connection; calendars: Record<string, CalendarChoice>; sendNew: boolean }`
(at most 200 calendars). `saveCalendarChoicesFn`. Connect: `?connection=<id>` of that app, else a new account.
Callback: `/?link=<connection>&signin=<end>`. Each source: `connectUrl` (`/api/<app>/connect?connection=<id>`),
`addUrl` (`/api/<app>/connect`), `callbackPath`, `saveChoices`.

- [ ] Tests for the parsers ("a connection id is required"; "choices keep only known values"), then implement,
  `pnpm exec nx run @lc/web:typecheck`, commit `feat(web): calendar routes and calls name a connection`.

### Task 6: The planner — model, dialogs, stories

**Files:**
- Modify: `modules/planner/src/features/calendar-sync/model/source.ts`, `use-calendar-sync.ts`,
  `modules/planner/src/shared/lib/calendar-apps.ts`, `modules/planner/src/pages/planner/model/search.ts` (+ test)
- Create: `modules/planner/src/features/calendar-sync/ui/CalendarChoices.tsx`
- Modify: `CalendarSyncDialog.tsx`, `IntegrationsDialog.tsx`, `GoogleSetup.tsx`, `CalendarReviewDialog.tsx`,
  `modules/planner/src/pages/planner/ui/PlannerPage.tsx`, the stories of the three dialogs,
  `packages/i18n/messages/{ru,en,es}.json`

**Behaviour:** statuses, sources, working and errors are keyed by `connection`; `link=` takes a connection id.
`connectionTitle(status)` = `Outlook · <account>` or the app's title. `attentionOf` adds `choose` (connected and
choosing). `CalendarChoices` props: `calendars: { id; name }[]`, `choices: SyncChoices`, `app`, `title`,
`onSave(choices) → Promise<void>`; per calendar a checkbox and a select (⇄ Two-way / → One-way, each with its one-line
meaning), "Send new plan calendars here", Save; a save that turns sent calendars off first shows the copies it will
delete (by name) with "Delete copies and save" and "Back". The dialog: connected and choosing → the choice step only;
connected → "Calendars it receives" with `CalendarChoices` above Sync now and Disconnect. Integrations: one row per
connection; under the rows, per app with a connected account, "Add an account" (`onAdd(provider)` → `addUrl`). Google
step 3 adds that the sign-in also asks for the address, which needs no setup.

- [ ] Stories first (they are the tests): `IntegrationsDialog` `SeveralAccounts` (two Outlook rows, Add an account);
  `CalendarSyncDialog` `ChoosingCalendars`, `ConnectedWithChoices`, `UntickAsksFirst` (play: untick, Save, the
  confirmation names the calendar, Back keeps it ticked); search test "a sign-in comes back to a connection";
  `pnpm exec nx run @lc/planner:test` and the story tests (`pnpm exec nx run @lc/planner:test-storybook` or the
  project's story target) — FAIL, then implement — PASS. `pnpm run check:i18n`.
- [ ] Commit `feat(planner): connections listed, and the calendars each receives chosen`.

### Task 7: Rules, rulings, guide, final checks

- [ ] `docs/specs/calendar-sync.md`: a "Connections" group (several accounts, one account once, migrated, choose
  first, off deleted, send new, One-way back, One-way leaves foreign events, One-way puts Review back, disconnect one,
  choices not edits, sign-in state) each pinned to its test; `node .claude/skills/rule-specs/scripts/check-specs.mjs`.
- [ ] Design doc: "Rulings made while building" with each call and its cost if wrong.
- [ ] Guide: untold entry "Several calendar connections" with commits; `docs/architecture.md` line on connections;
  `node .claude/skills/guide-coverage/scripts/check-guide.mjs`.
- [ ] `pnpm run check && pnpm run test && pnpm run build` — green. Commit `docs: rules and rulings for calendar
  connections`.
