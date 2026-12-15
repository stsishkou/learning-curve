# v2 W8: calendar connections, phase 2 — plan

Design: `docs/superpowers/specs/2026-12-14-v2-connections-from-design.md`. Rules: `docs/specs/calendar-sync-from.md`.
Each task is built test-first and committed on its own once its narrow tests pass.

1. **Domain (`plan-domain/sync/accounts.ts`).** Types `AccountCalendar`, `AccountEvent`, `AccountRead`,
   `OtherCalendar`, `OtherEvent`; `parseAccountRead`, `readWindow`, `ownCalendars` (no echo), `blocksOf`, the Google
   and Graph mappings; `SyncChoices.shown` read and written. Tests: `accounts.test.ts`, `choices.test.ts`.
2. **Port and contract.** `AccountReader`, `CalendarConnector.reader`, `OAuthConfig.readScope` / `reads`,
   `CalendarConnection.reads`; `SyncStateStore.accountRead` / `saveAccountRead`. `describeAccountReader` and
   `memoryAccountReader` in `@lc/plan-service/testing`; the sync-state contract grows the two methods; memory ports
   implement them. Tests: `memory.test.ts`.
3. **Fakes and adapters.** `FakeGoogle` gains the calendar list, `singleEvents` with `timeMin`/`timeMax` and weekly
   expansion, `transparency`; `FakeOutlook` gains `GET /me/calendars` with owners and colours, `showAs`. The Google
   and Outlook readers; both run `describeAccountReader`.
4. **fs.** `account-calendars.json` through `createFsSyncState`; the connection's granted `scope` in `local.json` and
   `reads` from it; `fs.test.ts` runs the grown contract.
5. **Sign-in for reading.** `connectAddress(…, reads)`, the pending sign-in remembers it, `finishConnect` ends
   `no-read` when reading was asked and not granted; a reading connection asks again on every sign-in; the connect
   route takes `read=1`; `SIGN_IN_ENDS` gains `no-read`.
6. **Service.** Reads in `calendar-sync` (`sync` after its round, `saveChoices` with `shown`, `finishConnect` lists,
   `readAll`), the status fields; `others` service (`shown`, `otherBlocks`); re-balance adds the untitled blocks.
   Tests in `service.test.ts`, `other-calendars.test.ts`, `rebalance.test.ts`, and the Google and Outlook end-to-end
   tests over the fakes.
7. **Web.** `getOtherCalendars`, the route's `abilities.others`, the 10-minute cycle in `server/reading.ts`.
8. **Planner, dialogs.** The From section in `CalendarChoices`, the read notes and the reading link in
   `CalendarSyncDialog`, the count in `IntegrationsDialog`; stories with `play` tests; messages in ru, en, es.
9. **Planner, grids.** `useOthers`; `WeekGrid` and `MonthGrid` draw `others`; the read-only card; the "Other
   calendars" chips; PlannerPage joins the busy blocks for the client placers. Stories with `play` tests.
10. **Record.** Rules to `holds` with pins; the skill leaves; the guide's coverage and untold list; the three checkers.
11. **Verify.** `pnpm run check`, `pnpm run test`, `pnpm run build`; story tests in both themes; the web app on 3228
    over a scratch copy of the data with the fakes; screenshots light and dark, wide and 375 px.
12. **Merge `v2`,** keep both sides, run the checks again; review the diff against the design.
