# External calendars, read-only, in the planner: research

Fetched 2026-12-10, 07:40–08:10 UTC (10:40–11:10 Europe/Minsk), at commit `9e4ef33` on `develop`. The code was read
first; outside pages were read with WebSearch and WebFetch. No calendar, account, connector or owner data file was
used: `packages/plan-data/data/` was not opened, nothing was run that writes, and no web query carried a name, an
address or an employer. Nothing in the repository was written except this note.

It builds on [calendar-integration-research.md][int] ("int", 22 Nov), [calendar-sync-research.md][sync] ("sync",
23 Nov) and [time-away-calendar-research.md][away] ("away", 9 Dec). Their findings are linked, not fetched again:
subscription refresh times, the Google and Graph basics, CalDAV providers, OAuth on a loopback address, change
detection, token lifetimes and how the grids draw busy time.

Legend: **(d)** = documented on the linked first-party page; **(f)** = de facto: it works in practice or third parties
rely on it, but no first-party page says so; **(k)** = my general knowledge, not re-verified here; **(s)** = only a
search snippet or a third-party page, a lead; **inferred** = my reading or design. Section 8 lists every (f), (k) and
(s). Code claims cite `path:line`.

## The ask

On 10 Dec 2026 the owner wrote: "I have several calendars that has not so much dynamics in their updates, I would like
to have ability to show events from them inside Learning Curve calendar (do not need for now ability to edit/delete
events from such calendars, Outlooks and Gmail calendars). Research the standard way calendar app and providers solve
it, could it be workable solution for local development (very important question!)"

Read as: several outside calendars (Outlook, perhaps a work account in an employer's Microsoft 365 tenant and a
personal Outlook.com one; Gmail, perhaps also Google Workspace), shown read-only as events in the planner's grids,
while the server runs on the owner's Mac at `localhost` with no public address.

## 1. Short answer

- **Yes, it is workable on `localhost`.** Every way of *reading* a calendar is an outbound request from the local
  server (fetch an iCal address, call an API) or a local hand-off (the Mac's own calendar store). `localhost` only
  blocks *inbound* traffic: a provider fetching a feed the app serves, or a webhook calling the app. Neither is needed
  to show someone else's events; polling covers "not so much dynamics" (section 4).
- **The standard ways, cheapest first:** (1) a secret or published iCal address that the reader polls; (2) the
  provider's API with a read scope; (3) CalDAV; (4) the operating system's calendar store, which already holds every
  account added to Calendar.app (section 3). Google Calendar, Outlook and Apple Calendar all use (1) to
  subscribe by URL; the apps that gather several accounts (Apple Calendar, Fantastical, Notion Calendar, Morgen) use (2)
  or (3) for each account (section 3.7).
- **This app already does (1) for one calendar**, drawn as grey busy blocks in the week and day views only
  (section 2). The smallest step is to make that *several* addresses, each with a name, colour and on/off switch, and
  to keep each event's identity instead of flattening it to busy time (section 5.1). Size M; no new sign-in.
- **Per provider:** personal Gmail: the calendar's "Secret address in iCal format" (no OAuth). Personal Outlook.com:
  its published ICS link, or the Graph connection the app already has, whose `Calendars.ReadWrite` grant already
  reads every calendar of that account. Work Microsoft 365: the published ICS link *if the tenant allows publishing*;
  otherwise the Mac's Calendar.app through EventKit *if that account still syncs there*; otherwise only an
  administrator can open a door (section 5.2).
- **The work account is where it can fail, at three gates, none of them technical on our side.** Publishing needs an
  `Anonymous` entry in the mailbox's sharing policy (d). Microsoft's default user-consent setting for new tenants
  excludes every `Calendars.*` permission, so the person's own app needs admin approval (d). And Calendar.app on a
  Mac still reaches Exchange Online through EWS, which Microsoft switches off per tenant since October 2026 unless the
  tenant keeps it on with Apple's app on its allow list (d). Section 6 asks the owner the questions that decide which
  gate is open.
- **Freshness is ours to choose** when the server polls the provider directly: the 10-minute reuse of today's reader,
  plus whatever delay the provider has in building its export, which neither Google nor Microsoft states (section 4).
  The hours-long lag people quote is the lag of *Google or Outlook polling someone else's feed*, a path this app does
  not need.

## 2. What exists today, read from the code

| Piece | What it does | Pins |
| --- | --- | --- |
| Reader | Fetches one iCal address (10 s timeout, 5 MB cap), reuses it for 10 minutes, expands repeats with their exceptions (at most 5000), drops `TRANSP:TRANSPARENT` and `CANCELLED`, converts times to Minsk wall clock, returns `{title, s, e, allDay?}` | `packages/plan-data/src/ical/busy.ts:7-11`, `21-60`, `30-31`, `35` |
| Its cache | One slot: a second address evicts the first (`kept?.url !== url`) | `packages/plan-data/src/ical/busy.ts:62-74` |
| Port | `BusyFeedReader.read(url, from, to, fresh)` → `BusyBlock[]` | `packages/plan-service/src/ports/busy.ts:4-12`, `packages/plan-data/src/ical/index.ts:12-14` |
| Type | `BusyBlock` "is never stored in the plan or exported"; no uid, no calendar, no colour | `packages/plan-domain/src/core/busy.ts:1-12` |
| Setting | One `url` per person (or `BUSY_ICS_URL`), kept as `busyFeed` in the untracked `local.json` with mode 0600 | `packages/plan-service/src/ports/settings.ts:4-9`, `packages/plan-data/src/fs/settings.ts:23-32`, `packages/plan-data/src/local/index.ts:57` |
| Service | `feed` (only the host reaches the page), `setFeed` (reads once before saving), `blocks` | `packages/plan-service/src/services/busy.ts:10-15`, `53-69` |
| Front | Three server functions; the route passes `abilities.busy = {host, load, save}` | `apps/web/src/server/busy.ts:10-24`, `apps/web/src/routes/index.tsx:124-133` |
| Planner | `useBusy` reads the stretch on screen; whole busy days can be kept as time away (`awayOffers`, `offerChange`) | `modules/planner/src/features/busy-overlay/model/use-busy.ts:15-49`, `modules/planner/src/pages/planner/ui/PlannerPage.tsx:281-290`, `packages/plan-domain/src/core/away-import.ts:50`, `113` |
| Drawing | Week and day only: hatched grey blocks with the title, all-day chips; `MonthGrid`, `YearGrid` and the list get no busy prop | `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx:185`, `1150-1181`, `1298-1320`; `PlannerPage.tsx:903`, `916-933` |
| Other readers | Overlap warning in the event dialog, next free slot, the unfinished row, re-balance (367 days ahead; a failing feed is ignored) | `PlannerPage.tsx:445`, `468`, `1040`; `packages/plan-service/src/services/rebalance.ts:31`, `37-46` |
| OAuth push | Person's own client, PKCE, loopback redirect, refresh token in `local.json`; **one account per app for the whole host** | `packages/plan-data/src/fs/calendar-accounts.ts:37-39`, `123-142` |
| Google scope | `calendar.app.created` only: no access to other calendars | `packages/plan-domain/src/sync/google-sync.ts:9`, `packages/plan-data/src/google/index.ts:55-66` |
| Outlook scopes | `offline_access` + `Calendars.ReadWrite`, authority `common`, `prompt: select_account` | `packages/plan-domain/src/sync/outlook-sync.ts:13`, `packages/plan-data/src/outlook/index.ts:103-113` |
| API clients | Graph `calendarView(calendar, start, end)` exists; no "list my calendars". Google `listEvents(calendar, syncToken)`; no `calendarList`, no `timeMin`/`singleEvents` | `packages/plan-data/src/outlook/api.ts:140`, `packages/plan-data/src/google/api.ts:110` |
| Mac app | Not sandboxed, no hardened runtime, ad-hoc signed; already sends data to the server (`/api/notes/append`); no EventKit code | `apps/apple/LearningCurve.xcodeproj/project.pbxproj:192-198`, `apps/apple/FocusKit/Sources/FocusKit/Notes/NotesClient.swift:44`, `apps/apple/Config/Mac-Info.plist:16-20` |

What this means for the ask: the pipe from an outside calendar to the grid exists, but it carries one calendar,
flattened to busy time, into two views. External events are never `PlanEvent`s, so `weeklyHours`, `countsToBudget`
and `isSession` ([away §2.3][away-2.3]) cannot count them: they stay out of workload by construction (inferred).

## 3. The standard ways

### 3.1 Subscribing by URL, and who does the fetching

The mechanism, the clients and their refresh are in [int §3.2][int-3.2]: Google "From URL" states no refresh,
Outlook.com "about every 3 hours", sometimes "more than 24 hours", Apple Calendar lets the person choose (d, there).
RFC 7986's `REFRESH-INTERVAL` is only "a suggested minimum interval for polling", and no provider says it honours it
([int §3.4][int-3.4]).

The point that matters here: in a subscription *the subscriber's servers* fetch the feed. When the planner is the
subscriber, its own server fetches, on its own schedule, and no provider's polling lag applies. Exchange says the same
in its own words: "The subscribing service controls how frequently it checks for updates" (d, [Exchange
publishing][ms-exo-publish]). Routing an outside calendar *through* Google or Outlook first (subscribe there, then read
that) would add their hours of lag; reading the source address directly does not.

### 3.2 Secret and published iCal addresses

| Provider | What the person copies | Read-only | What an organisation can do | Freshness stated |
| --- | --- | --- | --- | --- |
| Google (personal or Workspace) | Calendar settings → "Secret address in iCal format"; **Reset** makes a new one (d, [Google][g-secret]) | "read-only access, meaning you can't edit or create events" (d) | "If you have a work or school account, and can't find the secret address … your administrator may not allow you to share your calendar" (d, [Google][g-secret]). The admin page lists external sharing levels from "Only free/busy information" to "Share all information", "can take up to 24 hours" to apply, and does not mention the secret address (d, [Workspace admin][g-admin-share]) | None (d: absent from the page) |
| Microsoft 365 (work) | Outlook on the web → Settings → Calendar → Shared calendars → **Publish a calendar**, pick calendar and detail level, copy the ICS link (d, [Outlook on the web][ms-owa-share], [Exchange][ms-exo-publish]) | "HTML and ICS calendars are read-only" (d) | "The sharing policy assigned to the mailbox must include an `Anonymous` entry"; without it "users … cannot publish their calendars" and the option is missing from settings (d, [Exchange][ms-exo-publish], [KB 3187580][ms-publish-missing]). The tenant admin also chooses whether anonymous users may see time only, time with subject and location, or everything (d, [Microsoft 365 admin][ms-m365-external]) | "How often your ICS calendar syncs depends on the recipient's email provider" (d) |
| Outlook.com (personal) | The same Publish steps (d, [Outlook.com][ms-com-share]) | Same (d) | No organisation | Same sentence (d) |

Details that shape the design:

- **Detail levels in Exchange:** `AvailabilityOnly` (the default), `LimitedDetails`, `FullDetails` (d,
  [Set-MailboxCalendarFolder][ms-calfolder]); the sharing policy's matching actions are free/busy "hours only", "hours,
  subject and location", and those plus "the body" (d, [Set-SharingPolicy][ms-set-sharingpolicy]). Availability only
  is what the busy overlay already draws; titles need limited or full details.
- **The published window is short by default:** `PublishDateRangeFrom` and `PublishDateRangeTo` default to
  `ThreeMonths`, at most `OneYear` (d, [Set-MailboxCalendarFolder][ms-calfolder]). Re-balance reads 367 days ahead
  (`rebalance.ts:31`), so beyond three months a published work calendar looks empty. Whether a user can change the
  range in Outlook on the web was not found; the cmdlet is an admin's.
- **Defaults of a tenant:** "If you don't change anything, then all users can invite anyone with an email address to
  view their calendar" (d, [sharing policies][ms-sharing-policies]). Whether the default policy contains an
  `Anonymous` entry, and how many tenants remove it, is not stated on any page read; a third-party blog says it does
  (s). The owner can simply look for "Publish a calendar" in settings (section 6).
- **Revocation:** Google has **Reset**; Exchange has `-ResetUrl` for a non-searchable published calendar (d,
  [Set-MailboxCalendarFolder][ms-calfolder]); Outlook on the web documents only **Unpublish** (d, [Outlook on the
  web][ms-owa-share]). The address is a password: it stays in `local.json`, never in the browser, as today
  (`services/busy.ts:9-15`).
- **Google's secret address exists per calendar the person owns** (k); a calendar merely shared with them has none,
  which is where the API (3.4) or EventKit (3.6) helps.

### 3.3 CalDAV

Covered in [int §4.4][int-4.4]: Google implements RFC 4791 and RFC 6578 behind OAuth only, iCloud takes an
app-specific password, Microsoft documents no CalDAV endpoint (k). New here: Google's CalDAV needs its own API turned
on in the Cloud project ("You next need to activate the **CalDAV API**"), and its guide names no read-only scope (d,
[Google CalDAV][g-caldav]). For Google it adds nothing over the REST API the app already calls; it is worth it only
for iCloud or another CalDAV server, and EventKit (3.6) reaches iCloud with no password at all.

### 3.4 Provider APIs with a read scope

**Google Calendar API** ([int §4.1][int-4.1] for tokens, quotas, sync tokens and push):

| Scope | Google's description (d, [scopes][g-auth]) | Use here |
| --- | --- | --- |
| `calendar.events.readonly` | "View events on all your calendars." | Events of every calendar in the list |
| `calendar.events.owned.readonly` | "See the events on Google calendars you own." | Narrower: leaves out calendars shared with the person |
| `calendar.calendarlist.readonly` | "See the list of Google calendars you're subscribed to." | Names and colours for the picker |
| `calendar.readonly` | "See and download any calendar you can access using your Calendar." | Both of the above in one, broader |
| `calendar.freebusy` / `calendar.events.freebusy` | "View your availability…" / "See the availability…" | Busy time only (3.5) |

- `events.list` accepts the read scopes, `calendar.app.created` (today's) included, and `singleEvents` expands
  recurring events "into instances"; `timeMin`/`timeMax` bound the window (d, [events.list][g-list]).
  `calendarList.list` needs `calendar.calendarlist(.readonly)`, `calendar.readonly` or `calendar` (d,
  [calendarList.list][g-callist]). So `calendar.events.readonly` + `calendar.calendarlist.readonly` is the narrow pair.
- **Sensitivity:** "Examples of sensitive scopes include reading events stored in Google Calendar"; sensitive scopes
  "require review by Google before any Google Account can grant access", and Workspace admins "might restrict access
  to sensitive scopes" (d, [sensitive scopes][g-sensitive]). The per-scope label is shown only in the Cloud Console
  ([int §10][int-10]).
- **The way out of review for one person is the Personal user type:** it limits sign-in "exclusively to the single
  Google Account that created the application"; "Personal mode apps do not require OAuth app verification", are not
  subject to the "OAuth user cap or 7-day test user token expiration", and show no unverified-app screen; the choice
  is permanent (d, [audience][g-audience], [exceptions][g-exempt]). The README already recommends it for the push
  client (`README.md:651-655`). An External app in Testing still loses its tokens every 7 days (d,
  [audience][g-audience]).
- **Push** (`events.watch`) needs a public HTTPS endpoint ([int §4.1][int-4.1]): not on `localhost`.

**Microsoft Graph** ([int §4.2][int-4.2], [sync §9][sync-9] for tokens):

| Permission | Microsoft's description (d, [permissions][ms-perm]) | Admin consent (delegated) | Personal accounts |
| --- | --- | --- | --- |
| `Calendars.ReadBasic` | "read events in user calendars, except for properties such as body, attachments, and extensions" | No | Yes (d) |
| `Calendars.Read` | "read events in user calendars" | No | Yes (d) |
| `Calendars.Read.Shared` | "read events in all calendars that the user can access, including delegate and shared calendars" | No | Yes (d) |
| `Calendars.ReadWrite` (granted today) | "create, read, update, and delete events in user calendars" | No | Yes (d) |

- `GET /me/calendars/{id}/calendarView?startDateTime=…&endDateTime=…` returns "the occurrences, exceptions, and single
  instances of events" of any of the user's calendars; least privileged `Calendars.ReadBasic` for work and personal
  accounts; times in UTC unless `Prefer: outlook.timezone` (d, [calendarView][ms-calview]). Delta query is in
  [sync §6][sync-6].
- **The existing Outlook connection can already read.** `Calendars.ReadWrite` includes read, and `calendarView` is
  already in the client (`outlook/api.ts:140`), so other calendars of *the connected account* need only a "list my
  calendars" call and a picker, with no new consent (inferred). The catch is one account per provider per host
  (`calendar-accounts.ts:37-39`): if that account is the personal one, the work one is a second slot.
- **"Admin consent: No" does not mean "a work user can consent".** The tenant's user-consent setting decides. The
  Microsoft-managed policy, "Let Microsoft manage your consent settings", "is also the default for a new tenant", and
  lets users consent to delegated permissions "EXCEPT" a list that contains `Calendars.Read`, `Calendars.ReadBasic`,
  `Calendars.ReadWrite`, `Calendars.Read.Shared` and `Calendars.ReadWrite.Shared` (d, [consent
  policies][ms-consent-policies]). The stricter built-in "verified publishers" policy allows only "apps from verified
  publishers and apps that are registered in your tenant" (d, [user consent][ms-consent]); a person's own app
  registration is neither. Under either setting, or with user consent switched off, the owner's app asking for any
  calendar permission ends at "needs admin approval" (inferred), which the README already warns of (`README.md:679`).
  Only the older "Allow user consent for apps" lets it through (d, [user consent][ms-consent]). Which setting the
  employer has is a question for the owner; how many tenants keep each one is not published.
- **Authority:** `common` admits "both Microsoft accounts and work or school accounts", `organizations` only work or
  school, `consumers` only personal (d, [protocols][ms-protocols]). `common` (today's) keeps one client for both.
- **Change notifications** need "a publicly accessible, HTTPS-secured endpoint"; "If your endpoint isn't publicly
  accessible, Microsoft Graph doesn't send notifications" (d, [webhooks][ms-webhooks]). Not on `localhost`.

### 3.5 Free/busy only

Google `freebusy.query` with `calendar.freebusy` returns busy ranges only ([int §4.1][int-4.1]). Graph `getSchedule`
needs `Calendars.ReadBasic` for work accounts and is "Not supported" for personal ones (d,
[getSchedule][ms-getschedule]), so it meets the same consent gate as reading events. Both drop the titles the owner wants to see; they fit only when
the employer allows availability and nothing more, and then a published ICS at `AvailabilityOnly` gives the same with
no app registration. Not recommended for this ask.

### 3.6 The operating system: EventKit through the menu-bar app

Calendar.app can hold iCloud, Google and other CalDAV accounts, and Exchange accounts "administered through Microsoft
Exchange Server 2007 with Service Pack 1 or later" (d, [Apple][a-accounts]), plus subscribed calendars, which EventKit
types as `subscription` ([away §3.3][away-3.3]). EventKit reads all of them through one store, so a Mac app needs no
OAuth client, no Cloud project and no Entra registration of its own (inferred from the above).

| Topic | What Apple documents |
| --- | --- |
| Permission | "Your app can't request read-only access … To read events or reminders from the event store, your app needs full access", requested with `requestFullAccessToEvents`; the usage string is `NSCalendarsFullAccessUsageDescription`, and without it (or with only the old `NSCalendarsUsageDescription`) iOS 17 "automatically denies any access request" (d, [accessing the store][ek-store]). The page speaks of iOS; macOS 14+ follows the same split (k) |
| Sandbox | "all sandboxed macOS apps must include the `com.apple.security.personal-information.calendars` entitlement" (d, [accessing the store][ek-store]). This app is not sandboxed and has no hardened runtime (`project.pbxproj:197-198`), so only the usage string is needed (inferred); turning on the hardened runtime later would need the calendar resource-access entitlement (k) |
| Reading | `events(matching:)` with `predicateForEvents(withStart:end:calendars:)`; it is synchronous, so off the main thread (d, [retrieving][ek-retrieve]); the predicate "matches only those events within a four-year time span" (d, [predicate][ek-predicate]). Repeats come back as occurrences (k) |
| Changes | `EKEventStoreChanged` is "posted whenever changes are made to the Calendar database"; "you should refetch" (d, [notification][ek-changed]) |
| Freshness of the source | Per account, "click the Refresh Calendars pop-up menu, then choose an option", including **Push** (d, [Apple][a-refresh]) |

**The Exchange gate (new since October 2026).** Apple: Mail, Calendar, Contacts, Notes and Reminders may no longer
sync or sign in with Exchange Online; Apple is "actively working with Microsoft" to move them to Graph "in a future
update to macOS 27"; meanwhile an administrator must keep EWS enabled and add Apple Internet Accounts
(`f8d98a96-0999-43f5-8af3-69971c7bb423`) to the EWS allow list (d, [Apple 149092][a-ews], published 13 Oct 2026).
Microsoft: tenants that did not set `EWSEnabled` to `True` with an AppID allow list by the end of September 2026 move
to `False` "on (or soon after) Oct 1, 2026"; Microsoft "will pre-populate allow lists" from each tenant's usage;
"Starting with April 1, 2027, EWS will be fully and permanently disabled" (d, [Exchange blog][ms-ewsblog], updated
27 Oct 2026). The macOS 27.0 release notes say nothing about Graph (d, [release notes][rel-27]); a news site says the
27.2 betas did not either (s, [lead][lead-macrumors]). So whether the owner's *work* calendar shows in Calendar.app
today is an observation only they can make, and even a yes may end on 1 April 2027 unless Apple ships Graph first.
Google and iCloud accounts in Calendar.app are not affected. The consent gate of 3.4 likely does not stand in the way:
an additional policy "enabled by default" lets users "consent for popular mail applications for mail permissions",
listing "Apple Mail (application ID: f8d98a96-0999-43f5-8af3-69971c7bb423)" (d, [consent policies][ms-consent-policies]),
the id Apple gives for Internet Accounts (d, [Apple 149092][a-ews]). That those mail permissions include `Calendars.*`
rests on the page's "All Microsoft Graph and Office 365 Exchange Online permissions listed above", read against the
exclusion list that names them; the page never says "calendar" there (inferred).

What the menu-bar app could forward (inferred): for the calendars the person ticks, each occurrence's calendar
identifier, an event key (`calendarItemExternalIdentifier` + occurrence start), title, start, end, all-day and
availability, for a window such as 30 days back and 400 ahead (inside the four-year cap), sent as one snapshot to a
new local route after launch, on `EKEventStoreChanged` and every few minutes. Not sent: notes, attendees, the
account's name (often an e-mail address). It follows the pattern the app already uses for notes
(`NotesClient.swift:44`): the protocol's types, parser, schema and fixtures in `plan-domain`, decoded by `FocusKit`
from the same fixtures, the app holding no rule. MAC-link (`docs/specs/desktop-app.md:41`) is about what reaches the
app, so a rule of its own would be added for what it sends.

Limits: the server sees nothing while the app is not running; Calendar.app must have the accounts and sync them; the
first run asks for *full* access even though the app only reads; an ad-hoc-signed build (`project.pbxproj:192`) may be
asked again after a rebuild, because the grant is tied to the code signature (k). The Mac being on is no new
condition while the server itself runs on that Mac; it becomes one only if the server is ever deployed elsewhere.

### 3.7 How established products do it

| Product | Read-only outside calendars by | Source |
| --- | --- | --- |
| Google Calendar | "Other calendars" → From URL (published calendars), or a calendar shared by its owner | (d) [Google][g-url] |
| Outlook | Add calendar → Subscribe from web; Outlook "creates a separate, read-only calendar for the subscription" | (d) [int §3.2][int-3.2], [Exchange][ms-exo-publish] |
| Apple Calendar | Accounts (iCloud, Google, CalDAV, Exchange) and subscriptions with a chosen auto-refresh | (d) [Apple][a-accounts], [Apple][a-refresh] |
| Fantastical | Direct accounts: iCloud, Google, Exchange, a separate Microsoft 365 type, other CalDAV; subscriptions by "iCal URL". Whether the Mac app also reads macOS's own accounts is not on the page | (d) [Flexibits][fantastical] |
| Notion Calendar | Google and Microsoft accounts by OAuth; iCloud with an app-specific password; no URL subscriptions of its own: "Subscribe to a calendar directly from Google Calendar, and it'll show up" | (d) [Notion][notion-cal] |
| Morgen | Sign in per provider ("Google Calendar, Outlook Calendar, iCloud, etc."); URL feeds read-only (s) | (d) [Morgen][morgen], (s) search snippet |
| cal.com | One adapter per provider plus `ics-feedcalendar`, a feed-URL reader | [int §5.2][int-5.2] |
| Thunderbird | "On the network" calendars, iCalendar (ICS) or CalDAV (s; Mozilla's page did not load) | (s) |

The pattern: most offer a URL feed as the no-login, read-only path, and an account sign-in (OAuth or CalDAV) for the
rest. The products that read work calendars bring their own published OAuth apps, which IT departments approve one by
one (inferred; Notion's and Fantastical's notes on admin approval are search snippets, (s)); a personal project has no
such app, and the OS route is the one way to borrow Apple's.

## 4. Does each work on `localhost`?

The direction decides it. Outbound HTTPS from the Node server and a loopback OAuth redirect work today, as the push
already proves ([int §4.5][int-4.5], [sync §6][sync-6]). Inbound calls from the internet do not.

| Mechanism | Traffic | Public URL? | Re-auth | Who can block it | Realistic freshness | On `localhost` |
| --- | --- | --- | --- | --- | --- | --- |
| Server polls a Google secret iCal address | Out | No | None until **Reset** | A Workspace admin (d) | Our poll (10 min today) + Google's export delay, unstated (f) | **Works** |
| Server polls a published Outlook / M365 ICS | Out | No | None until unpublished | Sharing policy without `Anonymous` (d); detail level and 3-month window (d) | Our poll + Microsoft's publishing delay, unstated (f) | **Works** |
| Google or Outlook subscribes to a feed the app serves | In | Yes | — | — | Hours ([int §3.2][int-3.2]) | Fails; and not this ask's direction |
| Google Calendar API, polled | Out + loopback redirect | No | None with a Personal client; 7 days in Testing; after six months unused ([int §4.1][int-4.1]) | Workspace admin may restrict sensitive scopes (d) | Seconds after a poll; poll as often as wanted | **Works** |
| Google push (`events.watch`) | In | Yes, HTTPS | Channel renewal | — | Seconds, "not 100% reliable" ([int §4.1][int-4.1]) | Needs a tunnel; not needed |
| Graph, personal account, polled | Out + loopback redirect | No | Rotating refresh token ([sync §9][sync-9]) | — | As above | **Works** (already connected, if it is this account) |
| Graph, work account, polled | Out + loopback redirect | No | As above | Tenant consent policy (d); Conditional Access may refuse an unmanaged device (k) | As above | Works **only after admin approval** on most tenants |
| Graph change notifications | In | Yes, HTTPS | Renew within 7 days ([int §4.2][int-4.2]) | — | Seconds | Needs a tunnel; not needed |
| CalDAV (iCloud, Google) | Out | No | iCloud password revoked with the Apple Account password ([sync §9][sync-9]) | — | Our poll | Works |
| EventKit via the menu-bar app | Local only | No | One permission prompt; maybe again per ad-hoc build (k) | Exchange: the tenant's EWS allow list (d) | Calendar.app's refresh (Push or interval) + an immediate forward | **Works**, Mac only |

Why no tunnel: [sync §6][sync-6] already argued it; for a read-only overlay of calendars that change rarely, push would
expose a server without a login to save minutes that do not matter. Poll on server start, on planner focus, on
"Refresh" and every 15–60 minutes (inferred).

On freshness, the only first-party statements found are the subscriber-side ones: Microsoft, "How often your ICS
calendar syncs depends on the recipient's email provider" (d, [Outlook on the web][ms-owa-share]) and "Updates depend on
the polling schedule of the subscribing service" (d, [Exchange][ms-exo-publish]). With the planner as the subscriber,
that schedule is ours. How long Google and Exchange take to rebuild the exported file after an edit is not documented;
measure it once per provider (edit an event, poll every minute) before promising a number in the UI.

## 5. Fit with this app

### 5.1 From one busy address to several calendars of events

What changes, layer by layer (inferred; names are proposals):

1. **Domain (`plan-domain/core`).** `ExternalCalendar { id, name, color, shown, blocks }` and
   `ExternalEvent { calendar, key, title, s, e, allDay?, free? }`, with `key` = UID + recurrence id so a grid and a
   "keep as time away" can name one occurrence. `BusyBlock` becomes what placement reads: the `ExternalEvent`s of
   shown-or-hidden calendars with `blocks` on and `free` off. Hiding a calendar hides it from the grid and keeps it
   blocking, as hiding a plan calendar does ([away §2.4][away-2.4]); `blocks` off is the "do not take this into
   account" switch.
2. **Reader (`plan-data/ical`).** Keep free events (mark `free` instead of dropping at `busy.ts:30`), keep cancelled
   ones out, return the UID and recurrence id, keep times in Minsk wall clock as now (`busy.ts:13-15`). Replace the
   one-slot cache with a map per address, read the addresses in parallel, and report a failure per calendar instead
   of failing the whole layer. Each source becomes an adapter of one port, `ExternalCalendarReader`: `ics` (this
   reader), later `outlook` and `google` (API read with the existing clients), and `apple` (the latest snapshot the
   Mac app sent). The port's contract suite goes into `@lc/plan-service/testing`, as architecture asks ([arch][arch]).
3. **Settings (`PrivateSettings`, `local.json`).** A list instead of `busyFeed`: per calendar its source, its secret
   address or account calendar id, name, colour, `shown`, `blocks`. `busyFeed` and `BUSY_ICS_URL` are read as the first
   entry, so nothing breaks. None of it is a `PlanChange` or a step of `PlanHistory`; the addresses never reach the
   browser (only the host, as `BusyFeed.host` does now).
4. **Service.** `ExternalCalendarsService`: `list`, `add` (reads once, as `setFeed` does), `update`, `remove`,
   `events(from, to)` → events plus per-calendar errors. `RebalanceService.busyFrom` reads the derived busy blocks of
   every blocking calendar (`rebalance.ts:37-46`).
5. **Planner.** `abilities.busy` grows into calendars plus `load`. Week and day draw each event in its calendar's
   colour, outlined or lightly filled, never draggable, opening a read-only card; the hatched grey stays for
   availability-only calendars. The month view gets them too (it gets nothing today, `PlannerPage.tsx:916-933`). The
   calendar list gains an "Other calendars" group with show/hide and colour, the name Google uses (d, [Google][g-url]).
   "Keep as time away" stays the one bridge into the plan: the person turns a whole external day into a «Личное» entry
   with `offerChange` (`away-import.ts:113`), which the owner already approved ([away §7][away-7], answer 5).
6. **MCP and chat.** Leave external events out of `get_plan` and the guide unless the owner says otherwise
   (question 7).

What is kept: title, start, end, all-day, free or busy, the calendar, recurrences as expanded occurrences, time zones
resolved into Minsk wall clock. What is not: descriptions, locations, attendees.

### 5.2 Which mechanism per account

| Account | First choice | Fallback | Why |
| --- | --- | --- | --- |
| Personal Gmail | Secret iCal address of each calendar (`ics`) | API read with a Personal-mode client: `calendar.events.readonly` + `calendar.calendarlist.readonly` | No new sign-in today; the API only if a calendar has no secret address (shared, not owned) or Google's export proves slow |
| Google Workspace | Secret address, if the admin allows it | EventKit (Calendar.app's Google account) | Admin may hide the address and restrict sensitive scopes (d) |
| Personal Outlook.com | Graph read through the connection the app already has, if that is the account connected | Its published ICS | `Calendars.ReadWrite` already reads every calendar of the account |
| Work Microsoft 365 | Published ICS, if "Publish a calendar" exists; limited or full details if offered | EventKit, if the work account still syncs in Calendar.app; otherwise ask IT to approve the app or to allow publishing | Consent default excludes `Calendars.*` (d); EWS gate on the Mac (d); 3-month window (d) |
| iCloud (if ever) | EventKit | CalDAV with an app-specific password ([int §4.3][int-4.3]) | No password stored |

### 5.3 Ranked options

Effort: S = a day or two, M = about a week, L = several weeks.

| Rank | Option | Size | Login | Works on `localhost` | Covers | What can stop it |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Several iCal addresses shown as events** (5.1 with the `ics` source only) | M (S server, S–M planner) | None | Yes | Gmail, Outlook.com, M365 where publishing is allowed, any public feed | Workspace admin; M365 sharing policy; 3-month window |
| 2 | Graph read through the existing Outlook connection | S after 1 | Already granted | Yes | Every calendar of the one connected Microsoft account | Only one account per host (`calendar-accounts.ts:37-39`) |
| 3 | EventKit forwarder in the menu-bar app | M after 1 (Swift, protocol with fixtures, a route, a rule in `desktop-app.md`) | macOS permission | Yes | Everything Calendar.app shows, with no app registration | App not running; Exchange EWS gate until Apple ships Graph; prompts per ad-hoc build (k) |
| 4 | Google API read with a Personal-mode client | M after 1 | Second consent (read scopes) | Yes | All Google calendars of one account, list and colours from Google | One account per Personal client; the push client may be External, so a second client or re-consent |
| 5 | A second account per provider (for example personal and work Microsoft) | M | Yes | Yes | Two accounts of one provider | Work consent gate as before |
| 6 | Free/busy APIs | M | Yes | Yes | Busy time only | Same gates; loses titles |
| — | Webhooks through a tunnel, a unified API | L | Yes | Only with a tunnel | — | Exposes a server with no login ([int §1][int-1]); not needed for slow calendars |

**Recommendation:** build rank 1 now; it answers the ask for Gmail and Outlook.com with no new sign-in and keeps the
busy overlay working. Add rank 2 if the connected Outlook account holds the wanted calendars. Decide rank 3 against
the owner's answer to question 3: if the work calendar syncs in Calendar.app, EventKit is the only route that needs no
help from the employer; if it does not, rank 3 still serves Google and iCloud but not the work account. Rank 4 waits
until a Google calendar without a secret address, or a measured export lag, makes it worth a second consent.

## 6. Questions only the owner can answer

1. **Which accounts and calendars, exactly?** Personal Gmail, a Google Workspace account, a work Microsoft 365
   account, a personal Outlook.com, iCloud? Which calendars in each?
2. **Work Microsoft 365, publishing:** in Outlook on the web, Settings → Calendar → Shared calendars, is there
   "Publish a calendar"? Which detail levels does it offer? Is three months ahead enough, or does re-balancing need a
   year (only an administrator can widen it)?
3. **Work Microsoft 365 on this Mac:** does the work calendar still appear and update in Calendar.app today (after
   Microsoft's October EWS change)? This decides whether EventKit reaches it.
4. **Employer's rules:** may work calendar titles be copied to a personal tool on this Mac? If only availability may
   leave, the existing grey busy layer is the right level for that calendar, and titles stay out.
5. **Which Microsoft account is connected for the push today,** personal or work? Its grant already reads its other
   calendars.
6. **Google client:** is it the Personal user type (no 7-day sign-out, no review) or External? Is a read scope over
   all events acceptable, or should the Google calendars stay on secret addresses?
7. **Who may see the events?** Titles are shown to anyone who can open the planner (`README.md:404`). Should the AI
   chat and the MCP tools see them, or only the grids?
8. **Placement and workload:** should every external busy event keep study away (as the busy overlay does now), with
   a per-calendar switch? Should any external calendar ever count toward the week's study hours? Proposed: block
   placement, never count, "keep as time away" by hand.
9. **Views:** week and day only, or month, list and timeline too?
10. **Fresh enough:** is a 30–60 minute poll fine for calendars with "not so much dynamics", with a Refresh button?

## 7. Smaller findings

- `useBusy` already loads the month view's weeks (`PlannerPage.tsx:281`), but `MonthGrid` draws nothing of them
  (`916-933`): a cheap first improvement.
- A second address would evict the first from the reader's one-slot cache on every alternate read
  (`busy.ts:62-74`): fix before adding calendars.
- The reader drops free (`TRANSPARENT`) events (`busy.ts:30`). Right for busy time, wrong for showing a calendar:
  all-day reminders and holidays are often free.
- Google's admin page says sharing changes "can take up to 24 hours" (d, [Workspace admin][g-admin-share]); a newly
  allowed or reset address may not work at once.

## 8. Not verified, or de facto

| Claim | Status |
| --- | --- |
| How long Google takes to reflect an edit in a calendar's secret iCal address | Not documented; measure |
| How long Exchange Online and Outlook.com take to rebuild a published ICS | Not documented; measure |
| Google's secret address exists only for calendars the person owns | General knowledge |
| What fields the secret address carries (all titles, private events) | Not on Google's page; observe on one's own calendar |
| Whether Exchange's default sharing policy has an `Anonymous` entry, and how often tenants remove it | Not on the pages read; a third-party blog says it has one |
| Whether a user can change the published date range in Outlook on the web | Not found; the cmdlet is an admin's |
| Conditional Access blocking tokens on an unmanaged device | General knowledge |
| EventKit on macOS needing the same full-access split and usage string as iOS 17 | Apple's page speaks of iOS; general knowledge for macOS 14+ |
| `events(matching:)` returning repeats as occurrences | General knowledge |
| Calendar permission re-prompted after an ad-hoc-signed rebuild | General knowledge; test once |
| The hardened runtime needing a calendar entitlement | General knowledge |
| Whether macOS 27.1 or 27.2 moved Calendar's Exchange accounts to Graph | Not in the 27.0 release notes; a news site says not in the 27.2 betas (s) |
| Whether Microsoft's pre-populated EWS allow lists include Apple Internet Accounts | Only in readers' comments under Microsoft's post (s) |
| The default mail-client consent policy covering `Calendars.*` for Apple Internet Accounts | Inferred from "permissions listed above"; the page does not name calendars in that section |
| Fantastical reading macOS's own accounts; Notion's and Fantastical's admin-approval notes; Morgen's URL feeds; Thunderbird's network calendars | Not on the first-party pages read (Morgen, Thunderbird from search snippets; Mozilla's page did not load) |
| Which Google Calendar scopes the Console labels sensitive | The public page says reading Calendar events is an example; labels only in the Console |

Pages that could not be read directly: Apple's developer pages are script-rendered (their JSON data files were read);
Apple's Calendar guide pages for subscribing and for accounts settings returned only tables of contents (the "Add
calendars and calendar accounts" and "Refresh calendars" pages were read instead); Mozilla's Thunderbird calendar
article did not load; `curl` to support.google.com timed out in this sandbox, so Google's help pages were read through
WebFetch only.

## Sources

[int]: calendar-integration-research.md
[int-1]: calendar-integration-research.md#1-short-answer
[int-3.2]: calendar-integration-research.md#32-subscribing-by-url-the-feed
[int-3.4]: calendar-integration-research.md#34-icalendar-properties-worth-emitting
[int-4.1]: calendar-integration-research.md#41-google-calendar-api
[int-4.2]: calendar-integration-research.md#42-microsoft-graph
[int-4.3]: calendar-integration-research.md#43-apple
[int-4.4]: calendar-integration-research.md#44-caldav-as-the-provider-neutral-protocol
[int-4.5]: calendar-integration-research.md#45-oauth-for-a-local-single-user-app
[int-5.2]: calendar-integration-research.md#52-open-source-precedent-calcom
[int-10]: calendar-integration-research.md#10-not-verified-or-de-facto
[sync]: calendar-sync-research.md
[sync-6]: calendar-sync-research.md#6-updates-calendar--app-change-detection
[sync-9]: calendar-sync-research.md#9-auth-deltas-that-change-the-sync-design
[away]: time-away-calendar-research.md
[away-2.3]: time-away-calendar-research.md#23-what-counts-as-workload
[away-2.4]: time-away-calendar-research.md#24-how-the-grids-show-it
[away-3.3]: time-away-calendar-research.md#33-apple-calendar-and-eventkit
[away-7]: time-away-calendar-research.md#7-questions-only-the-owner-can-answer
[arch]: architecture.md
[g-secret]: https://support.google.com/calendar/answer/37648
[g-url]: https://support.google.com/calendar/answer/37100
[g-admin-share]: https://knowledge.workspace.google.com/admin/calendar/set-google-calendar-sharing-options
[g-auth]: https://developers.google.com/workspace/calendar/api/auth
[g-list]: https://developers.google.com/workspace/calendar/api/v3/reference/events/list
[g-callist]: https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list
[g-sensitive]: https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
[g-audience]: https://support.google.com/cloud/answer/15549945
[g-exempt]: https://support.google.com/cloud/answer/13464323
[g-caldav]: https://developers.google.com/workspace/calendar/caldav/v2/guide
[ms-owa-share]: https://support.microsoft.com/en-us/office/share-your-calendar-in-outlook-on-the-web-7ecef8ae-139c-40d9-bae2-a23977ee58d5
[ms-com-share]: https://support.microsoft.com/en-us/office/share-your-calendar-in-outlook-com-0fc1cb48-569d-4d1e-ac20-5a9b3f5e6ff2
[ms-exo-publish]: https://learn.microsoft.com/en-us/exchange/sharing/publish-subscribe-calendars
[ms-publish-missing]: https://learn.microsoft.com/en-us/troubleshoot/exchange/outlook-on-the-web-issues/publish-calendar-option-missing-from-calendar-settings
[ms-sharing-policies]: https://learn.microsoft.com/en-us/exchange/sharing/sharing-policies/sharing-policies
[ms-set-sharingpolicy]: https://learn.microsoft.com/en-us/powershell/module/exchangepowershell/set-sharingpolicy
[ms-calfolder]: https://learn.microsoft.com/en-us/powershell/module/exchangepowershell/set-mailboxcalendarfolder
[ms-m365-external]: https://learn.microsoft.com/en-us/microsoft-365/admin/manage/share-calendars-with-external-users
[ms-perm]: https://learn.microsoft.com/en-us/graph/permissions-reference
[ms-calview]: https://learn.microsoft.com/en-us/graph/api/user-list-calendarview
[ms-getschedule]: https://learn.microsoft.com/en-us/graph/api/calendar-getschedule
[ms-webhooks]: https://learn.microsoft.com/en-us/graph/change-notifications-delivery-webhooks
[ms-consent]: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent
[ms-consent-policies]: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/manage-app-consent-policies
[ms-protocols]: https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols
[ms-ewsblog]: https://techcommunity.microsoft.com/blog/exchange/exchange-online-ews-your-time-is-almost-up/4492361
[a-ews]: https://support.apple.com/en-au/149092
[a-accounts]: https://support.apple.com/guide/calendar/add-calendars-and-calendar-accounts-icl4308d6701/mac
[a-refresh]: https://support.apple.com/guide/calendar/refresh-calendars-icl1024/mac
[ek-store]: https://developer.apple.com/documentation/eventkit/accessing-the-event-store
[ek-retrieve]: https://developer.apple.com/documentation/eventkit/retrieving-events-and-reminders
[ek-predicate]: https://developer.apple.com/documentation/eventkit/ekeventstore/predicateforevents(withstart:end:calendars:)
[ek-changed]: https://developer.apple.com/documentation/eventkit/ekeventstorechangednotification
[rel-27]: https://developer.apple.com/documentation/macos-release-notes/macos-27-release-notes
[lead-macrumors]: https://www.macrumors.com/2026/10/02/work-email-missing-on-mac-this-could-be-why/
[fantastical]: https://flexibits.com/fantastical/help/getting-started
[notion-cal]: https://www.notion.com/help/manage-your-calendars-and-events
[morgen]: https://www.morgen.so/guides/connect-your-work-and-personal-calendars
