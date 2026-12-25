# API research: what to open next, and how it compares with the market

Fetched 2026-12-05, between 21:26 and 21:45 UTC (6 Dec, 00:26–00:45 Europe/Minsk). The code was read at `5c15ed8`.
During the research HEAD moved to `093a442`, which adds `docs/reschedule-research.md` only. Every (c) below therefore
holds at `093a442`. This note answers the owner's ask: which API features are the most interesting and easy to build on
this code base, ranked, and what the market and the rivals suggest beyond them.

It builds on these notes and does not repeat them: `docs/llm-integration-research.md` (23 Nov: MCP features, the remote
endpoint, schemas, the guide), `docs/calendar-integration-research.md` and `docs/calendar-sync-research.md` (the feed and
the sync), `docs/competitive-landscape-research.md` (5 Dec: rivals, matrix row C16), `docs/competitive-direction.md`
(5 Dec: stages and decisions D1–D12), `docs/phone-reach-research.md` and `docs/course-intake-research.md`.

**Status, 6 Dec.** Items 1 to 12 of the ranking (§7) are built on `feat/api-edge`, in the order §7 recommends:

| Item | Built as | Commits |
|---|---|---|
| A5 | `apply_update`, `undo_changes` and `redo_changes` marked destructive; `get_plan` answers 8 weeks by default | `11b1eee` |
| A4 | every tool that answers data declares an `outputSchema` and answers `structuredContent` | `a7f4f03` |
| A1 | `get_history`, `undo_changes`, `redo_changes`; `GET` and `POST /api/plan-history`; an assistant's steps marked | `7ced5ac` |
| A2 | `get_catch_up`, `GET /api/plan-catch-up` | `b774c3d` |
| A3 | `status` per course in `get_accuracy`: you vs plan, plan vs target, forecast vs target | `604357c` |
| A7 | previews answer `revision`; an apply on a moved plan is `stale`, 412; `ETag`, 304 and `If-Match` over HTTP | `8172573`, `99080d0` |
| A6 | `find_free_time`, `GET /api/plan-free-time`; the free slot now keeps the day limit | `de7c0f8`, `38e2dda` |
| A10 | `POST /api/plan-rebalance`; the argument reader moved into `plan-service` | `a275daf` |
| A9 | `GET /api/plan/events` | `435048e` |
| A8 | `POST /api/plan-quick` | `ab237d0` |
| A11 | prompts `review_week` and `catch_up` | `e2fbbcb` |
| A12 | `GET /api/plan-log.csv` | `88f5beb` |

Where the build differs from §6:

- A6's route is `/api/plan-free-time`, named like the other plan routes, and its use case sits on the busy service.
- A7's revision travels in the update itself as well as in `If-Match`. `GET /api/plan` sends an `ETag` only where the
  plan can be written.
- A8 stores the step as the person's own, not an assistant's, in the `personal` calendar unless the body names one.
- A11's `add_course` still waits on I1.
- A12 adds whether the stopwatch measured the time, and a status: done, skipped, missed or planned.

Next by §7: A13, `POST /mcp` on localhost (E3).

Legend:

- **(d)** read on the page that owns the claim. Pages were read with WebFetch, which returns a summary of the page, so
  quotes are as that summary gave them. Four helper agents read the vendors' pages from one brief and kept these marks.
  I re-read the two claims the ranking leans on (Reclaim's Preview Mode, Google's 24 Nov release note).
- **(s)** seen only in a search-result snippet or a third-party page; the owning page could not be read.
- **(k)** my general knowledge, not re-verified here. Treat it as a lead, not a fact.
- **(c)** read in this repository's code or docs at `5c15ed8`.
- Effort on this code: **XS** under an hour, **S** an afternoon, **M** a few days, **L** a week or more.

## 1. Short answer

1. **The API is ahead where it counts, and it hides it.** `preview_update` names the plan rules an update breaks,
   `rebalance_calendar` returns options with their cost, and `get_accuracy` gives a finish range (c). No rival checked
   offers any of the three through an API or MCP; Reclaim's Preview Mode comes closest to the first (§4). But undo, the catch-up options, lateness in days, free slots and
   quick add exist in the services and the UI with no route and no tool (§2). Each costs S to open. That is the
   cheapest competitive gain in the repository.
2. **The market (15 rivals, plus Toggl, Google and Microsoft as references).** Twelve products serve MCP remotely with
   OAuth: Todoist, TickTick, Reclaim, Sunsama, Akiflow, Morgen, FlowSavvy, Amie, Structured, Tweek, Notion and Toggl 2.0
   (d). Routine serves it on `127.0.0.1` with a bearer token, the same reach learning-curve has today (d). Motion has
   REST and no MCP. SkedPal and Trevor have no API at all (d).
3. **What no rival offers in its API:** undo of a stored change (no planner), a finish-date range, re-plan options with
   their cost, and a dry run that names broken plan rules. Several come close. Reclaim stages changes in a Preview Mode
   (`get_pending_changes`, `apply_changes`) and flags `atRisk` as a yes or no. Toggl's MCP `dry_run` checks only the
   input. Todoist's project health (`AT_RISK`) exists only in its MCP. Notion restores a page version after a preview.
   FlowSavvy's `recalculate` answers `204` with nothing in it (§4).
4. **Cheap catch-up gaps.** Typed results (Todoist, Tweek). `destructiveHint` on the writing tool, which the Claude
   directory requires. Finding free time (Reclaim, Google). Quick add from one line (Todoist). "What changed since"
   (Todoist, Toggl, Morgen, FlowSavvy, Notion). An apply bound to its preview (Google's `If-Match`, Toggl's
   `confirm_token`).
5. **Webhooks are rarer than MCP.** Only Todoist, Notion, Toggl and Reclaim send them, Reclaim for scheduling links
   only, and all four sign them with HMAC. The rest feed Zapier by polling (d). On localhost nothing outside can receive
   a webhook, so a plan change stream over server-sent events (the Focus pattern) is the useful form now. Standard
   Webhooks v1.4 can follow once the plan has an address.
6. **Standards since 23 Nov.** There is no new MCP revision, and the SDKs have not changed since 23 Oct (d). Google's
   Calendar MCP went GA on 24 Nov with approvals by form elicitation, which is the precedent for confirming
   `apply_update` (d). Older, but missing from the 23 Nov note: MCP Apps render inline in Claude Desktop from a local
   stdio server, so the priced re-plan can show in the chat without public HTTPS (d).
7. **Do first, in one pass, each S and unblocked:** A1 history (list, undo, redo), A2 catch-up options, A5
   `destructiveHint: true`, A3 lateness in days, A4 typed results. Then A6 free time, A7 the apply bound to its preview,
   A10 re-balance over HTTP and A9 the change stream (§7).
8. **Blocked:** a remote MCP with OAuth and a directory listing (D1, D2, a login), signed webhooks out (an address), and
   elicitation (the v2 SDK). A localhost `POST /mcp` (M) can move from Stage 5 to just after Stage 2. It needs no address
   and brings the Focus tools and MCP Apps into one process.
9. **Where it fits the stages.** A2, A3, A10 and A15 belong to Stage 2, "show the edge": to agents as well as on
   screen. A5 is a Stage 1 fix, and the rest is polish. Nothing here opens the plan to strangers, and every write still
   goes through the update protocol or the history.

## 2. The API today (c)

| Surface | What it offers | Where |
|---|---|---|
| `GET /api/plan` | The whole plan as JSON, `no-store`, no `ETag` | `apps/web/src/routes/api/plan.ts` |
| `GET /api/plan-schema`, `GET /api/plan-guide` | The JSON Schemas; the guide as Markdown, `?brief=1` with the plan | `plan-schema.ts`, `plan-guide.ts` |
| `POST /api/plan-update` | An update as JSON or chat text; `?dry` previews it; all or nothing, 422 names the change | `plan-update.ts` |
| `GET /api/plan-accuracy` | Pace per course and kind, finish as planned, at pace, and as a p50–p90 range | `plan-accuracy.ts` |
| `GET /api/ics/:id`, `/api/ics-zip` | Feeds with `SEQUENCE`, `LAST-MODIFIED`, `ETag`→304, `?done`, `?alarm`, `?calendars` | `ics.$calendarId.ts`, `ics-zip.ts` |
| `GET/POST /api/focus`, `GET /api/focus/events` | The stopwatch snapshot, one press (409 with the snapshot on a race), SSE | `focus.ts`, `focus_.events.ts` |
| `GET /api/:provider/connect`, `/callback` | Google and Outlook sign-in | `$provider.connect.ts`, `$provider.callback.ts` |
| MCP over stdio | 6 tools, 4 static resources, 1 prompt; `openWorldHint: false` on all; text results only | `apps/mcp/src/tools.ts`, `server.ts` |
| Mac app link | `learningcurve://` opens the Focus panel on a session; no App Intents | `apps/apple/Config/Mac-Info.plist`, `Mac/AppModel.swift` |

There is no login: `actorOf()` is always `LOCAL_ACTOR` (`apps/web/src/server/actor.ts`). Failures map to HTTP in one
place (`respond.ts`).

**In the services, not on any API.** The planner reaches these through server functions or computes them in the browser.
An agent or a script cannot reach them.

| Capability | Code that holds it | UI | HTTP | MCP |
|---|---|---|---|---|
| Undo, redo, jump in history | `services.plans.travel` (`plan-service/src/services/plans.ts`) | yes | no | no |
| History of changes with time, subject and source | `historyView`, `HistoryStep` (`plan-domain/src/core/history.ts`) | yes | no | no |
| Catch-up options (push, squeeze, pace) with their outlook | `catchUpScenarios`, `planOutlook`, `withMoves` (`insights/replan.ts`) | yes | no | no |
| Lateness as three gaps in days | `scheduleStatus` (`insights/schedule.ts`) | yes | no | no |
| Stats, streak, week loads | `planStats`, `studyStreak`, `weekLoads` (`insights/`) | yes | no | no |
| Free slot inside the budget, or sooner over it | `freeSlots`, `nextFreeSlot` (`core/free-slot.ts`) | yes | no | no |
| Quick add from one line (ru, en, es) | `parseQuickEvent` (`core/quick-event.ts`) | yes | no | no |
| Re-balance with priced options | `services.rebalance` | yes | no | yes |
| Plan revision (moves on every write) | `services.plans.revision`, `PlanRevision` | polled | no | no |
| The stopwatch | `FocusService` | yes | yes | no |

**What became of earlier recommendations:**

- llm-integration §10: item 1 (guide v2) is partly done: the contract comes first and the examples are dated from today
  (`d282b5a`), and the brief has `<plan>` and `<request>` tags. Item 2 (correction text) is open; the panel copies the
  brief and links three chats (`ReaderAssistant.tsx`). In item 3, `openWorldHint: false` is done. Still open from item
  3: `outputSchema`, `structuredContent`, a default window on `get_plan`, and more prompts (there is one). Items 4 to 8
  (`POST /mcp`, strict schemas, built-in chat, the v2 SDK, public reach) are open. The SDK is still 1.32.2.
- calendar-integration §9: from Stage 1, `NAME`, `REFRESH-INTERVAL`, `X-PUBLISHED-TTL`, `SOURCE`, `SEQUENCE`,
  `LAST-MODIFIED` and `URL` are emitted (`plan-domain/src/ics/ics.ts`), as are the done marks with `TRANSP`. Colour goes
  out as `X-APPLE-CALENDAR-COLOR`, not RFC 7986 `COLOR`, and `CATEGORIES` is missing. Stage 2's `ETag` is done
  (`8958caa`). Its tokenized feed waits for a public address.

#### Conclusion

The rules behind the edge are written and tested, and half of them already reach agents. The other half (undo, catch-up
options, lateness in days, free slots, quick add) stops at the planner's own server functions. Opening it needs adapters
only, which is exactly what `docs/architecture.md` allows routes and tools to be.

## 3. The rivals' API surface

Cells say what the vendor documents. "—" means looked for and not found. Sources are in the reference list.

| Product | API and auth | Changes since; idempotency | Webhooks | MCP: where, auth, tools | Review, confirm, undo | Shortcuts, CLI, no-code | Export out |
|---|---|---|---|---|---|---|---|
| **Todoist** | REST + Sync; token or OAuth scopes (d) [td-api] | `sync_token`; a `uuid` per command is never run twice (d) [td-sync] | 25 events, `X-Todoist-Hmac-SHA256`, 3 retries (d) [td-hooks] | Remote `ai.todoist.net/mcp`, OAuth; ~55 tool files; `outputSchema`, annotations, an MCP App (d) [td-mcp] [td-ai] [td-apps] | `delete-object` confirms at run time; no dry run, no undo endpoint (d) [td-del] [td-openapi] | URL scheme, CLI `td`, Zapier (d) [td-url] [td-cli] [td-zap]; Shortcuts (s) | iCal per project, daily backups, CSV (d) [td-feed] |
| **TickTick** | REST `open/v1`; token or OAuth (d) [tt-api] | Date ranges only; none (d) | — (d) | Remote, OAuth or token, 54 tools incl. focus and habits (d) [tt-mcp] | — (d) | Shortcuts "Start Focus", URL scheme, Zapier, IFTTT (d) [tt-sc] [tt-url] [tt-zap] | List subscription URL, backups (d) |
| **Motion** | REST v1, `X-API-Key`; 12 req/min for one person (d) [mo-start] [mo-rate] | Cursor paging, no "since"; none (d) | — (d) [mo-llms] | No official server (d) | — | Zapier (actions only), Make, Siri (d) [mo-zap] | — (d) |
| **Reclaim** | OpenAPI v0.1, ~490 paths; OAuth or API key (d) [re-spec] | Changelog by id, no cursor; none (d) | Scheduling links only, `x-reclaim-signature-256` (d) [re-hooks] | Remote, OAuth, 28 tools, MCP Apps widgets, Claude "verified" (d) [re-claude] [re-apps] | **Preview Mode**: `get_pending_changes`, `apply_changes`; no undo (d) [re-mcp] | Official Raycast, Zapier, Make (d) [re-ray] | Team analytics export (d) |
| **Sunsama** | None; asked for since 2019 (d) [su-api] | — | — | Remote, OAuth 2.1 with client metadata documents; names unpublished (d) [su-mcp] | None in MCP; Sunny's 24 h undo is in-app (d) [su-sunny] | URL scheme, Zapier actions (d) [su-url] | CSV or JSON; no ICS out (d) [su-set] |
| **Akiflow** | None (d) [ak-api] | — | Zapier triggers only (d) [ak-zap] | Remote, OAuth, "19 actions" (d) [ak-mcp] | None; a 30-day trash (d) | Zapier, IFTTT, Siri on Watch (d) | — |
| **Morgen** | REST v3, `ApiKey` (d) [mg-auth] | `updatedAfter` on tasks; none; 300 points per 15 min, `RateLimit-*` (d) [mg-tasks] [mg-rate] | — (d) | Remote beta (25 Nov), OAuth, 24 tools, no annotations (d) [mg-log] [mg-card] | Only "Confirm with the user before any write" (d) [mg-skill] | Zapier (d) | — (s) |
| **FlowSavvy** | REST, key or OAuth, Pro; one OpenAPI for API and MCP (d) [fs-openapi] | `modifiedAfter` + page token; none (d) | None; Zapier polls (d) | Remote, OAuth, "all the same operations as the API" (d) [fs-mcp] | None; `POST /api/recalculate` answers 204 (d) | Zapier beta (d) | No ICS or CSV (d) [fs-export] |
| **Amie** | None public (d) | — | Early access; no signing documented (d) [am-log] | Remote, OAuth 2.1; names unpublished (d) [am-mcp] | — (d) | — | Notes and transcripts as files (d) |
| **Structured** | None (s) | — | — | Remote, OAuth; Claude directory, ChatGPT app (d) [st-mcp] | Review only inside the app (d) | App Shortcuts, ~40 presets, Siri over App Intents (d) [st-sc] | JSON on Apple devices (d) [st-exp] |
| **Tweek** | REST v1; key or OAuth with PKCE (d) [tw-api] | Cursor paging, no "since"; none (d) | — (d) | Remote, OAuth, 12 tools (4 bulk); `structuredContent` on every tool (d) [tw-mcp] | — (d) | Community Raycast (d) | — |
| **Routine** | None: "not been opened to the public yet" (d) [ro-api] | — | — (d) | **Local** `127.0.0.1:8765/mcp`, a per-install bearer token (d) [ro-mcp] [ro-log] | Not documented | Zapier (one action), Shortcuts, Siri (d) | PDF, HTML, Markdown (d) |
| **SkedPal** | None (d) [sk-docs] | — | Zapier triggers (d) | None; Zapier hosts one (s) | — | Zapier incl. "Update Schedule"; email-to-task (d) [sk-zap] [sk-mail] | None, "until we implement" one (d) [sk-export] |
| **Trevor AI** | None (d) [tr-docs] | — | Inbound from Todoist only (d) | None (d) | In-app preview and confirm (d) | — | CSV, GDPR export (d) |
| **Notion** (+ Calendar) | REST; token or OAuth; 180–600 req/min (d) [no-limits] | `last_edited_time` filters; none (d) | Yes, `X-Notion-Signature`, up to 8 retries (d) [no-hooks] | Remote, OAuth; ~71 tools incl. 8 calendar tools, no free-slot tool (d) [no-mcp] [no-cal] | `user_confirmed` on delete; `notion-restore-version` previews, then reverts a page (d) [no-pages] | Zapier, CLI `ntn` (d) | HTML, Markdown, CSV (d); Calendar has no public API (d) [nc-int] |
| *Toggl Track* (reference) | REST v9, token; `X-Toggl-Quota-*` (d) [tg-api] | `since`, deleted rows included (d) [tg-te] | Yes, `X-Webhook-Signature-256` (d) [tg-hooks] | For Toggl 2.0 only: remote or local (d) [tg-mcp] | MCP `dry_run` checks input; `confirm_token` (d) [tg-mcp] | Shortcuts start/stop, CLI, Zapier (d) [tg-sc] | iCal (paid, 2 weeks), CSV/XLSX/PDF (d) [tg-ical] |
| **learning-curve** (c) | HTTP on localhost, no auth | None; `ETag` on feeds only | None; SSE for Focus | Local stdio, 6 tools | Dry run with rule warnings; undo only in the UI | `learningcurve://` on the Mac | ICS feeds, zip, JSON |

**Patterns in the big calendar APIs that rivals build on:**

- **Google Calendar.** A `nextSyncToken` arrives on the last page, and an invalid token answers 410, which "should
  trigger a full wipe" and a new full sync (d) [g-sync]. `events.watch` channels post bodiless pings with
  `X-Goog-Channel-Token` and do not renew themselves (d) [g-push]. `If-Match` answers 412 and `If-None-Match` answers 304
  (d) [g-etag]. The Calendar MCP server has 9 tools on `/mcp/v1`, `suggest_time` among them, and 8 on `/mcp/v1self`,
  which has no `delete_event` (d) [g-cal-mcp].
- **Microsoft Graph.** `calendarView/delta` with a `deltaLink`, and 410 means a full resync (d) [ms-delta]. Subscriptions
  last under 7 days, carry `clientState`, and must answer within 3 s or face retries for 4 h (d) [ms-hooks].
  `transactionId` keeps a retried create from making a second event (d) [ms-event].
- **Standard Webhooks.** Three headers (`webhook-id`, `webhook-timestamp`, `webhook-signature`). HMAC-SHA256 over
  `id.timestamp.payload`, and `webhook-id` doubles as the idempotency key (d) [sw-spec].

#### Conclusion

Remote MCP with OAuth is now table stakes: twelve of the 16 products checked here serve it. (The landscape note's C16 also
counted twelve, over a wider set that included study apps.) REST is no longer the norm: Sunsama, Akiflow, Amie and Structured offer MCP and no REST at all. The rivals' tools are thin wrappers
over tasks and events. A few add a planner's reasoning: Reclaim (`get_at_risk_tasks`, `find_open_time`, Preview Mode,
`focus_stats`) and Todoist (`get-project-health`, `get-productivity-stats`, `find-activity`) are the two to watch.

## 4. What no rival offers in its API

| Capability | Closest rival, and how far | learning-curve | Exposed? |
|---|---|---|---|
| Undo of a stored change | No planner. Todoist has only Sync flags for a client's own undo (d) [td-openapi]; Sunsama's undo is in-app (d) [su-sunny]. Notion, a workspace, restores a page version after a dry first call (d) [no-pages] | `services.plans.travel`, 100 steps | No (A1) |
| A finish date as a range | None. Todoist's MCP gives a project status word (d) [td-health]; Reclaim gives `atRisk` and a reason (d) [re-spec]; Motion gives `schedulingIssue` (d) [mo-task] | p50–p90 in `accuracyReport` | Yes |
| Re-plan options with their cost | None. FlowSavvy recalculates and answers 204 (d) [fs-openapi]; SkedPal's "Update Schedule" returns nothing (d) [sk-zap]; Reclaim stages one proposal (d) [re-mcp] | `rebalance_calendar` options; catch-up scenarios | Re-balance yes; catch-up no (A2) |
| A dry run that names broken plan rules | Reclaim's Preview Mode shows staged changes, with no rule warnings stated (d) [re-mcp]; Toggl's `dry_run` "validates input" (d) [tg-mcp] | `preview_update`: budget, holidays, weekends, overlaps, deadlines, finished sessions | Yes |
| Lateness in days against a deadline and against the plan | None; the rivals give a word or a flag (above) | `scheduleStatus`: three gaps | No (A3) |
| A weekly hour budget as a field an agent can set | None | `plan.budget` change | Yes |
| History whose steps are replayable changes with their source | Notion lists changes with who made them (d) [no-changes]; Todoist has an activity log (d) [td-act] | `HistoryStep` with `change` and `source` | No (A1) |

#### Conclusion

Of the seven rows, three already reach agents in full, and one in part: the re-balance does, the catch-up options do not.
Three do not reach them at all: undo, lateness in days, and the history of changes. Each is S, and each turns "no rival
offers it" from a claim about the UI into a claim about the API. Undo is the cleanest: the rivals that let an agent
write offer at most a trash.

## 5. Standards: what changed since 23 Nov 2026

- **MCP specification.** No new revision; 2026-07-28 is current. The draft changelog has two minor items: it moves the
  Client ID Metadata Document reference to `-03` and restores `_meta` on a few types (d) [mcp-draft]. A post dated 11
  Nov announces "A More Predictable Release Cycle for MCP" (d) [mcp-blog]. A Microsoft guide puts the next revision on
  2027-03-30 (s).
- **SDKs.** `@modelcontextprotocol/sdk` 1.32.2 and `@modelcontextprotocol/server` 2.4.0 both came out on 23 Oct, and
  `@modelcontextprotocol/ext-apps` 2.1.0 on 27 Oct. Nothing has been published since (d) [npm-sdk] [npm-server]
  [npm-ext].
- **Not new, but missing from the 23 Nov note:**
  - **MCP Apps.** Extension `io.modelcontextprotocol/ui`. A tool names its view in `_meta.ui.resourceUri`, the view's
    type is `text/html;profile=mcp-app`, and "tool behaves as standard tool (text-only fallback)" where a host lacks
    support (d) [mcp-apps-spec]. ChatGPT, Claude, VS Code and Goose render it (d) [ext-apps]. Claude Desktop runs the
    example servers locally over stdio. App tools, entry points and embedded sites need a remote server (d)
    [claude-apps].
  - **Tasks.** In 2026-07-28, tasks became an extension (`io.modelcontextprotocol/tasks`) that a client polls with
    `tasks/get` (d) [mcp-changelog]. It matters only if a re-balance with `options` grows slow.
  - **The Claude directory's review rules.** A tool needs a `title` and "`destructiveHint: true` for tools that modify
    or delete data". Reads and writes must be separate tools, errors must be actionable, and responses "reasonably
    sized" (d) [claude-review].
- **ChatGPT Apps SDK.** On 30 Nov, remote MCP apps move to widget origins derived from the server URL, before 15 Dec.
  Earlier entries: on 6 May the docs began recommending `outputSchema`, and on 26 May ChatGPT began reading server
  instructions (d) [oai-log]. None affects a local server.
- **Google Calendar.** On 24 Nov the MCP server went GA. It "supports user approvals through MCP form elicitation on
  /mcp/v1" and offers `/mcp/v1self` "for MCP hosts that don't support form elicitation" (d) [g-cal-notes]. From 1 Feb
  2027, outside AI agents must use the MCP servers or the CLI. "Apps and integrations that are not AI agents … are not
  affected" (d) [g-cal-notes], so the Google sync in `plan-data/src/google` is unaffected. Do not mark its OAuth client
  as agentic.
- **Microsoft Graph.** A `calendar: delta` method went GA in October, and `calendar.sharingLevel` is in preview in
  November (d) [ms-new]. Neither changes this repository.
- **Standard Webhooks.** v1.3.0 (17 Nov) adds endpoint verification. v1.4.0 (2 Dec) adds `v2a`, an Ed25519 signature
  over a hash that includes the endpoint id (d) [sw-rel]. The site says MCP Events delivery is built on the spec (d)
  [sw-site].

#### Conclusion

Nothing since 23 Nov forces work. Two facts change what is easy. MCP Apps work from a local stdio server in Claude
Desktop, so a visual, priced re-plan in the chat does not wait for public HTTPS. Google now confirms MCP writes by
elicitation, which settles the design of A19 once the SDK moves.

## 6. Candidates, mapped onto this code

Each candidate is a route, a tool or a domain function behind them. Every write still goes through `preview` and
`apply` of an update, or through the history (undo and redo are not edits, by `CLAUDE.md`).

**A1. History over the API: list, since, undo, redo.** *Edge* for undo, *catch-up* for "since".
- Rivals: §4. For "since": Todoist `sync_token` and activity log, Toggl `since`, Morgen `updatedAfter`, FlowSavvy
  `modifiedAfter`, Notion `notion-get-version-changes`, Google `syncToken`, Graph delta (all d).
- Here (c): `services.plans.travel(actor, cursor)` and `PlanView.history`; the planner calls `travelPlanHistory`
  (`apps/web/src/server/plan.ts`).
- Build: MCP `get_history(since?)` returns steps (`at`, `subject`, `source`, `change`) and the `cursor`. `undo` and
  `redo` take the `revision` the caller read and refuse when the plan moved. Over HTTP: `GET /api/plan-history?since=` and
  `POST /api/plan-history { to, revision }`. Files: `apps/mcp/src/tools.ts`, `server.ts`, a new route.
- Limits: the history keeps 100 steps (`HISTORY_LIMIT`), lives in the untracked `history.json`, and starts over when
  `edits.json` changes outside it (`historyFor`). A `since` older than the first step should say where the history
  starts.
- Option (S–M): a step source for agents, so the timeline says "by an assistant", as Sunsama marks agent comments
  "via <app>" (d) [su-thread]. `StepSource` holds only calendar apps today.
- Effort **S**. Depends on nothing.

**A2. Catch-up options for agents.** *Edge.*
- Here (c): `catchUpScenarios`, `planOutlook` and `withMoves` (`insights/replan.ts`). Each scenario is already one
  `events.move` change (`CatchUpDialog.tsx`, line 89). The options and their outlook are put together in the dialog
  (lines 68–71).
- Build: move that assembly into `insights` as `catchUpOptions(plan, now)`, used by the dialog and by a tool
  `get_catch_up` and `GET /api/plan-catch-up`. Per option: an `update` ready for `preview_update`, the number of moves,
  `unplaced`, and the outlook (missed, finish, deadline margin, heaviest week, weeks over budget), beside "keep as is".
- `docs/reschedule-research.md` (6 Dec) asks for a verdict before the options. When it lands, the tool returns that
  same verdict.
- Effort **S**.

**A3. Lateness in days, and the dashboard's numbers.** *Edge* (the gaps), *catch-up* (stats).
- Rivals: Reclaim `get_at_risk_tasks` with `NO_TIME_BEFORE_DUE` or `NO_OPEN_TIME_LEFT` (d) [re-claude] [re-spec].
  Todoist `get-project-health` (d) [td-health], plus `tasks/completed/stats` and `get-productivity-stats` (d)
  [td-user]. Reclaim `focus_stats` (d).
- Here (c): `scheduleStatus`, `planStats`, `studyStreak` and `weekLoads` serve only the dashboard and the timeline.
- Build: a `status` block per course in the accuracy report (`insights/accuracy-report.ts`) with the three gaps in
  days, and `GET /api/plan-stats`.
- Effort **S**. Land it with Stage 1 Q7 (one pace per course), so the API does not give two dates for one course.

**A4. Typed results: `outputSchema` and `structuredContent`.** *Catch-up.*
- Rivals: Todoist (d) [td-ai], Tweek on every tool (d) [tw-mcp]. OpenAI recommends it (d) [oai-log].
- Here (c): every result is text (`json()` in `server.ts`). This is llm-integration §10 item 3.
- Build: a schema for `reportPreview`, the accuracy report and the re-balance answer, kept beside the code that makes
  each (`protocol/`, `insights/`, `rebalance/`). `json()` returns the text and the object. A test checks each result
  against its schema, because a client validates it.
- Effort **S**.

**A5. `destructiveHint: true` on `apply_update`.** *Catch-up.*
- The Claude directory asks for it on "tools that modify or delete data", and Claude "can use these hints to decide
  when to ask the user for confirmation" (d) [claude-review]. Today the hint is `false` (c), though an update can remove
  events and calendars. llm-integration §4.4 argued `false` was defensible because of the trash and undo. The directory
  text settles it the other way, and the tool's own description already asks for the person's agreement.
- The same page asks to "Keep responses reasonably sized for the task" (d) [claude-review]. `get_plan` without filters
  still answers the whole plan (c); llm-integration §4.4 proposed a default window (this week's Monday, 8 weeks), stated
  in the description. It is the same kind of one-tool fix, so it ships with A5.
- Effort **XS**: one line and a test; **S** with the default window.

**A6. Find free time, inside the budget.** *Catch-up, with an edge.*
- Rivals: Reclaim `find_open_time` (d), Google `suggest_time` (d) [g-cal-mcp], Akiflow's find-time (d) [ak-mcp]. None
  of them says whether the slot keeps the week inside a budget.
- Here (c): `freeSlots` answers `inside` (a week the session fits without passing the budget) and `sooner` (an earlier
  week, with its hours over budget). It keeps clear of the busy calendar. The event dialog uses it.
- Build: a use case on the busy service, which holds the busy feed. Then a tool `find_free_time(minutes, from?, days?)`
  and `GET /api/free-slots`.
- Effort **S**.

**A7. Bind the apply to its preview.** *Catch-up.*
- Rivals: Google `If-Match` → 412 (d) [g-etag]. Toggl's MCP answers `confirm_required` with a `confirm_token` (d)
  [tg-mcp]. Todoist never runs a command `uuid` twice (d) [td-sync]. Graph has `transactionId` (d) [ms-event].
- Here (c): `apply` re-reads the plan and retries once on a conflict. An update previewed on one revision can therefore
  be applied to a newer one without a word. `save` already takes the expected revision.
- Build: `preview_update` and `?dry` return `revision`. `apply_update` and `POST /api/plan-update` take it (as
  `If-Match` over HTTP) and answer 412 when it moved. `GET /api/plan` sends an `ETag` and answers 304. A retried apply
  then fails instead of adding twice, so no separate idempotency key is needed. Files: `plan-service/.../plans.ts` (an
  optional `expected`, with no silent retry when it is given), `protocol/update.ts`, the MCP server, two routes.
- Effort **S–M**.

**A8. Quick add from one line.** *Catch-up.*
- Rivals: Todoist `POST /api/v1/tasks/quick` (d) [td-tasks]. SkedPal reads durations and dates from a title or an
  email (d) [sk-mail]. TickTick has no such endpoint (d).
- Here (c): `parseQuickEvent` in ru, en and es feeds the command palette.
- Build: `POST /api/plan-quick { text, calendar? }` (with `?dry`). It parses the text, builds one `event.add`, and runs
  the same preview and apply as `plan-update`. It needs no new kind of edit. It gives Shortcuts or Raycast a one-line
  capture once the phone reaches the Mac (D2).
- Effort **S**.

**A9. A plan change stream.** *Catch-up.*
- Rivals: signed webhooks at Todoist, Notion, Toggl and Reclaim (d). MCP 2026-07-28 has `subscriptions/listen` (d)
  [mcp-changelog].
- Here (c): `afterSave` tells the sync and the focus feed after each save (`plan-service/src/services/create.ts`).
  `GET /api/focus/events` is the SSE pattern. The page polls `revision` to see writes from the MCP process.
- Build: `GET /api/plan/events`, an event with the new revision and the steps since it. It fires on `afterSave`, plus
  a revision poll for writes made by another process. Readers: the Mac app, a local script.
- Effort **S**.

**A10. Re-balance and catch-up over HTTP.** *Edge.*
- Here (c): the re-balance is a server function (`apps/web/src/server/reschedule.ts`) and an MCP tool. It has no
  route, so an agent that follows the HTTP prompt in `ReaderAssistant.tsx` cannot ask for it.
- Build: `POST /api/plan-rebalance` over `services.rebalance`. Move the tool's argument reader
  (`apps/mcp/src/rebalance-args.ts`) into `plan-service/src/parse.ts`, so both adapters read the arguments alike.
- Effort **S**.

**A11. Prompts for the common asks.** *Catch-up.*
- Here (c): one prompt, `change_plan`. llm-integration §4.4 proposes `review_week`, `catch_up` and `add_course(url)`.
  Morgen publishes an agent `SKILL.md` (d) [mg-skill]. Todoist's CLI installs a skill into each agent (d) [td-cli].
- Build: `review_week` and `catch_up` now, naming A2's tool. `add_course(url)` after course-intake I1.
- Effort **S**.

**A12. Logged time as CSV.** *Catch-up.*
- Rivals: Toggl (CSV, XLSX, PDF), Sunsama (CSV or JSON), Trevor (CSV) (d).
- Build: `GET /api/plan-log.csv`, one row per session: day, course, kind, planned and real minutes, done or skipped.
  The rows come from `insights`, which already walks them for accuracy.
- Effort **S**.

**A13. `POST /mcp` in the web server, localhost first.** *Catch-up.*
- Routine serves MCP on `127.0.0.1:8765/mcp` with a per-install token (d) [ro-mcp]. That is llm-integration §4.3,
  stage 1, applied here.
- It puts the Focus tools in-process (A14) and is the base of A20. The SDK's web-standard transport fits a TanStack
  route (llm-integration §4.3).
- Effort **M**. It needs no address. The tailnet (D2) extends it to the owner's devices.

**A14. Focus tools for agents.** *Catch-up.*
- Rivals: TickTick writes focus records (d) [tt-api]. Sunsama starts and stops a timer (d) [su-mcp]. Reclaim has
  `start_task`, `stop_task` and `log_task` (d) [re-claude]. Toggl starts and stops (d).
- Here (c): `FocusService` is served at `/api/focus`. The focus feed lives in the web process, so a press from the
  stdio server would not reach the open screens.
- Effort **S** after A13, **M** before it (as an HTTP call to the running server).

**A15. The priced re-plan as an MCP App.** *Edge.*
- Rivals: Reclaim draws calendar widgets (RSVP, reschedule, suggested times) (d) [re-apps]. Todoist draws a task list
  (d) [td-apps]. Neither shows options with their cost.
- Build: a `ui://` view of A2's options and the re-balance options (finish, heaviest week, weeks over budget, moves).
  Its Apply calls `apply_update` through the host. It needs `@modelcontextprotocol/ext-apps` in the catalog and a
  single-file HTML build. It follows rb V1–V3 and the reschedule verdict.
- Effort **M–L**. Depends on A4.

**A16. Shortcuts and App Intents in the Mac app.** *Catch-up.*
- Rivals: Toggl (start, stop, reports), TickTick (Add Task, Start Focus), Structured (App Shortcuts, Siri over App
  Intents), Routine (d).
- Build: "Start the next session", "Finish" and "Today" as App Intents over `FocusKit`. The iPhone app (phone-reach P6)
  can reuse them later.
- Effort **M**. The iPhone half waits on D3.

**A17. Feed polish: RFC 7986 `COLOR` and `CATEGORIES`.** *Catch-up* (calendar-integration §3.4). Effort **S**. The
value is low, because no vendor documents reading either property.

**A18. An OpenAPI document of `/api/*`.** *Catch-up.* FlowSavvy describes both its API and its MCP with one
`openapi.json` (d) [fs-openapi]. Reclaim and Todoist publish theirs too (d). It pays only once a tool that reads OpenAPI
is in use. Effort **S–M**.

**A19. Confirmation by elicitation.** *Catch-up.* Google does it (§5). Todoist confirms deletes at run time (d)
[td-del]. Notion asks for `user_confirmed` (d) [no-pages]. This is llm-integration §10 item 7. Effort **M**, blocked by
the move to the v2 SDK. Until then, A5 is the fallback.

**A20. A remote MCP with OAuth, then a directory listing.** *Catch-up* (12 products, §3). This is Stage 5 item 3.
Effort **L**, blocked by an address outside the laptop and a login (D1, D2).

**A21. Signed webhooks out.** *Catch-up* (Todoist, Notion, Toggl, Reclaim). Use Standard Webhooks v1.4 (d) [sw-spec].
Effort **M**, blocked by the lack of a receiver that can reach the server; on localhost, A9 does the job.

Not recommended on its own: an idempotency key, because A7 covers retries. `llms.txt` stays as llm-integration §7 left
it.

#### Conclusion

Twelve of the 21 candidates are S or less and need only adapters and existing domain functions. Two need a small domain
change: `catchUpOptions` (A2) and an `expected` revision on `apply` (A7). Everything that needs an address or a login is
at the end of the list.

## 7. Ranking

Ranked by value to the owner and to competitiveness, divided by effort on this code. Value is H, M or L for the owner
and then for the market.

| # | Item | Kind | Effort | Value (owner / market) | Blocker | Stage in `competitive-direction.md` |
|---|---|---|---|---|---|---|
| 1 | A1 History: list, since, undo, redo | edge | S | H / H | — | Stage 2, beside rb V3 (the change list) |
| 2 | A2 Catch-up options for agents | edge | S | M / H | — | Stage 2 (priced re-plans) |
| 3 | A5 `destructiveHint: true` on apply, a default window on `get_plan` | catch-up | XS–S | M / M | — | Stage 1: a fix |
| 4 | A3 Lateness in days, stats | edge | S | M / H | with Q7 | Stage 2 (honest dates) |
| 5 | A4 Typed results | catch-up | S | M / M | — | Polish; before A15 |
| 6 | A6 Free time inside the budget | catch-up | S | M / M | — | Polish |
| 7 | A7 Apply bound to its preview | catch-up | S–M | M / M | — | Polish (data safety) |
| 8 | A10 Re-balance over HTTP | edge | S | L / M | — | Stage 2 |
| 9 | A8 Quick add | catch-up | S | M / L | D2 for the phone | Stage 1, with ph P2 |
| 10 | A9 Plan change stream | catch-up | S | L / M | — | Polish |
| 11 | A11 Prompts | catch-up | S | M / L | I1 for `add_course` | Polish |
| 12 | A12 Logged time as CSV | catch-up | S | L / L | — | Polish |
| 13 | A13 `POST /mcp` on localhost | catch-up | M | M / M | — | Move from Stage 5 to after Stage 2 |
| 14 | A15 The priced re-plan as an MCP App | edge | M–L | M / H | A4 | Stage 2, after rb V1–V3 |
| 15 | A14 Focus tools for agents | catch-up | S after A13 | L / M | A13 | Stage 4 |
| 16 | A16 App Intents in the Mac app | catch-up | M | M / L | D3 for the iPhone | Stage 5, with ph P5–P6 |
| 17 | A17 `COLOR` and `CATEGORIES` | catch-up | S | L / L | — | Polish |
| 18 | A18 OpenAPI | catch-up | S–M | L / L | a consumer | Not now |
| 19 | A19 Elicitation | catch-up | M | M / M | v2 SDK | Stage 5 |
| 20 | A21 Webhooks out | catch-up | M | L / M | an address | Stage 5 |
| 21 | A20 Remote MCP with OAuth | catch-up | L | M / H | D1, D2, a login | Stage 5 |

**Easy and interesting: do first** (S or less, no blocker). Items 1 to 5 can ship as one design spec and one pass, since
they touch the same two MCP files and three new routes:

1. A1, history over the API: the only "no planner offers it" item that is not exposed at all.
2. A2, the catch-up options as updates with their cost.
3. A5, one annotation that lets Claude ask before an apply, and a `get_plan` that answers a window, not the whole plan.
4. A3, lateness in days in the accuracy report.
5. A4, typed results, which A15 also needs.
6. Then A6 (free time), A10 (re-balance over HTTP), A9 (the change stream) and A12 (CSV). A7 is S–M but protects data,
   so it goes next.

**Worth it, but blocked:**

- A20, a remote MCP with OAuth and a listing: needs an address outside the laptop and a login (D1, D2). A13 is its
  first half and is not blocked.
- A21, webhooks out: needs a receiver that can reach the server, or the server on a public address.
- A19, elicitation: needs the v2 SDK, and a client that declares form elicitation.
- A14 waits on A13. A8's phone use waits on D2. `add_course` in A11 waits on I1. The iPhone half of A16 waits on D3.

#### Conclusion

The best ratio is not in reaching more clients. It is in letting the clients that already connect see what only this
planner computes. One S pass (A1–A5) turns undo, catch-up options and lateness in days into API facts. It also brings
the MCP server up to what the Claude directory and two rivals already do. The remote endpoint stays the big catch-up
item, gated as Stage 5 says.

## 8. Decisions for the owner

| | Decision | Recommended | Gates |
|---|---|---|---|
| E1 | May an agent undo? Any step, or only the steps an agent made? | Any step, given the revision it read; also mark agent steps in the timeline | A1 |
| E2 | Mark `apply_update` destructive, so Claude may ask before each apply? | Yes | A5 |
| E3 | Move a localhost `POST /mcp` ahead of Stage 5? | Yes, after Stage 2 | A13, A14, A15 |
| E4 | Keep every route on localhost or the tailnet, with no API token, until D1? | Yes; add a token only with a public address | A20, A21 |

## Method and limits

### Method

I read the routes, the MCP server, the services and the domain functions they call at `5c15ed8`, plus the notes listed
at the top. Four helper agents read the vendors' pages in parallel from one brief (auth, sync, webhooks, MCP, no-code,
export, distinctive), using WebSearch in standard mode and WebFetch, and returned marked findings with URLs. I read the
MCP specification pages, the MCP blog index, the ext-apps README and specification, Claude's MCP Apps and review pages,
OpenAI's Apps SDK changelog and Google's Calendar MCP reference and release notes myself. I read npm's registry JSON for
three packages with `curl`. I re-read Reclaim's MCP overview and Google's release notes to confirm the two claims the
ranking leans on. Nothing was posted, no account was created, the app was not called, and no file other than this note
was written.

### Exact queries (WebSearch, standard mode)

- Mine: `Model Context Protocol specification changelog December 2026`; `MCP Apps extension interactive UI ui://
  resources specification modelcontextprotocol ext-apps`; `modelcontextprotocol typescript-sdk v2 release 2026`; `Claude
  connectors directory submission requirements remote MCP server OAuth review guidelines`; `OpenAI Apps SDK changelog
  ChatGPT apps November 2026`; `Google Calendar MCP server official developers.google.com suggest_time tool`.
- Todoist, TickTick, Toggl, Notion: `engineering.toggl.com docs api v9 rate limits time entries`; `Toggl Track webhooks
  API signature X-Webhook-Signature-256 engineering.toggl.com`; `Toggl Track MCP server official`; `TickTick Open API
  developer documentation OAuth scope tasks:read tasks:write`; `docs.toggl.com MCP server Toggl setup tools CLI`;
  `Notion MCP supported tools list notion-search notion-fetch notion-create-pages developers.notion.com`; `Notion
  Calendar API developers integration public API`; `"Toggl 2.0" Toggl Track Toggl Focus relationship announcement`;
  `Todoist help calendar feed iCal subscribe todoist.com/help`; `Todoist Zapier integration triggers actions`; `TickTick
  help Siri Shortcuts URL scheme ticktick://`; `TickTick backup export CSV help.ticktick.com`; `TickTick Zapier triggers
  actions "TickTick" integration`; `TickTick IFTTT applets triggers actions`; `engineering.toggl.com reports api v3
  summary detailed weekly time_entries export`; `engineering.toggl.com webhooks event filters entity action time_entry
  created updated`; `Toggl Track webhooks retries failed deliveries disabled subscription "webhooks"`; `Toggl Track
  export account data workspace JSON CSV support.toggl.com`; `Toggl Track Siri Shortcuts iOS start timer shortcut`;
  `Toggl Track calendar integration iCal feed export`; `Todoist help Apple Shortcuts Siri actions`; `Todoist Raycast
  extension official integration`; `Todoist app in ChatGPT apps directory OR Claude connectors directory Todoist`;
  `Notion help export workspace Markdown CSV HTML PDF`; `Notion CLI ntn developers.notion.com workers command line`;
  `Notion iOS Apple Shortcuts actions App Intents help`; `TickTick connector Claude directory OR ChatGPT app TickTick MCP
  announcement`; `Notion MCP ChatGPT app directory Claude connector directory Notion MCP Apps interactive UI`; `Toggl
  Track Make integration OR n8n Toggl node official triggers actions`.
- Motion, Reclaim, Sunsama, Akiflow: `Motion usemotion MCP server`; `Reclaim.ai MCP server`; `site:help.usemotion.com API
  key`; `usemotion.com MCP Claude ChatGPT connector Motion AI`; `Motion usemotion Zapier integration triggers actions`;
  `site:help.usemotion.com webhook OR export OR iCal OR "Apple Shortcuts"`; `"usemotion" MCP server official Motion AI
  employees Claude connector 2026`; `Reclaim.ai official MCP mcp.reclaim.ai help article`; `site:help.reclaim.ai API key
  developer`; `Reclaim.ai API documentation api.app.reclaim.ai swagger developer settings`; `reclaim.ai blog MCP apps
  Claude ChatGPT interactive 2026`; `site:help.sunsama.com API`; `Sunsama MCP tools list create_task timebox "Sunsama"
  MCP server tool names`; `site:help.sunsama.com export OR iCal OR "calendar feed" OR shortcuts OR raycast OR zapier`;
  `roadmap.sunsama.com changelog MCP server`; `Akiflow MCP server Claude ChatGPT`; `Akiflow help center MCP API Zapier
  URL scheme`; `site:product.akiflow.com help API OR Zapier OR "URL scheme" OR Shortcuts OR Raycast OR export`;
  `Akiflow help export data CSV OR "Apple Shortcuts" OR Raycast OR "akiflow://"`; `claude.com connectors directory
  Akiflow OR Reclaim OR Sunsama OR Motion`; `"mcp.akiflow.com" tools list`; `"mcp.reclaim.ai" tools`;
  `"api.sunsama.com/mcp" tools timebox_a_task_to_calendar`; `usemotion.com blog OR changelog "MCP" Motion AI Employees
  agents Claude integration`; `usemotion.com help export tasks CSV data`.
- Morgen, FlowSavvy, Amie, Structured, Tweek: `Morgen API docs developer tasks events rate limit API key`; `Morgen MCP
  server tools Claude ChatGPT connector morgen.so help`; `Morgen calendar Raycast extension OR Zapier OR "Apple
  Shortcuts" site:morgen.so`; `Morgen API OAuth third-party developers docs.morgen.so webhook`; `Morgen calendar export
  tasks data OR "calendar feed" OR ics morgen.so help`; `FlowSavvy API MCP server tools help.flowsavvy.app`; `FlowSavvy
  "MCP" connect Claude ChatGPT FlowSavvy tasks schedule`; `site:help.flowsavvy.app API`; `FlowSavvy export calendar
  iCal feed subscribe OR export tasks CSV`; `Amie webhooks early access meeting notes payload amie.so`; `Amie calendar
  Zapier OR Raycast OR "Shortcuts" OR "API key" amie.so`; `"mcp.amie.so" tools`; `Amie connector claude.ai directory OR
  chatgpt.com apps Amie calendar notes`; `help.structured.app MCP connect server Claude ChatGPT how to`; `Structured app
  Shortcuts URL scheme structured:// x-callback help.structured.app`; `"mcp.structured.app" tools`; `Structured daily
  planner Apple Shortcuts Siri App Intents "Structured" help article`; `Structured app "structured://" URL scheme`;
  `Structured daily planner public API developers REST "Structured Cloud"`; `Tweek calendar API quota reads writes per
  month free paid plan`; `Tweek weekly planner export iCal feed OR Zapier OR Shortcuts OR Raycast`.
- Routine, SkedPal, Trevor, the calendar APIs: `SkedPal API`; `SkedPal MCP server OR "SkedPal" webhook OR "SkedPal" iCal
  feed export calendar`; `Trevor AI API MCP Zapier integration trevorai.com`; `Routine routine.co MCP server tools list
  GitHub CLI`; `"Trevor AI" zapier OR "API" OR "MCP" OR "Claude" trevorai`; `routine.co Zapier OR Raycast OR "URL
  scheme" OR "ical" Routine planner`; `trevorai.com Trevor AI changelog 2026 new features`; `"Trevor AI" planner "MCP"
  OR "public API" OR "Zapier" OR "webhook"`; `SkedPal what's new 2026 release notes AI Skyler`; `Microsoft Graph
  changelog Calendars v1.0 November 2026`; `Routine planner routine.co MCP connector Claude directory OR "ChatGPT app" OR
  "remote MCP"`.

### What could not be accessed, or came only from a snippet

- Claude directory pages for TickTick, Akiflow, Sunsama and Structured returned 404 or 403. Their listings rest on the
  vendors' own help pages. `docs.reclaim.ai` does not resolve.
- JavaScript shells: `developer.ticktick.com` (the Markdown file was read instead), FlowSavvy's API docs (its
  `openapi.json` was read instead), ChatGPT app pages, Microsoft's Graph changelog (its RSS feed was read, about the
  first 200k characters).
- Not found (404): `engineering.toggl.com/docs/` and three of its subpaths, Zapier pages for Amie, Trevor AI and
  "toggl", Tweek's pricing page, Routine's Zapier blog post, Akiflow's API request page.
- Too large for WebFetch: Todoist's `openapi.json` (about 1.5M characters) and Reclaim's Swagger file (about 1.1 MB)
  were read by piping `curl` into a search, with nothing saved. Some pages were cut at 100k characters (Todoist
  `projects.md`, Notion `post-search.md` and its changelog, Akiflow's changelog for 24 Sep and 8 Oct).
- Snippet only: Structured having no REST API; Todoist's Shortcuts and Raycast pages; Zapier's SkedPal MCP; the next
  MCP revision date (a Microsoft guide).
- Not checked: n8n for every vendor; Make for Todoist, TickTick and Notion; Raycast for TickTick, Toggl and Notion.

### Limits

- Tool names are unpublished for Sunsama, Akiflow, Amie, Structured, FlowSavvy and Routine, so their write and review
  behaviour is what their help pages say. Todoist's tool count (about 55) is a count of source files, not a published
  number.
- Reclaim's Preview Mode is documented as staging changes for review. Whether it reports rule warnings was not stated,
  so §4 counts it as a partial match only.
- Toggl's MCP serves Toggl 2.0, not Track. Its `dry_run` and `confirm_token` are a pattern, not a Track feature.
- Every effort is an estimate from reading the code. Nothing was built or run.

[mcp-changelog]: https://modelcontextprotocol.io/specification/2026-07-28/changelog
[mcp-draft]: https://modelcontextprotocol.io/specification/draft/changelog
[mcp-blog]: https://blog.modelcontextprotocol.io/
[mcp-apps-spec]: https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx
[ext-apps]: https://github.com/modelcontextprotocol/ext-apps
[npm-sdk]: https://registry.npmjs.org/@modelcontextprotocol/sdk
[npm-server]: https://registry.npmjs.org/@modelcontextprotocol/server
[npm-ext]: https://registry.npmjs.org/@modelcontextprotocol/ext-apps
[claude-apps]: https://claude.com/docs/connectors/building/mcp-apps
[claude-review]: https://claude.com/docs/connectors/building/review-criteria
[oai-log]: https://developers.openai.com/apps-sdk/changelog
[g-cal-notes]: https://developers.google.com/workspace/calendar/release-notes
[g-cal-mcp]: https://developers.google.com/workspace/calendar/api/v3/reference/mcp
[g-sync]: https://developers.google.com/workspace/calendar/api/guides/sync
[g-push]: https://developers.google.com/workspace/calendar/api/guides/push
[g-etag]: https://developers.google.com/workspace/calendar/api/guides/version-resources
[ms-delta]: https://learn.microsoft.com/en-us/graph/delta-query-events
[ms-hooks]: https://learn.microsoft.com/en-us/graph/change-notifications-delivery-webhooks
[ms-event]: https://learn.microsoft.com/en-us/graph/api/resources/event
[ms-new]: https://learn.microsoft.com/en-us/graph/whats-new-overview
[sw-spec]: https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
[sw-rel]: https://github.com/standard-webhooks/standard-webhooks/releases
[sw-site]: https://www.standardwebhooks.com
[td-api]: https://developer.todoist.com/api/v1/
[td-sync]: https://developer.todoist.com/api/v1/sync/overview.md
[td-tasks]: https://developer.todoist.com/api/v1/tasks.md
[td-hooks]: https://developer.todoist.com/api/v1/webhooks.md
[td-mcp]: https://developer.todoist.com/api/v1/todoist-mcp.md
[td-ai]: https://github.com/Doist/todoist-ai
[td-apps]: https://raw.githubusercontent.com/Doist/todoist-ai/main/docs/mcp-apps.md
[td-health]: https://raw.githubusercontent.com/Doist/todoist-ai/main/src/tools/get-project-health.ts
[td-del]: https://raw.githubusercontent.com/Doist/todoist-ai/main/src/tools/delete-object.ts
[td-act]: https://developer.todoist.com/api/v1/activity.md
[td-user]: https://developer.todoist.com/api/v1/user.md
[td-cli]: https://developer.todoist.com/api/v1/todoist-cli.md
[td-url]: https://developer.todoist.com/api/v1/url-schemes.md
[td-feed]: https://www.todoist.com/help/articles/add-a-todoist-calendar-feed-pAk3tk
[td-openapi]: https://developer.todoist.com/openapi.json
[td-zap]: https://zapier.com/apps/todoist/integrations
[tt-api]: https://developer.ticktick.com/docs/openapi.md
[tt-mcp]: https://help.ticktick.com/articles/7438129581631995904
[tt-sc]: https://help.ticktick.com/articles/7270720248427315200
[tt-url]: https://help.ticktick.com/articles/7055781515422072832
[tt-zap]: https://zapier.com/apps/ticktick/integrations
[tg-api]: https://engineering.toggl.com/docs/track/
[tg-te]: https://engineering.toggl.com/docs/track/api/time_entries/
[tg-hooks]: https://engineering.toggl.com/docs/track/webhooks_start/validating_received_events/
[tg-mcp]: https://cdn.jsdelivr.net/npm/@togglhq/mcp@1.6.1/README.md
[tg-sc]: https://support.toggl.com/en-us/article/using-toggl-track-with-ios-shortcuts-16ro0b2/
[tg-ical]: https://support.toggl.com/icalendar-integration
[no-limits]: https://developers.notion.com/reference/request-limits
[no-hooks]: https://developers.notion.com/reference/webhooks
[no-mcp]: https://developers.notion.com/guides/mcp/get-started-with-mcp
[no-pages]: https://developers.notion.com/guides/mcp/tools-pages-reference.md
[no-changes]: https://developers.notion.com/guides/mcp/tools-comments-reference.md
[no-cal]: https://developers.notion.com/guides/mcp/tools-calendars-reference.md
[nc-int]: https://www.notion.com/help/notion-calendar-integrations
[mo-start]: https://docs.usemotion.com/cookbooks/getting-started/
[mo-rate]: https://docs.usemotion.com/cookbooks/rate-limits/
[mo-task]: https://docs.usemotion.com/api-reference/tasks/get/
[mo-llms]: https://docs.usemotion.com/llms.txt
[mo-zap]: https://zapier.com/apps/motion/integrations
[re-spec]: https://api.app.reclaim.ai/swagger/reclaim-api-0.1.yml
[re-mcp]: https://help.reclaim.ai/en/articles/17507556-mcp-overview-use-reclaim-in-your-ai-tools
[re-claude]: https://claude.com/marketplace/connectors/reclaim-ai
[re-hooks]: https://help.reclaim.ai/en/articles/15423363-reclaim-2-0-webhooks-integration
[re-apps]: https://reclaim.ai/blog/top-mcp-apps
[re-ray]: https://help.reclaim.ai/en/articles/15402745-reclaim-2-0-raycast-integration
[su-mcp]: https://help.sunsama.com/docs/ai/mcp/
[su-api]: https://roadmap.sunsama.com/improvements/p/sunsama-api
[su-thread]: https://roadmap.sunsama.com/integrations/p/mcp-server
[su-sunny]: https://help.sunsama.com/docs/ai/sunny
[su-url]: https://help.sunsama.com/docs/usage-guides/linking-to-sunsama
[su-set]: https://help.sunsama.com/docs/settings/user-settings
[ak-mcp]: https://product.akiflow.com/en/help/articles/4302815-akiflow-mcp
[ak-api]: https://product.akiflow.com/p/api-access-to-akiflow-task-and-stats-data
[ak-zap]: https://product.akiflow.com/articles/5417892-zapier
[mg-auth]: https://docs.morgen.so/authentication
[mg-tasks]: https://docs.morgen.so/tasks
[mg-rate]: https://docs.morgen.so/rate-limits
[mg-log]: https://changelog.morgen.so/
[mg-card]: https://www.morgen.so/.well-known/mcp/server-card.json
[mg-skill]: https://www.morgen.so/.well-known/agent-skills/morgen-mcp/SKILL.md
[fs-openapi]: https://my.flowsavvy.app/api/docs/public/openapi.json
[fs-mcp]: https://help.flowsavvy.app/en/articles/16185780-mcp
[fs-export]: https://help.flowsavvy.app/en/articles/6982421-can-i-import-or-export-my-calendar
[am-mcp]: https://amie.so/mcp
[am-log]: https://amie.so/changelog
[st-mcp]: https://help.structured.app/en/articles/9871042
[st-sc]: https://help.structured.app/en/articles/929922
[st-exp]: https://help.structured.app/en/articles/333506
[tw-api]: https://tweek.so/docs/api
[tw-mcp]: https://tweek.so/docs/mcp
[ro-api]: https://help.routine.co/articles/3778541-api
[ro-mcp]: https://routine.co/plugins/mcp
[ro-log]: https://feedback.routine.co/changelog/routine-22-mcp-server-tasks-reordering-event-coloring-and-more
[sk-docs]: https://docs.skedpal.com
[sk-zap]: https://zapier.com/apps/skedpal/integrations
[sk-mail]: https://docs.skedpal.com/integrations/email-integration
[sk-export]: https://docs.skedpal.com/getting-started/exporting-your-data
[tr-docs]: https://www.trevorai.com/docs
