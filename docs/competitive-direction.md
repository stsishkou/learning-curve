# Competitive direction: where learning-curve can beat the market, and the order to build it

Written 2026-12-05 at `26a5720`. This joins the research behind `docs/experience-review.md` into one direction and one
order of work. It adds no new facts of its own: every claim below is cited to the note that sourced it, and those notes
mark each fact by its kind (read at the source, snippet, knowledge, computed). Where two notes disagree, §4 says which
one this follows and why.

| Note | Answers | Short key used here |
|---|---|---|
| `docs/competitive-landscape-research.md` | Who the rivals are, what they lack, positioning, pillars | market |
| `docs/motivation-research.md` | X1 reward moments, X2 Progress with little data, X10 start and close the day | M1–M6 |
| `docs/visual-system-research.md` | X3 past, now and next; X4 course colours; X5 motion | vis V1–V11 |
| `docs/rebalance-preview-research.md` | X6 re-balance on the calendar; X12 keys and touch | rb V1–V7, K1–K4 |
| `docs/session-loop-research.md` | X7 the session brief, X8 the note, X9 personal rhythm | S1–S8 |
| `docs/phone-reach-research.md` | X11 the phone, install, push, a native app | ph P1–P7 |
| `docs/growing-plan-research.md` (4 Dec) | The plan at 12 courses a year | C1–C13 |
| `docs/queue-forecast-research.md` (round 2) | C11 in depth: the forecast for courses not started | Q1–Q11 |
| `docs/course-intake-research.md` (round 2) | A course from any provider's page | I1–I8 |

Two notes both number concepts `V`. Here they are written **vis V4** and **rb V1**. The market note calls its pillars
P1–P5; here they go by name, so that **P1–P7** always means the phone note.

## 1. Short answer

1. **The niche is open.** Clockwise shut down on 27 Mar 2026; Reclaim 2.0, now Dropbox's, no longer plans a task's
   hours before its due date; Motion sells to businesses at $29–49 a month. Daily planners plan one day. Course
   platforms plan only their own course. No product checked plans **a pipeline of courses from several providers inside
   a weekly budget** (market §1).
2. **The edge is four things no rival documents, and all four are deterministic code:** a finish date as a range from
   real pace (Monte Carlo p50/p90); a re-plan offered as alternatives with a price before anything moves; review
   sessions placed in the calendar inside the budget; lateness as three gaps in days (market §5). A rival can copy a
   screen, but first it needs a model of courses, budget and logged time, which general planners do not have.
3. **Today the edge is hard to see.** The priced re-plan opens as a modal over the grid and lists 8 of 27 moves (rb
   §2.6). The range forecast waits behind `MIN_LOGGED` with nothing in its place (M5). The session being studied this
   month has no goal to show (S1). And Progress contradicts itself: a course not started shows **Прогноз 22 февр** above
   its own **50 % — к 1 мар**, and no course's 90 % date reaches the whole plan's 30 мар (Q §2). So the first job is not more edge but **making the edge visible where the learner
   looks**: on the calendar, in the session, on Progress.
4. **The edge has a headline no rival can print.** On the owner's plan, a new 20-hour course moves the last finish by
   12–13 days wherever it goes in the queue; its place only decides which courses pay (Q §4). The engine for it exists:
   the Monte Carlo runs 10,000 futures of 12 courses in under 100 ms (Q §4). What is missing is the model: course
   states, a queue order and a limit of courses at once (C1, C7).
5. **Positioning** (market §6.1): *for self-directed learners who take several online courses at once on a fixed weekly
   budget, learning-curve is the study planner that tells you honestly when each course will finish and what any
   change will cost.* Five pillars carry it: **honest dates**, **priced re-plans**, **a pipeline from any provider**,
   **learning that stays**, and **open and owned**.
6. **Rewards, day rituals, the phone and keys are catch-up, not edge.** A planner without them loses people in the
   first week; having them wins nobody from Sunsama or Duolingo (market §6.2). They go in where they are cheap or where
   the owner needs them, not at the head of the order.
7. **The order** (§5): Stage 0, done in this pass (F1–F8). Stage 1, fix what is broken and reach the phone (all S).
   Stage 2, show the edge: re-balance drawn on the calendar, one simulation for every course, a health pill, Progress
   that grows with its data. Stage 3,
   the pipeline: course states, a limit of courses at once, the queue forecast, spaced review of finished courses,
   intake from any provider. Stage 4, the session loop: the note, the close of the day, the week streak, the reward
   ladder. Stage 5, beyond the laptop: push, a Live Activity, a remote MCP endpoint, then a product.
8. **Twelve owner decisions gate the stages** (§6). The first is whether a product is the goal or a better personal
   tool. This plan works for both: Stages 1–4 serve the owner, and each also removes a reason a second learner would
   leave.

## 2. Where learning-curve stands

### 2.1 Ahead, at parity, behind

| | Item | Evidence |
|---|---|---|
| **Ahead** | Range forecast from real pace | market §5: Motion one ETA, SkedPal colours, the only Monte Carlo is a team tool |
| **Ahead** | Re-plan as priced alternatives | market §5: rivals preview one proposal or offer options without a cost |
| **Ahead** | Reviews in the calendar, inside the budget | market §5: Anki and Duolingo space reviews only inside their apps |
| **Ahead** | Lateness as three gaps in days | market §5: rivals show a flag |
| Ahead in use | Pace per course learned from logs | market §5: the placers do not use it yet |
| Ahead (self-hosted) | Data in your own files; three UI languages | market §5 |
| Parity | Two-way Google and Outlook, MCP, history and trash, a desktop focus timer | market §4–5: ten rivals ship MCP |
| **Behind** | A phone that works with the tab closed | ph §1: the phone cannot reach the app; reminders fire only in an open tab |
| **Behind** | An address outside the laptop; a remote MCP endpoint | market §4 |
| **Behind** | A built-in model for chat (the clipboard works) | market §5 |
| Behind for a product | Accounts, onboarding for an empty plan, course intake from any page, OAuth verification, payments | market §4 |

### 2.2 What the research measured on the owner's own plan

- Gemini's colour `#740f06` is 1.39:1 on the dark surface; the done border's 45 % mix falls to 1.07–2.68:1. Both fail
  WCAG 1.4.11's 3:1 (vis §3.4).
- The default palette's third colour, `#d8473b`, is the light theme's `--today` red, and four more sit within 7–9 ΔEOK of
  a role colour (vis §3.5). Checked in the code: `palette.ts:6` and `theme.css:19`.
- The re-balance preview's change list stops at 8 rows (`PlanDiffList.tsx`, `SHOWN = 8`), so 19 of 27 moves are never
  shown (rb §2.3).
- 37 sessions of the Gemini path, this month's course, carry no goal and no module link, because New course writes only
  the course link (`course-plan.ts:155`). 91 of 128 sessions have a `Done:` goal; nothing in the UI reads it (S §1).
- 9 of the 10 done sessions happened outside 11:00–14:00, the weekday window the placers use; 117 open sessions sit
  inside it (S §5). The plan's hours and the owner's real hours differ.
- The dev server listens on `[::1]:3000` only, without HTTPS, so the phone cannot open the app, and push cannot work
  (ph §1). Checked with `lsof`.
- Progress gives two dates for one course. `paceForecast` uses a course's own pace, ×1 until it has 6 logged sessions;
  `finishRange` borrows the pace of every course. So HF LLM shows **Прогноз 22 февр** above **50 % — к 1 мар**, and
  the other two courses not started differ by 6–7 days the same way. Each course's range also pours the others at
  their planned hours, so no course's 90 % date passes 19 мар while the plan's is 30 мар (Q §2). Checked in
  `forecast.ts`.
- In the one full logged week the owner worked 9.8 h of the 12 h budget. At that rate every 50 % date moves 6–13 days,
  more than each course's whole band; the forecast assumes the full 12 h (Q §4).
- Letter shortcuts matched the typed character, so none fired in a Cyrillic layout (rb §3.3). Fixed in this pass (F8).

## 3. The pillars, and what feeds each

| Pillar | Built | To build, by competitive value | Kind |
|---|---|---|---|
| **Honest dates** | Monte Carlo p50/p90; three gaps (C4) | Q7 one pace; Q1 one simulation for every course; Q8 hours really worked; C11 queue forecast (Q2–Q6); C10 health pill; C12 baseline; S6 → S7 → S8 real hours | edge, amplifiers |
| **Priced re-plans** | LP re-balance in budget and day limit; priced options | X6 on the calendar (rb V3 → V1 → V2 → V7 → V5); C7 courses at once; C5 landmark reviews ending in a decision; C9 finish, then pull | amplifier, edge |
| **A pipeline from any provider** | New course from a pasted Google Skills path; Timeline lanes and drafts | C1 lifecycle, queue and logbook; intake from any page (I-items); S1/S2 the brief and a goal per session; C2, C3 | edge (foundation) |
| **Learning that stays** | Module reviews at 1, 3, 7 days | C6 spaced review of finished courses; S3 → S4 → S5 the note feeding brief, week and reviews | edge |
| **Open and owned** | One update protocol with a dry run; MCP; ICS; JSON files; Docker | A remote MCP endpoint with OAuth; a model with the learner's key | parity |

Catch-up and polish, outside the pillars: M1–M6 (rewards, close of the day), ph P1–P7 (phone), K1–K4 (keys and
touch), vis V1–V11 (look and motion), C8, C13.

## 4. Where the notes overlap or disagree

1. **Colour is a fix, not polish.** The market note ranks X4 as polish (rank 23). The visual note ranks vis V4 first,
   because a course in dark mode fails 3:1 today. This plan follows the visual note: an accessibility failure in a
   shipped screen is broken, and broken goes first by the trajectory's own rule.
2. **"Apply you can follow" is one item.** rb V5 (show the result at once, old slots glow out, animate the visible week
   in one or two stages of about 1 s) and vis V10 (FLIP with the Web Animations API for data changes) describe the same
   moment. Build it once, on vis V7's motion tokens. Both notes recommend animating only the visible week.
3. **One "now and today" component, three surfaces.** ph P2 (the phone home on **Сейчас** and **Сегодня**), vis V3 (the
   Day view as the day's agenda) and M4 (**Закрыть день** after the last session) all show the same rows. Build the rows
   once, from the side panel's `NowNext`, and place them three times.
4. **The note decides the shape of four things.** S3's note feeds S1's brief, S4's **Итоги недели**, C5's finish card
   and S5's review cue, and M4 offers it in the close strip. Decide the note (every session, or at module ends) before
   building any of them.
5. **Keys.** rb K1 asks for two things: keys that work in any layout and a switch to turn letter keys off (WCAG 2.1.4,
   Level A). The first had no decision in it and is done (F8). The switch remains, with its question: per device or in
   the plan.
6. **Rewards rank differently.** The motivation note ranks the week streak (M1) first because the owner asked for it;
   the market note ranks rewards as catch-up. Both hold. M1 is size S, so it can ride along in Stage 4 without
   displacing an edge item.
7. **The phone is asked three times** (ph, rb K4, review question 3). It is one decision (§6, D2), and it gates P2,
   P3–P6 and K4.
8. **Course intake needs a model less than the market note assumed.** The market note sized intake from any page as "M
   (with a model)". Read page by page, 5 of 15 course sites give module titles and lengths by fixed rules (Coursera's
   `syllabusSections` and Apollo state, the Microsoft Learn Catalog API, DeepLearning.AI, LinkedIn Learning,
   Pluralsight), 7 give titles or a total, and 3 give nothing a server can read (I §1). So readers come first and a
   model is the fallback, at about $0.001–0.04 a course (I §5). Two cautions from the same note: Google ended the
   Course Info rich result in 2025, so the schema.org data may decay; and the owner's own partner path disallows every
   robot, so the paste stays the best source there (I §3, §6).
9. **C11 is smaller than ranked, and it has a display rule.** The market note sized C11 M–L as new work. The queue
   note shows `finishRange` is already Evidence-Based Scheduling with a bootstrap, and it forecasts courses not started
   by borrowing the pooled pace; it lacks only order, a limit and courses with no sessions (Q §2). It also says how to
   show it: a band that widens is read as size (the hurricane cone), and about 20 dots beat a density or a sentence for
   decisions (Kay 2016; Fernandes 2018). So C10 and C11 draw a 20-dot strip, not a growing band (Q §3).
10. **Rhythm needs patience.** The review proposed X9 as a stage-5 item. The session note shows that 10–30 sessions
   cannot separate good hours from noise (S §5.2), but that *where you really study* needs only counts. So S6 moves to
   Stage 1, S7 waits for about 60 measured sessions, and S8 waits for the owner's ruling.

## 5. The order of work

Ranked by the trajectory's rule (owner's asks, then data safety, then stated goals, then polish), with competitive value
breaking ties inside a stage. Each stage gets a design spec before code, and a rule spec where it changes a rule.

### Stage 0. Done in this pass

| | Fix | Commit |
|---|---|---|
| F1 | One toolbar row in every view: Work week and 24 hours move into a display menu | `3976994`, help `37fdb34` |
| F2 | The event card's dot stays on the line of the calendar's name | `7db3859` |
| F3 | Side panels fade the edge where more is below, by scroll-driven animation | `a0d0214` |
| F4 | The week's budget bar is calm within the budget and red only past it | `b248bcb` |
| F5 | The year view runs twelve months from the month on screen | `c112cf1` |
| F6 | The countdown line on a phone is two lines, not a column of words | `efa7069` |
| F7 | The page heading does not move when a page has taller controls | `e023489` |
| F8 | Letter shortcuts fire in a Cyrillic keyboard layout (from rb K1) | `091ac0b` |

### Stage 1. Fix what is broken, and reach the phone (each S)

| # | Item | Why now | Decision |
|---|---|---|---|
| 1 | vis V4: course colours derived per theme with relative colour syntax | WCAG 1.4.11 fails in dark today | D5 |
| 2 | rb K1: a switch for letter keys | WCAG 2.1.4 Level A | D9 |
| 3 | vis V1 + V6: kept, skipped and missed told apart; red for now and late only | The past is louder than the present (review) | D6 |
| 4 | S1 + S2: the brief from stored text; a goal for each Gemini session | This month's course shows nothing at its start | D7 |
| 5 | S6: where you really study | 9 of 10 sessions fall outside the placers' window | D8 |
| 6 | M2: results apart from duties in **Ждут ответа** | Small, changes the tone of what exists | — |
| 7 | ph P1: reach over the tailnet (`tailscale serve`) | No code; unblocks every phone item | D2 |
| 8 | ph P2: the phone home on **Сейчас** and **Сегодня** | The smallest step to a tick from the phone | D2 |
| 9 | Q7: one pace for a course's date and its range; **по плану** dates below 6 logged sessions | Progress gives two dates for one course | D12 |

### Stage 2. Show the edge (M)

| # | Item | Pillar | Depends on |
|---|---|---|---|
| 1 | rb V3: the change list, complete and linked to the grid | Priced re-plans | — |
| 2 | rb V1: a ghost at the old slot and a ringed block at the new one, on the week grid | Priced re-plans | rb V3 |
| 3 | rb V2: the weeks the change touches, with their room | Priced re-plans | — |
| 4 | rb V7: reasons where they bind | Priced re-plans | rb V1, V2 |
| 5 | vis V7 then rb V5 / vis V10: motion tokens, then an Apply you can follow | Priced re-plans | rb V1 |
| 6 | Q1: one simulation for every course, so each course's range and the plan's agree | Honest dates | Q7 |
| 7 | C10: a health pill per course, drawn as a 20-dot strip | Honest dates | Q1 |
| 8 | Q8: forecast at the hours really worked once four full weeks are logged | Honest dates | Q1; D12 |
| 9 | M5: Progress that grows with its data | Honest dates | — |

### Stage 3. The pipeline (L)

| # | Item | Pillar | Depends on |
|---|---|---|---|
| 1 | C1: course states, a queue and a **Пройдено** logbook | Pipeline | — |
| 2 | C7: courses at once, obeyed by re-balance | Priced re-plans | C1 |
| 3 | C11 as Q2 (queued courses in the model), Q4 (what a new course costs, in **Новый курс**), Q5 (the plan's finish), Q3 (cards in the Later column), Q6 (reorder with prices) | Honest dates | C1, C7, Q1 |
| 4 | I1 + I3 + I4: fill a course from its address (schema.org and the Microsoft Catalog first), pack short lessons into sessions, and complete a partial result with **Часов на модуль** | Pipeline | — |
| 5 | I2, I5: a reader per provider; module links and goals from the page | Pipeline | I1; S2's line format |
| 6 | C6: spaced review of finished courses, inside the budget | Learning that stays | C1 |
| 7 | C9: finish, then pull from the queue; I8: a path becomes several queued courses | Pipeline | C1, C7 |
| 8 | C12: a course baseline | Honest dates | C1 |

### Stage 4. The session loop (M)

| # | Item | Depends on | Decision |
|---|---|---|---|
| 1 | S3: a note after each session | D7 | D7 |
| 2 | S4: notes where they are read (brief, **Итоги недели**, finish card) | S1, S3 | — |
| 3 | M4: **Закрыть день** after the day's last session | the rows of §4.3; S3 for the note | D10 |
| 4 | M1: a streak of weeks with a spare week | — | D10 |
| 5 | M3 with C5: the reward ladder and the finish card | C1 | D10 |
| 6 | S5: reviews in your own words | S3, C6 | D7 |
| 7 | M6: the forecast in the week's line | C10 | — |
| 8 | S7 then S8: **Лучшие часы**, then placers that prefer them | ~60 measured sessions; D8 | D8 |

### Stage 5. Beyond the laptop (M–L)

| # | Item | Depends on | Decision |
|---|---|---|---|
| 1 | ph P3: install and read offline | P1 | D2 |
| 2 | ph P4: server push (reminders, the end of a block, a badge) | P1 | D2 |
| 3 | A remote MCP endpoint with OAuth | an address outside the laptop | D1 |
| 4 | ph P5 + P6: an iPhone app with a Live Activity, then widgets | P4 shows the phone is used | D3 |
| 5 | The product path: a self-hosted template, then a hosted beta (market §7.3) | Stages 1–3 | D1 |

### Polish, any time it is cheap

vis V2 (now on top), vis V5 (reserved hues and a new palette), vis V8 (page transitions with a still bar), vis V9 (a
block becomes its card), vis V11 (counting numbers), vis V3 (Day view agenda), rb V4 (month counts), rb V6 (**Было /
Стало**), rb K2–K4 (keys on a focused session, a palette on every page, swipes on rows), C2, C3, C8, C13; later,
Q9 (the queue in the agent's brief), Q10 (a course-size factor from finished courses), Q11 (sample futures on request).

## 6. Decisions for the owner

Each decision names the notes that ask it, the recommendation those notes make, and the stage it gates. Duplicates
across notes are merged.

| | Decision | Recommended | Asked by | Gates |
|---|---|---|---|---|
| D1 | Is a product the goal, or a better personal tool? | A personal tool now, built so a self-hosted template is cheap; decide after Stage 3 | market | Stage 5 (3, 5) |
| D2 | Is the phone a real surface for you? Reach by Tailscale, Cloudflare Access, or hosting? Should the Mac stay awake on power? | Yes; Tailscale; awake on power | ph, rb K4, review Q3 | Stage 1 (7, 8), Stage 5 |
| D3 | A native iPhone app with a Live Activity, at 99 USD a year? | Only after push shows the phone is used | ph | Stage 5 (4) |
| D4 | Lead with the edge (honest dates, priced re-plans) ahead of polish? | Yes | market | Stages 2–3 |
| D5 | In dark mode, mirror dark course colours (Gemini turns light salmon) or floor them (Gemini nears **Личное**)? | Mirror | vis | Stage 1 (1) |
| D6 | Done sessions fade instead of the strikethrough? Missed in red or amber, and its own Russian word instead of «пропущено»? | Fade; red; a word of its own | vis, review Q2 | Stage 1 (3) |
| D7 | The note: after every session or at module ends? May an agent draft the Gemini goals for your approval, and should New course ask for a goal? | Every session, empty by default, skipped with one key; yes; yes | S, review Q4 | Stage 1 (4), Stage 4 |
| D8 | Set the study windows to the hours you really use now? Later, may re-balance prefer your better hours as a tie-break, or only show them? | Yes; only show until ~60 measured sessions | S, review Q5 | Stage 1 (5), Stage 4 (8) |
| D9 | The switch for letter keys: per device or in the plan? | Per device | rb | Stage 1 (2) |
| D10 | The week minimum for the streak, the spare-week rate, how loud a course finish is, when the close strip appears | Half the week's planned hours; one spare per 8 weeks; a card with one short burst; after the day's last session | M, review Q1 | Stage 4 |
| D11 | Which course sites may the server read: only where robots and terms allow, every site whose robots allow the page, or any address on localhost? How fine to cut a course, and do video-only lengths get a factor? | Robots and terms both allow; pack lessons into one-hour sessions; let the learned pace correct lengths | I | Stage 3 (4, 5) |
| D12 | The queue forecast: how many courses at once (C7); 50/90 or 85 as the second number; how the courses at once share a week, which the forecast must take from the placers; a queue order apart from the Calendars list; below 6 logged sessions; the budget or the hours really worked | Keep 50/90; a separate order; **по плану** dates below 6; worked hours after four full weeks | Q, C7 | Stage 1 (9), Stages 2–3 |

The notes list smaller questions inside each concept (the warm-up recall, notes in synced calendars, `E` for
**Выполнено**, G-chords, the page transition, the length of "changed" marks). They are answered in each stage's design
spec, not here.

## 7. What each fix in this pass costs if it is wrong

| Fix | What changed | If it is wrong |
|---|---|---|
| F1 | Work week and 24 hours left the toolbar for a display menu | One more click for two toggles; keys `5` and `F` still work. Revert is one commit. |
| F3 | A scroll-driven fade marks more content below | Browsers without scroll-driven animations show no hint, only the scrollbar. |
| F4 | The budget bar lost the courses' colours | The split by course lives only in the list under the bar. |
| F5 | The year view shows twelve months from the month on screen, not January to December | A calendar year is two steps away; the title names the span. |
| F6 | On a phone the countdown line drops **План позже дедлайна на N дн.** | The card, one tap away, still shows it. |
| F7 | Page controls overhang the heading row by up to 6 px on wide screens | A control taller than 38 px would grow the row again. |
| F8 | In a non-Latin layout a shortcut reads the key's place | In a layout that is Latin but placed differently, nothing changes. |
