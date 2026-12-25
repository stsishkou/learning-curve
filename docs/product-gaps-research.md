# Product gaps research: what goes wrong, who it fails, what rivals' users want, and a ranked feature list

Written 2026-12-24 at `296c7835`. Three sweeps ran side by side and stand below as the evidence: a product audit that
drove the running app read-only (§7), twelve simulated users walked through seven journey steps against the code and
the specs (§8), and a survey of 51 rival products with store ratings, prices and vote counts read that day (§9).
Sections 1 to 6 merge them. The ranking in §4 is a judgement, not a finding: each row names the evidence it leans on.

Short keys: **A** is the audit (§7), "A 3" its finding 3; **P** is the persona sweep (§8), "P4" its persona 4 and "P
need 3" row 3 of its needs table; **R** is the rival sweep (§9), "R 2" row 2 of its most-desired table. Rules of this
repository are cited by spec ID.

It builds on, and does not repeat, `docs/competitive-landscape-research.md`, `docs/competitive-direction.md`,
`docs/rival-reviews-research.md`, `docs/experience-review.md`, `docs/usability-review.md` and
`docs/motivation-research.md`.

## 1. Short answer

1. **For its owner the product is in good shape; for anyone else it stops at the door.** Of twelve simulated users,
   one passes first run cleanly: the one who is a senior engineer with a home server (P10). Six are blocked outright
   and four more are slowed (§8, matrix). The causes are four, all by design today: no hosted copy and no sign-in
   (A 2), a fresh install that shows the owner's own plan read-only (A 1, verified on a scratch instance), a clock
   fixed to Europe/Minsk (A 5), and a first screen in Russian whatever the browser asks for (A 4, verified).
2. **So the first decision is the owner's, not the code's: does this stay a tool for one person?** Everything in group
   C of §4 follows from "no"; nothing in groups A and B depends on it.
3. **What is weak for the owner too is small and mostly cheap.** No page has a `<main>` landmark; text is fixed pixels,
   mostly 12 to 14 px, with 49 nodes at 10 or 11 px on Plan; 85 of 160 controls in Settings are under 24 px; the phone
   is a browser tab with no manifest, no service worker and reminders only while a tab is open; there is no error
   boundary; backup is a paragraph in a document (A 6, 8, 10, 11; §8 measured table).
4. **The gap rivals' users vote for most is phone reach**, and the earlier notes already said so. This sweep adds
   numbers: every product with more than a million ratings has a phone app or an installable web app (R, table
   stakes 2).
5. **The gap the simulated users add, which no earlier note names, is capacity that changes.** The plan knows a weekly
   budget, a day limit and sick leave. It does not know a light day, a week at half strength, or that the weeks after
   a crash must not be refilled. For a learner with ME/CFS or long COVID that last one is the one place the product
   could do harm (P4, P need 3; NICE and CDC guidance in §8, read from summaries, not in full).
6. **Several things rivals' users beg for are already here.** A streak that forgives (REW-spare; Duolingo's own A/B
   test of a streak-protection option shows 4% more returns), moving what was not done (reschedule and re-balance;
   2.5k votes at Structured), two-way calendar sync (3.2k votes), an MCP server with a preview before a change is
   kept (at least 11 rivals ship one, several only on a paid tier), undo. The rival sweep lists the forgiving streak
   as still to build; it is built.
7. **The ranked list is §4**: nine small repairs to do whatever the answer to point 2, eleven features that make the
   product better for its owner and for the users of §3, eight that only matter if it opens to others, and five to
   leave alone.

## 2. What is going wrong today

Severity as in §7. "Verified" means driven in a browser that day; the rest is read from code.

| # | What | Severity | Evidence |
|---|---|---|---|
| 1 | A fresh install shows the owner's plan, read-only: courses, deadline, holidays. No empty plan, sample or first-run path | blocker for release | A 1, verified on a scratch instance; `packages/plan-data/src/fs/bundled.ts` |
| 2 | No sign-in: whoever reaches the port edits the plan. Tailscale or the proxy password is the only gate | blocker for hosting | A 2; `docs/phone.md` |
| 3 | The clock is Europe/Minsk with no label; holidays are one fixed list | major outside UTC+3 | A 5; `packages/plan-domain/src/core/dates.ts:1` |
| 4 | Language ignores the browser: an `en-US` browser gets Russian | major for a newcomer | A 4, verified |
| 5 | The phone is a tab: no manifest, no service worker, reminders only in an open tab, reach only over Tailscale to a Mac that is awake | major | A 7, verified; `docs/phone.md` |
| 6 | Timer and window clients are Mac only; Windows, Linux and Android have the browser tab and a chime that needs a click | major off the Mac | A 18; P6, P12 |
| 7 | Intake reads four providers and refuses Coursera, edX, LinkedIn Learning, Codecademy, freeCodeCamp and AWS Skill Builder on their terms; the manual path was not walked | major | `packages/plan-domain/src/intake/providers.ts:32-129`; P1, P6, P9 |
| 8 | No capacity that varies: no light day, no half week, re-balance fills to the budget after time away | major for health personas | P need 3; grep for energy, fatigue, pacing finds nothing |
| 9 | Text is fixed px and small; no text-size setting | major for low vision and age | §8 measured table |
| 10 | Settings: 85 of 160 controls under 24 px (the per-weekday hour and minute pickers), below WCAG 2.5.8 | major on touch, tremor, voice | §8 measured table |
| 11 | Touch targets on the phone are 36 px in the app bar and 26 px on rows | minor to major on a phone | A 8, verified |
| 12 | No `<main>` on any route, one unnamed button on Focus, a heading-order jump on the phone Plan page, the grey «ждёт отметки» fails contrast, the 404 page has no heading | minor, cheap | A 10; axe run in §8 |
| 13 | The week grid has no grid roles and no arrow-key cell model; a screen-reader user tabs through every event (inferred, no screen reader was run) | major for a blind user | P5 |
| 14 | No error or loading boundary: a failed loader falls to the router's default (not triggered) | major, unverified | A 11; `apps/web/src/routes/__root.tsx` |
| 15 | Progress is about 4,000 px tall and reads as an analyst's page; "d late" and "later than planned" stand in it | major for beginners and anxious users | A 6; P6, P11; named before in `experience-review.md` X2 |
| 16 | Backup and restore exist as documentation only | major for anyone but the owner | A 15 |
| 17 | No course lifecycle past the finish card: no archive, no logbook | major past six courses | A 16; on the planner-scheduling trajectory |
| 18 | Phone timeline still cuts course names (`Huggin…`, `Certifi…`) | minor | A 9, verified; open since `usability-review.md` §4.2 |
| 19 | Fonts load from Google Fonts | minor | A 12; `__root.tsx:31-34` |
| 20 | A missed stretch answers with a red ring, an overdue count and several compared options; no single calm way back | major for ADHD, burnout, low confidence | P2, P6, P9, P11 |

One correction to the audit. It lists "opening the page performs writes" as a defect (A 3). The stopwatch call is the
owner's ruling of 17 Dec (MAC-planner-opened): the server starts the timer only when a timer client is listening and
nothing runs, once per tab. It is right for one owner. It becomes wrong the day a second person, or a shared link, can
open the planner, so it belongs with sign-in (§4, C2), not with the bugs.

What holds and must not be broken: one app bar on every route; the Today card; undo, history and the change preview;
a non-drag path for every drag; the letter-keys switch; missed shown by shape and word, not colour alone; the weekly
streak with a spare week and no shame; sick leave with «Ещё болею»; the server-held timer; reduced motion; 1,984
message keys in each of three languages; no sideways scroll at 390 px (§7 "works well", §8 "keep").

## 3. The simulated users

Composites built from the sources in §8, not user research. W works, S struggles, B blocked. Steps: J1 setup, J2 first
course, J3 capacity, J4 a study day, J5 a missed week, J6 review and motivation, J7 their device and assistive tech.

| Persona | J1 | J2 | J3 | J4 | J5 | J6 | J7 | What stops them first |
|---|---|---|---|---|---|---|---|---|
| P1 Maya, 16, exam student, budget Android | B | S | S | S | W/S | S | S | No way in; school subjects are on no provider; no exam date as a first-class thing |
| P2 Tomás, 22, ADHD, Mac and iPhone | S | W | W | W | S | W/S | S | Ten days away answer with red and choices; phone needs the Mac awake |
| P3 Priya, 34, nurse on rotating shifts, Android | B | W | S | S | W | S | S | Hours are fixed per weekday while her weeks differ; sessions are not sized to a 40-minute gap |
| P4 Elena, 41, ME/CFS after COVID | B/S | W/S | S | S | S | S | S | No daily capacity to lower; re-balance refills after a crash |
| P5 Jonas, 29, blind, NVDA and VoiceOver | B/S | S | S | S | W | W | S | No landmark, no grid model for the week |
| P6 Carol, 52, career changer, low digital confidence | B | B/S | S | S | S | W | S | Install is a developer guide; Coursera is refused; planner jargon |
| P7 Walter, 67, presbyopia and tremor, iPad | B/S | W | S | S | W/S | W | S | Small text, tiny Settings controls, a press-and-hold that starts a drag |
| P8 Aiko, 38, RSI, voice control and keys only | S | W | S | S/W | W | W | S | Small targets for a voice grid; hold-only "go later"; chords of three keys |
| P9 Sara, 26, dyslexic, English as a second language | B | S | S | S | S | W | W | Long hints, no spacing or text-size options; AWS Skill Builder is refused |
| P10 Dmitri, 45, senior engineer, Linux | W | W | W | W/S | W | W | W | Only that the timer app does not run on Linux |
| P11 Lena, 31, after burnout and depression | S/B | W/S | S | W | S | S | W | The red ring is the loudest thing in the week; "d late" in Progress |
| P12 Ahmed, 24, Windows only, Arabic speaker | S | W | W | S | W | W | S | No tray timer, no notification with the tab closed |

Reading it: J1 is the wall, then J3 and J7. The missed week (J5) and the review (J6) hold up for most, which is where
the product's own work of the last month went.

Three tensions the personas expose, to settle before building (§8, risks):

- **Streaks.** They help P1 and P2 and can hurt P4, P11 and P3. The evidence of harm is qualitative, one case study,
  and not causal. The weekly, forgiving form here is already the mildest in the field; the missing piece is a way to
  pause it or turn it off.
- **Re-balance after time away.** It is the product's strength for P2, P3 and P10 and its risk for P4 and P11.
- **Density.** P10 wants more on screen; P6, P7 and P9 want less and larger. That is a setting, not a second UI.

Not driven: a screen reader, voice control, a real Android phone, Windows, 200% zoom. Every line about them is
inferred from markup.

## 4. The ranked feature list

**Impact** is given twice: for the owner today, and for the wider users of §3. H removes a blocker or is a top-voted
ask; M removes daily friction; L is polish. **Size** is relative to this repository: S is one change in one module;
M is a `PlanChange` or a setting with its UI, spec and three languages; L crosses packages or adds a port; XL is a
new deployable or a change to who the product is for. Order inside a group is value for size.

### A. Do whatever the answer about other users: small repairs

| # | Feature | Owner | Wider | Size | Leans on | Touches |
|---|---|---|---|---|---|---|
| A1 | Page structure: `<main>`, heading order, a name on the Focus button, a heading on 404, contrast of «ждёт отметки» | L | H | S | §2 row 12 | `apps/web/src/routes/__root.tsx`, `packages/ui` |
| A2 | Settings pickers and bar controls at 24 px at least, 44 px under a coarse pointer | M | H | S–M | §2 rows 10, 11 | `modules/planner/src/features/settings`, `packages/ui` |
| A3 | Installable web app: a manifest and icons, so the phone opens it as an app | H | H | S | §2 row 5; R 1 | `apps/web`; `docs/specs/phone.md` |
| A4 | An error boundary with a retry and a "server out of reach" state | M | M | S | §2 row 14 | `__root.tsx` |
| A5 | Calendar `short` names where the phone timeline cuts them | M | L | S | §2 row 18 | timeline rows |
| A6 | Fonts served from the app | L | M | S | §2 row 19 | `__root.tsx`, `packages/ui` |
| A7 | "Download my data" and restore in Settings: plan, edits, notes, history | M | H | S–M | §2 row 16 | a use case in `plan-service`, `plan-data/src/fs` |
| A8 | First visit follows the browser's language | none | H | S | §2 row 4 | Paraglide strategy in `packages/i18n` |
| A9 | A session note opens a tutor prompt in the owner's own chat (Claude, ChatGPT) with the module and the note filled in | M | M | S | R 9; the tutor that refuses is what not to copy | `modules/planner` notes, `protocol/guide.ts` |

### B. Features: better for the owner, and for the users of §3

| # | Feature | Owner | Wider | Size | Leans on | Notes |
|---|---|---|---|---|---|---|
| B1 | Reminders with the app closed: Web Push from the server, the Mac app's mark as it is | H | H | M | §2 row 5; R 1, the top table stake | Needs A3 and an https address, which Tailscale Serve already gives |
| B2 | Text size and density as a setting; sizes in rem so the browser's own setting also works | M | H | M | §2 row 9; P5–P9, P11; NN/g on older users | `packages/ui/src/theme.css`, `docs/specs/look.md` |
| B3 | Capacity that varies: a day marked light or off in one press, a week at a fraction, and a rule that a re-balance does not refill the weeks after sick leave unless asked | M | H | L | §2 row 8; P need 3 | A `PlanChange`, `rebalance`, the streak bar (a light week must count) |
| B4 | "Start again from today": one action after a missed stretch that proposes the smallest plan, as one undoable step, with the compared options behind it | M | H | M | §2 row 20; P need 4 | The catch-up scenario exists; this is its default and its wording |
| B5 | A finished-early session closes its block and offers what comes next | M | M | S–M | R 2: 2.3k votes at Structured | Take ahead and its re-balance offer exist (MAC-take-ahead, PL-pull-offer); check `session-loop.md` for what is left before building |
| B6 | Intake without a provider: paste a syllabus or a table of contents, or a photo of one, and get a draft course | M | H | M | §2 row 7; R 7: MyStudyLife builds a schedule from a photo, 10M+ downloads | The update protocol already carries a course; the reader is the new part |
| B7 | A deadline that is an exam: the plan packs toward the date and places recall sessions before it | L | H | M–L | P1; R 5, R 7; RemNote sells its exam scheduler | Deadlines exist as ◆ on a course |
| B8 | Recall from notes: a question written in a note comes back as part of a budgeted review session, spaced | M | M | M (L with drafted cards) | R 5: RemNote board 528, 390, 195 votes | Must keep the ruling of 22 Dec: reviews are calendar sessions, never a queue |
| B9 | Routines: a repeating block that is not a course (reading, practice), counted or not counted in the budget | M | M | M | R 3: 3.7k and 2.6k votes at Structured | Gym and the Saturday buffer are the two hand-made cases today |
| B10 | Quiet Progress: one switch that hides lateness and the forecast, and a pause for the streak; Progress opens on "is this week on track" | L | H | S–M | §2 row 15; P4, P11 | `experience-review.md` X1 and X2 proposed both halves |
| B11 | Course lifecycle: upcoming, active, done, and a logbook of what was finished | M | M | M | §2 row 17; R 13 | On the trajectory already |

### C. Only if the product opens to other people

| # | Feature | Wider | Size | Leans on | Notes |
|---|---|---|---|---|---|
| C1 | An empty plan and a first run: hours a week, study days, one course | H | L | §2 row 1; 7 personas | The owner's plan must stop being the bundled default |
| C2 | Sign-in and a role that only reads; the page-load timer start fires for the owner's devices only | H | L | §2 row 2 | MAC-sign-in is planned; MAC-bearer already carries a device token |
| C3 | A hosted copy, one plan per person | H | XL | 6 personas blocked at J1 | Keep the self-hosted path: the plan and the calendar tokens are local files today |
| C4 | A time zone and a first weekday per plan; holidays as a list of the plan | H | L | §2 row 3 | Every "Monday" rule and the sync read `core/dates.ts` |
| C5 | A remote MCP endpoint with OAuth and a listing in the connector directories | M | M | R 4: 11+ rivals, some paid-tier only | Needs C2. The preview before a change is kept is ahead of the field |
| C6 | A read-only link to progress, for a mentor or a study partner | M | S–M | R 8, R 13 | Needs C2. The busy-only feed exists (`docs/specs/share.md`) |
| C7 | A list or grid model of the week for screen readers, with arrow keys | H for P5 | L | §2 row 13 | Test with a real screen reader before choosing between the two |
| C8 | A timer off the Mac: a tray client for Windows and Linux over the focus protocol | M | L | §2 row 6 | The protocol is client-neutral; B1 covers most of the need first |

Further out, for the same case: availability per week for shift work and a "I have 40 minutes" fit (P3; M–L, the free
windows of PL-window-open are the start); a simple mode with shorter hints (P6, P9; M); a voice-control pass with
label-in-name checks and a press for the hold-only "go later" (P8; S–M); more languages and right-to-left (L).

### D. Leave alone

| What | Why |
|---|---|
| A daily streak, leagues, gems | The weekly one with a spare is built and is the form the evidence favours; the harm falls on P4 and P11 |
| Passive tracking of what is on screen | XL, privacy-heavy, and the explicit stopwatch is the stated preference (`rival-reviews-research.md` §8) |
| Travel time and locations | Top of Akiflow's board with 7 votes; study sessions do not travel |
| Body-doubling rooms | XL and needs a crowd; Focusmate has 12M sessions of head start |
| A tutor that refuses to answer, AI credit meters, a feature moved behind a paywall later | Each is shipped by a rival and disliked: Khanmigo's use fell where it only asked questions; Quizlet stands at 1.4 on Trustpilot (third-party figure) |

## 5. What the rival sweep adds to the earlier notes

- **Scale, read that day from the stores and filings.** Duolingo: 64.9M daily and 153.1M monthly users, 13.1M paying
  (its Q3 2026 filing). Structured: 4.79 from 170,346 ratings on iOS. Todoist: 4.80 from 131,892, 50M+ installs on
  Play. Tiimo: 4.60 from 22,995. MyStudyLife: 10M+ downloads (its own page). Studyplus: 10M+ users (its own page).
- **Price norms, a month on a yearly plan.** Schedulers 10 to 24 dollars; task managers 5; recall tools 0 to 8; AI
  study tools 8 to 18. A free tier or a 7 to 14 day trial is the rule; a student discount of 25 to 50% is common.
- **The one public board with real numbers is Structured's**: Routines 3.7k, two-way sync 3.2k, habits 2.6k,
  auto-move of what was not done 2.5k (done), end time follows an early finish 2.3k, search 1.8k. Akiflow's and
  Morgen's boards top out at 7 and 4 votes.
- **MCP became a table stake in 2026.** Todoist ships it on every plan; FlowSavvy, Rize and Vimcal gate it to a paid
  tier.
- **The chat tutors are free and do not plan.** ChatGPT study mode, Claude's learning mode and Gemini Guided Learning
  quiz and explain; none keeps a schedule across weeks. Nobody ships a plan across several course providers, which
  is still this product's own ground.
- **The field moved.** Coursera and Udemy merged on 11 May 2026 (290M learners, company figure). Clockwise shut down
  on 27 Mar 2026. Anki's stewardship is moving to AnkiHub (forum announcement, read as a snippet).

Most "praised" and "unmet" cells of the per-product table in §9 are empty or point to `rival-reviews-research.md`:
only Structured, Akiflow and Morgen had a board that could be read.

## 6. Questions for the owner, and limits

1. **One owner, or others too?** Group C is a quarter of work or more and changes two standing assumptions: the
   bundled plan and the fixed zone. Groups A and B do not wait for the answer.
2. **Is B3 wanted for its own sake?** It is the largest item in group B and the owner already has sick leave. Its
   case rests on the simulated users, not on a rival's vote count.
3. **B8 against the ruling of 22 Dec.** Recall that comes back must stay inside budgeted sessions; if that makes it
   too small to be worth an M, drop it.

Limits. The personas are composites. The medical guidance (NICE NG206, NG188, NG222, CDC) and the ADHD, streak and
shift-work papers were read from search summaries, not in full; the WCAG, COGA, APG, WebAIM and NN/g pages were
opened. No assistive technology, real Android phone or Windows machine was driven. Page weight was not measured. In
the rival sweep, figures marked "(3p)" or "(snippet)" are leads, and its closing section lists every one. The
audit's screenshots were kept in a session scratch folder and are not in the repository.

## 7. Evidence: product audit


### 1. Method and limits

**Driven first-hand (verified):**
- Playwright 1.65 from `apps/stand/node_modules` (Chromium) against the live server `http://localhost:3000`, **every non-GET/HEAD request aborted** (14 aborted POSTs per context, none sent). Routes `/`, `/timeline`, `/focus`, `/dashboard`, `/settings`, `/nonexistent`; desktop 1440×900 light + dark, phone 390×844 (touch) light. Measured: HTTP status, load time (load + 2.5 s wait), horizontal overflow, targets <44 px, unnamed buttons, landmarks, `<link rel=manifest>`, console errors, first 8 Tab stops (focus outline), screenshots (in `/private/tmp/claude-501/s/562885231120/scratchpad/shots/`).
- A **second, separate instance** of the already-built output (`apps/web/.output`, `HOST=127.0.0.1 PORT=3299`, empty scratch `PLAN_DATA_DIR`) to see what a stranger gets on first run; GET only, locale `en-US`, tz `America/New_York`. It was started by me and stopped by pid afterwards. :3000 was never stopped, restarted or rebuilt; nothing under `packages/plan-data/data` was touched.

**Only read, not driven (everything marked "unverified" below):** the Mac menu-bar app (`apps/apple`), the Tauri window (`apps/desktop`), MCP, every mutating flow (dialogs that store, New course, re-balance apply, Focus start), screen-reader behaviour, real iPhone Safari, offline behaviour, the component stand/stories. No mutating interaction was exercised; mutating findings come from code/specs.
**Not done:** no contrast re-measurement, no Lighthouse, no run of tests. Console showed only `net::ERR_FAILED` from my own aborted POSTs (and the expected 404), i.e. no app errors.

**Earlier docs read:** `experience-review.md` (4 Dec), `usability-review.md` (4 Dec), `competitive-direction.md` (5 Dec), `feature-research.md` (22 Nov, header only), `phone.md`, `specs/README.md` + spec statuses, `planner-scheduling/trajectory.md`. Many of their findings are fixed (§5); they are **not** repeated as new.

### 2. Expectation gaps

| Expectation | State | Evidence | Who it hurts |
|---|---|---|---|
| Sign-in / accounts / multi-user | **absent** | No auth in `apps/web`; `docs/phone.md`: "The planner has no sign-in: anyone who reaches it can edit the plan". Only protection = Tailscale or Caddy `basic_auth` (`Caddyfile`, `planner.env.example`). `MAC-sign-in` is `planned` (`docs/specs/desktop-app.md:257`). Plan repo is single-owner (`LOCAL_OWNER`, `packages/plan-data/src/fs/plans.ts`) | any 2nd user, family, shared host |
| Onboarding / empty state / sample data | **absent** | Verified: a fresh empty data dir serves **the owner's own bundled plan** ("AI Agent Engineer", Gemini/HF courses, Orthodox/Catholic holidays) read-only, Settings says «План здесь только для чтения: менять его настройки может владелец». No blank-plan creation use case found (grep `plan.create/new/blank` → none); `packages/plan-data/src/fs/bundled.ts` imports `data/plan.json`; `docs/deployment.md`: "empty volume serves the plan bundled into the image". `competitive-direction.md` §2.1 lists "onboarding for an empty plan" as *Behind for a product* | every new user; also privacy of the owner when image is shared |
| Notifications / reminders when app closed | **partial** | Web: `new Notification` only while a tab is open (`modules/planner/src/features/reminders/model/use-reminders.ts:13,54,68`); no push (`PushManager`/web-push: no hits). Mac app has a reminder mark (`desktop-app-mark.md`) — unverified in use | phone users, anyone not at the Mac |
| Mobile / PWA / install / offline | **partial→absent** | Verified: no `<link rel=manifest>` on any route; no service worker (grep `navigator.serviceWorker` → none in app code). Phone works only as a browser tab over Tailscale (`docs/phone.md`, PH-*). Fonts come from `fonts.googleapis.com` (`apps/web/src/routes/__root.tsx:31-34`), so first paint offline/blocked falls back | phone users, flaky networks |
| Search | **present** | ⌘K palette + search (`features/command-palette`), screenshot shows «Поиск ⌘K». Known gap: finds titles not courses (`usability-review` §4.2) — unverified whether fixed | — |
| Recurring events | **present/partial** | `packages/plan-domain/src/core/recurrence.ts`, `occurrences.ts`; monthly repeats and event→repeat conversion still on trajectory "Soon" (`trajectory.md`) | habit-style users |
| Import / export | **present** | ICS per calendar and zip (`routes/api/ics.$calendarId.ts`, `ics-zip.ts`), notes export/import, plan files library (`features/open-plan-file`) | — |
| Two-way calendar sync | **present** | Google + Outlook (`specs/calendar-sync*.md`); Settings shows Outlook "Синхронизировано Чт, 24 дек 00:09", Google "Не подключено". Connect only at `localhost` on the Mac (`docs/phone.md` "What stays on the Mac"); third-party OAuth verification not done (`competitive-direction.md` §2.1) | non-owner users who need own OAuth client |
| Data backup | **partial** | Docs only: `docs/deployment.md` §6 "Updates, backups and restore"; history of 100 snapshots (`history.md`); no in-app "download everything"/scheduled backup found (unverified: only grep for export routes) | everyone; one volume, one instance |
| Settings | **present** | `/settings`: weekly hours, daily cap, study windows per weekday, language, theme, icons-only, letter keys, reminders lead time | — |
| Time zones | **absent (fixed)** | `packages/plan-domain/src/core/dates.ts:1,7` — Europe/Minsk = fixed UTC+3 offset "no DST"; plan JSON `meta.timezone: "Europe/Minsk"`. Verified: a browser in America/New_York shows Minsk wall-clock (e.g. «00:55») unlabelled. `features/second-zone` offers a second clock only (unverified how complete) | anyone outside UTC+3; travellers |
| Locale | **partial** | ru/en/es, 1984 keys each, none missing (verified). But **language does not follow the browser**: `en-US` browser got the Russian UI (baseLocale `ru`, `packages/i18n/project.inlang/settings.json`; no `navigator.language` use found). Plan content stays Russian by rule; holidays are a fixed Minsk list | non-Russian first-time visitors |
| Undo | **present** | undo/redo buttons in toolbar, `PlanHistory`, `specs/history.md`, trash with 30-day purge | — |
| Sharing | **partial** | Busy-only feed address (`specs/share.md`); no collaborative or read-only link to the plan itself | families, mentors, study groups |
| Progress / stats | **present, dense** | `/dashboard` is 4164 px tall on desktop, 3943 px on phone (verified); range forecast, pace, load; earlier docs: analyst-first | beginners (see F6) |
| Streaks / motivation | **present** | Week streak with spare week (`specs/rewards.md`, REW-*), finish card, no-shame rule REW-no-shame; Duolingo-style daily streak deliberately not built | — |
| Spaced review | **partial** | Module reviews at 1/3/7 days exist (`competitive-direction.md` §2.1); spaced review of *finished courses* (C6) planned only | learners who finish courses |
| Accessibility settings | **partial** | Dark mode + system, reduced-motion respected (`docs/experience-review.md` X5), icons-only, letter-key switch (WCAG 2.1.4), `aria-live`/status in 70 TSX files. **No text-size / contrast / high-contrast setting**; no `<main>` landmark (verified, `main:0` on all routes) | low vision, screen-reader users |
| Dark mode | **present** | verified light/dark both render; LOOK-dark-mirror/LOOK-mark-contrast hold (`specs/look.md:22-26`) | — |
| Install & deploy for a non-owner | **partial** | Docker image, compose, Caddy, env example, `docker-smoke` (`docs/deployment.md`); but one instance, one volume, no accounts, plan content generated from TypeScript source `packages/plan-content/src/content.ts` (`CLAUDE.md`) — a stranger defines courses via New course dialog / chat, not onboarding | self-hosters |
| Error / offline / loading states | **weak** | `__root.tsx` defines `notFoundComponent` only — no `errorComponent`/`pendingComponent` anywhere in `apps/web/src` (grep). A failed loader (server down) therefore falls to the router default (unverified, not triggered). Verified 404 page = one grey line + link, no heading, still in bar | everyone on a flaky link |

### 3. Things going wrong

Severity: blocker = cannot be used by someone other than the owner; major = real friction for many; minor = polish.

1. **A new user gets the owner's life, not an empty planner.** *blocker (for any wider release)*. Where: first run of any fresh data dir / Docker image. Evidence: verified on the :3299 instance — course names, deadline "5 дней до дедлайна · Вт, 29 дек", «AI Agent Engineer», read-only Settings; `bundled.ts`; `docs/deployment.md`. Earlier doc: partly (`competitive-direction.md` §2.1 "onboarding for an empty plan"). Fix: ship an empty/sample plan bundle and a "start" card (New course / open file / try a sample).
2. **No sign-in; the same server function surface edits the plan for anyone who reaches the port.** *blocker (for hosting), minor (for Tailscale owner)*. Evidence: `docs/phone.md`; routes `/api/plan-update`, `/api/focus` accept POST with no auth; `Caddyfile` is the only gate. Earlier doc: yes (`phone.md`, `MAC-sign-in`). Fix: per-device token + read-only viewer role.
3. **Opening the page performs writes/sync.** *major*. Evidence (verified): each page load tried two POST server functions (`src/server/focus.ts` `arriveAtPlanner`, `src/server/calendars.ts` `syncCalendarNow`) — aborted by my harness; commit `d005ec76` "opening the planner starts the stopwatch for a timer". So "just looking" at the live app (or a stranger/second tab/phone) can start a timer or trigger a calendar sync; read-only audit needed an abort layer. Earlier doc: no. Fix: only fire on an explicit press or when the visitor is the owner device.
4. **Language ignores the browser; the first screen of an English/Spanish visitor is Russian.** *major*. Evidence: verified (en-US browser → Russian UI, tab title «через 23 мин · …»). Settings has RU/EN/ES switch, but only after the visitor finds the gear. Earlier doc: no. Fix: enable the `preferredLanguage` strategy on first visit.
5. **Time zone is hard-wired to Minsk with no label.** *major (for anyone not UTC+3)*. Evidence: `core/dates.ts:1-7`; verified a New York browser shows Minsk times with no zone cue; holidays list is Belarus/ Catholic/Orthodox mix in `plan.json`. Earlier doc: only in CLAUDE.md as an assumption. Fix: store a zone in the plan, label it in the bar, make holidays a per-plan list.
6. **Progress is an analyst page.** *major*. Evidence: verified 4164 px (desktop) / 3943 px (phone) page; sections «Сейчас / Темп и сроки / Привычки …». Earlier doc: yes (`experience-review` X2, `usability-review` §4.6); gating of empty charts and flow hero not verified as fixed from the screenshot alone (unverified). Fix: lead with "this week on track?" and fold analyst charts under «Подробно».
7. **Phone is a browser tab, not an app.** *major*. Evidence: verified no manifest on all routes; no service worker; reminders only in an open tab; requires Tailscale + Mac awake (`docs/phone.md`). Earlier doc: yes (`experience-review` X11; `phone-reach-research.md`; Stage 5 in `competitive-direction.md`). Fix: manifest + installable shell first (S), Web Push second.
8. **Touch targets below 44 px on the phone.** *minor→major on phone*. Evidence (verified at 390 px, light): app-bar tabs 36 px tall (`Сегодня 70×36`, `План 49×36`, `Курсы 57×36`, `Прогресс 78×36`), gear 36×36, Focus's timer-view button 36×36, "Открыть план" link on 404 102×18, event rows 26 px high. Desktop: 67 sub-44 targets on `/` (36 px bar buttons), 98 on `/settings`. 36 px meets WCAG 2.2 AA 2.5.8 (24 px) but not the 44 px of Apple HIG / AAA. Earlier doc: partly (a few phone fixes `fc314915`, `7566da5a`). Fix: 44 px hit area on bar and row controls at `pointer:coarse`.
9. **Course names still cut on the phone timeline.** *minor*. Evidence: verified screenshot `phone-light-timeline.png`: `Certifi…`, `Huggin…` ×2, `Practic…`, «егодня» clipped. Earlier doc: yes, `usability-review` §4.2, §4.7 (open). Fix: render calendar `short` where space is tight.
10. **No `<main>` landmark; 404 page has no heading; unnamed button on Focus.** *minor*. Evidence: verified `main:0` on all six routes; `noName 1` on `/focus` at both widths (a button with no text/label); 404 text is a bare `<p>`. Earlier doc: no. Fix: wrap routes in `<main>`, label the Focus control, add `h1` to not-found.
11. **No error or loading boundary.** *major (unverified in practice)*. Evidence: `__root.tsx` has only `notFoundComponent` (code read); no `errorComponent`/`pendingComponent` in `apps/web/src` (grep). Pages took 2.7–3.8 s to settle on the dev server (verified, includes my 2.5 s wait, so true load is ≈0.2–1.3 s; not separately measured). Earlier doc: `usability-review` §4.8 noted payload growth only. Fix: root `errorComponent` with retry + "server unreachable" state.
12. **Fonts load from Google Fonts CDN.** *minor*. Evidence: `__root.tsx:31-34`; paraglide project modules also pulled from `cdn.jsdelivr.net` at build (`project.inlang/settings.json`). Impact: offline first paint, privacy-minded users, GDPR (IP to Google), air-gapped build. Fix: self-host Golos/Unbounded, vendor the inlang plugins.
13. **No text-size or contrast control, and key-driven UX defaults on.** *minor*. Evidence: no setting in `/settings` (screenshot); «Клавиши-буквы» is on by default (✓ in screenshot) and the switch is per-browser. Earlier doc: letter-key switch done; text size not named. Fix: root font-scale setting (respects browser size already?) — unverified.
14. **A first-time user has no map of the four pages + ⋮ menus.** *minor*. Evidence: «Подсказки: что есть на странице» and «Горячие клавиши» exist behind the gear; the Plan page opens on 6 rows of chrome (title, countdown, awaiting, view/date, filters/search/+Событие, ⋮) before the grid in the 900 px screenshot, though the grid now starts at y≈283 rather than 367 (improved). Earlier doc: yes (`usability-review` §4.3). Fix: first-run tour or empty-state hints.
15. **Backup is a doc, not a feature.** *major for a wider user base*. Evidence: no in-app export-all/restore found; one volume at `/data`, one instance (`docs/deployment.md`). Earlier doc: indirectly. Fix: "Download my data" zip (plan, edits, notes) + restore, shown in Settings.
16. **Course lifecycle (archive/queue) is still thin.** *major once a user has >6 courses*. Evidence: no archive state in specs (only finish card REW-finish-card and queue order SC-queue-order); `trajectory.md` "Soon: course lifecycle with a queue and a Пройдено logbook". Earlier doc: yes (`usability-review` §4.1, #3). Fix: states upcoming/active/done.
17. **Sharing and collaboration are one-way.** *minor now*. Evidence: `specs/share.md` busy-only feed; no mentor/study-partner view. Fix: read-only plan link (depends on 2).
18. **Mac menu-bar and Tauri window are macOS-only and need a local server.** *major for non-Mac users, unverified in use*. Evidence: `apps/apple` (Swift/SwiftUI), `apps/desktop` Tauri "address fixed when it is built", `learningcurve-planner://` reaches only `/Applications` (`CLAUDE.md`); neither runs in CI. Fix: none for Windows/Linux except the PWA path (7).
19. **MCP/agent surface is local and unauthenticated.** *minor, unverified*. Evidence: `apps/mcp`, "remote MCP endpoint" is Stage 5 in `competitive-direction.md`.

### 4. What works well and must not be broken

- One sticky bar with four sections + gear, identical on every route (verified on all six routes, both widths; matches the "one app bar" ruling). Next-up chip with live countdown and tab title.
- Focus-first day card (`/focus` «Сегодня»): Дальше → Начать в фокусе / Выполнено, parts folded under the topic (`LOOK-parts-fold`).
- Settings is short and honest: limits, study windows past midnight, language/theme/keys on one page, read-only text when the viewer isn't the owner.
- Dark mode and colours (LOOK-mark-contrast, LOOK-dark-mirror); focus outlines present on Tab (2 px solid on every tab stop tested).
- No horizontal page overflow on any route at 390 px (verified: scrollWidth 379 ≤ 390).
- The priced re-balance, three-gap lateness vocabulary, history/undo/trash, week streak with no-shame rule (all specs `holds`).
- Specs with pinned tests; i18n completeness (1984/1984/1984 keys).

### 5. Earlier findings since fixed (checked)

| Earlier finding | Source | Status | Evidence |
|---|---|---|---|
| One toolbar row in every view | experience-review F1 | fixed | verified: one row at 1440 px (screenshot `desktop-light-plan.png`); `3976994` |
| Budget bar alarm-red when on budget | F4 | fixed | `b248bcb` (visual not re-checked at 12/12) |
| Countdown card 320 px on phone | F6 | fixed | verified: two-line card on phone |
| Colour contrast of Gemini in dark mode | X4 | fixed | `specs/look.md` LOOK-mark-contrast/-dark-mirror holds |
| Done = struck-through green | X3 | fixed | `specs/look.md:59` LOOK-done-quiet |
| Week streak not built | X1 | fixed | `specs/rewards.md` REW-week-bar and the rules beside it; commits `8af4b987`, `03cfa392` |
| Finish card | X1/C5 | built (spec holds, not seen live) | REW-finish-card |
| Phone app bar didn't fit four tabs | usability §4.7 | fixed | verified all four tabs visible at 390 px; `65685e22` |
| Progress overflowed sideways on phone | usability §4.7 | fixed | `6ab38c1`; verified no overflow |
| Map panel blank past ~36 weeks | usability §4.4 | fixed | `49dee4e` |
| Today's «(1/2)» tail, done session shown as current | usability | fixed | `2144665` |
| Letter keys dead in a Cyrillic layout | F8 | fixed | `091ac0b`; switch for letter keys now in Settings (verified) |
| Queue order apart from calendar list, one pace | D12 | built | `28e03348`, `5d4d6fec`, `d88274b3` |
| Session note / brief / close of day | X7/X8/X10 | built per specs (`session-notes.md`, `session-loop.md`, `rewards.md`); not driven |

**Still standing from earlier docs (verified or code-read today):** phone timeline name cuts (9), no PWA/push (7), Progress length (6), no course lifecycle (16), Chrome above grid (partly improved), no sign-in (2), no onboarding (1).

## 8. Evidence: simulated users and accessibility


Date of work: 2026-12-24. Repo at `develop` (296c7835).

### 1. Method and limits

**Driven (read-only, real server at :3000, live owner plan).**
- Playwright (chromium 1.65.1) + axe-core 4.14.1 (rules wcag2a/aa, wcag21aa, wcag22aa, best-practice). Pages `/ru/`, `/ru/focus`, `/ru/dashboard`, `/ru/timeline`, `/ru/settings`, at 1440×900 and at 390×844 touch (iPhone-like, not a real Android).
- Every non-GET request was aborted. The app itself tries to POST on load: `/_serverFn/…focus.ts…arriveAtPlanner` on every page, and `…calendars.ts…syncCalendarNow` on `/` and `/settings`. All were blocked, none were sent. Nothing was pressed, no timer started.
- Per page it also measured interactive-element sizes, computed font sizes and `role=grid|table`. Script: `/private/tmp/claude-501/s/562885231120/scratchpad/axe-run.cjs`.
- The server at :3000 appears to be the Vite dev server (inferred from `docs/phone.md` PH-dev-closed). Page weight and speed were therefore **not** measured: a dev bundle says nothing about low bandwidth.

**Not driven (read from code or specs only).** No screen reader (NVDA, VoiceOver, TalkBack), no voice control, no switch device, no 200 % zoom or text-spacing override, no real Android or old phone, no Windows. Every "SR user would …" or "voice user would …" line is an inference from markup and is marked *(inferred)*.

**Persona method.** Personas are composites built from the sources in §2. They are not user research. Where a claim about what the product does is not backed by a path or an axe result, it is marked *(unverified)*.

**Sources I could not open.**
- NICE NG206 and CDC `…/me-cfs/treatment/` returned 403/404 to WebFetch. I used search-result summaries of NICE and CDC pages instead (quoted below as "via search").
- The BDA style guide returned 404. I used secondary copies of it.
- NICE NG188 recommendation wording was not read in full.

### 2. Evidence base: per condition, the needs

| Condition / situation | Needs from planning and study software | Sources (opened = O, summary only = S) |
|---|---|---|
| **Pointer and motor** (tremor, RSI, one-handed, switch, voice, eye-gaze) | Pointer targets at least 24×24 CSS px, or spaced so a 24 px circle overlaps no other target (2.5.8). Anything done by dragging must be doable with a single pointer without dragging (2.5.7); the page names trackball, head pointer, eye-gaze and speech-mouse users, and says a keyboard alternative alone does not cover touch users without a keyboard. A control's accessible name must contain its visible text, so a spoken "click Save" works (2.5.3). | O: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · O: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html · O: https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html |
| **Blind and low-vision screen-reader users** | A calendar is a composite widget. APG grid: one tab stop, arrow keys move by cell, Home/End, PageUp/PageDown, Enter or F2 to operate inside a cell, Esc to return. A grid suits interactive data. WebAIM survey 10: 71.6 % look for headings first, 31.8 % use landmarks often, 88.8 % find heading levels useful. Top problems: unexpected widget behaviour, buttons or links that make no sense, screens that change unexpectedly, no keyboard access. 91.3 % use a screen reader on mobile; iOS/VoiceOver 70.6 % vs Android 27.6 %. Desktop NVDA 37.7 % and JAWS 40.5 % (Windows), VoiceOver 9.7 %. | O: https://www.w3.org/WAI/ARIA/apg/patterns/grid/ · O: https://webaim.org/projects/screenreadersurvey10/ |
| **Cognitive and learning disabilities, ADHD, executive function, low digital literacy** | W3C COGA "Making Content Usable" objectives: 1 understand what things are and how to use them; 2 find what you need; 3 clear content; 4 avoid mistakes and recover (undo, go back); 5 help users focus; 6 do not rely on memory (no calculations, no remembering); 7 help and support; 8 adaptation and personalisation. Patterns: "Limit Interruptions" (4.6.1), "Make Short Critical Paths" (4.6.2), "Avoid Too Much Content" (4.6.3), "Provide Reminders" (4.8.7), "Do Not Rely on Users Calculations or Memorizing Information" (4.7.5), "Use Clear Words" (4.4.1), "Ensure Controls and Content Do Not Move Unexpectedly" (4.5.1). Time limits must be turnable off or extendable (2.2.1). | O (first 100k of 470k chars): https://www.w3.org/TR/coga-usable/ · O: https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html |
| **ADHD** | Evidence for planning interventions in college students is thin and mixed. A 6-session CBT planning RCT (N=58) found benefit on inattention only, modest. An organization/time-management/planning group programme (22 vs 15, not randomised) improved inattention and academic impairment. An open trial (Solanto & Scheres 2021) improved time-management scores but not GPA. Timing deficits are real but inconsistent: a 55-study meta-analysis (Marx 2021) found broad timing deficits, mostly in reproduction tasks; Zheng 2020 found the deficit in reproduction but not estimation. Two takeaways: external time cues and short-horizon plans are the better-supported aids, and "ADHD = time blindness" should not be treated as settled. | S: search summary (not full text) of https://pure.psu.edu/en/publications/efficacy-of-an-organizational-skills-intervention-for-college-stu/ and https://pubmed.ncbi.nlm.nih.gov/29998770/ · S: https://pmc.ncbi.nlm.nih.gov/articles/PMC9962130/ (adult ADHD time-perception review) |
| **Dyslexia and reading** | BDA style guide (via secondary copies): sans-serif, 12–14 pt or 1–1.2 em, avoid pure white or pure black, left-aligned, short plain text. Dyslexia Scotland: no single "dyslexia font". WCAG 3.1.5 (AAA): provide content readable at lower-secondary level. Page says short common words and short sentences are easier to decode; it does not mention non-native speakers. | S: https://www.bumc.bu.edu/jmedday/files/2025/05/Dyslexia-friendly-style-guide.docx · S: https://dyslexiascotland.org.uk/dyslexia-friendly-typed-formats · O: https://www.w3.org/WAI/WCAG22/Understanding/reading-level.html |
| **ME/CFS and long COVID, fluctuating capacity** | NICE NG206 (via search): stay within the energy limit for any activity, do not push through symptoms, balance activity with rest, and programmes of fixed incremental increases (graded exercise) should not be offered. CDC (via search): pacing, a 1–2 week diary of activity and symptoms to find limits, "energy envelope", PEM worsens 12–48 h after exertion and can last days to weeks, and stimulants risk "push-and-crash". NICE NG188: rehabilitation plans should account for symptoms that fluctuate and say what to do when they return or change; people should be able to re-enter services. **Implication:** any "catch up" or "rebalance" that stacks missed work onto later weeks can be a harm vector. | S: https://www.nice.org.uk/guidance/ng206/chapter/recommendations (403 to me; via search) · S: https://www.cdc.gov/me-cfs/treatment/index.html and https://www.cdc.gov/me-cfs/pdfs/NCEZID-Pacing-CDC-June-3-2019-508.pdf (via search) · S: https://www.nice.org.uk/guidance/NG188/chapter/management |
| **Depression, burnout, anxiety; streak and guilt mechanics** | NICE NG222 (via search): behavioural activation uses goals and activity schedules and is supported by good evidence (group BA is among the most cost-effective options for less severe depression). Burnout and graded return to study were not covered by anything I found. Streak harm: the only peer-reviewed item found is a qualitative case study of Duolingo (Mogavi et al., arXiv 2203.16175): fixation on gamification went with self-criticism and apprehension (association, not causation). A Northwestern working paper (IPR wp-26-05, a field experiment with schoolchildren, not peer-reviewed) speculates that loss aversion amplifies streaks. I found no peer-reviewed causal study of streak-induced anxiety. Treat "streaks cause guilt" as plausible but unproven. | S: https://www.nice.org.uk/guidance/ng222/chapter/Rationale-and-impact · S: https://arxiv.org/pdf/2203.16175 · S: https://www.ipr.northwestern.edu/documents/working-papers/2026/wp-26-05.pdf |
| **Older adults** | NN/g (123 participants aged 65+, three rounds, latest 2018–19): vision, hearing and dexterity decline with age; tiny type and small buttons, dropdowns and links are common problems; mobile text is too small and light; older users make more errors, blame themselves, and miss error messages; accept several input formats (the cited example is a date-time picker that did not allow typing); larger text and larger targets. Website ability declines about 0.8 % a year from 25 to 60. | O: https://www.nngroup.com/articles/usability-for-senior-citizens/ |
| **Teenagers and students with exams** | Practice testing and distributed practice are the two techniques rated high-utility across ages and tests (Dunlosky 2013); rereading and highlighting are low. Planning software should therefore schedule retrieval and spacing before exam dates, not just reading blocks. | S: https://www.pubmed.gov/26173288/ (summary via search) |
| **Shift workers, carers, part-time adult learners** | Time can be present but unusable: fragmented, unpredictable, institutionally misaligned, or depleted (South African adult-education study of night-shift riders). Online adult learners juggle four demands (study, family, work, self) and need heavier self-regulation (2022 case study). Wolters et al. 2020 frames time management as self-regulated learning. Practitioner pieces suggest short blocks and weekly rather than daily targets. | S: https://unisapressjournals.co.za/index.php/EAC/article/download/22341/9236/115486 · S: https://doi.org/10.1007/s10648-020-09519-z · S: https://educationaltechnologyjournal.springeropen.com/counter/pdf/10.1186/s41239-022-00338-6.pdf |
| **Low bandwidth, old phones** | Budget for a ~$200 Android on a 400 Kbps link with 400 ms RTT. A 2024 figure puts a 3-second target at about 730 KiB total and 365 KiB compressed JS. JS costs at least 3× more per byte than other content, and parse time varies 2–5× across phones. These are third-party figures (Russell, Osmani, web.dev PROXX), not primary standards. | S: https://infrequently.org/2017/10/can-you-afford-it-real-world-web-performance-budgets · S: https://web.dev/articles/load-faster-like-proxx |
| **Non-native speakers** | No dedicated source opened. WCAG 3.1.5 and COGA "Use Clear Words" (4.4.1) are the nearest. The nearest evidence is the dyslexia and plain-language rows. Non-native-specific claims below are *(unverified)*. | n/a |

### 3. What the product does today for these needs (facts used in the journeys)

**Setup and platforms**
- **No sign-in and no onboarding.** `docs/phone.md`: "The planner has no sign-in: anyone who reaches it can edit the plan." The only gate is Tailscale or the Docker `proxy` profile's password (`docs/deployment.md`, README).
- **First run is the owner's plan.** The plan is generated by `pnpm run plan` from `packages/plan-content/src/content.ts` (the owner's courses). Docker without the seed shows "the plan baked into the image with no editing controls" (`docs/deployment.md:53`). There is no empty-plan start and no wizard.
- **Install needs `git clone`, pnpm/Node or Docker, a domain, `planner.env`** (README row 5, `docs/deployment.md:133`).
- **Phone reach is documented for iPhone only**, via Tailscale Serve to the owner's Mac. Android is not mentioned in `docs/phone.md`.
- **Timer and desktop clients:** the menu-bar timer is Mac only (`apps/apple`). The Tauri window builds only the macOS bundle (`apps/desktop/src-tauri/tauri.conf.json` has `targets: ["app"]`; the platform inference is mine). Windows, Linux and Android get the browser only.

**Courses and capacity**
- **Intake reads four providers:** DeepLearning.AI, Hugging Face Learn, Microsoft Learn, Google Skills (`packages/plan-domain/src/intake/providers.ts:32-61`). It refuses Coursera, edX, LinkedIn Learning, Codecademy, freeCodeCamp and AWS Skill Builder on their terms (`:84-129`). Otherwise there is a New Course dialog and an AI-chat template (`ai_tpl_course_text`). A fully manual path exists but I did not walk it *(unverified)*.
- **Capacity controls exist:** a weekly budget (`settings_budget`), a day limit (`settings_day_limit`), per-weekday study hours (Settings grid), and time away of kinds holiday, day off, sick leave, vacation and label, with "Ещё болею" to extend sick leave (`docs/specs/time-away.md:20,107`). The plan's week starts on Monday and its zone is fixed to Europe/Minsk (`packages/plan-domain/src/core/dates.ts:1`). A second display zone exists (`SecondZoneDialog`). I found no first-day-of-week setting *(unverified)*.
- **There is no per-day energy or capacity level.** grep for energy, fatigue, mood or pacing in the messages and specs found nothing.
- **My own calendar behind the plan:** busy time from work calendars is drawn in grey and the overlap warning names it (`busy_hint`). Google/Outlook/ICS sync exists.

**Motivation and tone**
- Streak is counted in weeks. A week counts at half its plan, capped at half the budget. One spare week in eight (REW-week-bar, REW-spare). No red or loss words for a run that ended (REW-no-shame). Nothing outside Progress says how many hours the week lacks (REW-no-nudge).
- A waiting session is neutral grey; missed is a red ring with "!" plus the word «не отмечено» (LOOK-waiting-neutral, LOOK-missed-loud, LOOK-missed-shape).
- The Catch-up dialog compares options, each applied as one undoable step (`catchup_hint`).
- Progress still shows "{count} d late", "weeks over the budget" and red bars above the budget (`gap_late`, `forecast_late`, `catchup_over`, `plan_map_hint`).

**Timer**
- The Focus timer is server-held, has 25+5, 50+10 and custom breaks, and a chime made with Web Audio that needs one click to unlock (`pages/focus/model/sound.ts`). `role="timer"` and several `role="status"` regions exist. Reminders use the browser Notification API only while the page is open (`settings_reminder_hint`).

**Interaction and display**
- **Keyboard:** Alt+←/→ move a focused event a day and Alt+↑/↓ thirty minutes. Shift+Enter picks. Alt+Shift+↑/↓ resize. The selection bar has −1 d, +1 d and +7 d (SEL-keys-move-group, SEL-bar-moves). A "letter keys" switch turns off every character shortcut (KEY-switch-off).
- **Touch:** touch long-press group drag is only *planned* (SEL-touch-drags-group, planned). Month does not drag by touch.
- **Languages and motion:** the UI is ru/en/es, no RTL; `<html lang>` is set. Reduced motion is honoured in `theme.css:175`.
- **Contrast and sizes:** course colours are derived for 3:1 in both themes (LOOK-mark-contrast). Text is fixed-px; computed font sizes are dominated by 12–14 px.

**Measured (axe + Playwright, §1)**

| Page / viewport | axe violations | Targets under 24 px (of interactive) | Notes |
|---|---|---|---|
| `/ru/` desktop | color-contrast (serious): `span[data-waiting]`, the grey «ждёт отметки» · target-size (serious, 5 nodes): `.top-1/2 -mt-3 -ml-3` elements · landmark-one-main · region (19) | 3 of 82 (e.g. «Рождество (католическое)», «Перепланировать», «Итоги недели»); 67 of 82 under 44 px | Font sizes: 10 px ×18 nodes, 11 px ×31, 12 px ×225, 13 px ×296, 14 px ×449; only 2 at 16 px. No role grid or table. |
| `/ru/` phone | color-contrast · heading-order (`section[aria-label="Свободные окна"] > h4`) · landmark-one-main · region (23) | 3 of 74 | No horizontal scroll. |
| `/ru/focus` | landmark-one-main · region | 1 of 32; 21 under 44 | Timer digits are 104 px on desktop and 72 px on phone. |
| `/ru/dashboard` | desktop: landmark-one-main, region. Phone adds scrollable-region-focusable (serious, 2) | 12 of 27 | 7 tables with role grid or table, 101 text nodes at 11 px. |
| `/ru/timeline` | landmark-one-main · region | 2 of 37 | |
| `/ru/settings` | landmark-one-main · region | **85 of 160** (e.g. «Пн: учебный день», «час, Пн: учёба с») | Per-weekday hour and minute controls are tiny. Desktop and phone alike. |

No `<main>` landmark on any page; the screen-reader landmark jump therefore has no "main" to land on. The Plan page has **zero** `role=grid|row|gridcell`.

### 4. Personas

Journey steps used in every table (J1–J7):
- **J1** first run, install and sign-in
- **J2** first course
- **J3** set capacity
- **J4** a normal study day (Today, timer, notes)
- **J5** a missed week
- **J6** review and motivation
- **J7** own device and assistive technology

Outcome codes: **W** works, **S** struggles, **B** blocked.

#### P1. Maya, 16, exam student, budget Android phone

**Card.**
- Age and role: 16; school until 15:30; GCSE-style exams in 8 weeks.
- Health: healthy, tires late.
- Devices: a 3 GB-RAM Android on prepaid 3G data, a shared family laptop. No Mac.
- Free time: fixed timetable plus clubs; free 17:00–21:00 on weekdays with a fixed Wednesday sports slot.
- Goal: revise maths and biology with past papers. Courses are school-set and are not on any of the listed providers.
- Learning ability and history: average; has never used a planner; procrastinates before exams.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Open the planner on her phone | Needs the owner's own server. Phone doc is iPhone plus Tailscale on a Mac (`docs/phone.md`). There is no hosted service, sign-up or install (README row 5). | B | An app-store install or a URL and a sign-up |
| J2 | Add "Biology revision" | Intake works for four listed providers only, and her material is a school syllabus. The New Course dialog and the AI-chat template exist, but both assume modules with hours. I did not walk the manual path *(unverified)*. | S | Pick subject and exam date, and get a plan |
| J3 | Tell it school hours and sports | Per-weekday study hours exist in Settings, but there are 85 tiny controls under 24 px on a phone. Weekly budget exists. A fixed timetable fits well. | S | Sensible defaults |
| J4 | Study a session on her phone | Phone Plan page opens on Сейчас and Сегодня (PH-home-first). `/focus` works in a browser. Chime and reminders work only with the page open and unlocked (`sound.ts`, `settings_reminder_hint`). No push. Nothing schedules retrieval or past papers. | S | A push notification and a quiz-style session |
| J5 | Miss a week of revision before the exam | Catch-up, Reschedule and Re-balance exist and respect the weekly budget. They are built around a course deadline. The exam date is not a first-class concept: a deadline exists as ◆ on a course (`help_timeline`). | W/S | Compress what is left into the weeks before the exam |
| J6 | Look at progress | Weekly streak with a spare week fits a teen without daily pressure. Progress charts are analyst-style (X2 in `docs/experience-review.md`). | S | One simple "on track for the exam" view |
| J7 | Use on a low-end phone | Measured only on an iPhone-sized viewport with a dev bundle. Bundle size and parse cost on a low-end Android are *unmeasured*. 12–13 px text, 67 of 82 targets under 44 px. | S | Fast, readable on a small screen |

#### P2. Tomás, 22, ADHD, Mac and iPhone

**Card.**
- Age and role: 22; CS undergraduate with a part-time job.
- Health: ADHD (combined type), medicated on workdays; sleeps late.
- Devices: MacBook and iPhone.
- Free time: irregular; most productive after 21:00.
- Goal: DeepLearning.AI short courses, to build a portfolio.
- Learning ability and history: bright, starts many courses, finished two of eleven. Has abandoned five planners.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Set it up | Developer-only install: clone, pnpm, `pnpm run plan` (README). Tomás is a CS student, so he can do it. No onboarding; the first screen is the owner's plan unless he regenerates it. | S | A guided first run |
| J2 | Paste a DeepLearning.AI URL | Provider is on the readable list (`providers.ts:32`). Robots and terms are read on a press, then a draft with modules. The queue exists (`docs/specs/intake.md`). | W | Exactly this |
| J3 | Set a weekly budget | Budget and day limit exist. Default week is Monday to Friday at fixed hours. His good hours are 21:00–01:00. A study window past midnight is supported (LOOK-outcome study day). | W | Late hours |
| J4 | Start the day | Today view (Now/Next) lists the day and groups parts (LOOK-parts-fold). Focus stopwatch counts up or down, has hourglass or ring pictures, breaks and "Were you working all of this?" check after a runaway stopwatch (`focus_check_title`). The Mac menu-bar timer is always visible. The tab title shows minutes left. | W | External time cues |
| J5 | Disappear for 10 days | Missed sessions show a red ring and the word «не отмечено». The Catch-up dialog offers compared options, one undoable step each. The overdue count and backlog chips follow (LOOK-one-missed). It is a lot of red and options for someone already overwhelmed. | S | One button: "make a fresh plan from today" |
| J6 | Motivation | Weekly streak at half the plan plus a spare week; no shaming (REW-no-shame). Done-session pop is the only celebration (X1 in `docs/experience-review.md`). | W/S | Quick, frequent rewards |
| J7 | Phone | Plan on the phone depends on the Mac being on and reachable over Tailscale (`docs/phone.md`). He will often be away from it. | S | Reachable anywhere |

#### P3. Priya, 34, parent on rotating shifts, Android

**Card.**
- Age and role: 34; hospital nurse; one child aged 5.
- Health: healthy, sleep-deprived.
- Devices: mid-range Android phone, an old Windows laptop.
- Free time: shifts change every week (days, nights, off). Free time comes as 30–90 minute fragments, and the shift calendar is a Google or ICS feed.
- Goal: a Microsoft Learn data certification.
- Learning ability and history: capable; has a degree from 2013; took two MOOCs and dropped both when shifts changed.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | No hosted option; needs a Mac or a Docker server plus a domain and a proxy password. | B | Phone-first, no server |
| J2 | Add a Microsoft Learn path | Provider is readable (`providers.ts:50`). | W | Same |
| J3 | Tell it her shifts | Per-weekday study hours are fixed for each weekday; weeks differ. "My calendar behind the plan" imports busy time from a work calendar in grey and the overlap warning names it (`busy_hint`). Free windows of the week exist (commit b048883f, "the week's free windows take a held session"). There is no per-week hours template and no "which shift is this week". | S | A week-by-week availability |
| J4 | Study in a 40-minute gap | The planner places sessions by the weekly budget and study-day hours; sessions are not sized to the gap. Short sessions are split by hand. Phone timer needs the page open. | S | "You have 40 min: do this" |
| J5 | A night-shift week eats everything | Re-balance and Reschedule exist and compare options (`rebalance.md`). Weekly budget and day limit keep the result inside limits. | W | Same |
| J6 | Review | The week review as a budgeted calendar session (owner ruling 22 Dec) fits a carer who cannot afford a queue. Half-plan weekly streak with a spare week survives one bad week in eight but not two. | S | Streak that bends around shift weeks |
| J7 | Phone | Android is absent from `docs/phone.md`. `/ru/` has no horizontal scroll at 390 px; touch targets mostly under 44 px (67 of 82 on Plan). | S | Native-feeling mobile UI |

#### P4. Elena, 41, long COVID / ME/CFS, fluctuating capacity

**Card.**
- Age and role: 41; former project manager on partial disability leave.
- Health: ME/CFS after COVID; PEM 1–2 days after overexertion; good days and crash days cannot be predicted; brain fog.
- Devices: MacBook and iPhone, used in bed.
- Free time: all of it, but capacity varies from 0 to 3 h a day.
- Goal: retrain in UX writing through self-paced courses to return to work in a year.
- Learning ability and history: strong; fears pushing too hard. Her clinician taught her to stay in her energy envelope.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Needs a developer or a helper. | B/S | Self-serve |
| J2 | Add a course | Works for listed providers. The estimate of hours per module is the provider's; her real pace is far slower. | W/S | Honest estimates for a slower pace |
| J3 | Set capacity | Weekly budget and day limit are fixed numbers. A weekday can be switched off. There is no per-day "energy" level, no low-energy day that shrinks the plan, no minimum or "today only the easiest bit". "Ещё болею" extends sick leave (`time-away.md:107`), a good fit for a crash. | S | A daily capacity she can lower in one tap |
| J4 | A normal day | Today lists the sessions. The stopwatch, a chime and breaks of 25+5 or 50+10 are fixed presets or custom; the stopwatch nudges "Time for a break" (`focus_break_due`). No "stop and rest now" prompt after a set total. No cap on the total per day except the day limit. | S | Pacing that stops her |
| J5 | A two-week crash | Time away (sick leave) moves open sessions. The Catch-up dialog's options ("Every open session slides to the next study days. The weekly load stays, the plan ends later" `catchup_push_hint`) keep the weekly load, which is not deadline pressure. Missed sessions show a red ring and «не отмечено». Weeks over the budget are red. Re-balance may fill the next weeks to the budget. Per NICE and CDC, stacking work after a crash is the risk (§2). | S | A plan that never exceeds her envelope after a crash |
| J6 | Streak | A week needs half of the plan with at least one done session. A crash of two weeks ends the run, with only one spare in eight. Per REW-no-shame it reads as 0, not as a loss, which is the best available of the rivals' patterns, but it is still a counter. | S | No streak, or one that she can pause |
| J7 | In bed on an iPhone | Phone works through Tailscale to the Mac; Mac asleep means no planner (`docs/phone.md` PH, "Stay awake on power"). Text is 12–13 px. Dark mode exists. | S | Large text, a calm view |

#### P5. Jonas, 29, blind, NVDA on Windows, VoiceOver on iPhone

**Card.**
- Age and role: 29; blind since birth; works in customer support.
- Devices: Windows laptop with NVDA and Firefox/Chrome; iPhone with VoiceOver.
- Free time: evenings.
- Goal: Microsoft Learn Azure fundamentals.
- Learning ability and history: very capable, fast with keyboards. Gives up on sites with broken keyboard widgets (WebAIM: unexpected widget behaviour is the second-biggest problem).
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | A Windows user needs Docker Desktop or a server; no hosted option. A friend may set it up. | B/S | Hosted |
| J2 | Add a Microsoft Learn path | The New Course dialog is a modal; I did not drive it with a screen reader *(unverified)*. | S *(inferred)* | Labelled form |
| J3 | Settings | `/settings` has 160 interactive elements with labels such as «час, Пн: учёба с» (visible label vs accessible name unchecked, WCAG 2.5.3 risk *(unverified)*). axe found no label violations there. | S | Same |
| J4 | Find today's session | `<h1>` exists on every page. There is no `<main>` landmark (axe landmark-one-main on all pages). Phone Plan page has a heading-order jump (`h4` under no `h3`). Today (Now/Next) lists rows with `aria-live` regions (111 `aria-live`/`role=status` uses in modules). | S | Headings plus landmarks |
| J4b | Navigate the week grid | No `role=grid|row|gridcell` anywhere. Each event is a focusable element with `aria-label` (`otherLabel`) and `aria-description` for selected or moved; the grid has `role="status"` (`WeekGrid.tsx:2053`). There is no arrow-key cell navigation of the grid (APG); Tab would visit every event *(inferred)*. A list view exists ("the List view keeps its own" keys, `event-selection.md`). Month chips carry a screen-reader-only outcome word (LOOK-waiting-neutral). | S | List-first, grid as an option |
| J5 | Missed week | Missed has a word, not only colour (LOOK-missed-word); the missed ring has a shape (LOOK-missed-shape). Catch-up compares options as text. The Timeline page's drag-by-weeks has a documented panel alternative (`help_timeline`). | W | Same |
| J6 | Review | Dialogs are text. Progress has charts with "the same data is in the table under the chart" (`help_weekly`). | W | Same |
| J7 | Focus timer | `role="timer"` plus `role="status"`; a timer that announces every second would be noisy *(unverified, I did not run it)*. The chime is the only alert and a blind user hears it fine. VoiceOver on iOS is the most common mobile reader (WebAIM). | S/W *(inferred)* | Quiet timer |

#### P6. Carol, 52, career changer, low digital confidence, Windows laptop

**Card.**
- Age and role: 52; former retail manager; made redundant.
- Health: mild arthritis; wears varifocals.
- Devices: Windows 10 laptop, Android phone, used for email, Facebook, banking.
- Free time: mornings.
- Goal: Google Data Analytics on Coursera.
- Learning ability and history: left school at 16; taught herself bookkeeping; last course was 1998; fears failing in front of her family.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Get the app | README is a developer guide (Node, pnpm, Docker, a domain, `planner.env`). `docs/deployment.md:133` begins "git clone". | B | A website to sign in to |
| J2 | Add the Coursera course | Coursera is on the refusal list; intake will not read it (`providers.ts:84`). She would have to type modules by hand or ask an AI chat. | B/S | Paste the URL |
| J3 | Set time | Words like budget, day limit, re-balance, runway, catch-up, take-ahead (`help_*` messages) are planner jargon. Help paragraphs are long (`help_timeline` runs to ~120 words). | S | A few plain questions |
| J4 | Study a day | Today view is plain. Text is mostly 12–14 px; NN/g flags small type and targets for older users. 67 of 82 targets on Plan under 44 px. | S | Larger text |
| J5 | Miss a week | The red ring and «не отмечено» read like failure; she may blame herself (NN/g: older users blame themselves). Catch-up offers several compared options. | S | One calm "start again" |
| J6 | Streak | Weekly, forgiving. Fine. | W | Same |
| J7 | Windows laptop | Browser only; no menu-bar timer (Mac only), no desktop window (macOS bundle). Reminders need the tab open. | S | A desktop notification |

#### P7. Walter, 67, retiree, presbyopia and hand tremor, iPad

**Card.**
- Age and role: 67; retired civil engineer.
- Health: presbyopia (reading glasses), essential tremor in the right hand; mild arthritis.
- Devices: iPad with a keyboard case, a 10-year-old iMac.
- Free time: plenty; mornings are best.
- Goal: Hugging Face Learn or an Intro-to-Python course for fun.
- Learning ability and history: excellent, slower typing; has taught himself CAD; dislikes touch-only controls.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Not self-serve, as above. His son may set up a Mac or server. | B/S | Hosted |
| J2 | Paste a Hugging Face URL | Readable provider (`providers.ts:43`). Works. | W | Same |
| J3 | Pick study days | The per-weekday hour and minute controls: 85 of 160 targets under 24 px in Settings, below WCAG 2.5.8 (spacing exception may apply to some) *(measured, the exception not checked)*. | S | Large controls |
| J4 | Open the week | Events are blocks that need a precise press; a press-and-hold starts a drag (`pointerDown`) and a tremor can move it. Move by Alt+arrows needs a keyboard; touch has the selection bar (+1 d / +7 d) and dialogs. Undo history exists (HIS) and a change preview lets him check before keeping (`change-preview.md`), which is the right safety net. Text: 12–13 px dominant, 10–11 px for 49 nodes on Plan. | S | Larger text, bigger blocks |
| J5 | Missed week | Same as P6; undo mitigates mistakes. | W/S | Same |
| J6 | Review | Fine. | W | Same |
| J7 | iPad | The viewport meta allows pinch zoom (`initial-scale=1`, no `maximum-scale`, `__root.tsx:26`); the layout is px-based so browser zoom works, but a larger default font in iPadOS Safari will not scale px text *(inferred from code)*. Contrast is held at 3:1 for marks (LOOK-mark-contrast); body text contrast was not measured, apart from the one axe failure on the grey «ждёт отметки». | S | A text-size setting |

#### P8. Aiko, 38, RSI, voice control and keyboard only, Mac

**Card.**
- Age and role: 38; former designer.
- Health: severe RSI in both forearms; cannot use a mouse or drag; typing limited to a few minutes at a time.
- Devices: MacBook with macOS Voice Control and Dictation, an ergonomic keyboard, an iPhone with Voice Control.
- Free time: broken into short periods by pain.
- Goal: a Google Skills course on cloud engineering.
- Learning ability and history: expert user of voice workflows.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Developer path with a terminal; commands can be dictated but are long. | S | Same |
| J2 | Add a Google Skills course | Readable provider (`providers.ts:61`). | W | Same |
| J3 | Settings | Many small selects (85 targets under 24 px) are hard to hit with voice mouse grid; voice "click" needs visible labels equal to the accessible names (2.5.3). Labels like «час, Пн: учёба с» look like they differ from the visible text *(unverified)*. | S | Labelled, large |
| J4 | Move a session | Every drag has a non-drag path (WCAG 2.5.7): Alt+arrows, selection bar +1 d/+7 d, event dialog, the Timeline panel. Alt+Shift+arrows and Shift+Enter are multi-key chords (hard for one-finger or sticky-keys). The "letter keys" switch (KEY-switch-off) stops dictation from triggering single-letter shortcuts, an important protection. A hold gesture ("Hold to go later", `turn_soon_forward`) is a long press, which voice control cannot do *(inferred)*. | S/W | Same |
| J4b | The timer | Start, Pause and Finish are buttons; the Mac menu-bar app gives a one-click timer. | W | Same |
| J5 | Missed week | Catch-up is dialog-based, so it is voice-friendly. | W | Same |
| J6 | Review | Same. | W | Same |
| J7 | Voice Control on a web page | Not driven. The canvas of events is not a standard control, so "show numbers" would need to number each block *(unverified)*. | S *(inferred)* | Same |

#### P9. Sara, 26, dyslexic, non-native English speaker, Chromebook

**Card.**
- Age and role: 26; lab technician; first language Portuguese.
- Health: dyslexia (diagnosed), reads slowly, mixes up similar letters; eyes tire.
- Devices: Chromebook, Android phone.
- Free time: weekday evenings.
- Goal: AWS Cloud Practitioner via AWS Skill Builder.
- Learning ability and history: strong listener, slow reader; avoids long text.
- Language: English as a second language. The UI offers ru, en, es only (not Portuguese; Spanish is close but not hers).

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Not self-serve (see P6). | B | Hosted |
| J2 | Add the AWS course | AWS Skill Builder is a refused provider (`providers.ts:129`); manual entry or AI chat only. | S | Paste the URL |
| J3 | Read the Settings hints | English is complete, but hints are long ("From {min} to {max} h. A week past it is marked, and a reschedule stays inside it", `settings_budget_hint`) and the help texts are paragraphs (`help_timeline`, `help_forecast_expect_text`). WCAG 3.1.5 is AAA and the app has no plain-language mode. | S | Short labels, one idea per line |
| J4 | Reading Today | Golos Text sans-serif; the page background is the theme surface. There is no setting for letter spacing, line height, font, or the cream background that the BDA guide mentions, and no reading aid. Browser extensions may override *(unverified)*. Session notes are free text; checking her own spelling depends on the browser. | S | Spacing and text-size options |
| J5 | Missed week | Words "not marked" / "не отмечено" and the Catch-up options: clear words, but several concepts at once. | S | Fewer choices |
| J6 | Streak | Fine. | W | Same |
| J7 | Chromebook | Browser only; fine. | W | Same |

#### P10. Dmitri, 45, senior engineer, power user (terminal and AI agents)

**Card.**
- Age and role: 45; staff engineer.
- Health: healthy.
- Devices: Linux laptop, Android phone, a home server.
- Free time: early mornings and weekends.
- Goal: several courses at once, plus reading papers; wants it scriptable.
- Learning ability and history: fast; wants data and automation.
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Docker compose with a proxy password, or `pnpm start`; plenty of docs (`docs/deployment.md`). No auth beyond the proxy password. | W | Same |
| J2 | Add courses | Intake, plus the MCP server (`get_guide`, `preview_update`, `apply_update`) and `POST /api/plan-update`. | W | Same |
| J3 | Capacity | Budget, day limit, per-weekday hours, time away. | W | Same |
| J4 | A normal day | Focus stopwatch is server-held with `GET/POST /api/focus` and SSE events (CLAUDE.md), so he can script a timer client. The Mac app and desktop window do not run on Linux. | W/S | A Linux or CLI client |
| J5 | Missed week | Re-balance and Catch-up with previews and undo. | W | Same |
| J6 | Review | Week review, estimate accuracy, forecast. | W | Same |
| J7 | Own device | Keyboard shortcuts plus the command palette. | W | Same |

#### P11. Lena, 31, recovering from burnout and depression (with anxiety), Mac and iPhone

**Card.**
- Age and role: 31; ex-product manager, on a phased return to work.
- Health: moderate depression and anxiety after burnout; low energy, concentration and sleep; avoids anything that feels like being judged. Therapy includes behavioural activation.
- Devices: MacBook and iPhone.
- Free time: variable, and her mood decides it.
- Goal: a gentle, achievable restart through a short DeepLearning.AI course.
- Learning ability and history: capable; "I used to be good at this".
- Language: English.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Not self-serve; asks her partner. | S/B | Self-serve |
| J2 | Add a course | Readable provider; the draft shows modules and hours. A 12 h weekly default budget is the owner's number (CLAUDE.md), so she must lower it. | W/S | A small start |
| J3 | Capacity | The budget can be lowered. There is no "tiny day" (15 minutes) setting. A day limit helps. | S | Small, safe steps |
| J4 | A day | Today shows the day's rows only, a calm view. No celebration besides the done-pop. | W | Same |
| J5 | A missed week | Missed: a red ring with «!» and a red outline (LOOK-missed-loud) is the loudest element in the week grid. Catch-up and the weekly overdue counts exist. REW-no-nudge keeps the weekly shortfall out of the main screens, which fits her. | S | No red |
| J6 | Streak | Soft design (REW-no-shame, REW-spare). Progress still shows "{count} d late" (`gap_late`) and a forecast "later than planned" (`forecast_late`). | S | The ability to hide these |
| J7 | Own device | Fine; dark mode helps at night. | W | Same |

#### P12. Ahmed, 24, Windows laptop only, Arabic speaker

**Card.**
- Age and role: 24; a junior developer.
- Health: healthy.
- Devices: Windows 11 laptop only; no Mac or iPhone.
- Free time: evenings.
- Goal: Microsoft Learn AZ-900.
- Learning ability and history: fast; self-taught.
- Language: Arabic first, English at work. The UI has no Arabic and no right-to-left layout (locales are ru, en and es, `project.inlang/settings.json`); in English it is fine.

| Step | What they try | Today (evidence) | Outcome | Expected |
|---|---|---|---|---|
| J1 | Install | Docker Desktop plus WSL, or Node plus pnpm on Windows. Docs are written around Mac (`apps/apple`) and Docker; Windows steps are not described *(unverified)*. | S | Hosted or an installer |
| J2 | Add a Microsoft Learn path | Readable provider. | W | Same |
| J3 | Capacity | Works. | W | Same |
| J4 | Timer | No menu-bar app, no desktop window; the browser tab `/focus` is the only timer and the chime needs one click to unlock the audio. A minimised tab may be throttled *(unverified)*. | S | A tray timer |
| J5 | Missed week | Same as above. | W | Same |
| J6 | Review | Works. | W | Same |
| J7 | Windows | Browser only. Reminders only while the tab is open. | S | Notifications |

### 5. Matrix: persona × journey step (W works, S struggles, B blocked)

| Persona | J1 setup | J2 first course | J3 capacity | J4 study day | J5 missed week | J6 review / motivation | J7 own device / AT |
|---|---|---|---|---|---|---|---|
| P1 Maya, 16, Android | B | S | S | S | W/S | S | S |
| P2 Tomás, 22, ADHD | S | W | W | W | S | W/S | S |
| P3 Priya, 34, shifts | B | W | S | S | W | S | S |
| P4 Elena, 41, ME/CFS | B/S | W/S | S | S | S | S | S |
| P5 Jonas, blind | B/S | S | S | S | W | W | S |
| P6 Carol, 52, low confidence | B | B/S | S | S | S | W | S |
| P7 Walter, 67, tremor | B/S | W | S | S | W/S | W | S |
| P8 Aiko, RSI, voice | S | W | S | S/W | W | W | S |
| P9 Sara, dyslexic, ESL | B | S | S | S | S | W | W |
| P10 Dmitri, power user | W | W | W | W/S | W | W | W |
| P11 Lena, burnout | S/B | W/S | S | W | S | S | W |
| P12 Ahmed, Windows only | S | W | W | S | W | W | S |

Reading it: **J1 is the wall.** Of 12 personas only the owner-like P10 passes it cleanly. J3 (capacity) and J7 (device and assistive tech) are the next most common stumbles. The timer, notifications and missed-week handling are good for the owner and thin elsewhere.

### 6. Needs ranked by personas unblocked

Counted from the matrix: "helped" lists the personas for whom the need is the cause of a B or S.

| # | Need | Personas helped (blocked / merely slowed) | Candidate feature | Size | Touches |
|---|---|---|---|---|---|
| 1 | Get the product without owning a server or a terminal | Blocked: P1, P3, P4, P6, P7, P9 (J1 B). Slowed: P5, P8, P11, P12 | Hosted or one-click deploy plus sign-in (single-tenant per person first) and an installer for Windows or Android | XL | New auth port in `plan-service`; `apps/web` routes; `docs/deployment.md`; `docs/architecture.md`. The CLAUDE.md model is one person per server. |
| 2 | A first-run path: an empty plan, a wizard, plain defaults | P1, P2, P4, P6, P9, P11, P12 | Onboarding that replaces the owner's plan with an empty one, asks for hours per week, days and one course | L | `packages/plan-content` (owner's data must stop being the default); `pnpm run plan`; a new route; i18n ×3 |
| 3 | Variable capacity: a per-day or per-week energy level, a low-energy day and a crash mode that shrinks the plan | P4 (blocked on safe use), P11, P3, P2 | A capacity layer: per-day "light / normal / off" and a per-week override; Re-balance honours it and never refills a crash week | L | `PlanChange` in `core/changes.ts`; `rebalance`; Settings; `weekPlans` and streak bar (`insights/streak.ts`) |
| 4 | A pressure-free recovery path after a missed stretch | P2, P4, P6, P9, P11 | One "start again from today" action that proposes the smallest plan and hides red | M | `replan.ts` catch-up scenario; Today; `look.md` LOOK-missed-loud; i18n |
| 5 | Readable text and bigger targets: a text-size setting, spacing, a 12→16 px floor, 24 px minimum targets, a settings page that fits fingers | P5, P6, P7, P8, P9, P11, P1 | Display preferences (size, spacing, density) plus fix the 85 sub-24 px Settings controls and the 5 target-size nodes | M | `packages/ui/src/theme.css` (px to rem); `modules/planner/src/features/settings`; stories; `look.md` |
| 6 | Screen-reader structure: `<main>` and landmarks, a grid or list model for the week, heading order | P5 (blocked on full use), P8, P7 | `<main>` in `__root.tsx`; make the List view the SR default; APG-style roving grid for the week; fix heading order | M (landmarks S, week grid L) | `apps/web/src/routes/__root.tsx`; `WeekGrid.tsx`; `keys.md`; `event-selection.md` |
| 7 | Course intake for what people really take: a manual form, a paste-text path, a refused-provider fallback | P1, P6, P9 | A "paste the syllabus" or "type the modules" path with hours, no scraping | M | `plan-domain/intake`; `NewCourseDialog.tsx`; `intake.md` |
| 8 | Timers and alerts off the Mac: tray or web push, vibration, background-safe | P1, P3, P12, P4 | A PWA with web push, or a tray app on Windows, plus a quiet-timer mode | L | `FocusService`; `apps/web` service worker; a new client in `apps/` (the focus protocol is already client-neutral) |
| 9 | Irregular availability: shift patterns, per-week availability, gap-sized sessions | P3, P1, P4 | Per-week hours template, plus "I have 40 min" fitting | M/L | `studyTime` in `meta`; free-window code (commit b048883f); `placement.md` |
| 10 | Plain language and fewer concepts: a "simple" mode, shorter hints | P6, P9, P11, P4, P7 | A simple mode that hides Runway, Timeline and Catch-up variants; rewrite hints at a lower reading level | M | `packages/i18n/messages/*.json`; page-level toggles; `sections.md` |
| 11 | Exam-date planning and retrieval practice | P1 | An exam date as the deadline and spaced retrieval sessions | M/L | `core/course-plan.ts`; `rebalance`; notes |
| 12 | Voice-control readiness: visible label equals accessible name, no hold-only gestures | P8 | An audit with axe `label-content-name-mismatch`, a non-hold path for "Hold to go later" | S/M | `WeekGrid.tsx`, `Settings` labels, `turn_soon_forward` |
| 13 | More languages and RTL | P9 (Portuguese), P12 (Arabic) | Add pt and ar plus RTL layout | L | `packages/i18n` (Paraglide), CSS logical properties |
| 14 | Time zone and week start | Anyone outside Minsk or with a Sunday week *(unverified how far this goes)* | Per-plan time zone and first weekday | L | `core/dates.ts` (fixed Europe/Minsk, no DST); sync; every "Monday" rule |
| 15 | Quiet progress: hide lateness and forecast on request | P11, P4, P2 | A "quiet" setting in the spirit of the X1 «Отклик: тихий / обычный» idea | S/M | `dashboard` module; `gap_late`, `forecast_late` |

### 7. What already serves these users and should be kept

- **Letter-keys switch** (KEY-switch-off, KEY-per-device). It protects dictation and voice users from single-letter shortcuts and is rare in web apps.
- **Non-drag alternatives to every drag** that I found: Alt+arrows, the selection bar, dialogs, the Timeline panel (`help_timeline`). That meets WCAG 2.5.7 in spirit for keyboard users; touch users still depend on the selection bar and dialogs (SEL-touch-drags-group is only planned).
- **Undo history, change preview and compared options** (`change-preview.md`, `history.md`, `catchup_hint`). This is COGA objective 4 (avoid mistakes and recover) and helps every anxious or older user.
- **Missed is shown by shape and word, not colour alone** (LOOK-missed-shape, LOOK-missed-word); waiting is neutral (LOOK-waiting-neutral). Marks keep 3:1 contrast in both themes (LOOK-mark-contrast).
- **Forgiving, weekly streak** with a spare week, no red or loss language when a run ends, and no nudge outside Progress (REW-no-shame, REW-no-nudge, REW-spare). It is better than daily streaks for P4, P11 and P3, though not enough (§8).
- **Sick leave and "Ещё болею"** as a first-class time-away kind (`time-away.md`).
- **Server-held focus timer** that survives reloads, with an overrun check ("Were you working all of this?").
- **Reduced motion honoured** (`theme.css:175`), dark theme, `<html lang>` set, tab title shows time left, `role="timer"` and live regions, week-grid outcome words for screen readers.
- **Phone first screen is Сейчас and Сегодня** (PH-home-first) and there is no horizontal scroll at 390 px on any page I checked.
- **MCP, API and AI chat** as thin adapters: good for P10, and the one place an assistive "tell the assistant what to move" interface exists for P5 and P8 *(inferred as a benefit)*.
- **"My calendar behind the plan"** (busy time in grey) for shift and carer calendars.

### 8. Risks: a feature that helps one persona and hurts another

| Feature idea | Helps | Hurts | Mitigation |
|---|---|---|---|
| **Streaks, daily or weekly** | P2 (external cue), P1 | P4 (a crash breaks the run; push-and-crash risk per CDC), P11 (guilt; Mogavi 2022 qualitative link, unproven causal), P3 (shift weeks) | Opt-in, pausable without penalty, a weekly "light week" that counts, never a default red |
| **Auto re-balance that refills the budget after a gap** | P10, P3, P2 | P4 (stacking after a crash is what NICE and CDC warn against), P11 | A capacity cap per week after time away; refuse to refill a crash week; ask first |
| **Stronger reminders, sounds, badges** | P2, P1 | P11, P4, P6 (interruption: COGA "Limit Interruptions" 4.6.1), P5 (screen reader plus chime) | A quiet mode, per-channel settings, no sound by default |
| **Bigger rewards and celebrations (X1)** | P2, P1 | P5/P8 (animation, announcements), P11 (reward flatness), a motion-sensitive user | One setting, a reduced-motion form for every moment (as X1 already proposes), no spoken announcements by default |
| **Dense analyst views (forecasts, bands, "d late")** | P10 | P6, P9, P11, P7 (reading load, comparison anxiety) | Progressive disclosure under "Detail" (X2 in `docs/experience-review.md`) |
| **A simple mode that hides features** | P6, P9, P11, P4 | P10 (loses features) | A per-user preference, not a fork of the UI |
| **Drag-first interactions (long-press drag on touch)** | P1, P3 (phone) | P7 (tremor), P8 (voice), P5 | Keep every drag with a non-drag path (2.5.7) |
| **Smaller, denser UI for power users** | P10 | P7, P6, P9 | Density as a user setting, with 24 px targets as a floor |
| **Hosting with sign-in** | P1–P9 | P10's "my data on my machine"; the repo is local-first and privacy-sensitive (owner's live plan and Google/Outlook tokens are in local files) | Keep a self-host path; a hosted tier per person, not a shared store |
| **Hours-based estimates from the provider** | P10, P2 | P4, P9, P7 (slower pace: estimate accuracy already exists and learns pace, `focus_pace_*`) | Seed estimates with a personal pace factor; show the pace, not a "behind" label |

### 9. Caveats

- Everything under "inferred" or "unverified" would need a real screen reader, voice control, a real low-end Android on a throttled network, a 200 % zoom check and text-spacing override, and a walk through the New Course dialog.
- The personas are composites, and the sources behind some of them are secondary (§2). In particular the ADHD planning evidence is mixed and the streak-harm evidence is qualitative.
- Which of these users the owner wants is a product decision. Today the product is a single-owner tool, and several blockers (J1, empty plan, Russian-only plan content, fixed Europe/Minsk zone) are by design (CLAUDE.md).

## 9. Evidence: rival survey


Read 2026-12-24 (all figures below carry that date unless a row says otherwise). Citations are `[Sn]`; the URL for every `Sn` is in "Source index" at the end. "(vendor)" = the vendor's own page; "(store)" = App Store / Google Play listing read directly (iTunes lookup JSON or the Play HTML); "(3p)" = third-party, not traced to a primary; "(snippet)" = seen only in a search-result summary.

### 0. What the repo already covers (not redone here)

| Doc | Rivals it covers, depth |
|---|---|
| `docs/competitive-landscape-research.md` (5 Dec) | Deep, vendor pages + capability matrix: Motion, Reclaim, SkedPal, FlowSavvy, Akiflow, Sunsama, Morgen, Trevor, Amie, Structured, Tiimo, Shovel, Todoist, TickTick, MyStudyLife, Coursera, edX, Udemy, Duolingo, Khan, Brilliant, Power Planner; Clockwise shutdown; MCP matrix. Thin: LinkedIn Learning (9 mentions), Fantastical (3), Notion Calendar (4), NotebookLM/Khanmigo/study modes (3-4). |
| `docs/competitive-direction.md` | Synthesis and staging (pillars, phone P1-P7, D1-D12). No rival data of its own. |
| `docs/rival-reviews-research.md` (25k reviews) | §8 timers/trackers: Session (241 mentions), Forest, Toggl, Rize, Focusmate, Flow-type timers. §9 capture apps. §10 learners: Anki (112), RemNote, Readwise, Mochi, Quizlet, Studystream, Coursera/Udemy/edX/LinkedIn/Khan notes. Reuse its top-15 pain/request tables (§8, §9 "Top 15 most-requested capture features", §10 "Top 15 most-requested features") by reference. |
| `docs/feature-research.md` (22 Nov) | Vote trackers: Sunsama (1.7k/1.2k/860/656/887/688/233 votes), Super Productivity, library issues. |
| `docs/motivation-research.md` | Duolingo, Brilliant, Khan streaks; reward backfire. |
| `docs/rebalance-rivals-research.md` | Sweeps A-C: auto-scheduler complaints, algorithms. |

Not covered or near-zero in those docs (this note's added value): TimeHero, BeforeSunset, Vimcal, Notion Calendar/Cron, Fantastical, iStudiez, Studyplus, YPT, Fiveable, Boot.dev, Exercism, Flow Club, roadmap.sh, Learn-anything, Polywork, Lunatask, Superlist, Claude/ChatGPT/Gemini learning modes (as products), Khanmigo adoption data, hard store-rating and installs numbers for almost all (earlier docs mostly have prices and features, few rating counts), Structured's vote board, Akiflow/Morgen boards, Dec-2026 prices.

### 1. Per-product table (51 products)

Columns compressed: **What / platforms** | **Price** | **Users, rating (n), date, source** | **Funding / revenue** | **Praised (top 3)** | **Unmet requests** | **LC lacks (they have)** | **LC has (they lack)**.
"Praised" and "Unmet" are given only where I read primary feedback; otherwise "see RR §x" (rival-reviews-research) or "not read". LC = learning-curve.

#### 1.1 AI / auto-scheduling calendars

| Product | What / platforms | Price | Users, rating (n) | Funding / revenue | Praised | Unmet | LC lacks | LC has, they lack |
|---|---|---|---|---|---|---|---|---|
| Motion | AI tasks+calendar, now "agentic work suite"; web, iOS, Android, desktop [S1] | Pro AI $19/seat/mo, Business AI $29; 7,500/15,000 AI credits per seat; annual shown "save 33%" but figure not shown [S1] | iOS 4.08 (1,866) [S2]; no user count on page [S1] | $60M raise at $550M valuation, Sep 2025; "mid-8-figure ARR, 10,000+ B2B customers" (company) [S3]; Sacra est. $50M ARR Aug 2025 (3p, conflicts with another listing of $10M) [S4] | not read; RR/rebalance §8 | not read; rebalance §8 | Credit-metered AI, team capacity, project from a description | Honest finish range, priced alternatives, review sessions in-budget |
| Reclaim.ai | Habits/focus-time scheduler; web, Google/Outlook; no native iOS app found (iTunes search returned an unrelated "Reclaim") [S2] | Lite free (1 user, 1-week scheduling range), Starter $10 yearly/$12 mo, Business $15/$18, Enterprise $22 [S5] | G2 4.8/5 from 141 reviews (snippet) [S6] | Acquired by Dropbox Aug 2024, still operating [S7] | not read | complaints in a 2026 roundup: pop-ups, buried "switch to free", forced Dropbox migration (3p, 15-review sample) [S7] | Habits, smart meetings | Multi-course pipeline, forecasts |
| Clockwise | AI calendar for teams | n/a | n/a | Team joined Salesforce; **service shut down 27 Mar 2026** (snippet; earlier doc read it directly) [S8] | - | - | - | - |
| SkedPal | Constraint-based scheduler; web, iOS/Android | Core $9.95/mo, Pro $14.95/mo (annual); 14-day trial no card [S9] | iOS 4.11 (46) [S2] | not found | not read (RR/rebalance) | not read | 60-day AI window, time-zone budgeting | Course intake, forecast |
| FlowSavvy | Auto-scheduler; web, iOS | Free "Basic" (2-week window, 5 lists); Pro $14/mo or $10 yearly; **API/MCP/Zapier, dependencies, 8-week window are Pro-only**; 7-day trial [S10] | iOS 4.81 (445) [S2] | not found | not read | not read | Task dependencies, priority levels | Courses, budgets |
| Akiflow | Task+calendar time-blocker; web, desktop, iOS, Android | $19/mo yearly, $34 monthly, **no free plan**, 7-day trial; hosted MCP connector in Pro; 40% student discount for life [S11] | iOS 4.33 (218) [S2]; no user count [S11] | not found | not read | Board (Featurebase): top request **7 votes** "auto travel time", then Siri capture 5, deadline list 4 [S12] | Travel time, Siri capture, meeting assistant | Plan-level forecast |
| Sunsama | Guided daily planning; web, desktop, iOS, Android | $22/mo, $17/mo yearly after an early-2026 rise from $20/$16; no free plan; 14-day trial [S13][S14] | iOS 4.53 (539) [S2]; Capterra 4.7 (27) (vendor-quoted) [S15]; 300k newsletter subscribers (vendor) [S15] | not found | rituals, timeboxing, weekly objectives (vendor framing) [S15] | Votes 1.7k/1.2k/860/656/887/688 in feature-research | Daily/weekly rituals, integrations (Linear, Jira...) | Forecast, auto re-balance |
| Morgen | Calendar+planner; Mac/Win/Linux/iOS/Android/web | $15/mo yearly, $30 monthly; one plan, all features; 25% student/academic; 14-day trial no card [S16] | "248,000+ people", G2 4.8 (vendor) [S16]; iOS 4.43 (218) [S2] | not found | not read | Board: top **4 votes** (kMeet), "Undo on mobile" 2 [S17] | Calendar sets, scheduling links | Study-specific model |
| Trevor AI | Daily planner over Google/Microsoft calendars + Todoist | free + Pro (price not confirmed) [S18] | no store match [S2] | not found | not read | not read | - | - |
| TimeHero | Auto planning, tasks, projects; web, Mac, Win, iOS, Android, Gmail add-on | Basic $5 (yearly $4.60), Pro $12/$10, Premium $27/$22; 7-day trial [S19] | no count or rating on page [S19]; iOS search found only an unrelated timer app [S2] | not found | not read | not read | Gantt, forecasts, timesheets (team) | Everything study-specific |
| BeforeSunset | AI day-planner | not read | iOS 3.00 (2) [S2] (immaterial sample) | not found | - | - | - | - |
| Amie | Calendar+todo+notes; Mac/iOS | Pro and Business, prices not shown [S20] | iOS 3.39 (128) [S2] | not found | - | - | Menu-bar calendar, AI notes | - |
| Vimcal | Fast calendar; Mac/Win/iOS | Free (iOS only); Standard $30 mo / $24 yearly; Business $40/$32; EA $85/$68.75; **MCP + Claude connector only in EA tier** [S21] | not on page; iOS search blocked | not found | vendor: speed | - | Smart holds, time-zone conversion, booking links | - |
| Notion Calendar (Cron) | Calendar tied to Notion; Mac/Win/iOS/web | Free (3p) [S22] | iOS **4.73 (8,085)** [S2]; Play (Notion app, not the calendar) 4.62 (415,597) 10M+ [S23] | Notion private | - | 3p: no meaningful AI scheduling [S22] | Notion-database time blocking | - |
| Fantastical | Calendar, NL entry; Apple + web | not read | iOS **4.23 (25,262)** [S2] | Flexibits private | - | - | Claude connector (MCP) on Mac since 17 Mar 2026 (v4.1.10+) [S24] | - |
| Lunatask, Superlist | not fetched (store 403/429) | Superlist 3p: Basic ~$5/user, "Super" ~$21; ~€13.5M raised; still active Dec 2026 [S25] | - | - | - | - | - | - |

#### 1.2 Student and study planners

| Product | What / platforms | Price | Users, rating (n) | Funding | Praised | Unmet | LC lacks | LC has, they lack |
|---|---|---|---|---|---|---|---|---|
| MyStudyLife | Class schedule, homework, exams; web, iOS, Android | Free (5 tasks at a time); MSL+ $39.99/yr or $6.99/mo [S26] | **10M+ downloads, 187 countries, 4.5 from 6,200+ ratings** (vendor) [S26] | not found | AI "Scout" builds a schedule from a photo or exam date; Canvas/Blackboard/Brightspace feeds; parent app [S26] | not read | Photo-to-schedule, LMS calendar feeds, parent view | Multi-course forecast; budgets |
| Shovel | Study planner for students; iOS/web | not read (site returned empty) | iOS 4.27 (257) [S2] | - | RR/rebalance | - | - | - |
| Todoist | Tasks; all platforms | Free; Pro $5/mo yearly ($7 monthly); Business $8; **MCP on all plans**, ChatGPT/Claude connectors [S27] | iOS **4.80 (131,892)** [S2]; Play **4.60 (309,641), 50M+** [S28] | Doist private | - | - | Natural-language capture, connectors | Calendar budget, forecast |
| TickTick | Tasks, habits, Pomodoro, calendar | Premium price not on page; 25% teacher/student discount (testimonial) [S29] | iOS **4.86 (47,684)** [S2]; Play 4.60 (167,972), 10M+ [S28]; "millions" [S29] | not found | habits, Pomodoro, calendar views, MCP/CLI [S29] | - | Habit tracker | - |
| Structured | Visual day planner; iOS, Mac, Android, web | Pro for recurring and more; MCP since 3 Jun 2026 [S30] | iOS **4.79 (170,346)** [S2] | Private | - | Board, votes (rounded by site): Routines 3.7k, Monthly/Weekly view 3.3k (done), Two-way calendar sync 3.2k, Habit tracking 2.6k, Auto-move incomplete tasks 2.5k (done), **Update end time when completed early 2.3k**, Web app 2.1k (done), Search 1.8k, Deadlines in inbox 1.5k [S31] | Routines, habits, travel times (1.1k) | Deadlines, forecast, per-course |
| Tiimo | Visual planner for ADHD/autistic users; iOS, Android, Watch, widgets | IAP $7-$54 (labels not shown); free tier: basic planner, limited AI, 1 profile; 7-day trial (yearly only) [S32] | iOS **4.60 (22,995)**; "iPhone App of the Year 2025" (listing claim) [S32][S2] | Private (Denmark) | Watch complications, widgets, AI Co-Planner, photo-to-plan, Siri [S32] | Nolt board exists (page 403); requests in snippet: Outlook import, two-way Apple sync, subtasks, task locations [S33] | Visual timeline, Watch, widgets, neurodivergent design | - |
| iStudiez | Student planner, Apple | not read | iOS 4.18 (425) [S2] | - | - | - | - | - |
| Power Planner | Student planner | not read (403) | - | - | - | - | - | - |
| Studyplus (JP) | Study log, social timeline, exam calendar; iOS, Android, **Apple Watch timer**, web | paid tier exists, price not shown [S34] | **"10M+ cumulative users; 1 in 2 university applicants"** (vendor) [S34]; iOS 4.75 (346) [S2] | Studyplus Inc. | one-minute logs, follow learners with same goal, congratulations [S34] | - | Social goals timeline, Watch | Forecast, budgets, calendar |
| YPT (Yeolpumta) | Study timer + ranking; iOS/Android | not read | iOS 4.67 (1,910) [S2] | - | not read | - | Rank/leagues, "study with me" | - |
| StudyStream | Virtual study rooms | not read | iOS 4.41 (434) [S2] | Knowledge Collective Ltd | RR §8-10 | - | Rooms | - |
| Fiveable | AP exam prep | $29/mo or $79/yr (3p, snippet of vendor page) [S35] | 3.4M MCQs answered, 208k FRQs graded (page figures via 3p) [S35] | not found | - | - | **MCP connector so ChatGPT/Claude can use its content and study plans** [S35] | - |

#### 1.3 Course platforms' own pacing

| Product | What | Price | Users, rating (n) | Funding / revenue | Planning/pacing features read | LC lacks | LC has, they lack |
|---|---|---|---|---|---|---|---|
| Coursera (+Udemy) | MOOC; merged with Udemy 11 May 2026 | Plus $59/mo after 7-day trial; $199.50 first year (promo to 2 Feb 2027), renews $399 [S36] | **290M learners combined** (company) [S37]; iOS **4.85 (179,417)** [S2]; Play 4.26 (308,818) 10M+ [S28] | Public (COUR); merger closed [S37] | deadlines sync as .ics; resetting deadlines moves calendar entries; goals prompt syncs to Google Calendar (blog, undated) [S38] | Its own content | Cross-provider plan |
| Udemy | Marketplace | Personal Plan conflicting: $20-30/mo (3p) [S39]; not integrated with Coursera day 1 [S37] | iOS 4.72 (76,844) [S2]; Play 4.38 (515,588) 10M+ [S28] | merged [S37] | learning reminders with optional Google/Apple/Outlook calendar entry [S39] | Reminders per course | Re-balance, forecast |
| edX | MOOC | not read | iOS 4.77 (10,835) [S2] | 2U/Chegg owned (k) | weekly learning goals (open-source setting) [S38] | - | - |
| LinkedIn Learning | Video courses | not read | iOS **4.81 (77,821)** [S2]; Play 4.77 (187,730) 10M+ [S28] | Microsoft | - | - | - |
| Khan Academy / Khanmigo | Free courses + AI tutor | Khanmigo ~$4/mo or $44/yr (3p) [S35] | iOS 4.57 (114,359) [S2]; Play 4.10 (174,242) [S28]; reimagined platform piloted with ~5,100 students, 5 districts 2025-26 [S40] | Nonprofit | **U Toronto study of 18 Tennessee middle schools: when Khanmigo refused and asked questions instead, students largely stopped using it** [S40] | - | - |
| Duolingo | Language, math, music | Super $9.99-$12.99/mo tiers; Max retired, new Max sales stopped [S41][S42] | **Q3-2026 DAU 64.9M (+29%), MAU 153.1M, 13.1M paid subs, revenue $309.0M** (10-Q/8-K) [S41]; iOS 4.72 (5.72M) [S2]; Play 4.75 (52.97M) **1B+** [S28] | Public; Q4 gross margin guided 72.0% as AI video call rolls out [S41] | Company: 7-day streak -> 3.6x more likely to finish a course (observational, no methodology); Friend Streak +22% daily lesson; Weekend Amulet: +4% return, -5% streak loss (A/B) [S43] | Streaks, gems, energy | Real forecast |
| Brilliant | Interactive STEM | not read (404) | iOS 4.73 (34,115) [S2]; Play 4.50 (115,600) 5M+ [S28]; "trusted by 5,000+ schools" [S44] | - | personalized review sessions [S44] | - | - |
| Boot.dev | Gamified backend course | one yearly tier (HUF PPP price seen: not USD), 30-day refund [S45] | **1,408,125 students; 61.6M lessons; 7,870 reviews** (vendor) [S46] | not found | Boots Socratic AI mentor, XP, leaderboard, portfolio projects [S46] | Game layer | - |
| Exercism | Free code practice + mentors | free; donations | UK not-for-profit; **89 tracks**; no user count [S47] | donations | mentoring, CLI, GitHub syncer [S47] | Mentor loop | - |
| freeCodeCamp | Free curriculum | free; 501(c)(3) | iOS 3.71 (83) [S2]; "1M people a day" and "40,000 jobs" (vendor) [S48] | donations | free certificates, ~300 h each [S48] | - | - |

#### 1.4 Spaced repetition, recall, reading

| Product | What | Price | Users, rating (n) | Notes | LC lacks | LC has |
|---|---|---|---|---|---|---|
| Anki | SRS flashcards, open source | Free desktop/Android; **AnkiMobile $24.99 once** [S2] | AnkiDroid Play **4.73 (169,078), 10M+** [S28]; AnkiMobile iOS 3.92 (2,539) [S2] | Feb 2026: business ops and stewardship moving to AnkiHub (forum announcement) [S49]; FSRS scheduler in AnkiDroid 2.25 [S50] | FSRS scheduler, add-ons | Reviews placed in a calendar budget |
| RemNote | Notes + flashcards + AI tutor | Free; Pro $8 ($96/yr); Pro+AI Tutor $18; credit-metered AI; **exam scheduler is Pro** [S51] | iOS 4.83 (1,768) [S2]; "1,000,000+ students" (vendor, unsourced) [S51] | RR §10 top request: calendar, reminders, study plan inside the notes tool (board 528 / 390 / 195 / 100 votes) | Exam scheduler | Cross-provider forecast |
| Readwise (Reader) | Highlights + read-later | Full $9.99/mo; students 50% [S52] | "18,974+ readers" (vendor); Reader iOS 4.61 (607) [S2] | Daily Review of highlights | Highlight resurfacing | - |
| Mochi | Local-first SRS + markdown | Free; Pro $5/mo [S53] | iOS 4.63 (180) [S2] | AI integration in Pro | - | - |
| Quizlet | Flashcards, AI | Plus $7.99/mo or $35.99/yr; Magic Notes and Q-Chat Plus-only; free Learn/Test modes capped [S54] | iOS **4.78 (1,155,695)**; Play 4.67 (930,913) 50M+ [S2][S28]; 60M+ MAU (3p) [S54]; Trustpilot 1.4/5 from 500+ (3p) [S54] | Free features moved behind paywall after habits formed | - | - |

#### 1.5 Focus and time tracking

| Product | Price | Stats | Notes |
|---|---|---|---|
| Forest | Free + IAP; $3.99 iOS (3p) [S55] | iOS **4.79 (49,663)** [S2]; Play 4.28 (814,785) 50M+ [S28]; "2M paying users" (listing claim, 3p) [S55] | Play-store complaints: ads, nags, pricing (3p) [S55] |
| Session | Free + sub | iOS 4.77 (368) [S2] | RR §8: 241 mentions |
| Focusmate | Free 3 sessions/wk; Plus $8 (annual) / $12 monthly [S56] | **12M+ completed sessions, 500M+ minutes, 150+ countries** (vendor) [S56] | Body-doubling; 25/50/75 min sessions; calendar sync |
| Rize | Basic $9.99, Pro $23.99 (annual); no free plan; MCP on Pro; automatic tracking [S57] | not on page | Mac + Windows only |
| Toggl Track | Free (up to 3 users), Starter $9, Premium $16 [S58] | iOS(legacy) 4.77 (9,639) [S2]; Play 4.61 (26,353) 1M+ [S28]; "70,000+ companies" (vendor) [S58] | |
| Flow Club | not read (pricing page 404) | no reliable store listing | not read |

#### 1.6 Learning-in-public and trackers

| Product | Stat | Note |
|---|---|---|
| roadmap.sh | ~3.2M registered users (+~2K/mo), ~374K GitHub stars (vendor page) [S59] | AI Tutor; Teams; no price on page |
| Class Central | Not fetched (403). Snippet: removed "My Classes", moved saving into Profile and Lists; older caps 5 lists / 100 courses each [S60] | course lists, not a plan |
| Goodreads | iOS **4.82 (794,444)** [S2] | the analog for "track what I'm taking" |
| Learn-anything, Polywork | Nothing found; cannot confirm either is alive | |

#### 1.7 AI study tools

| Product | Facts |
|---|---|
| ChatGPT study mode | Launched 29 Jul 2025, all plans; Socratic, quizzes; **no plan feature; goal setting and cross-chat progress "being explored"** [S61]. ChatGPT: iOS 4.82 (13.37M), Play 4.78 (72.8M) 1B+ [S2][S62]. |
| Claude learning mode | Apr 2025 in Claude for Education; style option "Learning" for everyone; Claude Code has Learning output style [S63]. Claude: iOS 4.75 (389,731); Play 4.68 (1.12M) 100M+ [S2][S62]. |
| Gemini Guided Learning | Aug 2025; can lay out a study plan before stepping through; quizzes/flashcards 18+; Apr 2026 "study notebooks" sync with NotebookLM [S64]. Gemini: iOS 4.74 (2.59M); Play 4.60 (55.6M) 1B+ [S2][S62]. |
| NotebookLM | Flashcards and quizzes Sep 2025; progress saved across sessions Mar 2026; store name now "Gemini Notebook": iOS 4.86 (67,387), Play 4.73 (379,578) 50M+ [S2][S62][S65]. Free tier limit reported 10/day (conflicting) [S65]. |
| Khanmigo | See §1.3 (refusal vs usage). |
| MCP-connected planners | Todoist (all plans) [S27], Morgen (Claude directory) [S66], Structured [S30], Fantastical [S24], Sunsama, Akiflow, FlowSavvy (Pro) [S10], Vimcal (EA tier) [S21], Rize (Pro) [S57], TickTick [S29], Fiveable (study plans) [S35], Calendly [S66]. An open-source `study-planner-mcp` shows 0 weekly downloads [S66]. |

### 2. Most desired features, ranked

Evidence key: **V** = vote counts; **T** = how many rivals ship it from this survey; **$** = paywalled (people pay).

| # | Feature | Evidence of demand | Does it best | Fit to LC stack | Size |
|---|---|---|---|---|---|
| 1 | **Phone reach: installable web app + push, then widgets/Live Activity/Watch** | V: Structured Web app 2.1k (done), Studyplus/Tiimo ship Watch timers; installs: Duolingo 1B+, Forest 50M+, Todoist 50M+ [S31][S34][S32][S28]. T: nearly all. Earlier docs already rank it the biggest table stake (landscape §4, direction Stage 1) | Tiimo (watch complications, widgets); Structured; Duolingo | Needs a reachable host first (D2). Mac menu bar and desktop window already exist | M (PWA+push) to XL (native iOS + Live Activity) |
| 2 | **Actual time closes the plan: finish early, the rest pulls forward** | V: Structured "update end time when completed early" **2.3k**, "auto-move incomplete tasks" 2.5k (done) [S31]; Super Productivity 25/23/7 (RR §8) | FlowSavvy (unlimited auto-reschedules even on free) [S10]; Structured | LC has the stopwatch and re-balance; gap is early-finish closing the slot | S-M |
| 3 | **Routines and habits next to the plan** (recurring non-course blocks, spaced) | V: Structured Routines **3.7k**, Habit tracking **2.6k** [S31]; Akiflow habits request (board) [S12]; $: TickTick, Reclaim, Tiimo | Reclaim habits; TickTick; Tiimo | LC has gym/buffer and review sessions; generalize to a "routine" kind in `PlanChange` | M |
| 4 | **Hosted/remote MCP + AI chat with preview** | T: Todoist, TickTick, Sunsama, Akiflow, Morgen, Structured, Fantastical, FlowSavvy, Vimcal, Rize, Fiveable (11+) [S27][S29][S30][S24][S10][S21][S57][S35]; $: gated to Pro in FlowSavvy, Rize; Vimcal's top tier; recurring in Structured | Todoist (all plans); Morgen (directory listing) | LC has local MCP and update protocol (ahead on preview). Missing: OAuth remote endpoint, directory listing | M |
| 5 | **Recall tied to the plan: FSRS-style review, cards from notes** | V: RemNote board 528/390/195/100 for calendar+study plan in the notes tool; Anki FSRS #516/#748 (RR §10). T: Anki, RemNote, Mochi, Quizlet (60M MAU 3p), NotebookLM, Gemini. $: RemNote exam scheduler is Pro; Quizlet AI is Plus-only [S51][S54] | Anki (algorithm); RemNote (plan+recall); NotebookLM (free cards from sources) | LC already places review sessions; add due-date scheduling from notes (FSRS lite) and optional AI card draft through MCP | M (scheduler) / L (cards with model) |
| 6 | **Streak that forgives** (weekly target, spare, repair) | Duolingo company A/B: Weekend Amulet +4% return, -5% streak loss; Friend Streak +22% [S43]; Anki #4085 17 reactions (RR §10); motivation-research M1 | Duolingo | Planned M1; pure-domain rule + UI | S-M |
| 7 | **Exam/deadline mode from a photo or syllabus** | MSL Scout builds schedule from a photo (10M+ downloads) [S26]; Tiimo snap-to-plan [S32]; Gemini study plan [S64]; Studyplus exam calendar [S34]; RemNote exam scheduler [S51] | MyStudyLife Scout | LC has intake from a course page; extend to PDF/screenshot via the typed update protocol | M |
| 8 | **Accountability: body doubling, shared progress, friends** | Focusmate 12M+ sessions, free capped at 3/wk, paid $8-12 [S56]; Duolingo Friend Streak +22% [S43]; Studyplus timeline 10M+ users [S34]; StudyStream 4.41 (434) [S2] | Focusmate; Studyplus | Needs accounts. Cheap slice: read-only progress link, ICS share | M (share link) / XL (rooms) |
| 9 | **Socratic AI tutor on the current session** | T: Boot.dev Boots, Khanmigo, ChatGPT study mode, Claude Learning, Gemini Guided, RemNote Tutor ($18). Counter-evidence: Khanmigo refusals cut use [S40] | Boot.dev (in the exercise); ChatGPT/Claude (generic) | LC already lets any model reach the plan via MCP; session-linked prompt from the note is S; a hosted tutor is L | S (prompt/launcher) / L |
| 10 | **Calendar-native alerts and travel/location** | Akiflow travel time 7+4+3 votes (top of its board) [S12]; Structured locations 1.1k [S31] | Akiflow | Study sessions rarely travel; low value | S, skip |
| 11 | **Neurodivergent-friendly visual timeline, reduced cognitive load** | Tiimo iPhone App of the Year 2025 (listing), 4.60 (22,995) [S32]; Structured 4.79 (170,346) [S2] | Tiimo | LC's calendar is dense; a "Today only" visual mode on web/menu bar | M |
| 12 | **Student pricing and a free core** | Akiflow 40% for life, Morgen 25%, Readwise 50%, MSL+ $39.99/yr, FlowSavvy free tier [S11][S16][S52][S26][S10]. Quizlet's paywall backlash (Trustpilot 1.4) shows the cost of the reverse [S54] | MyStudyLife; Anki | Product decision, not code | S |
| 13 | **Learning-in-public page** (progress, finish dates, certificates) | roadmap.sh 3.2M users, 374K stars [S59]; Class Central lists [S60]; Goodreads 4.82 (794k) [S2]; Studyplus [S34] | roadmap.sh | LC has data; a static share page is cheap | S-M |
| 14 | **Import from LMS/course calendar feeds** | MSL imports Canvas/Blackboard/Brightspace feeds [S26]; Coursera .ics deadlines [S38]; Udemy reminders to calendar [S39] | MyStudyLife | LC has ICS in and course intake; add "subscribe to a feed as a course" | M |
| 15 | **Passive time capture** | Rize $9.99-$23.99, Mac/Win only [S57]; Toggl 70k companies (vendor) [S58] | Rize | Privacy-heavy; LC's explicit stopwatch is the stated preference (RR §8) | XL, skip |

Earlier-doc demand not repeated: elastic timers, widgets on a timer, end alerts, repairing history, notes on a session (RR §8 top-15; Sunsama 688 votes).

### 3. Table stakes (what a new user arrives expecting)

1. Two-way Google + Outlook (+ iCloud) sync: FlowSavvy free tier syncs all three [S10]; Structured users rank two-way sync 3.2k [S31].
2. A phone app or installable web app: every product above with >1M ratings has one [S2][S28].
3. A free tier or trial: 7-day trial is the norm (Motion, Todoist, FlowSavvy, Akiflow, Tiimo), 14 days (Morgen, SkedPal, Sunsama); only Akiflow, Rize, Sunsama, Morgen have no free plan [S1][S10][S11][S13][S16][S27][S32][S57].
4. Natural-language or AI capture (Todoist Ramble, Tiimo photo, MSL Scout) [S26][S27][S32].
5. An MCP or ChatGPT/Claude connector (see #4 above): in 2026 absence reads as closed.
6. Widgets/Watch for the primary action (Tiimo, Studyplus) [S32][S34].
7. Auto-reschedule when the day slips (FlowSavvy free, Structured done) [S10][S31].
8. Streak or goal visible daily (Duolingo, TickTick habits, Studyplus logs) [S29][S34][S43].
9. Student discount offered on request (Akiflow, Morgen, Readwise, TickTick) [S11][S16][S52][S29].

### 4. Do not copy: shipped by rivals and disliked or withdrawn

| What | Evidence |
|---|---|
| Moving free features behind a paywall after habits formed | Quizlet: Learn/Test capped, AI Plus-only; Trustpilot 1.4/5 from 500+ (3p) vs Play 4.67 (930,913) [S54][S28] |
| AI credit meters | Motion 7,500/15,000 credits per seat; RemNote 250/1,000/20,000 credits; Rize credit packs [S1][S51][S57]. Rival-review docs show complaints about opaque limits; here supported only by the pricing design (inference) |
| Tutor that refuses | Khanmigo: students dropped it when it only asked questions [S40]; ChatGPT/Claude keep a toggle off-switch [S61][S63] |
| A product line removed under users | Duolingo retires Max, stops new sales [S41]; Clockwise shut 27 Mar 2026 [S8]; Reclaim 2.0 forced migration after Dropbox (3p) [S7] |
| Silent price rise | Sunsama $20/$16 to $22/$17, with an older FAQ still showing $25/$20 [S13][S14] |
| Interruptions: nags, ads, pop-ups | Forest ads/nag screens (3p) [S55]; Reclaim pop-ups (3p) [S7] |
| Streak without a safety valve | Company numbers favour protection (Weekend Amulet) [S43]; motivation-research §3.4 covers backfire |
| Gating the API/MCP at the top tier | Vimcal EA-only, FlowSavvy Pro-only, Rize Pro-only [S10][S21][S57]; Todoist ships it on all plans [S27] |

### 5. Market facts

- Consolidation: Coursera+Udemy closed 11 May 2026, 290M learners, 18,000 enterprise customers, 95,000 instructors; platforms not integrated on day 1 [S37]. Clockwise ended 27 Mar 2026 [S8]. Reclaim inside Dropbox since Aug 2024 [S7]. Anki's operations moved toward AnkiHub, Feb 2026 [S49]. Duolingo retired Max [S41].
- Scale anchors: Duolingo 64.9M DAU, 13.1M paid [S41]; Quizlet ~60M MAU (3p) [S54]; roadmap.sh 3.2M [S59]; Boot.dev 1.41M [S46]; MyStudyLife 10M+ downloads [S26]; Studyplus 10M+ [S34]; Focusmate 12M sessions [S56]; Morgen 248k [S16].
- Pricing norms (individual, USD, yearly): scheduler $10-$24/mo (Reclaim $10, FlowSavvy $10, SkedPal $9.95, Morgen $15, Akiflow $19, Sunsama $17, Vimcal $24); task manager $5 (Todoist); SRS $0-$8 (Mochi $5, RemNote $8, AnkiMobile $24.99 once); AI study $8-$18 (Quizlet $35.99/yr, RemNote $18); body doubling $8 [S5][S10][S9][S16][S11][S13][S21][S27][S53][S51][S54][S56].
- Funding: Motion $60M at $550M [S3]; Superlist ~€13.5M (3p) [S25]. Most others undisclosed.
- AI direction: chat tutors ship free (ChatGPT, Claude, Gemini) with no planning [S61][S63][S64]; schedulers ship MCP and agents; Motion repositioned to businesses [S1][S3]. Gap: nobody ships a multi-provider course pipeline (see landscape §1).
- Wearables/widgets: Tiimo and Studyplus lead on Watch; Duolingo's store listing mentions no widget or Watch support [S32][S34][S68].
- Market-size reports found cover medical/appointment scheduling only, $0.26B-$0.8B (2026 estimates, 3p); no study-planner size exists [S67]. Do not cite as category size.

### Source index (all read 2026-12-24 unless noted)

- S1 https://www.usemotion.com/pricing
- S2 App Store listings via iTunes lookup/search JSON (store): Motion https://apps.apple.com/us/app/motion-tasks-ai-scheduling/id1580440623 ; SkedPal id1056883314 ; FlowSavvy id1620112581 ; Akiflow id1621279084 ; Sunsama id1475755747 ; Morgen id1604574131 ; Amie id1548277133 ; BeforeSunset id6745614053 ; Notion Calendar id1607562761 ; Fantastical id718043190 ; Shovel id1467742357 ; Todoist id572688855 ; TickTick id626144601 ; Structured id1499198946 ; Tiimo id1480220328 ; iStudiez id310636441 ; Studyplus id505410049 ; YPT id1441909643 ; StudyStream id6461722416 ; Coursera id736535961 ; edX id945480667 ; Udemy id562413829 ; LinkedIn Learning id1084807225 ; Khan id469863705 ; Duolingo id570060128 ; Brilliant id913335252 ; freeCodeCamp id6446908151 ; AnkiMobile id373493387 ; RemNote id1545429784 ; Readwise Reader id1567599761 ; Mochi id1507775056 ; Quizlet id546473125 ; Forest id866450515 ; Session id1521432881 ; Toggl legacy id1291898086 ; Goodreads id355833469 ; ChatGPT id6448311069 ; Claude id6473753684 ; Gemini id6477489729 ; Gemini Notebook id6737527615 — all `https://apps.apple.com/us/app/id<ID>`
- S3 https://www.businesswire.com/news/home/20250905188051/en/Motion-Raises-$60M-at-$550M-Valuation-to-Build-the-Agentic-Work-Suite-for-Businesses (snippet of search; also https://usemotion.com/blog/motion-raises-60m-to-build-the-agentic-work-suite-for-businesses)
- S4 https://sacra.com/c/motion (3p)
- S5 https://reclaim.ai/pricing
- S6 https://www.g2.com/products/reclaim-ai (snippet)
- S7 https://reclaim.ai/blog/dropbox-acquires-reclaim ; complaints: https://hackceleration.com/labs/review/reclaim (3p snippet)
- S8 https://www.pulse.bot/ceo-pulse/news/clockwises-team-joins-salesforce-sunsetting-platform-as-they-go-0a371bee-5e75-4ed3-88e6-7ed0db628c5a/ (snippet); earlier read directly in docs/competitive-landscape-research.md §1
- S9 https://www.skedpal.com/pricing/
- S10 https://flowsavvy.app/pricing
- S11 https://akiflow.com/pricing
- S12 https://akiflow.featurebase.app and https://product.akiflow.com
- S13 https://help.sunsama.com/docs/billing/overview (snippet; not fetched)
- S14 https://www.usecarly.com/blog/did-sunsama-raise-prices/ (3p, fetched)
- S15 https://www.sunsama.com/
- S16 https://www.morgen.so/pricing
- S17 https://feedback.morgen.so
- S18 https://www.trevorai.com/use-cases/students (snippet)
- S19 https://www.timehero.com/pricing
- S20 https://amie.so/pricing
- S21 https://www.vimcal.com/pricing
- S22 https://aisotools.com/blog/notion-calendar-review-2026 (3p snippet)
- S23 Play: https://play.google.com/store/apps/details?id=notion.id
- S24 https://flexibits.com/blog/2026/03/feature-spotlight-introducing-the-fantastical-connector-mcp-for-claude
- S25 https://makerstack.co/reviews/superlist-review/ (3p snippet)
- S26 https://www.mystudylife.com/
- S27 https://todoist.com/pricing
- S28 Play listings (store): https://play.google.com/store/apps/details?id=<id> for com.todoist, com.ticktick.task, cc.forestapp, com.duolingo, org.coursera.android, com.ichi2.anki, org.khanacademy.android, com.udemy.android, com.linkedin.android.learning, com.quizlet.quizletandroid, org.brilliant.android, com.toggl.giskard, com.anthropic.claude, com.google.android.apps.bard, com.openai.chatgpt, com.google.android.apps.labs.language.tailwind
- S29 https://ticktick.com/
- S30 https://structured.app/blog/structured-mcp
- S31 https://feedback.structured.app (vote numbers rounded by the page)
- S32 https://apps.apple.com/us/app/tiimo-to-do-list-planner/id1480220328
- S33 https://tiimo.nolt.io (403; contents via search snippet)
- S34 https://www.studyplus.jp/
- S35 https://fiveable.me/pricing (snippet) ; https://fiveable.me/mcp (snippet); Khanmigo price from the same 3p snippet
- S36 https://www.coursera.org/courseraplus
- S37 https://about.udemy.com/update/coursera-udemy-merger-skills-platform/ (snippet) ; https://axios.com/2026/05/11/coursera-udemy-ai-skills
- S38 https://blog.coursera.org/updates-to-your-learning-experience-on-coursera ; https://equityandhelp.freshdesk.com/support/solutions/articles/44002279596-add-coursera-course-deadlines-to-your-calendar (3p mirror) ; https://edx.readthedocs.io/projects/edx-installing-configuring-and-running/en/open-release-nutmeg.master/configuration/enable_weekly_learning_goals.html
- S39 https://support.udemy.com/hc/articles/4501093209367 ; price 3p https://subger.com/en/service/udemy-personal
- S40 https://www.kqed.org/mindshift/66662/students-didnt-get-answers-from-khanmigo-they-didnt-want-its-questions-either ; https://blog.khanacademy.org/?p=21419 (snippets)
- S41 https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm
- S42 https://apps.apple.com/us/app/duolingo-learn-languages/id570060128
- S43 https://blog.duolingo.com/how-duolingo-streak-builds-habit ; https://blog.duolingo.com/improving-the-streak ; https://blog.duolingo.com/friend-streak/ (snippets)
- S44 https://brilliant.org/
- S45 https://www.boot.dev/pricing
- S46 https://www.boot.dev/
- S47 https://exercism.org/about
- S48 https://www.freecodecamp.org/news/about/
- S49 https://forums.ankiweb.net/t/ankis-growing-up/68610 (snippet)
- S50 https://forums.ankiweb.net/t/ankidroid-2-25-changelog/71237 (snippet)
- S51 https://www.remnote.com/pricing
- S52 https://readwise.io/pricing
- S53 https://mochi.cards/
- S54 https://www.myengineeringbuddy.com/blog/quizlet-reviews-alternatives-pricing-offerings/ (3p); https://edtech.com/companies/quizlet (snippet, 60M MAU)
- S55 https://www.appbrain.com/app/forest-focus-for-productivity/cc.forestapp ; https://chrome-stats.com/d/cc.forestapp (3p snippets)
- S56 https://www.focusmate.com/
- S57 https://www.rize.io/pricing
- S58 https://toggl.com/pricing
- S59 https://roadmap.sh/
- S60 https://classcentral.com/report/?p=69553 (snippet)
- S61 https://openai.com/index/chatgpt-study-mode/
- S62 as S28 and S2
- S63 https://www.anthropic.com/news/introducing-claude-for-education ; https://engadget.com/ai/anthropic-brings-claudes-learning-mode-to-regular-users-and-devs-170018471.html (snippets)
- S64 https://blog.google/products-and-platforms/products/gemini/guided-learning-google-gemini/ ; https://blog.google/products-and-platforms/products/education/iste-students-2026 (snippets)
- S65 https://blog.google/technology/google-labs/notebooklm-student-features/ ; https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html (snippets)
- S66 https://www.morgen.so/mcp ; https://socket.dev/npm/package/study-planner-mcp ; https://calendly.com/blog/mcp-server (snippets)
- S67 https://www.grandviewresearch.com/industry-analysis/scheduling-apps-market-report ; https://www.mordorintelligence.com/industry-reports/ai-in-medical-scheduling-software-market (snippets)
- S68 as S42

### Sources that refused, and claims resting on snippets

Refused or empty (no data used): Tiimo `tiimo.nolt.io` (403), `www.tiimo.app` (certificate error), `product.akiflow.com`/Nolt roadmap boards partly; `feedback.reclaim.ai`, `feedback.usemotion.com`, `feedback.tiimo.app` (no DNS); `akiflow.canny.io` (404); `structured.app/pricing`, `ticktick.com/about/pricing`, `brilliant.org/pricing`, `flow.club/pricing`, guessed Play package ids for Motion/Akiflow/Sunsama/Tiimo/Structured/Shovel (404); `classcentral.com/about` (403); `joinsession.com` (522); `shovelapp.io` (empty). iTunes search returned 403/429 for Vimcal, MyStudyLife, Power Planner, Fiveable, Boot.dev, Rize, Khanmigo, Lunatask, Superlist, Trevor, Reclaim (the "Reclaim" match is a different app), Focusmate, Flow Club (the match is an unrelated fitness vendor), NotebookLM (store name is now "Gemini Notebook", observed). Brilliant, Khan, Todoist, Duolingo, Coursera etc. were read through the lookup API instead.

Claims resting on search snippets or third parties only (treat as leads): Clockwise shutdown date (confirmed from an earlier direct read in the repo doc, snippet here); Reclaim G2 4.8/141 and its 2026 complaints; Motion ARR (company says "mid-8-figure", Sacra $50M, another listing $10M, they conflict); Sunsama exact current price (billing page and a 3p article agree; the pricing-page FAQ still shows the older figures); Udemy Personal Plan price; Khanmigo price and usage; Fiveable price and counts; Quizlet 60M MAU and Trustpilot score; Forest "2M paying users" and download bands; NotebookLM free-tier limits; Trevor pricing; Superlist funding and prices; Coursera/edX goal features (blog, undated, or third-party mirror); Duolingo streak ratios (company blog, observational); Anki/AnkiHub transfer; MCP availability for Morgen, Calendly, Fiveable and `study-planner-mcp`; every market-size number; Notion Calendar has "no meaningful AI" (3p).

Not checked at all: Power Planner, Flow Club, Lunatask, Learn-anything, Polywork, Shovel pricing, Studystream pricing, YPT pricing, Quizlet's own announcements, Todoist and TickTick total users (only "millions"), any rating from G2/Capterra/Trustpilot read first-hand, and vote counts for Todoist, TickTick, Notion Calendar, Fantastical, Reclaim, Motion boards (no public board found or reachable).
