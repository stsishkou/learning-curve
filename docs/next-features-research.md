# Next features research: what the app's own use says, what fell between the features, and what other fields offer

Written 2026-12-25 at `e3e6bf5d`. The earlier notes each went deep on one subject, and most of what they ranked is now
built. This one goes across: the owner's stored plan and its last 100 history steps (§2), one walk through the whole
product on a copy of the plan (§3), and a sweep of fields that are not study planners (§4). §1 is the choice.

Corrected on 2026-12-26 by `docs/put-off-loop-research.md`: about half of the moves in §2.3 are put-offs from a reminder,
and the starts on time in §2.5 follow from them.

Every fact is marked: **computed** from `plan.json` and `history.json`, **code** read in the source, **walked** in a
browser, **snippet** (search result or abstract only), **recalled** (not checked this time). The order in §1 is a
judgement.

## 1. The choice

| # | What | Size | Why now |
|---|---|---|---|
| 1 | **Study hours that sessions follow.** Saving other study hours offers to bring the open sessions into them, shown in the change preview, one step. The same offer once for a plan that already stands outside them | M | 72 of 91 open weekday sessions from January stand outside the study hours, and no placer will move them (§2.1) |
| 2 | **One answer to "I'm behind".** Unmarked sessions leave Next on Today and get one card; Catch-up opens on the option that breaks least; each offer says what it does to the deadline before the press | M | Nine entry points, two of them faulty (§3) |
| 3 | **A check before courses start.** The weeks ahead asked for against the weeks really done, with the ways out: courses one after another, a later finish, fewer hours | M | January asks 12 h a week of three new courses; the last four weeks held 4 to 10 h (§2.2) |
| 4 | **Lay out the next days in one go.** Pick the sessions left and get a layout to adjust as a whole | M, unclear | 71 of the last 100 steps are moves by hand (§2.3); what the owner was after must be asked first |
| 5 | **New course says why it ends late,** and offers to put it first or re-balance the others | S–M | One walked case: 35 days late with no cause named (§3) |

Lowered by this round: every feature that feeds on notes (§2.4), and a readiness question, taper, group rooms and
stake contracts (§4).

## 2. What the stored plan says

### 2.1 The study hours and the plan do not meet

- The study hours were set on 22 Dec: 9:30–10:30, 13:00–14:00 and 23:00–1:00 on weekdays, 20 h a week (computed).
- Of 91 open weekday sessions from 1 January, 72 stand outside them, at 11:00 and 12:00 (computed).
- Saving study hours stores `plan.studyTime` and nothing else (code, `SettingsForm.tsx:139`).
- A re-balance leaves a session outside the hours where it is (RB-keep-slot), and so does the slide
  (PL-catch-up-windows). Both rules are right for one session placed there on purpose, and leave no way to move all.

### 2.2 January asks for more than any week has held

| Week of | Planned h now | Logged h |
|---|---|---|
| 30 Nov | 11 | 9.8 |
| 7 Dec | 7 | 5.7 |
| 14 Dec | 5 (11 on its Monday) | 3.9 |
| 21 Dec, to Friday | 13 | 5.4 |
| 11 Jan to 1 Feb, each | 12 | |

All computed. Until now one course ran at a time; on 4 January three start on one day. The forecast takes the share of
its plan a week gets done only from four worked weeks (SC-forecast-worked-hours), and three are counted so far
(walked). It is a share of what each week asked, so a run of small weeks done in full reads as a full share of 12 h
(code, `weeks.ts`). Four weeks is a short record, and holidays fall in it.

### 2.3 The plan is still arranged by hand

Of the last 100 history steps 71 set a time by hand, 50 of them on 24 Dec and 19 on 25 Dec (computed). The same five
sessions of one module were touched 6 to 14 times each, by hand or by a slide. The steps do not say why: the tools may
be unknown, or their answers not wanted.

### 2.4 Notes are not used

One note of 64 characters exists, from 10 Dec, against 26 done sessions (computed). The brief, returning questions,
the knowledge map's evidence and the week draft all read notes. The line after Finish already takes one press, so a
faster field is not shown to be the cure. Ask before building quick notes.

### 2.5 What works

All 26 past course sessions are marked done, 20 of them measured by the stopwatch. The typical start is within
minutes of the plan, and the median session took 0.88 of its planned time (computed).

## 3. What fell between the features

| Finding | Kind |
|---|---|
| Unmarked sessions of past days stand under Next on Today as if to come; no notice there (`FocusPage.tsx:305`) | bug, walked and code |
| Catch-up preselects its first scenario: 102 moves and 8 days past the deadline, where the next one took 2 moves and kept it (`CatchUpDialog.tsx:66`) | bug, walked and code |
| Nine ways to answer a missed stretch, each in its own words | overlap, walked |
| Progress says the week is on plan while the same course's forecast says a day late; the first is by rule (PRG-answer) | misleading, walked |
| The return card stands above the session on Today; on a phone Start falls below the fold | crowding, walked |
| "Повтор" names the history replay, a recurrence and a recall in Russian | wording, walked |
| A new course due 12 January ended 35 days late without a cause | gap, walked once |

Loads took 540 to 720 ms and dialogs about 100 ms on the Mac itself; nothing was slow. The missed sessions were made by
unmarking three on the copy. Not walked: sync, push, MCP, the Mac apps, en and es, drag by touch, a screen reader.

## 4. What other fields offer

No strong case for a new mechanism was found, and full papers were not read.

| Idea | Evidence | Verdict |
|---|---|---|
| Share of doing against watching, per course | Active classes +0.47 SD (Freeman 2014, recalled); classrooms, not lone adults | best of the new ideas; later |
| Recall timed by a forgetting model | Half-life regression, <https://aclanthology.org/P16-1174/> (snippet); needs many recalls per topic | later, once recalls exist |
| A readiness question each day | 56 athlete studies, <https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708> (snippet); load tracked, not outcomes | no: the light day is one press |
| Planning prompts mid-course | 250,000 learners: early gain fades, completion does not rise, <https://pmc.ncbi.nlm.nih.gov/articles/PMC7334459> (snippet) | no |
| Taper before an exam | Endurance sport only, <https://pubmed.ncbi.nlm.nih.gov/17762369/> (snippet) | no |
| Forced interleaving of courses | Mixed by material, negative for words, <https://pubmed.ncbi.nlm.nih.gov/31556629/> (snippet) | no; it also lends no support to three courses a day |
| Load ratio, group rooms, money at stake | Disputed, thin, or against the no-shame rule | no |

iOS 27.3 (16 Dec 2026) lets Siri create and change calendar events
(<https://9to5mac.com/2026/12/16/ios-27-3-upgrades-apples-calendar-app-heres-whats-new/>, read). Whether other apps can
join was not checked.
