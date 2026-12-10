# Integrations that say what went wrong — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a failed sign-in or sync with Outlook or Google says what happened and what to do, and the dialogs explain
two-way and one-way sync and what is safe to delete.

**Architecture:** the server turns each app's answer into a closed set of codes the planner explains. A taken calendar
name travels as the round's `error` (`name-taken`) plus the name, kept in `sync.json`. A sign-in failure travels as
the `signin=` code. For an answer the planner does not know, the app's own sentence is kept by the service and shown
from the status, never from the URL. The module only maps codes to messages.

**Tech stack:** TypeScript, Vitest, React 19, Paraglide JS, Storybook play functions (run by `apps/stand`).

**Spec:** `docs/superpowers/specs/2026-12-10-integration-errors-design.md`

## Global constraints

- Repo `CLAUDE.md`: no `any`, `as` or `!`; failures as values; modules get data through props and never import
  `@lc/plan-service` or `@lc/plan-data`; imports inside a package are relative.
- Every UI string goes into `packages/i18n/messages/{ru,en,es}.json` and is called as `m.key()`. Run
  `pnpm run check:i18n`.
- A `sync.json` written before this change must still be read.
- The text the person reads never comes from the URL: `signin=` is checked against a closed list.
- Microsoft codes and their instructions (from the spec): AADSTS50194 → change Supported account types, with the
  Manifest fallback `requestedAccessTokenVersion: 2` + `signInAudience: AzureADandPersonalMicrosoftAccount`;
  AADSTS7000215 → a new secret, paste its Value; AADSTS7000222 → the secret expired, make a new one.
- The app's own sentence is shown without anything from `Trace ID:` on.

## Review focus

1. Renaming a plan calendar to a name Outlook already has: Graph answers 409 to the `PATCH`. This must stop the round
   as `name-taken` with the new name. Test in Task 2.
2. A clash on the third of seven calendars: the two made before it stay known, so a retry makes no duplicates. Test
   in Task 2.
3. A Microsoft description with `\r\n`, `Trace ID:` and `Correlation ID:` lines is cut before `Trace ID`. One without
   them is kept whole, and an overlong one is capped. Test in Task 3.
4. A crafted link `/?link=outlook&signin=<anything>` shows nothing: the page drops an unknown `signin`. Test in
   Task 4.
5. A successful sign-in after a failed one does not show the old words: the status's `signInError` is null again.
   Test in Task 3.

---

### Task 1: A taken name is a problem the status carries

**Files:**
- Modify: `packages/plan-domain/src/sync/calendar-sync.ts` (`CalendarSync`, `parseCalendarSync`)
- Modify: `packages/plan-service/src/ports/calendar.ts` (`CalendarProblem`, new `CalendarNameTaken`)
- Modify: `packages/plan-service/src/services/calendar-sync/service.ts` (`CalendarStatus`, `problemOf`, `round`)
- Modify: `packages/plan-service/src/index.ts`, `packages/plan-service/src/ports/index.ts` (export
  `CalendarNameTaken`)
- Test: `packages/plan-domain/src/sync/calendar-sync.test.ts`,
  `packages/plan-service/src/services/calendar-sync/service.test.ts`

**Interfaces:**
- Produces: `CalendarProblem` gains `'name-taken'`; `class CalendarNameTaken extends Error { readonly calendar: string }`,
  constructed as `new CalendarNameTaken(calendarName)` (`calendar`, since `Error` has a `name` of its own);
  `CalendarSync.errorCalendar?: string | undefined`; `CalendarStatus.errorCalendar: string | null`.

- [ ] Step 1: failing tests:
  - in `calendar-sync.test.ts`, `parseCalendarSync({ error: 'name-taken', errorCalendar: 'AI Journey' })` has
    `errorCalendar: 'AI Journey'`, and `parseCalendarSync({ errorCalendar: 5 }).errorCalendar` is undefined;
  - in `service.test.ts`, add `[new CalendarNameTaken('AI Journey'), 'name-taken']` to the `test.each` of problems,
    and add a test: a round stopped by `CalendarNameTaken('AI Journey')` gives
    `{ error: 'name-taken', errorCalendar: 'AI Journey' }`, and the next clean round gives
    `{ error: null, errorCalendar: null }`.
- [ ] Step 2: `pnpm exec vitest run packages/plan-domain/src/sync/calendar-sync.test.ts
  packages/plan-service/src/services/calendar-sync/service.test.ts` fails.
- [ ] Step 3: implement. `problemOf` returns `{ error: string; calendar?: string | undefined }`; `round` sets both
  `sync.error` and `sync.errorCalendar` and clears both on success; `statusOf` maps `errorCalendar ?? null`.
- [ ] Step 4: the same command passes; `pnpm exec nx run @lc/plan-service:typecheck`.
- [ ] Step 5: commit `feat(sync): a calendar name the app already has is a problem that names it`.

### Task 2: Outlook answers a taken name with the name

**Files:**
- Modify: `packages/plan-data/src/outlook/index.ts` (`insertCalendar`, `renameCalendar` of the adapter)
- Modify: `packages/plan-data/src/outlook/fake-outlook.ts` (refuse a name another calendar has, as Graph does)
- Test: `packages/plan-data/src/outlook/outlook-names.test.ts` (new, with its own `FakeOutlook` and data dir)

**Interfaces:**
- Consumes: `CalendarNameTaken` from Task 1.

- [ ] Step 1: failing test file. Connect as `outlook.test.ts` does, then:
  - put a calendar the person made, named like the third plan calendar, into the fake; `sync()` gives
    `error: 'name-taken'`, `errorCalendar: <that name>`, `calendars: 2`;
  - after removing it, the next `sync()` gives `error: null`, and the fake holds each plan calendar's name once;
  - rename a plan calendar (a `calendar.rename` change) to a name the person's own calendar has: the round stops with
    `name-taken` and the new name.
- [ ] Step 2: `pnpm exec vitest run packages/plan-data/src/outlook` fails.
- [ ] Step 3: the fake answers `409 ErrorFolderExists` to a `POST` or `PATCH` whose name another calendar already
  has. The adapter catches `OutlookApiError` with `status === 409 && code === 'ErrorFolderExists'` from both calls and
  throws `new CalendarNameTaken(name)`.
- [ ] Step 4: `pnpm exec vitest run packages/plan-data/src/outlook` passes, the old `outlook.test.ts` included.
- [ ] Step 5: commit `fix(outlook): a calendar name Outlook already has stops the sync with that name`.

### Task 3: A sign-in failure keeps the app's reason

**Files:**
- Modify: `packages/plan-service/src/ports/calendar.ts` (`CalendarAuthError.description`, optional
  `CalendarConnector.signInProblemOf`, `SignInProblem`)
- Create: `packages/plan-service/src/services/calendar-sync/sign-in.ts` (`ownWords`, `signInFailureOf`)
- Modify: `packages/plan-service/src/services/calendar-sync/service.ts` (`finishConnect` takes a `SignInAnswer`;
  `CalendarSignInFailure`; `CalendarStatus.signInError`; words kept per app; cleared by `connectAddress` and a
  finished sign-in)
- Modify: `packages/plan-data/src/fs/calendar-accounts.ts` (`tokenRequest` keeps `error_description`)
- Modify: `packages/plan-data/src/outlook/index.ts` (`signInProblemOf` for AADSTS codes)
- Modify: `packages/plan-data/src/outlook/fake-outlook.ts` (a token answer refusing the client, with a description)
- Modify: `apps/web/src/routes/api/$provider.callback.ts` (passes the whole answer; the `access_denied` rule moves
  into the service)
- Test: `packages/plan-service/src/services/calendar-sync/sign-in.test.ts` (new),
  `packages/plan-service/src/services/calendar-sync/service.test.ts`, `packages/plan-data/src/outlook/outlook.test.ts`

**Interfaces:**
- Produces:
  - `type SignInProblem = 'one-directory' | 'secret-id' | 'secret-expired'`
  - `CalendarConnector.signInProblemOf?: ((error: string, description: string) => SignInProblem | null) | undefined`
  - `new CalendarAuthError(reason, detail = '', description = '')` with `readonly description: string`
  - `interface SignInAnswer { code: string | null; state: string; error: string | null; description: string | null }`
  - `finishConnect(actor, provider, answer: SignInAnswer): Promise<Result<void, CalendarSignInFailure>>`
  - `CalendarSignInFailure = 'denied' | 'scope' | 'client' | SignInProblem | 'failed'`
  - `CalendarStatus.signInError: string | null`: the app's own words for the last `failed` sign-in
  - `ownWords(description: string): string`: cut at `Trace ID:`, whitespace collapsed, at most 400 characters
- Consumed by Task 4: the `signin=` values `one-directory`, `secret-id`, `secret-expired`, and
  `status.signInError`.

- [ ] Step 1: failing tests:
  - `sign-in.test.ts`: `ownWords('AADSTS50194: Application … multi-tenant.\r\nTrace ID: a\r\nCorrelation ID: b')`
    equals `'AADSTS50194: Application … multi-tenant.'`; text without `Trace ID` comes back trimmed; 1000 characters
    come back as 400.
  - `service.test.ts` (a test connector with `signInProblemOf` returning `one-directory` for `AADSTS50194`):
    `{ error: 'access_denied' }` → `fail('denied')`; `{ error: 'invalid_request', description: 'AADSTS50194: …' }`
    → `fail('one-directory')`; `{ error: 'server_error', description: 'Try later. Trace ID: x' }` → `fail('failed')`
    with `status.signInError === 'Try later.'`; then a finished sign-in leaves `signInError` null; a
    `CalendarAuthError('client', 'invalid_client', 'AADSTS7000215: …')` → `fail('secret-id')`; a plain `client` →
    `fail('client')`. Existing cases move to the answer shape.
  - `outlook.test.ts`: `outlookConnector.signInProblemOf` maps 50194, 7000215 and 7000222 and returns null for
    `AADSTS90002`; a fake token endpoint that answers `401 invalid_client` with `AADSTS7000215` makes `finishConnect`
    give `fail('secret-id')`.
- [ ] Step 2: `pnpm exec vitest run packages/plan-service packages/plan-data/src/outlook` fails.
- [ ] Step 3: implement. `signInFailureOf(connector, answer | error)` is the one place that classifies: `access_denied`
  → `denied`; else `connector.signInProblemOf?.(error, description)`; else `CalendarAuthError` `scope` / `client`;
  else `failed` with `ownWords(description)` (or the `error` code when there is no description) kept as the words.
- [ ] Step 4: the same command passes; `pnpm exec nx run-many -t typecheck -p @lc/plan-service @lc/plan-data @lc/web`.
- [ ] Step 5: commit `feat(sync): a failed sign-in keeps the app's reason and names the known ones`.

### Task 4: The dialogs explain

**Files:**
- Modify: `modules/planner/src/features/calendar-sync/model/source.ts` (`SIGN_IN_ENDS`, `CalendarSyncStatus`)
- Modify: `modules/planner/src/features/calendar-sync/ui/CalendarSyncDialog.tsx` (`problemNote`, the safety notes)
- Modify: `modules/planner/src/features/calendar-sync/ui/OutlookSetup.tsx` (how to change the account type later)
- Modify: `modules/planner/src/features/calendar-sync/ui/IntegrationsDialog.tsx` (a line under each heading)
- Modify: `packages/i18n/messages/{ru,en,es}.json`
- Modify: `modules/planner/src/features/calendar-sync/ui/{CalendarSyncDialog,IntegrationsDialog}.stories.tsx`,
  `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` (fixtures gain the two status fields)
- Test: `modules/planner/src/pages/planner/model/search.test.ts` (new)

**Interfaces:**
- Consumes: Task 3's `signin=` values and `signInError`, Task 1's `errorCalendar`.

- [ ] Step 1: failing tests and stories:
  - `search.test.ts`: `validateSearch`'s parse keeps `signin: 'one-directory'` and drops `signin: 'Call us'`.
  - Stories with play functions: `OutlookOneDirectory` (`ended: 'one-directory'`), `OutlookSecretId`
    (`ended: 'secret-id'`), `SignInFailedWithReason` (`ended: 'failed'`, `signInError: 'AADSTS90002: Tenant not
    found.'`) shows the words, `NameTaken` (Outlook connected, `error: 'name-taken'`, `errorCalendar: 'AI Journey'`)
    shows the name; `Connected` opens the safety notes; the Integrations `Default` story shows both heading lines.
- [ ] Step 2: `pnpm exec vitest run modules/planner/src/pages/planner/model/search.test.ts` fails; the story run fails
  on the missing messages.
- [ ] Step 3: implement. The messages follow the spec's wording. The safety notes are a `<details>` under the
  connected summary, with five items. A `name-taken` without a name falls back to `sync_failed`. Outlook's `client`
  note adds the "Value, not Secret ID" line.
- [ ] Step 4: `pnpm run check:i18n`, `pnpm exec nx run @lc/planner:typecheck`, the planner tests, and the stand's
  run of the two story files pass.
- [ ] Step 5: commit `feat(planner): the integration dialogs explain sync, what is safe and each failure`.

### Task 5: Rules, rulings, guide, verification

- [ ] The rule-specs skill decides whether the rules become `docs/specs/calendar-sync-problems.md` with pins; follow it.
- [ ] Record the rulings in the design doc's "Left to the builder".
- [ ] `node .claude/skills/guide-coverage/scripts/check-guide.mjs` ends with `ok:`; the four questions are answered in
  the report.
- [ ] `pnpm run check && pnpm run test && pnpm run build` green.
- [ ] Commit `docs: rulings and rules for integrations that say what went wrong`.
