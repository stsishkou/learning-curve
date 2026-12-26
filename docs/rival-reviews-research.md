# Rival reviews research: what users of timers, capture apps and study tools complain about and love, and what to build from it

Written 2026-12-21 at `d005ec76`. It follows `docs/focus-quick-notes-research.md`, which read how rivals' note capture
works from their own documentation. This note reads what their **users** say: about 25,000 App Store reviews, Hacker
News threads, vendor forums, feedback boards with vote counts and GitHub issues, gathered in three sweeps that stand
below as the evidence (§8 timers and time trackers, §9 quick capture, §10 study tools). Sections 1 to 7 compare the
three, set them against what learning-curve does today, and propose what to build. The proposals in §4 are ideas, not
findings: each names the evidence it leans on.

Short keys: **T** is the timers sweep (§8), **C** the capture sweep (§9), **S** the study sweep (§10); "T pain 8" is
row 8 of that sweep's pain table. Rules of this repository are cited by their spec ID (`NOTE-…`, `MAC-…`, `REW-…`,
`LOOP-…`).

## 1. Short answer

1. **Nobody complains that writing a note is hard. They complain that the note is never seen again.** It is the second
   pain in both the capture sweep and the study sweep (C pain 2, S pain 2), in users' words "a graveyard of stuff you
   don't even know you forgot". The most loved study product in the sample is loved for the opposite: "My highlights
   come back to me daily" (S loved 1). A faster field alone would copy the rivals' weakness.
2. **learning-curve owns the thing every rival lacks for the return trip: the next session's place in the calendar.** A
   capture app has an inbox nobody empties; a flashcard app has a queue that becomes a debt (S pain 1, the top one). A
   note here belongs to a session that has a next sitting, a module and a review. So a line can be routed **into time**
   and met again when that session opens, with no inbox and no queue.
3. **The capture itself must meet the bar the loved tools set**: "Bam, press the hotkey, type, hotkey, done" (C loved
   2), a blank field with no decision first (C loved 1), the work underneath untouched (C pain 7), and text that is
   never lost (C pain 3, dominant). Design A of the earlier note does this; the reviews add three corrections to it
   (§3).
4. **Notes divide people.** One reviewer of Session praises its notes; another left because the notes pane could not be
   hidden (T, minority views). And many learners say notes are an attention device they never reread, and that this is
   fine (S, minority views; C, minority views). So capture must be invisible until called, and nothing may nag about
   notes left unread.
5. **Beyond notes, people leave timers for six reasons**: the bell breaks flow, they forget to start or stop, a streak
   breaks unfairly, tracking breeds guilt, a redesign adds clicks to the daily action, and the price changes (T, why
   people quit). learning-curve already answers three of them by rule (§2). The other three give the ideas R8, R9 and
   the guard rails of §5.
6. **The proposal in one line: a jot that takes one chord, and a note that comes back.** Three steps in order (§6):
   make the line instant and lossless (R1 to R3); make questions return on the calendar and each session end with a
   question you can answer (R5, R6); then reach into the browser where the course plays (R10).

## 2. The rivals' weaknesses, and where learning-curve stands

"Today" is read from the specs in `docs/specs/` and from `docs/focus-quick-notes-research.md` §2, not from using the
app this round.

| # | Weakness users report | Evidence | learning-curve today | Move |
|---|---|---|---|---|
| 1 | Captured and never seen again | C pain 2, S pain 2, both dominant | From last time shows the previous part's Next line (NOTE-from-last-time); connected notes are folded in the card. A question written mid-session has no way back | R5, R6 |
| 2 | Too slow to the cursor; the app loads or comes forward first | C pain 1 (122 likes on one request), C pain 7 | ⌃⌥N opens a panel from any app, but it is off until switched on, it is a five-part form, and it brings the app forward | R1 |
| 3 | Text lost: sync, a closed panel, a failed save | C pain 3, S pain 4, both dominant | Strong once stored: versions for 30 days, Deleted notes, both texts kept on a conflict, a broken file copied aside. What happens to an unsent line on Esc or offline was not checked | R3 |
| 4 | A destination or structure must be chosen before typing | C pain 5 | The Mac panel has a section picker; the Focus line always writes under Done | R2 |
| 5 | "What was this about?" | C pain 8, C pain 9 | A Done line gets the wall-clock time; the panel offers the front tab as a link (MAC-note-front-tab). No stopwatch time, and the link is a separate press | R2 |
| 6 | No way back to the exact moment in a video | S pain 10; S request 3 (38 likes) | Nothing knows the lesson's position | R2, R10 |
| 7 | No room to write beside the video; the platform keeps the notes | S pain 5, S pain 8 | Notes are one's own Markdown and export as files (NOTE-export). The floating timer sits over the video but takes no note | R1, R10 |
| 8 | Review debt: a few missed days make an unpayable queue | S pain 1, dominant | Spaced review as sessions inside the weekly budget is the planned pillar "learning that stays" (`docs/competitive-direction.md`); no queue exists to fall behind on | R6 feeds it |
| 9 | The bell breaks flow; rigid intervals | T pain 8, T request 1; "I end up procrastinating on starting the timer" | Ahead: a stopwatch, not a countdown; past a block's end the time shown is the time passed (MAC-break-time), and the end is announced once (MAC-block-end) | R9 |
| 10 | Forgot to start or stop, then guesswork | T pain 14 (Clockify's own no. 1), S pain 9 | Partly: opening the planner starts the session of the moment (MAC-planner-opened), the tick dialog logs the planned length (LOOP-tick-planned), a long run asks before it is logged (MAC-long-run) | R8 |
| 11 | A streak lost unfairly ends the relationship | T pain 15, S pain 6; Silverman & Barasch 2023 | Ahead: a run of weeks with a spare week, no red, no nudge (REW-spare, REW-no-shame, REW-no-nudge) | keep |
| 12 | The running timer differs between devices | T pain 6, T request 5 | Ahead: one stopwatch held by the server for every screen | keep |
| 13 | A redesign adds taps to the daily action | T pain 2 (134 and 52 likes) | The owner's own tool, but nothing pins the number of presses | G2 |
| 14 | Clutter; the tool becomes the distraction | T pain 4, C pain 13 | Many faces, a still mode. Every new surface is a risk | G1 |
| 15 | Accidental triggers from corners and gestures | C pain 6 | None: no hot corner, keys only where asked for | G6 |
| 16 | Unwanted AI; AI that rewrites what one meant | T pain 13, C pain 12, C minority views | Agents may only add a line (NOTE-agents-append); no tool rewrites a note | R13, G4 |
| 17 | A price or model change on a tool that holds one's work | T pain 1, S pain 3, both dominant | Open and owned is a stated pillar | keep |

What the same reviews say must **not** be lost, set against the same specs:

| Loved | Evidence | Here |
|---|---|---|
| Seeing where the time went over weeks and years | T loved 1 | measured sittings on Progress (LOOP-hours-progress) |
| A quiet timer that does one thing | T loved 2 | the floating timer; guard rail G1 |
| Saying what the session is for, and looking back after | T loved 5 | the brief (LOOP-brief-focus) and the line after Finish (NOTE-after-finish) |
| A blank field at once, one key in and out | C loved 1, 2 | R1 |
| An inbox that lets the thought go | C loved 3, S loved 6 | missing for thoughts that are not about the session: R4 |
| My notes come back to me | S loved 1 | R5, R6 |
| My notes leave as my own files | S loved 2 | NOTE-export, NOTE-round-trip |
| Tap a note, be at that moment | S loved 3 | R2 in part, R10 in full |
| A plan that knows durations and so lowers anxiety | S loved 8 | the planner itself |
| An assistant that answers only from my sources | S loved 9 | `get_notes` exists; R13 |

## 3. Corrections to the earlier recommendation

`docs/focus-quick-notes-research.md` recommends design A: one line, one key, everywhere the timer is. The reviews keep
it and correct it in three places.

1. **Elapsed time on a line moves from "later" to "now".** Design B (the stopwatch's time on every line) was set aside
   as an addition. "Hotkey for a timestamped note, click to jump back" is the third most-requested study feature (S
   request 3) and lost context is a named reason notes go unused (C, why notes go unused). The server already knows
   the elapsed time when a line arrives, so the cost is a format decision, not a feature.
2. **Losing a typed line is the one unforgivable fault.** Design A says nothing about a line typed and not sent. The
   harshest reviews in two sweeps are about lost text (C pain 3, S pain 4). R3 makes it a rule.
3. **A fast jot is not the goal; the return is.** Design A ends when the line is stored. Finding 1 of §1 says that is
   where rivals fail. R5 and R6 are the second half of the same feature.

## 4. Ideas

Each idea names the weakness it answers and what it needs. S, M and L are rough sizes; "ruling" marks a decision that
is the owner's.

### The jot

**R1. One line, and nothing else moves.** (S; design A) The Mac panel becomes a single field in a panel that does not
bring the app forward, as the floating timer already is; ⌃⌥N is on from the first run; the floating timer gets a note
button, the route by pointer; the Focus page's field gets a key. Return keeps the line and the panel goes; the reading
app never lost the keyboard's place. Answers weaknesses 2 and 7. Ruling: MAC-note-hot-key says the key is off until
switched on.

**R2. The line carries its own context.** (S to M) Three things the person does not have to do:

- *Where it goes*: a first character picks the section, so nothing is chosen before typing: `?` Questions, `!` Key
  notes, `>` Next, a bare web address Resources, anything else Done. The server reads it, so every client gets it at
  once (NOTE-server-places). Typed routing is asked for by Things and Logseq users (C requests 7, 8); a picker before
  typing is C pain 5.
- *When it was*: the server writes the stopwatch's minute beside the clock time, on every section: `- 14:32 · 25′ …`.
- *What was open*: when leave to read the browser was already given, the front tab rides along with the line without
  the separate ⌘L press. The app still never asks on its own (MAC-note-ask).

Answers weaknesses 4, 5 and half of 6.

**R3. A line is never lost.** (S) Text typed and not sent is still in the field when the panel opens again; a line sent
while the server is away is kept and sent on return, as a press is (MAC-kept-press); ⌘Z within a few seconds takes the
last line back (C request 10). Answers weakness 3.

**R4. The parking place.** (M) A thought that is *not* about the session ("pay the invoice", "look up that other
library") is what derails a sitting, and capture tools are praised exactly for stopping that detour: "Normally I'd get
sidetracked by them" (C loved 4); an inbox for stray thoughts is why reviewers with ADHD keep Structured (S loved 6).
The same field with the prefix `~` parks the line outside the note. Parked lines appear when a break starts and in the
day's close strip, each with Done and Drop, and are gone after that day. It is not a task manager: it holds a thought
for at most a day. Ruling: where parked lines live (they are not a note and not a `PlanChange`).

### The return

**R5. Questions come back on the calendar.** (M) A line under Questions is a Markdown task item, `- [ ] …`, so its
state lives in the plain text and survives export. Where a session opens, From last time lists the open questions of
its connected sessions above the Next line. One line answers it: the item is ticked and the answer written beneath.
Unanswered questions travel to the next sitting. Nothing counts them as owed and nothing turns red, as REW-no-shame
says of weeks. This is the return trip no capture app can make, because none knows when the subject comes up again.
Answers weakness 1. The study sweep found no first-hand complaint about parked questions (S, thin evidence), so this
leans on the general "never seen again" finding and on the owner's own Questions section. Ruling: an optional cap of
open questions per course; Tot's users praise a hard limit that forces emptying (C loved 7).

**R6. The question you can now answer.** (M) After Finish, Focus already asks for one line (NOTE-after-finish). Offer
a second kind: "a question you can answer now". The next sitting of that module opens with it, before the brief: recall
first, then read. At a module's end the questions are its self-test, and the review sessions the direction plans
(Stage 3, "learning that stays") are filled with them. This turns one's own notes into review material without
retyping (S request 15), avoids the queue that becomes a debt (S pain 1), because a review is a session inside the
weekly budget, and matches what learners themselves describe as the ritual that works: "write down your key takeaways
of the trickiest part", "take the exam you created … the next day before you start" (S, minority views). Short tests
between lecture segments reduced mind wandering and improved final scores (Szpunar, Khan & Schacter 2013, in S).
Ruling: asked every time, or only for sessions with a goal.

**R7. The session's tape.** (M) One strip per sitting: start, each pause, each line at its minute, finish. It shows in
the session's card and in the week's result. People keep timers for "seeing where the time went" (T loved 1) and for
"saying what the session is for, and looking back after" (T loved 5); a Toggl user describes the notes they want as
findings along the way, a closing summary and a record of interruptions (T, minority views). With R2's minute on every
line the tape needs no new data except the pauses, which the stopwatch already knows. An optional one-word reason on a
pause ("call", "tired") makes the interruptions readable over a month.

### The timer around the note

**R8. The first line starts the clock.** (S to M) Forgetting to start is the complaint Clockify's own staff rank first
(T pain 14). Writing a note is proof of studying. When a line arrives for a session that is due and not timed, the
answer offers one press: "Count from 14:05?", the session's planned start or the moment of the line, whichever is
later. And when the Mac wakes or the person returns after a long gap with the stopwatch running, ask whether that time
counts: Toggl's version of this is loved by name (S loved 10). MAC-long-run asks only at Finish.

**R9. A softer end, and a face with no time.** (S) Two small options from people who gave up on timers: a quiet
reminder every ten minutes after a block's end until the break is taken, never a dialog ("It creates a lot less
frustration as I can finish the task"); and a face that shows no time until the pointer is over it ("Set a stopwatch
going but out of sight"), both in T, minority views. Check first what the existing faces and still mode already cover.

### The reach

**R10. Notes beside any course's video.** (L; needs its own research) The players' own notebooks are cramped, missing on
mobile, and stay with the platform (S pains 5 and 8). A browser extension with a side panel shows the stopwatch and the
one line next to the lesson on any provider, and stamps each line with the page and the video's position, so a line
links back to its moment where the player takes a time in its address. It also answers the time-blind user who cannot
find a timer among "hundreds" of tabs (S, minority views): the timer is beside the lesson. This is a new client of the
one server and must be designed as one (`docs/architecture.md`, Clients of one server). A cheaper first step is a
picture-in-picture window opened from the Focus page with the timer and the line; its browser support was not verified
in the earlier note.

### Further out

**R11. Hold the key and say it.** (M to L) Hold the note chord, speak, release; the words appear for a moment, Return
keeps them. Learners love "listening fully because capture is handled" (S loved 4). The words are kept as spoken:
rewriting is what voice-tool users object to (C pain 12). Needs microphone and speech-recognition leave, and a check
that on-device recognition is good enough in Russian.

**R12. Snap the slide.** (L) A chord takes a region of the screen into the note. Split view and screenshots are wanted
beside video courses (S, thin evidence), but notes are text with a 65,536-character limit (NOTE-limit), so this needs a
store for pictures first.

**R13. Ask my notes, and be asked.** (M) The assistant answers only from the course's notes and its page, and names the
line it used; at the start of a review session it asks the person their own questions from R6. The one AI behaviour
learners praise without reserve is answering from their own sources (S loved 9), while automatic notes gave the lowest
test scores in the one study found (Chen et al. 2025, in S) and capture enthusiasts say "don't have an AI review your
thoughts" (C, minority views). `get_notes` already gives an agent the text.

**R14. A witness.** (M; off unless asked for) A link that shows a friend the live stopwatch, read-only, as MAC-reader
already allows a reader. Another person present is what Focusmate's users pay for, and outside stakes are what
reviewers with ADHD say works (T loved 8; S, minority views). The same feature is called "life changing" and "my
nightmare" in one thread (T, minority views), so it is never on by default.

## 5. Guard rails from the praise

| | Rule | From |
|---|---|---|
| G1 | Capture is invisible until called, and no notes pane is ever permanent on a timer surface | the Session reviewer who left over a pane that could not be hidden; T pain 4 |
| G2 | The daily actions have a press budget written in a spec: a note is one chord, the text and Return; start and finish are one press. A change that adds a press fails a test | T pain 2, the most-liked complaints found |
| G3 | Nothing counts unread notes or unanswered questions as owed, and nothing marks them red | "unread notes are fine"; review debt, S pain 1; REW-no-shame |
| G4 | No assistant rewrites, sorts or summarises a note on its own; an agent adds a line, as now | C pain 12; C, minority views; NOTE-agents-append |
| G5 | Every state a note gains (a question's tick, a stamp) is plain Markdown that exports and imports unchanged | S loved 2; NOTE-round-trip |
| G6 | No trigger by corner, edge or gesture; every key can be switched off | C pain 6; C request 9 |

## 6. Order

| Step | What | Why first |
|---|---|---|
| 1 | R1, R2, R3 as one change of shape | It is the request as asked, it reshapes code that exists, and R2's stamp is what R7 and R10 build on |
| 2 | R5, then R6 | The gap every rival leaves open, and the feed for the planned review sessions |
| 3 | R4 and R8 | Small, and each removes a reason sittings fail that is not about notes |
| 4 | R7, R9 | Reading back; polish |
| 5 | R10 as research first; R11 to R14 only if the owner wants them | New clients, permissions and stores |

## 7. Questions for the owner, and limits

Questions:

1. May ⌃⌥N be on from the first run (R1)?
2. Should every line carry the stopwatch's minute, or only some sections (R2)?
3. Which prefix characters are comfortable on the keyboards and layouts in use, Russian included (R2)?
4. Is a question a Markdown task item, and is there a cap on open ones (R5)?
5. Is the closing question asked after every sitting (R6)?
6. Where do parked thoughts go at the end of the day: dropped, or offered to a task app (R4)?
7. Which browser would an extension be for (R10)?
8. Are voice and the witness link wanted at all (R11, R14)?

Limits:

- **No Reddit.** Every route to Reddit was refused in all three sweeps, so r/GetStudying, r/ADHD, r/Anki and the rest
  are missing. Student and ADHD voices come from App Store reviews and Hacker News only.
- **Low-star bias.** Store samples are the most recent and most helpful reviews of apps rated 4.5 and above; they show
  what goes wrong, not how often.
- **US App Store only**; Google Play text could not be read.
- **Vote counts read through a page summary** are marked so in the sweeps (the RemNote board in particular).
- **Thin products**: Rize, Timing, Pomofocus, Centered, Raycast Notes, Athenify, Shovel and several others rest on a
  handful of comments each; the sweeps list them.
- **Not found though looked for**: questions parked and never answered, anxiety about tracked hours, "I learned
  nothing" from AI note-takers. R5 therefore rests on a neighbouring finding, as it says.
- **§2's "today" column was read from specs**, and §4 is proposal, not evidence.

## 8. Evidence: User feedback on focus timers and time trackers

Research date 2026-12-21. Evidence only; no design proposals.

### How this was gathered, and its limits

- **Read first-hand:** Apple's public customer-review feed for the US store (most helpful and most recent, up to about 300 reviews per app), vendor forums (Toggl, Clockify), public boards (Sunsama roadmap, Rize feedback), GitHub issues sorted by 👍 (Super Productivity), Hacker News threads and comments, Trustpilot, Setapp, Product Hunt, AppSumo.
- **Not reachable:** Reddit (every route), Capterra, GetApp, Software Advice, Google Play review text. Details in the last section. There is **no Reddit evidence** in this file.
- **Sample bias:** the review feed over-represents recent and "most helpful" reviews. Every app here sits at 4.5–4.8★ overall except Amie (3.4★); the low-star share in the sample says what goes wrong, not how often.
- **Quotes** are verbatim, typos kept, cut only at the ends. "Paraphrase" marks text I read but did not copy exactly. No usernames.
- **Weight:** once / several (3–6 reviews in the sample) / dominant (the main theme of the low-star reviews). Board items carry their vote count.
- **Type:** *annoys* = exists but irritates; *missing* = asked for.
- Coverage depth: deep for Session, Flow, Forest, Be Focused, Focus To-Do, Toggl, Clockify, Structured, Tiimo, Opal, Sunsama, Super Productivity; medium for one sec, Focusmate, Amie; thin for Rize, Timing, Pomofocus; nothing first-hand for Centered; Endel and brain.fm skipped.

#### Source keys

| Key | Source |
|---|---|
| AS-Session | https://apps.apple.com/us/app/id1521432881?see-all=reviews (4.8★, 368 ratings; 248 reviews read, 16 at ≤3★) |
| AS-Flow | https://apps.apple.com/us/app/id1423210932?see-all=reviews (4.8★, 1,782; 262 read, 37 low) |
| AS-Forest | https://apps.apple.com/us/app/id866450515?see-all=reviews (4.8★, 49,661; 290 read, 134 low) |
| AS-BeFocused | https://apps.apple.com/us/app/id973130201?see-all=reviews , Pro https://apps.apple.com/us/app/id953426154?see-all=reviews , Mac https://apps.apple.com/us/app/id973134470?see-all=reviews (4.6–4.7★; 818 read, 104 low) |
| AS-FocusToDo | https://apps.apple.com/us/app/id966057213?see-all=reviews (4.8★, 14,803; 264 read, 58 low) |
| AS-Toggl | legacy https://apps.apple.com/us/app/id1291898086?see-all=reviews (4.8★, 9,639) and new app https://apps.apple.com/us/app/id6746402581?see-all=reviews (4.6★, 138); 323 read, 50 low |
| TG-forum | https://community.toggl.com/top?period=all (topic ids given as `t/<id>`) |
| AS-Clockify | https://apps.apple.com/us/app/id1304431926?see-all=reviews (4.6★, 4,781; 212 read, 115 low) |
| CK-forum | https://forum.clockify.me/top?period=all (topic ids given as `t/<id>`) |
| AS-Structured | https://apps.apple.com/us/app/id1499198946?see-all=reviews (4.8★, 170,269; 298 read, 65 low) |
| AS-Tiimo | https://apps.apple.com/us/app/id1480220328?see-all=reviews (4.6★, 22,950; 291 read, 131 low) |
| AS-Opal | https://apps.apple.com/us/app/id1497465230?see-all=reviews (4.7★, 93,379; 298 read, 131 low) |
| AS-onesec | https://apps.apple.com/us/app/id1532875441?see-all=reviews (4.8★, 24,051; 282 read, 88 low) |
| AS-Sunsama | https://apps.apple.com/us/app/id1475755747?see-all=reviews (4.5★, 538; 97 read, 46 low) |
| SS-roadmap | https://roadmap.sunsama.com/improvements?sort=top |
| AS-Amie | https://apps.apple.com/us/app/id1548277133?see-all=reviews (3.4★, 128; 55 read, 34 low) |
| SP-GH | https://github.com/super-productivity/super-productivity/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc (issue numbers given as `#n`) |
| TP-Focusmate | https://www.trustpilot.com/review/focusmate.com (4.9, 371 reviews, 97% five-star) |
| HN-n | https://news.ycombinator.com/item?id=n |

The review feed behind the AS keys is `https://itunes.apple.com/us/rss/customerreviews/page=1/id=<id>/sortby=mostHelpful/json`.

### Per product

#### Session (stayinsession.com)

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Subscription price for a timer; paid nature not clear before setup | annoys | "For five dollars a month this app is not worth it." · "expensive, not worth it :: keeps taking away features too, looking for a new app" · "$4/month seems a bit steep, especially when compared to other similar apps." | 2024-10, 2025-10, 2020-08 | several | AS-Session, HN-24085041 |
| 2 | Notes and calendar pane cannot be hidden while the clock runs | annoys | "what drove me crazy was that I couldn’t disable the notes/calendar feature. I do not use those and when starting the clock it takes half of the screen and its just distracting. Probably its my ADHD" (the reviewer studied for boards with it, then left) | 2025-07 | once | AS-Session |
| 3 | Too many notifications around one session | annoys | "Too many notifications. Too many distractions and unnecessary clicks." The same review: "When you turn the timer it's fine, I like the note section.." | 2023-08 | once | AS-Session |
| 4 | Updates break things: crash on start, history editor | annoys | "Since the recent update it has been crashing upon opening" · editing a past session "jumps wildly from 10 minutes to 9 hours" | 2026-11, 2025-04 | several | AS-Session |
| 5 | Many features, but the basic one needs Settings | annoys | "I cannot make quick adjustments for session time on the main page. I need to navigate to settings to do that." | 2024-12 | once | AS-Session |
| 6 | Blocker moved into profiles with rules | annoys | "Or better yet leave the website blocker \"on\" whenever the user begins a focus session." | 2023-09 | once | AS-Session |
| 7 | Vocabulary unclear (focus, category, intention, mood faces) | annoys | "I don’t understand the point of the smile faces. What exactly is the difference between focus/categories and intention." | 2024-11 | once | AS-Session |
| 8 | Outbound connections and App Privacy label | annoys | Review titled "Great App, but the App Privacy is Deal Breaker"; the reviewer firewalls the app and gives up sync | 2023-04 | once | AS-Session |
| 9 | Missing: several tags per session, PDF export, student price, link to a notes app | missing | "I want to be able to tag my sessions with both #reading and #Data-Analysis" (2021, may be fixed since) · "I wish it integrates with Agenda the note taking app. And, I wish there were educational, or academic memberships for lesser price." | 2021-05, 2025-01 | once each | AS-Session |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Helps people with ADHD begin and finish long work | "It has tremendously helped me as someone with ADHD. Thanks to this app, I've published over 20 research papers, earned my PhD, and now work in academia." | 2025-03 | several |
| Eases the anxiety of starting | Review titled "Session is a balm for my ADHD soul": "I get anxiety over starting tasks that feel overwhelming and then guilty for not getting that task done" | 2023-12 | several |
| Trends and analytics for one person | "It is best for time tracking, seeing your focus time trends" | 2023-03 | several |
| Design and small details | "it’s got details and features I didn’t realize I needed but now I wouldn’t want to live without" | 2021-11 | several |
| Intention before and reflection after a session | Paraphrase from a search snippet of store reviews, not read first-hand | n/a | snippet |

#### Flow (Yugen)

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | The end of a session or break goes unnoticed: no sound, or too subtle | annoys | "it makes zero sound at the end of either the flow or the break countdowns. What is the point of a timer that you don’t know has run out?" · "the notification is so subtle that I end up not noticing my work timer has ended, and it’s just sitting there waiting for me to start the break" | 2026-02, 2024-11, also 2023-11, 2024-07, 2025-10 | dominant | AS-Flow |
| 2 | Free features moved behind a subscription | annoys | "IDK why the developers think that it is fair to remove the menu bar option that shows how much time is remaining" · "Great app with an unnecessary subscription. I’d be happy to pay once but there is no reason a timer app needs to be subscription based." · "40 dollars for a timer app is straight up criminal." | 2025-09 to 2026-02 | several | AS-Flow |
| 3 | A running timer does not follow the person across Mac, phone, watch | annoys | "this led me to believe that the app would sync an active timer you set on one device, across all your devices" · review titled "Serious Sync Issues Between Mac and iOS" | 2024-12, 2026-08, 2026-10 | several | AS-Flow |
| 4 | Recorded totals are wrong or sessions are not recorded | annoys | "It outrageous having 8-9 hour study days just for this app to tell me I have 3 hours" · "doesnt track my sessions" | 2026-08, 2026-02 | several | AS-Flow |
| 5 | One mis-click skips a session, no warning, no undo | annoys | "you get no warning and your progress from the previous session is deleted and the timer resets with no way to UNDO" | 2025-10 | once | AS-Flow |
| 6 | Fixed intervals do not fit how long the work turns out to be | annoys | "What if I start out thinking I want to work for 20 minutes, only to find out that I can, in fact, work 60? I don't want to be reminded to take a break at 20 because then I'll lose motivation." (84 helpful votes, the most in the sample) | 2021-09 | once, most upvoted | AS-Flow |
| 7 | Menu-bar timer vanishes; Live Activities disappear | annoys | "The Countdown Timer disappears from the menu bar, and the settings don’t provide a clear way to restore it." | 2025-02, 2025-12 | several | AS-Flow |
| 8 | Blocking is bypassed by force-closing; apps unlock the moment a break is due | annoys | "Commitment Mode can be bypassed by force-closing the app, which immediately unlocks blocked apps." | 2026-03 | once | AS-Flow |
| 9 | Animated seconds in the Dock distract | annoys | "This is distracting as it animates all the time and is not conducive to flow." | 2022-11 (older) | once | AS-Flow |
| 10 | Missing: interactive widget, stopwatch mode, colour themes, alert styles | missing | "an interactive widget would be amazing. The ability to pause/skip/add a session" · review titled "doesn’t offer stopwatch timer" · "the color scheme of the app sticks out like a sore thumb with my settings and quite distracts me as I try to concentrate" (ADHD user) | 2025-09, 2025-10, 2024-09 | once each | AS-Flow |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Does one thing, no gimmicks | "it doesnʻt try to turn Pomodoros into something they are not (like candy rewards" (76 helpful votes) · "the only Pomodoro timer on the App Store that doesn't do too much or too little" | 2021-11, 2019-04 | dominant |
| Break reminders stop students from grinding for hours | Review titled "Gentle Reminder to Take Breaks": "I realized how fatigued I was becoming after I would study for hours at a time." | 2020-09 | several |
| Works on all devices (when it does) | "I have been looking for a pomodoro focus timer that can work across all my devices" | 2024-12 | several |
| Paid out of gratitude for the free version | "I loved the free version of this app so much that I decided to pay for it, just as a token of gratitude" | 2022-04 | once |

#### Forest

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | 2026 redesign: more screens and taps to start, time ring and favourites removed | annoys | "Bring the time ring back!" · "it literally takes way more taps to do basic than before" · "The irony of an app designed to help people spend LESS time on their phones now requiring them to spend MORE time navigating the app" | 2026-07 to 2026-12 | dominant | AS-Forest |
| 2 | Subscription pushed at people who bought the app once | annoys | "Stop pushing the subscription onto everyone. I already paid you, I’m not giving you more." · "I bought this app before everything became subscription based" | 2025-01 to 2026-11 | dominant | AS-Forest |
| 3 | AI features and AI-looking art | annoys | "They implemented AI and gamified the app and it’s un-usable now." | 2025-01, 2026-10, 2026-11 | several | AS-Forest |
| 4 | The reward becomes the goal; coins and challenges crowd out the work | annoys | "when the “reward” (planting a tree, unlocking trees, etc) becomes the goal in itself, then the app becomes a distraction in itself." · "The false focus on rewards and coins has sold out the magic." | 2025-05, 2026-09 | several | AS-Forest |
| 5 | Finished sessions lost or trees killed wrongly | annoys | "I’m completing my focus sessions, and you’re still randomly killing my trees. 10 in a week!" · "The tree I planted is gone" | 2026-09, 2024-10 | several | AS-Forest |
| 6 | Three-hour cap | annoys | "There is a 3 hour time limit, which is TOO SHORT. I can focus and work on something for 4-6 hours easily" | 2024-07, 2023-07 | several | AS-Forest |
| 7 | Have to return to the phone to start each new timer | annoys | "it requires you to keep going back to your phone to set new timers, which feels against the purpose of the app" | 2024-07 | once | AS-Forest |
| 8 | Work that needs the phone; allow-list is painful to edit | annoys | "The problem here is that I need to concentrate on work, to work I need to use my phone." · review titled "Editing the allowed app list is PAIN" | 2019-10, 2023-09 | several | AS-Forest |
| 9 | No break or pause inside a tree; no Pomodoro cycle | missing | "when I’m doing homework and I need a break, I can’t stop the timer" · review titled "Wish it was compatible with pomodoro!" | 2019-07, 2022-12 | several (older; a 2024 review lists a stopwatch mode as added since) | AS-Forest |
| 10 | Slower over the years | annoys | "It takes so long to react to touch input" | 2024-02 | once | AS-Forest |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| A visible stake makes an abstract commitment concrete | "I truly hate exiting the app during a work session (thus killing my little sapling)" · review titled "Tangible for ADHD": "setting restrictions on time and trying to force an intangible structure on myself doesn’t work" | 2017-12, 2022-11 | dominant |
| Makes phone pick-ups conscious | "it’s made me hyper-aware of how often I actually pick up my phone" | 2018-08 | several |
| Rewards earned by focusing, not paying; real trees | "I love that you can buy the customizations for free if you just focus enough and grow enough trees." | 2026-10 | several |
| Week, month and year views | "I like the way it can show my productivity through a week, month, and year." | 2024-10 | several |
| Simplicity (named as what was lost) | "It initially pulled me in due to its simplicity and the visual aspect of growing a forest as you focus." | 2026-11 | dominant among long-time users |

#### Be Focused (free, Pro, Mac)

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | End-of-interval alert silent or absent (phone on silent, in background, Mac asleep, Watch) | annoys | "I don’t get notified of when a pomodoro ends." · "WHEN THERE IS NO NOTIFICATION, and I keep working or take too long of a break" | 2017 to 2022; a 2026-11 review reports the same, fixed through Focus-mode settings | dominant | AS-BeFocused |
| 2 | Changing a duration is buried; no duration per task | annoys / missing | "A crazy amount of menu-diving for something that should be a 2 click feature!" · "I really really wish I had the option to edit each task to add specific time" | 2019-09, 2024-07, 2024-12 | dominant | AS-BeFocused |
| 3 | Sync: silently logged out, sessions lost, slow | annoys | "It had logged me out (why?)." · "I have been having endless issues syncing across devices and am finally fed up" | 2025-05, 2026-06, 2025-01 | several | AS-BeFocused |
| 4 | Counts cannot be trusted | annoys | "It repeatedly resets the accomplishments to zero at random points through the day." | 2019-05, 2022-11 | several | AS-BeFocused |
| 5 | Cannot take the break late or pause a break | annoys | "sometimes you're in the flow while working, it the timer goes off and you keep on working. Then, a few minutes later you'd like to take a break, but the app won't" · review titled "Edit Jan 2025: Can’t pause breaks." | 2019-10, 2025-01 | several | AS-BeFocused |
| 6 | Ads and upgrade prompts interrupt, one stops the timer | annoys | "their pop-up ad to upgrade to Pro stops the timer, even when you have minimized the app into the background" · "I consider that to be taking advantage of the impulsivity of adhders." | 2023-06, 2022-12 | several | AS-BeFocused |
| 7 | Whole minutes only | annoys | "it appears that the timer can only be set in whole minutes" | 2024-08, 2025-07 | several | AS-BeFocused |
| 8 | Missing: large timer-only view, better widget, "you have worked…" notices | missing | "I’d also super love a large timer only mode" (cut at the end) | 2025-01, 2019-06, 2018-11 | once each | AS-BeFocused |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Plain, few "shiny things" | "less distractions, less “shiny things”, less novelty" | 2024-09 | several |
| The break timer follows from laptop to phone | "I can walk away from my laptop on breaks without fear of going over the break time if I take my phone." | 2025-01 | several |
| Seeing time run down; tick sounds | "being able to visually see the time winding down has been really nice. My favorite feature is probably the minute increment alerts that sound like ticks" | 2025-05 | several |
| Time per subject in graphs | "how it slices and dices the time you spend on different tasks and presents it to you in graphs" | 2018-03 | several |
| Big tasks in small pieces | "encouraging myself to take care of large tasks in small pieces, instead of waiting for a big chunk of time that never materializes" | 2019-09 | several |

#### Focus To-Do

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Sync conflicts and data loss between devices | annoys | "i have a lifetime subscription and i still can't get my phone and my laptop to sink" · "multiple days (ALL PREVIOUS ENTRIES) of data just disappeared!!!!" | 2024-09, 2022-04, 2020 ×2 | dominant | AS-FocusToDo |
| 2 | Streaks reset through no fault of the user (clock change, travel, bug) | annoys | "Anytime the clocks change or I travel to a different time zone I loose my sunlight streak." · "my streak in Forest had been reset to zero after many months" | 2025-03, 2025-11, 2021-03 ×2 | several | AS-FocusToDo |
| 3 | Alarm does not ring out of the app, or is too quiet | annoys | "the timer no longer always goes off when I am outside of the app" | 2025-08, 2021-10, 2020-05 | several | AS-FocusToDo |
| 4 | Pause distorts recorded minutes | annoys | Paraphrase: after pausing for the restroom and resuming, the task shows more minutes than were worked | 2024-04 | once | AS-FocusToDo |
| 5 | Too much in one app; clunky menus | annoys | "On the phone, it tries to do too much, or is at least not intuitive at what it does." · "the menus are clunky and over-complicated" | 2024-10, 2023-03, 2021-01 | several | AS-FocusToDo |
| 6 | Paywall appears after setup; premium adds little | annoys | Review titled "Good at first but then locks behind a subscription paywall" | 2024-10, 2020-04 | several | AS-FocusToDo |
| 7 | Support does not answer | annoys | "For years I’ve emailed suggested improvements." | 2025-07, 2021-03 | several | AS-FocusToDo |
| 8 | Widgets wrong; menu-bar timer disappears | annoys | "The widgets on iPhone are horrendous, especially considering it’s a paid app." | 2026-06, 2024-02 | several | AS-FocusToDo |
| 9 | Missing: allowed apps in strict mode, breaks in the day chart, one timer rolling through subtasks, quick entry from Reminders or Siri | missing | "what I really need is a feature for “Allowed applications.”" · "I can track my daily hours of work but don’t have track of my break time." | 2022-12, 2025-04, 2024-05, 2021-02 | once each | AS-FocusToDo |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Seeing where time goes per project | "so helpful and motivational to see where I’m spending my time" | 2020-03 | dominant |
| The alarm reaches headphones | "the only app of three I downloaded that actually played the alarm through my headphones when I was playing music" | 2021-07 | once |
| A bounded 25 minutes gets people through reluctance | "I can usually push through the 25 minutes even when I don't feel like it." | 2023-01 | several |
| Same data on desktop and phone | "I love how it can be used across my desktop computer and my iphone." | 2026-06 | several |

#### Toggl Track (and the new "Toggl" app)

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Replacement app lacks features of the old one and is buggy | annoys | "Toggl 2.0 is missing countless features that the older version had, but the biggest issues for me are the missing iPad app, the missing watchOS app, and the missing Widgets" · "the pomodoro timer is now gone" · "when I hit stop, the new entry doesn’t pop up for me to edit" | 2026-06 to 2026-12 | dominant | AS-Toggl |
| 2 | "Start from when the last timer ended" removed on Android | annoys | "this is virtually unusable without it, for anyone who wants to track time continuously." | 2025-12 | 134 likes | TG-forum t/3634 |
| 3 | Free plan: report views capped | annoys | "I’m no longer able to properly review and evaluate my past tracked time" | 2026-04 | 85 likes, 82 posts | TG-forum t/4479 |
| 4 | Devices disagree about the running timer | annoys | "they just counted the time independently!" · paraphrase: stopping on the Mac does not stop the phone | 2023-04, 2021-11, 2019 | several | AS-Toggl |
| 5 | Logged out again and again; widgets unreliable | annoys | "Instead of quickly starting a task, I have to login first" | 2024-10 | once | AS-Toggl |
| 6 | Pomodoro mode: no end sound, no pause, no shortcuts | annoys | "I can’t find a way to get a notification sound when a session or break ends." · staff: "pausing it is currently not an option" · "the Pomo timer seems half-baked" | 2024-11, 2026-04 | 14 likes | TG-forum t/303, t/4469 |
| 7 | Compact timer window redesigned for the worse (Windows) | annoys | "The mini timer in the Windows desktop app used to be so good" | 2025-01 | 52 likes | TG-forum t/812 |
| 8 | Forgetting to start or stop, then guessing | annoys | "It's very easy to forget to stop or start it and then I have to go back and manually edit all the time which is guess work anyway." (the commenter returned to a spreadsheet) | 2013 (old, theme persists) | once | HN-5108946 |
| 9 | Missing: a notes field on an entry, separate from its title | missing | "For me the task description is the headline. In the notes I add information I find along the way and a final summary of what was accomplished. Also if I had any significant interruptions I add it to my notes." | 2025-02 to 2025-07 | 23 likes | TG-forum t/1113 |
| 10 | Missing: MCP server, Linux app, more than four goals, standalone Watch app | missing | Forum titles: "Feature Request: Official Toggl Track MCP Server", "Please relaunch Linux app", "Limited to 4 Goals" | 2025–2026 | 44, 43, 39 likes | TG-forum |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Two taps a day, years of data | "Just a couple taps on my screen each workday have given me years of data and actionable insight" | 2024-08 | dominant |
| Generous free tier for one person | "their free tier is amazing for a solo-person" | 2020-12 | several (HN-25579215) |
| Reminds you when you forgot to press start | "The desktop app even reminds you to track your time if you are actively using the computer for a while but forget to hit the start button." | 2017-05 | once (HN-14322194) |
| Students learn where study time goes | "Before this app, I never know how much time I spend on studying" | 2019-11 | several |
| Automation through Shortcuts and the API | "I have been using Toggl for the last few years with the same set of iPhone shortcuts and it never fails." (said while reporting that the new app broke them) | 2026-12 | several |

#### Clockify

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Forgetting to start and to stop | annoys | Vendor: "“I forgot to start the timer” is the number one complaint we hear. “I forgot to stop the timer” is number two." · user: "yes, I ALWAYS forget to start the timer" | 2020-01 | 7,618 views; vendor's own ranking | CK-forum t/33 |
| 2 | Redesign made starting and continuing slower | annoys | "Starting a new entry used to take maybe 3-5 seconds. Now it can take a minute" · "I now have to navigate over 3 tiny little dots, right click, then select continue." | 2024-03, 2024-08 ×3, 2025-07 | dominant; 13 votes | AS-Clockify, CK-forum t/9511 |
| 3 | Free features moved behind a paywall | annoys | "Moving current features behind a paywall is seriously evil." | 2026-06, 2026-09 | several | AS-Clockify |
| 4 | Needs a connection; repeated logins; lockout loses history | annoys | "I had to login three times" · review titled "Great app with unnecessary “online” syncing" | 2025-09, 2024-09, 2024-12 | several | AS-Clockify |
| 5 | Phone app far behind the web | annoys | "Can’t manage your clients, projects, tasks, or tags. So basically all you can do is start and stop timers." | 2020-02, 2022-01, 2026-08 | several | AS-Clockify |
| 6 | No pause; switching and returning makes many entries | missing | "the ability to pause the clock for a break or seamlessly switch to another job and back again without creating multi" (cut) | 2025-07, 2021-04 | once; 4 votes | AS-Clockify, CK-forum t/854 |
| 7 | Reminders to start do not fire | annoys | "I don’t think I ever got a “remember to start timer” timer on any of the two" | 2020-03 | once | CK-forum t/33 |
| 8 | Missing: a reminder to start what the plan says is next | missing | "clockify would remind me to start the work1 when it is 07:55" | 2020-05 | once | CK-forum t/33 |
| 9 | Missing: undo a deleted entry, Watch app, Android widget, tracking limits | missing | Forum titles: "How to undo deleted time entry?" (12,026 views), "WatchOS app for Clockify" (5,000 views), "Feature request: tracking limits" (14 votes) | 2020–2026 | as shown | CK-forum |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Free is enough for a student | "As I am a student, the features available are enough for me. I wish you don’t take any unusual unnecessary decision in future so that I will stick to this app longer." | 2025-12 | several |
| Logs reachable and editable on the web | "I was even able to access my logs online and make/edit entries the same way." | 2023-03 | several |
| Replaces paper and memory | "track my hours without relying on paper and pencil or memory" | 2026-08 | several |

#### Super Productivity (open source; GitHub 👍 counts)

| # | Complaint or request | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Update replaced the simple "Pomodoro starts with the task" with a Focus mode | annoys | "I like when things are straightforward and stupid simple." · "Now it is complex. I have to use the focus mode in order to use the Pomodoro timer." | 2025-12 | 9 👍, 49 comments | SP-GH #5737 |
| 2 | Only total durations are stored, not when the work happened | missing | "It is impossible to distinguish *one continuous session* vs *multiple separate sessions* on the same task" | 2026-02 | 25 👍 (closed) | SP-GH #6378 |
| 3 | Tracked time to calendar, both directions | missing | Title: "Support Bidirectional Calendar Sync (like macOS Session)"; "Export time tracking to calendar events" | 2025-08, 2025-01 | 23 👍, 7 👍 (open) | SP-GH #5001, #3957 |
| 4 | A way to hide all time tracking | missing | "I have no need for any of the time tracking features, I just use it as an advanced kind of task list." | 2025-11 | 5 👍 | SP-GH #5454 |
| 5 | Idle detection unreliable on Linux; idle prompts ignore lunch and schedule | annoys | Titles: "Idle tracking not working under snap & Wayland"; "Respect configured Schedule hours and lunch breaks for idle-time prompts" | 2021-08, 2026-11 | 4 👍 and 30 comments; 2 👍 (open) | SP-GH #1443, #11514 |
| 6 | Breaks: confirm before the next one, breaks for Flowtime, count break time only when working | missing | Titles: "Manually confirm starting next pomodoro break"; "Option for systematic breaks when using Flowtime"; "Only Count Break Time When Working" | 2020-04, 2025-08, 2023-10 | 6, 6, 3 👍 | SP-GH #333, #4956, #2811 |
| 7 | End the day automatically after sleep or a long break | missing | Title: "Auto Finish day on computer sleep or on long break after a certain time." | 2025-06 | 7 👍 (open) | SP-GH #4638 |
| 8 | Notes: show in the list, show when finishing the day | missing | Titles: "Display Task Notes Directly in the Task List"; "View task notes when finishing the day" | 2026-11, 2023-12 | 4 👍 (open); 2 👍, 12 comments (open) | SP-GH #11692, #2934 |
| 9 | Widget, iOS app, Shortcuts API, keep-on-top timer | missing | Titles: "Home screen widget"; "iOS App"; "API to enable quick automations like entries via Apple Shortcuts"; "Add “Keep on Top” Mode for Focus Timer" | 2024–2026 | 64, 34, 29, 2 👍 | SP-GH #3818, #5451, #3515, #6948 |
| 10 | Sync without a vendor: local files, encryption | missing | Titles: "add sync provider through local files"; "Encrypt Json Database export for sync" | 2020 (closed) | 41, 21 👍 | SP-GH #690, #530 |

Top request overall is unrelated to timing: task deadlines (#405, 109 👍, closed). User praise was not found first-hand beyond issue titles such as "It was my favourite app until this latest update"; treat praise for this product as not evidenced here.

#### Structured

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Moving one task means re-timing the rest by hand | annoys | "why not let me simply drag my 30 minute 5pm task down to my 2pm slot and bump everything back by the duration of that task?" · "the lack of functional flexibility and the difficulty of rescheduling events" | 2022-12, 2022-09, 2024-02 | dominant | AS-Structured |
| 2 | Every task must have a clock time | annoys | "in order to have my tasks show as a to-do list throughout the day, I must assign a time to each task" | 2023-08 | once | AS-Structured |
| 3 | Basics behind the subscription: repeats, early reminders; no trial | annoys | "without the subscription this app only notifies you AT the exact time you should" (cut; the ADHD reviewer needs 5–30 minutes' notice) · "Because there was not a free trial option, I had to pay for the app just to test the features" | 2025-03, 2025-08, 2023-01 | several | AS-Structured |
| 4 | Bugs after updates; Watch stuck syncing | annoys | "it's now costing me more ti" (cut) · "I can not get my Apple Watch app to sync no matter what I try." | 2023-06, 2023-08 | several | AS-Structured |
| 5 | Interface busy | annoys | "The interface was very cluttered and not very user friendly." | 2023-06, 2024-12 | several | AS-Structured |
| 6 | AI and suggestions that cannot be cleared | annoys | "A way to organize and delete suggested tasks." (the suggestions kept recalling a person the reviewer wanted to forget) | 2025-12, 2023-06 | several | AS-Structured |
| 7 | Calendar sync one way only | missing | "You can only currently sync your events in one direc" (cut) | 2024-09 | once | AS-Structured |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| The day as a picture helps with time blindness | "the visualization of my day helps me a lot, as someone with adhd" · "I am an adult with severe ADHD and struggle with staying on task throughout the day due to time blindness, distractions and horrible short term memory." | 2022-09, 2023-01 | dominant |
| Less stress planning the day | "it's helped me to stress less and plan out my work day" | 2023-06 | several |
| Icons and colours | "I love the icons that go with what your planning" | 2023-03 | several |

#### Tiimo

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Routines (saved sequences with a timer per step) removed in October 2024 | annoys | "The best app I’ve ever used in my entire life until they took away routines." · "I want to know how much time I’m spending on each task, to ensure that I’m on track to finish" | 2024-10 to 2025-08 | dominant | AS-Tiimo |
| 2 | Subscription wall at first launch; trial turned into a year's charge; lifetime buyers lost features | annoys | "On the first launch I was forced to subscribe, not off to a good start." · review titled "Paying to be reminded on a reminding app!?" | 2024-05, 2024-06, 2024-07, 2024-11 | dominant | AS-Tiimo |
| 3 | The schedule starts a task for you, assuming you began | annoys | "This app gives you a reminder but then automatically starts your task or routine for you assuming that it was diligently started. It should have an option to not automatically start just keep reminding until you manually hit a start button." | 2023-06, 2024-06 | several | AS-Tiimo |
| 4 | AI planner wastes time | annoys | "I’m practically in tears after wasting over an hour trying to set up my schedule." | 2026-04, 2025-12, 2026-09 | several | AS-Tiimo |
| 5 | Each update brings new bugs; lists vanish | annoys | "With every update, my to-do list (now called inbox??) that I took a lot of time to enter, disappears!!!" | 2021 to 2024 | several | AS-Tiimo |
| 6 | Too few nudges; Watch does not notify | annoys | "I found I need more alerts and nudges than this provides." | 2025-11, 2025-01 | several | AS-Tiimo |
| 7 | Cluttered | missing | "add a “focus mode” that reduces clutter and I’ll be the happiest person in the world" | 2024-02 | once | AS-Tiimo |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| Visual countdown during a task | "And the timer features are the best." · "the countdown clock during an event" | 2024-08, 2025-12 | several |
| Carries the person from one task to the next | "seamlessly keeps me moving throughout my day" | 2022-10 | several |
| Made for neurodivergent users (also the source of the anger about pricing) | "if you have Autism or ADHD/ADD - this planner is for you" | 2021-01 | dominant |

#### Opal and one sec (blockers used beside timers)

| # | Product | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|---|
| 1 | Opal | June 2026 redesign | annoys | Review titled "World Record for Worst Update Ever": "I used to ADORE Opal." | 2026-06 | dominant | AS-Opal |
| 2 | Opal | Excluding single apps from a block was removed | annoys | Review titled "Deleted after new update— no more app exclusions" | 2026-06 | several | AS-Opal |
| 3 | Opal | Price; trial rolling into an annual charge | annoys | "I love the app! But it is too expensive." (a high-school student) · review titled "Don’t use the free trial!!!" | 2022-05, 2025-07 | several | AS-Opal |
| 4 | Opal | Block-list editor crashes; wrong things blocked | annoys | "When it works, it’s unbelievably effective. My one big complaint about this app is the “block list” configuration, which is incredibly buggy and crashes constantly." | 2025-05, 2026-03 | several | AS-Opal |
| 5 | Opal | The app's own engagement works against its goal | annoys | "the overall experience feels inconsistent with its stated goal of helping users reduce phone addiction" | 2026-05 | once | AS-Opal |
| 6 | one sec | Subscription for something simple; constant upgrade prompts | annoys | "This app is essentially a glorified shortcut on iOS." · "this app seems to be hellbent on extorting money" | 2023-03, 2023-12 | dominant | AS-onesec |
| 7 | one sec | Free tier re-triggers on every app switch | annoys | "any time you leave an app that has One Sec applied, it re-triggers the animation, even if you’ve only had the app open for a fraction of a second" | 2024-03 | several | AS-onesec |
| 8 | one sec | Blocks without accountability; easy to switch off | annoys | "it falls short as an accountability tool" | 2025-12, 2023-12 | several | AS-onesec |

| Product | Praise | Evidence | Date | Weight |
|---|---|---|---|---|
| Opal | Harder to wave away than Screen Time | "I struggled with the “screen time” already built into the iPhone, because it took two seconds to unlock and keep doom scrolling." | 2024-01 | dominant |
| Opal | Asking for the intention before unblocking | "it would ask you what your intention was if you wanted to unblock apps for a certain amount of time" (named as what the reviewer missed after an update) | 2023-01 | once |
| Opal | Measurable result | "I finished 2 books, something I haven’t been able to do in years." | 2021-05 | several |
| one sec | The pause exposes the habit | "by the end of the breathing exercise I realize I actually don’t want to mindlessly scroll" · "I didn’t realize just how often I’ve been opening the app out of almost subconscious habit" | 2023-12, 2024-08 | dominant |

#### Sunsama

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | Price ($16–20 a month), not shown before download | annoys | "$20 per month? This has to be a misprint, right?" · "I really like this app, but 20$ pm is too much as a student :)" | 2023-03, 2024-08, 2020-11 | dominant | AS-Sunsama, HN-24990238 |
| 2 | Phone app thin and crash-prone | annoys | Review titled "Great Mac app, useless mobile app" · "You can't see more than one day at a time." | 2022-03 to 2025-02 | dominant | AS-Sunsama |
| 3 | No alert when a timeboxed task is due | missing | "why have time based tasks and seemingly avoid implementing a feature to nudge me to do it?" (review titled "adhd friendly… no alarm alerts reminders?") | 2025-12 | once | AS-Sunsama |
| 4 | No offline mode on desktop | missing | Board item "Offline mode for desktop app" | undated | 233 votes | SS-roadmap |
| 5 | Onboarding too long; calendar access demanded first; trial too short | annoys | "It took way too long to get going with this, I bailed." · "14 days too short a trial for a productivity tool. No one can change their work habits that quickly." | 2020-11 (old; not re-checked) | several | HN-24990238 |
| 6 | Session recording and ad tracking | annoys | "I quit the trial because I didn't agree with usage of Hotjar to record my actions." | 2020-11 (old) | once | HN-24990238 |
| 7 | Missing, by votes | missing | Monthly objectives 1.7k · yearly objectives 1.2k · subtasks as full tasks 910 · API 887 · quarterly objectives 860 · browse all past meeting notes 688 · habit tracking 656 · colour-code tasks 653 · tags 597 · vacation/sick mode 590 | undated | as shown | SS-roadmap |
| 8 | Missing: idle detection that stops the task timer | missing | Board item "Idle Detection with Task Timer Auto-Stop (or 2-Way Toggl Sync)" (title seen in search results; votes not read) | undated | snippet | https://roadmap.sunsama.com/improvements/p/idle-detection-with-task-timer-auto-stop-or-2-way-toggl-sync |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| The guided morning plan keeps the day realistic | "It's good to have something that forces you to plan your day every morning, so you only take on things that you can do." | 2020-11 | dominant |
| Becomes the place the whole life runs from | "Holy cow, is this my literal lifeline." | 2024-10 | several |
| Fits ADHD users who failed with other planners | Review titled "Perfect for ADHD and OCD" | 2025-09 | several |

#### Focusmate

| # | Complaint | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| 1 | No partner found; partner leaves; dropped calls | annoys | "the worst problem is no match ofc." · "Im getting kicked out of the call repeatedly without a notice or anything." · "occasional times when a partner leaves a session early or it is difficult to find a pair for me" | 2026-11, 2026-12 | several | TP-Focusmate |
| 2 | Being on camera is tiring or awkward | annoys | "This is my nightmare, it’s incredibly exhausting to be watched on video." · "Doesn’t work for me because I find the video aspect to be awkward" | 2019-10, 2026-07 | several | HN-21352305, HN-49035087 |
| 3 | The effect fades | annoys | "I used Focusmate a lot and then dropped it. I think it serves its purpose well until you get used to it and then productivity starts dropping again." | 2019-10 | several | HN-21352305 |
| 4 | Works through shame | annoys | "the aim is to manipulate our sense of shame/guilt to boost productivity" | 2019-04 | once | HN-19591227 |
| 5 | Pricing unclear at sign-up | annoys | "I hate it when services have texts like \"get started for FREE\". What does that mean?" | 2019-10 (old) | once | HN-21352305 |

| Praise | Evidence | Date | Weight |
|---|---|---|---|
| A bounded session makes starting possible | "It helps me focus because I always think \"it's only 50 minutes\"." | 2026-07 | several (HN-49034290) |
| Saying the plan aloud to someone, then reporting back | "Really helpful for body doubling but also to stay true to your plans." | 2026-11 | dominant |
| Less lonely | "I'm incredibly most productive, most focused, I feel less lonely." · "Focusmate started as a productivity hack and became a community for me" | 2026-11, 2019-10 | several |
| Reliable and simple | "The service is simple and reliable. No bugs. Everything always goes smoothly." | 2026-12 | several |

#### Thin coverage: Rize, Timing, Pomofocus, Amie, Centered

| Product | Finding | Type | Evidence | Date | Weight | Source |
|---|---|---|---|---|---|---|
| Rize | Categorising costs more attention than it saves | annoys | "I find myself spending more than having to tweak the category type to get an accurate view" · "It's become more of a distraction than a tool for measuring to accountability" | 2022-04 (old) | once (3★ of 66 ratings, average 4.8) | https://appsumo.com/products/rize-your-personal-productivity-tracker-plus-exclusive/reviews/good-concept-but-needs-improvements-188479/ |
| Rize | Lifetime licence holders asked to pay monthly | annoys | "Bought 3x lifetime licenses over appsumo, now, I'm being asked to pay $20 a month" | 2026-11 | 2 reviews, both 1★ | https://www.trustpilot.com/review/rize.io |
| Rize | Tracking silently stops; entries stuck processing | annoys | Paraphrase of board posts: the Mac app stopped tracking with no warning and hours were lost; entries stayed "processing" for hours | 2026-11 | 1 vote each | https://feedback.rize.io/ |
| Rize | Praise: automatic, and the tone is not supervisory | praise | "Rize feels like a friend, not a supervisor." · "like having a personal time coach—without the nagging" | about 2022, 2025 | 17 reviews, 4.9 | https://www.producthunt.com/products/rizeio/reviews |
| Timing | Hard to set up and understand | annoys | "The app is so functional that it is a bit confusing to start using." · "A little difficult to set up, but once you do it just works in the background like magic!" | 2026-09, 2026-02 | several (98% positive of 2,142) | https://setapp.com/apps/184/customer-reviews |
| Timing | Heavy; sync unclear; overlay hides the screen | annoys | "heavy app." · "jst need to figure out how to get it to sync." | 2026-07 | once each | same |
| Timing | Praise: accurate with no input | praise | "Autopilot tracking is super accurate." · "This is not the simplest, but it is by far the best." | 2026-08, 2026-04 | dominant | same |
| Pomofocus | Outages on a hosted timer | annoys | "the app is great when it works" · "if you rely on this app and it is not working, you get angry." | about 2023 | 1 review | https://www.producthunt.com/products/pomofocus/reviews |
| Pomofocus | Praise: simple, pleasant sounds, no setup | praise | "is similar (but with satisfying sounds!)" · "much better while remaining simplistic" | 2023-04, 2025-01 | several | HN-35475061, HN-42852740 |
| Amie | Free tier removed, account locked, not even read-only | annoys | "The fact that my account wasn’t even available in read only mode was incredibly f" (cut) | 2024-12 | several | AS-Amie |
| Amie | Product pivoted away from what people bought | annoys | "you have to launch a new product instead of cannibalizing what users purchased" | 2025-11 | once | AS-Amie |
| Amie | Google-only; no due dates | missing | "No iCloud Calendar sync for an iOS only app?" (title) | 2024-01 | dominant | AS-Amie |
| Amie | Praise: to-dos dragged onto the calendar | praise | "It matches my brain perfectly (tasks-to-calendar)" | 2024-01 | several | AS-Amie |
| Centered | No first-hand user feedback found | n/a | Product Hunt shows no reviews; nothing else reachable | n/a | none | n/a |

### Across products

#### Top 15 pain themes

Ranked by number of products, then by weight inside them.

| # | Pain theme | Products hit | Weight |
|---|---|---|---|
| 1 | Money: a subscription for a timer, free features later paywalled, one-time buyers charged again, trials that convert to a year | Session, Flow, Forest, Focus To-Do, Clockify, Toggl, Structured, Tiimo, Opal, one sec, Sunsama, Amie, Rize, Be Focused (ads) | dominant in 8 |
| 2 | A redesign or update that adds taps or removes a loved control | Forest, Toggl, Clockify, Opal, Tiimo, Session, Super Productivity, Flow | dominant in 5; Toggl 134 and 52 likes, Clockify 13 votes |
| 3 | Companion surfaces weak or missing: phone app, Watch, widget, menu-bar item | Sunsama, Clockify, Toggl, Be Focused, Focus To-Do, Flow, Tiimo, Structured | dominant in 2, several in 6 |
| 4 | Feature growth and clutter; the app becomes the distraction | Session, Forest, Focus To-Do, Structured, Tiimo, Toggl, Timing, Rize | several in all |
| 5 | The end of an interval goes unnoticed (silent, too quiet, lost in background, not on the Watch) | Flow, Be Focused, Focus To-Do, Toggl, Tiimo, Sunsama, Super Productivity | dominant in 2 |
| 6 | The running timer and the history do not agree across devices | Flow, Be Focused, Focus To-Do, Toggl, Structured, Timing, Forest (2020) | dominant in 1, several in 4 |
| 7 | Records lost or wrong: sessions vanish, totals off, counts reset | Flow, Forest, Be Focused, Focus To-Do, Clockify, Toggl, Rize | several in all |
| 8 | Rigid intervals: cannot extend, pause, break late or go past a cap; the bell breaks flow | Flow, Forest, Be Focused, Toggl, Clockify, Super Productivity, HN threads | several; most upvoted Flow review |
| 9 | Logged out, online-only, outage or lockout | Toggl, Clockify, Be Focused, Sunsama (233 votes for offline), Pomofocus, Amie | several |
| 10 | Blocking either leaks or blocks too much; allow-lists are painful | Flow, Forest, Focus To-Do, Opal, one sec, Session | several |
| 11 | Support silent | Focus To-Do, Be Focused, Opal, Amie, Tiimo, Rize | several |
| 12 | Too many steps for the commonest action (set a duration, start, continue) | Be Focused, Session, Clockify, Forest, Toggl | dominant in 2 |
| 13 | Unwanted AI features | Forest, Tiimo, Structured, Opal, Sunsama (1 vote) | several |
| 14 | Forgetting to start or stop, then repairing by guesswork | Clockify (vendor's no. 1 and no. 2), Toggl, Super Productivity, Rize (silent stop) | vendor-ranked first |
| 15 | Streaks, rewards and engagement mechanics that backfire | Forest, Focus To-Do, Opal, HN | several |

Just outside: privacy and being observed (Session, Sunsama, Amie, Focusmate); setup cost before first value (Tiimo, Sunsama, Timing).

#### Top 15 most-requested features

| # | Request | Products | Weight |
|---|---|---|---|
| 1 | Elastic sessions: extend, pause, start the break when ready, stopwatch or Flowtime, no cap, a duration per task | Flow, Forest, Be Focused, Focus To-Do, Toggl, Clockify, Super Productivity | several in each; SP 6+6 👍 |
| 2 | Pay once, a student price, and basics that stay free | Flow, Session, Forest, Opal, Sunsama, Structured, Tiimo, one sec, Clockify | dominant |
| 3 | A widget, Live Activity, menu-bar or always-on-top timer with controls on it | Flow, Focus To-Do, Be Focused, Toggl, Clockify, Sunsama, Super Productivity (64 👍) | several |
| 4 | End alerts that can be chosen: sound, volume, through headphones, alarm-style, repeating until acknowledged | Flow, Be Focused, Focus To-Do, Toggl (14 likes), Tiimo, Sunsama, Super Productivity (4 👍) | dominant in 2 |
| 5 | One live timer on every device | Flow, Be Focused, Toggl, Focus To-Do, Tiimo | several |
| 6 | Goals above the day: month, quarter, year; habits | Sunsama (1.7k, 1.2k, 860, 656 votes), Toggl (39, 38, 27 likes), Super Productivity (6 👍) | largest vote counts found |
| 7 | Repairing history: fix times, add a missed session, undo a skip or delete, start from the last stop | Toggl (134 likes), Clockify (12k views), Flow, Session, Be Focused | high |
| 8 | Real start and end times shown on a calendar, synced both ways | Super Productivity (25, 23, 7 👍), Structured, Flow, Sunsama, Clockify | several |
| 9 | Automation: Shortcuts, API, MCP, command line, hardware buttons | Sunsama (887 votes), Toggl (44 likes), Super Productivity (29, 18 👍), Clockify, Timing | high |
| 10 | Notes on a session or entry, apart from its title, and seen again at review | Toggl (23 likes), Sunsama (688 votes for browsing past meeting notes), Super Productivity (4 and 2 👍), Session | several |
| 11 | Start and stop without pressing: auto-start, idle detection, a reminder when the planned block begins | Clockify, Toggl, Sunsama, Super Productivity | vendor-ranked first pain |
| 12 | A simple mode: hide notes, tracking, rewards; keep the old layout | Session, Super Productivity (5 👍), Forest, Tiimo, Toggl (52 likes) | several |
| 13 | Offline, local files, no account, encryption | Sunsama (233 votes), Super Productivity (41, 21 👍), Clockify, Session | several |
| 14 | Breaks as first-class data: shown in the day chart, confirmed by hand, counted only while working | Focus To-Do, Super Productivity (6, 3 👍), Forest, Be Focused | several |
| 15 | Blocking that starts with the session and allows the apps the work needs | Session, Focus To-Do, Forest, Opal, Flow | several |

Also asked for, lower: several tags per session, PDF export, colour themes, seconds as well as minutes.

#### What users love and say they would not give up

| # | Loved | Products | Evidence |
|---|---|---|---|
| 1 | Seeing where the time went, over weeks and years | Toggl, Focus To-Do, Session, Be Focused, Forest, Rize, Timing | "Just a couple taps on my screen each workday have given me years of data and actionable insight" (AS-Toggl) |
| 2 | A quiet timer that does one thing | Flow, Be Focused, Pomofocus, early Forest | "it doesnʻt try to turn Pomodoros into something they are not" (AS-Flow) |
| 3 | A visible, tangible stake or countdown | Forest, Tiimo, Structured, Be Focused | "setting restrictions on time and trying to force an intangible structure on myself doesn’t work" (AS-Forest) |
| 4 | A bounded commitment that makes starting bearable | Focus To-Do, Focusmate, Be Focused | "I can usually push through the 25 minutes even when I don't feel like it." (AS-FocusToDo) |
| 5 | Saying what the session is for, and looking back after | Session, Focusmate, Opal, Sunsama | "forces you to plan your day every morning, so you only take on things that you can do" (HN-24990238) |
| 6 | Tracking with no input at all | Timing, Rize | "Autopilot tracking is super accurate." (Setapp) |
| 7 | A pause before the distraction | one sec, Opal, Forest | "by the end of the breathing exercise I realize I actually don’t want to mindlessly scroll" (AS-onesec) |
| 8 | Another person present | Focusmate | "I feel less lonely." (TP-Focusmate) |
| 9 | The timer following from desk to phone | Be Focused, Flow, Focus To-Do | "I can walk away from my laptop on breaks without fear of going over the break time if I take my phone." (AS-BeFocused) |
| 10 | Break reminders as protection from overwork | Flow, HN | "I use a pomodoro timer as a break reminder only, and it helps me to stay productive for the whole day." (HN-26625333) |
| 11 | A free tier or single purchase that stays as it was | Toggl, Clockify, Forest, Flow | "I wish you don’t take any unusual unnecessary decision in future so that I will stick to this app longer." (AS-Clockify) |
| 12 | A tone that is friendly, not supervisory | Rize, Tiimo, Structured | "Rize feels like a friend, not a supervisor." (Product Hunt) |

#### Why people quit a timer app altogether

| Reason | Evidence | Source |
|---|---|---|
| The bell breaks flow, so starting the timer itself gets postponed | "The 25 mins jerk me out of flow. I end up procrastinating on starting the timer, because I don't want to deal with being pulled from flow, and I do even less than without the technique." | HN-26625333 (2021) |
| It helps only with starting | "I found the technique was only good for \"starting\" the work. After that, the technique only got in the way." | HN-39348500 (2024) |
| Dismissing the break again and again, then closing the app | "I just closed the Pomodoro app to keep going instead of being reminded to make a pause again and again. It felt like snoozing away the wake up alarm all the time." | HN-26625333 |
| Tracking produced anxiety and guilt | "it mostly just made me really anxious and input-oriented about my productivity and made feel guilty if I didn't end up working a full 8 hours on a given day. Stopping the time tracking was good for my mental health." | HN-48496594 (2026) |
| Forgetting to start or stop turns the log into guesswork | "I've gone back to just using a simple spreadsheet now and rounding up hours throughout the day. It just feels less pressured" | HN-5108946 (2013); Clockify's own ranking, CK-forum t/33 |
| A streak lost unfairly ends the relationship | "Every day will be a reminder that I lost that streak unfairly... and I thought about all the minor niggles I had with the app, and just stopped using it entirely after that." | HN-40903998 (2024); same pattern in AS-FocusToDo |
| Subscription introduced or basics paywalled | "Enjoy having another lost customer" (Flow, 2025-10) · "It's a freaking pomodoro app! … but a subscription?" | AS-Flow; HN-40516460 (2024) |
| A redesign made the daily action slower | "Too many clicks to do simple things. Will no longer be using it." (Forest, 2026-11) · "will be finding a new time tracker" (Clockify, 2024-08) | AS-Forest, AS-Clockify |
| The alert cannot be relied on | "Deleting and look" (cut; Flow, 2023-11, after never noticing transitions) · "The app is worthless to me if I am not going to hear a notification." | AS-Flow |
| The numbers cannot be trusted | "I used to love this app so much I paid for pro, but unfortunately I will need to move on." (after 8–9 hour days recorded as 3) | AS-Flow (2026-08) |
| The tool became the distraction | "I just had to download another pomodoro timer that looked cleaner and less distracting." (Session) · "The first time I stopped using this app, I stopped because I had b" (cut; Forest, on rewards) | AS-Session, AS-Forest |
| Novelty wears off | "Once the novelty wears out and your subconscious processes that the stranger has no power over you I believe you will relapse into your old habits." | HN-19591227 (2019) |
| Real life interrupts an "uninterrupted" interval | "If you're not a single person (ie, you have children and/or spouse) then the idea of an \"uninterrupted pomodoro\" is nothing but a dream." | HN-39348500 |
| Setup cost before any benefit | "I’m practically in tears after wasting over an hour trying to set up my schedule." (Tiimo) · "It took way too long to get going with this, I bailed." (Sunsama) | AS-Tiimo, HN-24990238 |
| Outage or lockout of a hosted tool | "if you rely on this app and it is not working, you get angry." | Product Hunt, Pomofocus |

Not evidenced first-hand here, though the brief names it: guilt from a visible unmet daily goal inside a specific timer app. The guilt evidence found is about tracking in general and about streaks.

#### Surprising and minority views

- **Auto-start is read as an accusation by some ADHD users.** A schedule that begins the task on its own "assuming that it was diligently started" is the complaint; the wish is to "keep reminding until you manually hit a start button" (AS-Tiimo, 2023-06).
- **Upsells aimed at impulsive users are named as exploitation.** "taking advantage of the impulsivity of adhders" (AS-BeFocused, 2022); "A subscription model specifically being targeted at neurodivergent people" (AS-Tiimo, 2024-09).
- **Notes divide people.** One Session reviewer likes "the note section" while hating the notifications; another left because the notes pane could not be hidden and took half the screen (AS-Session). A Toggl user describes notes as findings along the way, a closing summary, and a record of interruptions (TG-forum t/1113).
- **Colour and motion in the timer itself distract.** An ADHD user asks to recolour Flow so it stops drawing the eye; another finds the animated seconds "not conducive to flow" (AS-Flow).
- **Hyperfocus runs past the product's limits.** "I can focus and work on something for 4-6 hours easily" against a three-hour cap (AS-Forest, 2024-07).
- **Pomodoro as a symptom.** "Pomodoro to me is a sign that something is horribly wrong. When i have to resort to pomodoro i know Im burnt out" (HN-39348500).
- **Starting, not staying, is the problem for many.** "If I could just \"start\" things on command, I wouldn't need any of these special techniques in the first place." (HN-39348500)
- **A hidden stopwatch, not a countdown.** "Set a stopwatch going but out of sight. When you run out of steam check it. If it’s been less than 25 minutes keep going. If greater, have a break scaled to the time you worked." (HN-39348500)
- **A soft end, not a hard one.** "I just receive a sound notification at the end of the focus and the end of the breaks. Then, every 10 minutes, I get a new notification. … It creates a lot less frustration as I can finish the task" (HN-39348500)
- **Interval length set by confidence.** An ADHD commenter picks "a duration from 10 to 45 minutes in proportion to my intuitive confidence that I am “on the right path”" (HN-26625333).
- **Students use the technique seasonally.** "I use the Pomodoro at the end of a semester to study for longer periods without burning out." Another reaches for it only for "brutal loads of Anki reviews" (HN-26625333).
- **Students are the most price-sensitive voice.** High-school and university reviewers ask for student pricing on Opal, Sunsama and Session, and a Forest reviewer says "a lot of users are probably students" who should not be pressed to pay (AS-Opal, HN-24990238, AS-Session, AS-Forest).
- **Some people want time tracking gone from a tool that has it.** "I have no need for any of the time tracking features" (SP-GH #5454).
- **Being watched: the same feature is "life changing" and "my nightmare"** in one thread (HN-21352305, HN-39348500).
- **Long-time fans become active detractors after a monetisation turn.** "I'm actively turning people away from this app." (AS-Forest, 2026-09)
- **Focus tools that maximise engagement are noticed.** "A once good app ruined by, ironically, prioritizing forced engagement." (AS-Forest title, 2026-12); the same charge against Opal (2026-05).
- **Coarse buckets beat fine ones for sticking with tracking.** "the level of granularity I actually care about is at the project basis and not the task basis … not sweating if it's off by 5-10 minutes" (HN-25579215).

### Older complaints and vendor fixes

| Complaint | Dated | Status as far as the evidence shows |
|---|---|---|
| Forest: no break or stopwatch inside a session | 2019–2022 | A 2024 review lists "stopwatch mode" among later additions; the three-hour cap is still reported in 2024 |
| Be Focused: silent end alert | 2017–2022 | Still reported in 2026-11; that reviewer says support resolved it through iOS Focus settings |
| Session: one tag per session | 2021 | Not verified either way |
| Timing: no tracking across machines | 2015 (HN-9605594) | A 2026 Setapp reviewer still asks how to get sync working; not verified further |
| Sunsama: long onboarding, Hotjar, Google-only | 2020 | Not re-checked; none of these recur in 2024–2026 store reviews read |
| Clockify: wrong totals, duplicate entries | 2018, 2022 | Do not recur in 2024–2026 reviews read |
| Toggl: forgetting to start | 2013 | Desktop reminder praised in 2017; the theme persists at Clockify in 2020 |

### Sources that refused, and claims resting on snippets

- **Reddit: no access by any route.** Direct fetch of `old.reddit.com` is blocked for the fetch tool; web search rejects `reddit.com` as a domain filter; a `site:reddit.com` query returned no Reddit pages; a scripted request to Reddit's JSON and to third-party Reddit archives was denied by the session's permission check, and no archive or mirror was used after that. Nothing in this file comes from r/productivity, r/macapps, r/ADHD, r/GetStudying, r/pomodoro or a product subreddit.
- **Capterra** (Toggl page), **GetApp** (Toggl), **Software Advice** (Timing): HTTP 403. **G2** was not fetched; a search snippet says Rize has no G2 reviews.
- **Google Play** (Forest, Focus To-Do): the pages load but the review text is cut off before it can be read. All store evidence is Apple, US storefront.
- **Product Hunt:** reachable, but Session shows one review with no text, Timing none, Pomofocus one, Centered none.
- **Structured's board** (`structured.canny.io`): 404; no public board found. **Session:** no public feedback board found. **Toggl** and **Clockify** forums show likes and views, mostly not formal votes.
- **Sunsama roadmap** and **Rize feedback** show only the first page (10 and 20 items); lower-ranked items were not read.
- **Snippet-only claims:** Session's intention-and-reflection praise; Session support-page complaints about sync and paid status; Forest's Pro tier being replaced by a Plus subscription at $5.99 a month (third-party page); Timing at "99% positive" on Capterra; the Sunsama idle-detection item's existence (title only); blog reports of r/ADHD rejecting the 25-minute format (second-hand, not used as evidence above).
- **Truncation:** store reviews were read to roughly the first 230–450 characters; a quote marked "(cut)" ends where my reading ended, not where the reviewer stopped.

## 9. Evidence: User feedback on quick capture: what people praise and complain about

Research date 2026-12-21. Evidence only; no design proposals.

### How this was read, and its limits

- **Read first-hand (raw text, not a summary):**
  - App Store review feeds (US store, `itunes.apple.com/us/rss/customerreviews`, "most recent" + "most helpful", up to 500 each) for 28 apps, about 8,000 reviews, searched by capture keywords. `v` = the feed's helpful-vote sum.
  - Discourse forums through their JSON: forum.obsidian.md, forums.getdrafts.com, discuss.logseq.com, discourse.omnigroup.com, community.bear.app, talk.macpowerusers.com (MPU), forum.keyboardmaestro.com.
  - Hacker News through the Algolia API (whole threads, filtered by keyword).
  - GitHub issue search (reaction counts).
- **Not read first-hand:** Reddit (every route refused, see the last section), Apple Support Communities, ideas.tana.inc, Product Hunt (only through a summarising fetch). Anything resting on those is marked **[snippet]** and is never in quotation marks.
- **Quotes** are verbatim from the text read, typos included. No usernames.
- **Weight** = how often the theme appeared in what was read: *once*, *several* (3 or more independent posts), *dominant* (the main theme of that product's capture feedback). Likes, votes and views are the forum's own counts on the day read.
- **Bias to keep in mind:** App Store reviews say little about desktop hotkey capture (people review the whole app); forum threads over-represent power users; Reddit, where students and r/ADHD post most, is missing.
- App Store links: `https://apps.apple.com/us/app/id<ID>?see-all=reviews`. IDs: Drafts iOS 1236254471, Drafts Mac 1435957248, Things iOS 904237743, Things Mac 904280696, OmniFocus 4 1542143627, Bear iOS 1016366447, Bear Mac 1091189122, Tot Mac 1491071483, Tot Pocket 1498235191, Notion 1232780281, Obsidian 1557175442, Google Keep 1029207872, Logseq 1601013908, Reflect 1575595407, Capacities 1670188548, Tana 6499428869, Roam 1609277273, Apple Notes 1110145109, Whisper Memos 6443658039, AudioPen 6502638001, Superwhisper 6471464415, Voicenotes 6483293628, Letterly 6464049772, SideNotes 1441958036, Scrap Paper 1448441317, Strflow 6468486339, Heptabase 6445801508. Below, "AS" + name means that feed.

### Per product

#### Drafts (deep: 519 reviews, vendor forum, MPU, HN)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Opens on a blank page; no decision before typing | "I don’t have to think upfront about workflows, if there’s an idea or bit of data I need to capture I just start with Drafts" (5★ 2026-08-27). "Capture it now and file it later." (5★ 2018) | AS Drafts iOS | dominant |
| + | Global capture window on the Mac | "⌘⇧2 captures what I was about to forget." (5★ 2026-05-29). "On the Mac there's a menu bar icon for quick capture. It is my 1st stop when I have an idea" (5★, v185) | AS Drafts Mac | several |
| + | Keeps the person on the task in hand (ADHD) | "If you deal with ADHD and have fleeting thoughts you want to capture, this is the app." … "Normally I'd get sidetracked by them." (5★ 2024, v14) | AS Drafts Mac | several |
| + | Watch and dictation capture | "Tap the complication, tap the microphone and record your thought." (5★, v12) | AS Drafts iOS | several |
| + | Routing after capture | "it has great routing capability" … "It’s one universal surface for note capture. But man is it ugly." | [HN 49244242](https://news.ycombinator.com/item?id=49244242) | several |
| + | A badge that shows what waits | "see a little badge on the Drafts app for Mac when I sit down at the desk, and immediately take care of whatever it is that's sitting there" (5★, v45) | AS Drafts Mac | once |
| − | The inbox outgrows the person | "Drafts made it too easy to dump my thoughts into text. I have too many drafts to handle." … "Often, I find myself too exhausted at the end of the day". Reply (6 likes): "if you can’t find it (or simply never see it after you write it), you’re really just hoarding." | [Drafts forum 12428](https://forums.getdrafts.com/t/12428) (2,462 views, 35 likes) | several |
| − | Anything between the person and the cursor | Rating prompt: "A simple desire to jot a note down quickly turns into cutting off what I was doing and making me click 3 times." (1★ 2019). Update pop-ups: "I ONLY care about not having a distraction when I want inspiration strikes." (1★ 2025). Sync on launch: "You lose the speed gains when you wait for the app" (2★ 2020) | AS Drafts iOS | several |
| − | Capture hotkey also raises the main window | When Drafts is hidden, the capture shortcut brings the main window up under the capture window. "The same doesn’t apply with OmniFocus, for example, so it must be possible to avoid this happening." | [Drafts forum 9991](https://forums.getdrafts.com/t/9991) | once (8 posts) |
| − | Hotkey breaks after an OS update | Modifier keys of the capture shortcut stopped registering on an Intel Mac, macOS 26.6.2 | [Drafts forum 17023](https://forums.getdrafts.com/t/17023) | once |
| − | Feature overload | "It feels like they’re trying to implement every feature under the sun, resulting in a cluttered interface" | [MPU 37524](https://talk.macpowerusers.com/t/37524) (9,751 views, 61 likes in thread) | several |
| − | Subscription | Most 1–2★ reviews from 2018–2020 are about the price, not capture | AS Drafts iOS | dominant among low ratings |
| − | Small gaps | "Where is the desktop widget?" (3★ 2024); "Web capture doesn't work" (3★ 2024); wants a passcode lock for quick personal thoughts (4★ 2025) | AS Drafts Mac / iOS | once each |

#### Obsidian (deep: 617 reviews, forum, HN, GitHub)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| − | Mobile start-up kills capture | "By the time it opens ( IF it opens, and that's a BIG IF) You will have forgotten why you were even opening it" (1★ 2024, v2). "blocks me from making a quick note" (2★ 2026-11). "It’s in the ~700 ms range usually on my iPhone 15 Pro. Bad if I want to take a quick note!" (4★ 2026-09) | AS Obsidian | dominant |
| − | Same, on the forum | "even just a couple of seconds startup time get annoying"; "the app takes 4.8 seconds to start up which is unusably slow". Ask: "Just start a minimal markdown viewer and editor first." | [forum 57450](https://forum.obsidian.md/t/57450) (122 likes, 7,454 views, 64 posts); [27985](https://forum.obsidian.md/t/27985) (29 likes); [91272](https://forum.obsidian.md/t/91272): "For quick note-taking, startup speed is extremely important." | dominant |
| − | The lock-screen quick capture still loads the vault | "Even with the quick capture lock screen shortcut it still tries to load and index your entire vault" (1★ 2026-11-23) | AS Obsidian | once |
| − | No built-in global capture on desktop | "all of them have their drawbacks" … plugins "require you to open the app". Reply: "I want to have a floating window where I can record ideas at any time on any window on my computer" | [forum 43424](https://forum.obsidian.md/t/43424) | several |
| − | Destination choice before typing | "I faced a wall of choices -- which folder? which file? This "initial capture friction/anxiety" has been an issue with Notion." | [HN 27820000](https://news.ycombinator.com/item?id=27820000) | several |
| − | Share sheet / widgets | "the new share sheet intercept dialog breaks all my information capture" (2★ 2026-03). Widget ask: "I’d love to see a new_txt / new_audio_recording buttons on the iOS widget screen" | AS Obsidian; [forum 14893](https://forum.obsidian.md/t/14893) (30 likes) | several |
| − | Third-party capture apps lose the draft | "When note is written, but not yet send the draft gets lost when switched to another app" | [forum 102085](https://forum.obsidian.md/t/102085) | once |
| − | Capture to a daily note fails when the note does not exist yet | **[snippet]** iOS bug report | [forum 112619](https://forum.obsidian.md/t/ios-capture-share-to-daily-note-shortcut-fails-if-daily-note-doesn-t-exist/112619) | once |
| ± | People capture elsewhere and import | Todoist lock-screen widget synced into the daily note: "Takes 1 second to load and is the lowest friction I’ve found" (5 likes). Others: Keep, Microsoft To Do, Markor, iA Writer, Drafts | [forum 48920](https://forum.obsidian.md/t/48920), [27985](https://forum.obsidian.md/t/27985) | several |
| + | Capture plus an email-style processing pass | Most-viewed capture thread: shortcuts to capture, then archive / trash / move "just like processing your email box" | [forum 21808](https://forum.obsidian.md/t/21808) (19,870 views, 38 likes) | several |
| ± | QuickAdd: control over where a capture lands | Top capture request: "Insert capture after specified line" when capturing to the active file | [quickadd #73](https://github.com/chhoumann/quickadd/issues/73) (+15) | once |
| ± | Daily note vs single inbox is disputed | Thread arguing date-filed captures fragment and pile up; replies split | [forum 21464](https://forum.obsidian.md/t/21464) (3,911 views) | once |

#### Apple Notes Quick Note (MPU, HN, 984 reviews; Apple's own forum not readable)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | The corner is the fastest mouse route | "On my Mac, mouse to botttom right corner creates a new quick note in the Notes App. Can’t be any easier than that." (4 likes) | [MPU 44338](https://talk.macpowerusers.com/t/44338) | several |
| + | Link back to the page, highlight persists | "The web page remaining highlighted when you return to it and being able to directly return to your note from the page is impressive." | [MPU 27293](https://talk.macpowerusers.com/t/27293) | several |
| + | Floating window over a book or podcast (iPad) | "like a system-level floating Tot window" … "great for jotting quick thoughts tied to an ebook or podcast" | [MPU 44358](https://talk.macpowerusers.com/t/44358) (3,999 views) | once |
| − | Unwanted pop-ups | "It randomly pops up. I don’t want to see it ever pop up." … "I wish that whenever something is introduced, there was a “please please please never do that” option." | [MPU 31140](https://talk.macpowerusers.com/t/31140) (3,783 views) | several |
| − | Same, iPad gesture | "occasionally triggers the "Quick Note" gesture" | [HN 34200417](https://news.ycombinator.com/item?id=34200417) | once |
| − | Same, Apple's forum | **[snippet]** users call the accidental pop-up while reading annoying; one says turning the hot corner off did not stop it | discussions.apple.com/thread/253323605 (not readable) | several |
| − | Corner conflicts with existing hot corners | "I had disabled it when I first updated to Monterey (it conflicted with my regular settings)." | [MPU 27293](https://talk.macpowerusers.com/t/27293) | once |
| − | Context capture is unreliable and mouse-only | "It seems to work reliably only in Safari and Notes." "Even in Safari, it’s hit-or-miss whether the link gets inserted." "The keyboard shortcuts or hot corner just open a blank note." | [MPU 42933](https://talk.macpowerusers.com/t/42933) | once (detailed) |
| − | Quick Notes pile up | "Too many quick notes is like an overflowing Inbox." (3 likes) | [MPU 44338](https://talk.macpowerusers.com/t/44338) | once |
| − | "New or resume" confuses across devices | A Quick Note opened on the Mac was the handwritten one from the iPad | [MPU 27293](https://talk.macpowerusers.com/t/27293) | once |
| − | Lost notes | "about an hour worth of pilot school notes disappear and there is no way to recover them" (1★ 2026-09). "It’s now suddenly too easy to lose your work." (2★ 2026-08) | AS Apple Notes | several |

#### Things Quick Entry (1,502 reviews, KM forum, MPU; no vendor forum; Reddit not readable)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Capture without leaving the work | "The Quick Entry input that allows me to quickly create a task without interrupting my workflow." (5★ 2020) | AS Things Mac | several |
| + | Inbox as the default landing place | "The Inbox function is the easiest tool for a mind sweep that I’ve yet found" (4★, v54). "Being able to jot down a thought and process it later (in your inbox) is a game changer." (5★ 2026, titled "The ADHD Tamer") | AS Things Mac / iOS | dominant |
| + | Would not give it up | "The main reason I stuck with Things is becasue of Quick Entry" (in a 1★ review about an Autofill bug, 2018) | AS Things Mac | several |
| + | Offloading at night | "I can stop thinking about it and go back to sleep." (Siri into the inbox) | AS Things iOS | once |
| − | Filing in Quick Entry takes many steps | "You cannot easily and quickly enter tags, dates and what project the todo is to be filed under." Reply: "the number of clicks and tabs is a bit surprising for such a polished app" | [KM forum 12588](https://forum.keyboardmaestro.com/t/12588) (2,868 views) | several |
| − | Natural-language entry behind rivals | "it doesn’t match the advanced capabilities found in TickTick and Todoist" (1★ 2024, v7) | AS Things Mac | several |
| − | The app must be running | "a helper app so I didn’t have to keep Things launched for quick input shortcuts to work" (3★ 2019) | AS Things Mac | once |
| − | Autofill (source link + selection) is fragile | 1★ "Autofill still not possible (known bug)". **[snippet]** vendor support article on Quick Entry with Autofill freezing; works only in apps that support it | AS Things Mac; culturedcode.com/things/support/articles/2249437 | several |
| − | Siri and watch capture | "you actually have to tell Siri to add it to <Things3> for it to work" (1★ 2026-11). Watch entry lands in the Inbox, not Today (2★, v11) | AS Things | several |
| ± | Wants more capture sources | "Quick Entry would be fantastic to have with more supported apps (or as a screenshot taker)." (5★ 2025) | AS Things iOS | once |

#### OmniFocus Quick Entry (164 reviews, vendor forum, MPU)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | One key, full or minimal | "I love the keyboard shortcut on Mac, love the Inbox concept." (5★ 2025). MPU: F3 for years; can file a task fully or "just use it to jot down a simple, rough note" (6 likes) | AS OmniFocus 4; [MPU 29775](https://talk.macpowerusers.com/t/29775) (5,616 views, 60 likes in thread) | several |
| − | Needs the app running; slow to start | "Keeping OF open all day— as well as constantly looking to make sure you didn’t quit it by accident —is very tedious." "you still have to wait 3-4 seconds for OmniFocus to open". One person uses Evernote as the OmniFocus inbox for this reason | [Omni forum 36488](https://discourse.omnigroup.com/t/36488), [21003](https://discourse.omnigroup.com/t/21003) | several |
| − | Focus jumps while tabbing through fields | Keyboard focus is lost in the Quick Entry box after auto-completing a tag when the row is narrow | [Omni forum 43163](https://discourse.omnigroup.com/t/43163) | once |
| − | "+" no longer means "inbox" (v4, mobile) | "You just tap it, add an idea and it goes straight to inbox where you can decide where it goes later. I thought that was the whole point of it." (1★ 2024) | AS OmniFocus 4 | once |
| − | Entry glitches and sync loss | "Hit tab on an inbox item to do some data entry, and it jumps to a completely different task." (3★ 2026). "Edits I make on one device don’t always show up on other devices and are lost" (2★ 2025) | AS OmniFocus 4 | several |

#### Notion (935 reviews, HN; r/Notion not readable)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| − | Slow to open, so the moment is gone | "the app takes so long to load up it misses the first part of the meeting" (3★ 2026-09). "I also find the notes are slow to open" (1★ 2025). "From insanely slow loading to constant crashes" (1★ 2026-08) | AS Notion | dominant |
| − | Widgets do not load | "widgets on phone screen don’t work properly; they just keep loading endlessly" (2★ 2026-08) | AS Notion | several |
| − | Structure before capture | Named as the reference case of "initial capture friction/anxiety" | [HN 27820000](https://news.ycombinator.com/item?id=27820000) | several |
| − | Seen from other apps' users | "Notion is great on desktop and web, but is absolutely terrible on mobile." (OmniFocus review). "I continue to use Notion for my big bloated app for capturing structured data, but I almost always start in Drafts." (Drafts review) | AS OmniFocus 4; AS Drafts iOS | several |
| ± | A market of third-party capture apps exists | **[snippet]** Product Hunt launches of Notion capture apps say they were built because of mobile loading screens (maker copy, not user feedback) | producthunt.com/products/dumppp, /quick-capture-supasend | — |

#### Tot (220 reviews, MPU)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Does not lose your place | "I know where to go, and when I need those notes, I know where to find them; and I don't lose my place in whatever I was working on in the meantime." (5★, v33) | AS Tot Mac | several |
| + | Hotkey in, hotkey out | "Bam, press the hotkey, type, hotkey, done." (5★ 2023). "removing the friction and time lag between a thought and jotting it down" (5★, v9) | AS Tot Mac | dominant |
| + | The limit of seven is liked | "The constraint of seven pages, it turns out, is a feature." "it focuses my thoughts better than opening Apple Notes and seeing my long list". MPU: "If Drafts is a 747, this is a glider." … "I have to empty it out" | AS Tot Pocket; [MPU 16114](https://talk.macpowerusers.com/t/16114) (8,776 views) | several |
| + | Student use: one page per class, wiped daily | "I can use one for each class, and at the end of the day, I can just erase them" (5★, v42) | AS Tot Mac | once |
| − | No way back after a mistake | "I somehow lost a page (~2400 char) of text without warning" … no automatic backup (3★ 2020). "Apple Notes has a trash can; you can recover work" (1★ 2020) | AS Tot Pocket | several |
| − | Hard to send text in | "it’s certainly not easy to share anything into the app" (3★ 2020; a share extension is mentioned in a later review) | AS Tot Pocket | several (2020) |
| − | Seven is too few / price | "you're not limited to 7 buffers" (recommending rivals, 2★ 2022). "$20 for seven text views that swipe? Really?" | AS Tot | several |
| ± | Wants separate sets | Work and personal "focuses or profiles" with the same seven tabs each (4★ 2021) | AS Tot Mac | once |

#### Logseq (forum, GitHub, 59 reviews)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| − | No global capture; fails over full-screen calls | "I have to exit Zoom full-screen mode, open Logseq, wait for a few seconds to load, find the current date to write" | [forum 12645](https://discuss.logseq.com/t/12645) (18 votes); [12200](https://discuss.logseq.com/t/12200) (4,196 views): "This is like 3 clicks and time consuming" | dominant |
| − | Request marked done without the hotkey | "I don’t think this is “[DONE]”… the quick capture callback is great, but the original suggestion was to have global hotkeys" | [forum 3687](https://discuss.logseq.com/t/3687) (16 votes) | once |
| − | Capture window should keep the editor's powers | "with auto-complete for tags and page references" | [forum 12200](https://discuss.logseq.com/t/12200) | several |
| − | Phone widget | "How many accounts do I need to make vote for this to make it a thing?" | [forum 5762](https://discuss.logseq.com/t/5762) (26 votes) | several |
| − | Typing during sync loses text | "anything you type while the app is syncing will either get lost or it will overwrite something else you had written previously" (2★ 2023, v2) | AS Logseq | several |
| − | Capture lands in the wrong place; share fails | Android quick capture "sometimes is inserted into the currently open page" (title); iOS "Many apps fail to share or copy/paste to Logseq" | [logseq #11464](https://github.com/logseq/logseq/issues/11464) (+2), [#9433](https://github.com/logseq/logseq/issues/9433) (+3) | several |

#### Bear (1,308 reviews, vendor forum)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| − | No minimal global capture field | "A system wide shortcut that instantly opens a minimal capture field so we can write a note without opening the full app." Reply: "shouldn’t it be implemented at the app level rather than relying on workarounds?" | [Bear forum 18904](https://community.bear.app/t/18904) (11 likes) | several |
| − | No menu-bar note | Wants a running log note pinned to a menu-bar icon: "I could just uses Tot, but I’m lost without Bear’s Markdown editing" | [Bear forum 15492](https://community.bear.app/t/15492) (9 likes) | once |
| − | Global shortcut steals a common key | With a global "new note" shortcut set to ⌘N: "Bear app came into focus and a new note was created" from other apps | [Bear forum 19510](https://community.bear.app/t/19510) | once |
| − | Trust | "how can I trust an app that saves “most” of the notes, but randomly drops others?" (1★ 2025). Sync complaints lead the low ratings (one at v462) | AS Bear iOS / Mac | several |
| + | Two global shortcuts (open, new note) are valued | "the two global shortcuts in Bear for invoking main window and starting a new note are super useful" | [Bear forum 17259](https://community.bear.app/t/17259) | once |

#### Raycast Notes (thin: no public forum; Bear forum, GitHub, Product Hunt via fetch)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Translucent note recedes while reading or watching | "the subtle transparency which helps the note receed into the background while I’m reading something else". "I’m taking some classes at the moment and I need to watch videos or an instructor while taking notes." … "easier for my ADHD brain to stay focused on the video" | [Bear forum 17259](https://community.bear.app/t/17259) | once (detailed) |
| + | One note at a time, no panes | "there isn’t as much overhead as Bear’s tags and notes panes" | same | once |
| + | Simple and fast | **[fetch summary]** Product Hunt comments praise it as simple, fast, not bloated | producthunt.com/p/raycast/raycast-notes | several |
| − | Mac only, no phone | **[fetch summary]** repeated asks for mobile, Windows and Android access to the notes | same | several |
| − | Free tier holds five notes | **[snippet]** asks to raise the limit; a Reddit commenter says Raycast replaced Antinote for them except for the five-note cap | same; r/macapps via search | several |
| ± | Developer asks | Programmable floating windows (+8); tabs in Floating Notes (+3); expose the Notes editor to extensions (+2); vim motions | [raycast/extensions #3383](https://github.com/raycast/extensions/issues/3383), [#4397](https://github.com/raycast/extensions/issues/4397), [#15315](https://github.com/raycast/extensions/issues/15315), [#18730](https://github.com/raycast/extensions/issues/18730) | once each |

#### Google Keep (895 reviews, HN)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Post-it simplicity | "It is like having an unlimited pad of post it notes that are always just the size and color you need." (5★) | AS Keep | dominant |
| − | Notes vanish or conflict | "an app whose sole function is to take notes, yet which cannot reliably retain those notes?" (1★ 2019, watch offline). "I lost everything!" (1★ 2022). "any time I made an edit a Conflicting Edit screen appears" (1★ 2019) | AS Keep | dominant among low ratings |
| − | No iOS widget | "I would love a widget (one thing I miss about the Pixel)" (5★ 2026); "Make widgets" (5★ 2024) | AS Keep | several |
| − | Capture stays in Keep | "doesn’t work nearly as smoothly on iOS, and has no way to integrate with another app" | [HN 32249550](https://news.ycombinator.com/item?id=32249550) | once |

#### Voice capture (Whisper Memos, Superwhisper, Voicenotes, Letterly, AudioPen, Drafts watch)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Capture while walking or driving | "Voicenotes allows me to quick capture these ideas so I don’t lose them." (walks). Letterly while driving, "instead of waiting to get somewhere and write them down (at which point, I've forgotten the point anyway)" | AS Voicenotes; AS Letterly | dominant |
| + | The watch is the capture device | "it's the first to understand the true value of Whisper : taking it with you" … "The watch integration is brilliant." (3★ 2024, v5) | AS Whisper Memos | several |
| − | A lost recording ends trust | "a voice notes app needs to record and trust, once lost, is hard to gain back" … "I've lost approximately three hours of very important recordings" (1★ 2026). "Usage stops abruptly, the dictated text is lost" (1★ 2026). Watch: "it failed the very first time I tried to record from my watch" | AS Voicenotes; AS Superwhisper | several |
| − | Rewriting changes the meaning | "it comes back with some bland useless text that has lost about 40% of the important content that I originally spoke" … "a tool for sending your meaning into a black hole" (1★ 2026). 'When I said “familiarize yourself with the project”, it transcribed “erase yourself and the project”.' | AS Superwhisper | several |
| ± | People want to set how much is rewritten | "I can control how much it processes/rewrites my messages." "it doesn’t try and take over like an ai" | AS AudioPen; AS Letterly | several |
| ± | Keep the audio beside the text | Braintoss praised because it "sends the transcription and the recording (in case the transcription was wrong)" | [HN 32249550](https://news.ycombinator.com/item?id=32249550) | once |
| − | Destination fixed to email | Whisper Memos reviewer does not want memos emailed (text truncated in the feed; paraphrase) | AS Whisper Memos | once |
| − | Reaching the phone is already too much | "finding my phone -> selecting the right app -> and clicking record is too much friction. My ADHD brain would totally get value from this." | [HN 46220110](https://news.ycombinator.com/item?id=46220110) | several |
| ± | Speaking is not neutral | "Sometime about the extra brain cycles needed to speak aloud or type, it distorts my idea expression." | [HN 34186261](https://news.ycombinator.com/item?id=34186261) | once |

#### Menu-bar and edge scratchpads (SideNotes, Scrap Paper, Strflow, Antinote)

| | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| + | Replaces stray TextEdit windows | "I've tried a dozen menu-bar apps and always returned to launching TextEdit" (SideNotes 5★). '"Notes" is too complex, I have to open the program, create a new note, give it a name and then delete it when I am done.' (Scrap Paper 5★) | AS SideNotes; AS Scrap Paper | dominant |
| + | Stays on top while reading | "doesn't get in your way and at the same top stays pinned on top when you want it to. Perfect for researching or reviewing when you want to jot notes as you're reading" | AS SideNotes | once |
| + | Chat-style stream | "I used to use a Discord DM with a bot just to quickly save notes"; "I like the chat-like approach"; liked by a first-year PhD student for "small notes, questions, thoughts" | AS Strflow | several |
| + | Antinote keeps being used | "It’s the only notes app that I haven’t uninstalled or forgotten about." MPU: "This app is downright delightful." | [HN 47381087](https://news.ycombinator.com/item?id=47381087); [MPU 40484](https://talk.macpowerusers.com/t/40484) | several |
| − | Edge and gesture triggers fire by accident | "I really don't want the app to open whenever I drag a document to the right end of the screen." "Is it possible to disable gestures?" … "Sometimes it will conflict with other gestures." | AS SideNotes | several |
| − | No sync | Top request in SideNotes reviews; **[snippet]** Antinote users on Reddit pick Tot for sync, ask for larger fonts and other platforms | AS SideNotes; r/macapps via search | several |

#### Tana, Roam, Reflect, Capacities, Heptabase, Mem (thin; small review counts)

| Product | Theme | Evidence | Source | Weight |
|---|---|---|---|---|
| Tana | Mobile is capture-only | "this app is just a glorified ‘capture tool’… a voice recorder when on-the-go" (1★ 2025). "cant reference other notes? cant edit a note via typing?" (2★ 2024) | AS Tana (14 reviews) | several |
| Tana | Structure at capture is wanted | Praise: "now there’s solid ways to add structured data to your captures from mobile" (4★ 2025). **[snippet]** board request to recall a supertag in mobile capture; FAQ says Tana Capture could not tag | AS Tana; ideas.tana.inc/posts/192 (timed out) | several |
| Tana | Desktop capture was in-app only (2022) | "in Tana you can’t yet invoke it from outside the app" | [Logseq forum 12200](https://discuss.logseq.com/t/12200) | once |
| Roam | Mobile app: capture works, nothing else, or not even that | "All I can do is quick capture. I cannot access anything else". "Quick capture button shows me a moving logo, and does nothing." "slow to load, cursor isn’t automatically activated". "Share sheet is non-functional." Rating 2.56 over 170 | AS Roam | dominant |
| Reflect | Opens fast, daily-note landing, voice | "It opens quickly". "I’ve never lost a note like I have with Apple Notes". "they all have some sort of friction when it comes to quickly capturing thoughts" | AS Reflect (30 reviews, mostly 5★) | several |
| Capacities | Mobile as a capture companion | "this is a great way to capture notes while on the go" | AS Capacities (43 reviews) | several |
| Heptabase | No capture-specific feedback found | 18 reviews; one mention of capture | AS Heptabase | — |
| Mem | Zero-decision entry was praised | "on desktop, you just start typing anywhere and it enters into a new note, and from mobile you can text anything" | [HN 27820000](https://news.ycombinator.com/item?id=27820000) (2021) | once |
| Mem | Shutting down (HN thread 2026-11-17, 79 points, 127 comments) | "When AI does the connecting, you lose part of that" | [HN 50529868](https://news.ycombinator.com/item?id=50529868) | once |
| Alfred workflows | Not read | Appear only as the workaround others recommend (OmniFocus, Logseq, Things threads) | — | — |

### Top 15 pain themes

Ranked by how many products a theme hits, then by weight.

| # | Pain | Products hit | Weight | Key evidence |
|---|---|---|---|---|
| 1 | Time to cursor: the app loads, syncs or indexes before it accepts text | Obsidian, Notion, Logseq, Roam, OmniFocus, Drafts | dominant | Obsidian forum 57450 (122 likes); AS Obsidian, Notion |
| 2 | Captured notes pile up unprocessed and are not seen again | Drafts, Apple Notes, Obsidian, Things/OmniFocus users, all voice tools | dominant | Drafts forum 12428; MPU 44338; HN 46217964 |
| 3 | Lost text: sync overwrite, vanished notes, discarded draft, failed recording | Keep, Apple Notes, Bear, Logseq, Tot, Voicenotes, Superwhisper, OmniFocus, Obsidian add-ons | dominant | AS Keep, Voicenotes, Logseq |
| 4 | No system-wide capture, or it needs the main app running | Logseq, Obsidian, Bear, OmniFocus, Things, Tana (2022) | dominant | Logseq 12645 (18 votes), 3687 (16); Bear 18904; Omni 36488 |
| 5 | Having to choose a destination, title or structure before typing | Obsidian, Notion, Apple Notes, OmniFocus 4, Things (filing fields) | several | HN 27820000; HN 39434635; AS Scrap Paper |
| 6 | Accidental triggers from corners, edges, gestures and global keys | Apple Quick Note (Mac, iPad), SideNotes, Bear | several | MPU 31140; AS SideNotes; Bear 19510 |
| 7 | Capture window disturbs the workspace: raises the main window, cannot appear over full-screen, covers content | Drafts, Logseq, Apple Quick Note, Bear vs Raycast | several | Drafts 9991; Logseq 12645; Bear 17259 |
| 8 | Lost context: "what was this about?" | Apple Notes, SideNotes users, Quick Note | several | HN 34186375; AS SideNotes; MPU 42933 |
| 9 | Automatic source link is unreliable or limited to a few apps | Apple Quick Note, Things Autofill | several | MPU 42933; AS Things Mac; vendor article [snippet] |
| 10 | No widget, lock-screen or watch entry, or one that does not load | Obsidian, Logseq, Keep (iOS), Notion, Things, Drafts Mac | several | Obsidian 14893 (30 likes); Logseq 5762 (26 votes) |
| 11 | Adding tags, dates or a project at capture costs many keystrokes; weak natural-language parsing | Things, OmniFocus, Tana | several | KM forum 12588; AS Things Mac |
| 12 | Voice: transcription or rewrite changes meaning; no control over it | Superwhisper, AudioPen, Letterly, Voicenotes | several | AS Superwhisper |
| 13 | Feature overload, prompts and pop-ups in a capture tool | Drafts, Notion, Bear 2 | several | MPU 37524; AS Drafts iOS |
| 14 | Capture is stuck on one platform or behind a paywall | Raycast Notes, Antinote, SideNotes, Tot Pocket, Drafts, Obsidian Sync | several | Product Hunt [fetch]; AS Tot, Drafts |
| 15 | Capture lands in the wrong place | Logseq, OmniFocus 4, Things watch, Apple Quick Note (new vs resume) | several | logseq #11464; AS OmniFocus 4; MPU 27293 |

### Top 15 most-requested capture features

| # | Request | Asked by users of | Evidence / count |
|---|---|---|---|
| 1 | Typing possible in under a second: open a minimal editor first, load the rest after | Obsidian, Notion, Logseq, Roam | Obsidian 57450 (122 likes), 27985 (29), 48920, 91272 |
| 2 | A system-wide hotkey that opens a small capture field without the full app | Logseq, Bear, Obsidian, OmniFocus, Things | Logseq 12645 (18 votes), 3687 (16); Bear 18904 (11 likes); Obsidian 43424; Omni 36488 |
| 3 | Home-screen, lock-screen and watch capture buttons | Obsidian, Logseq, Keep, Drafts Mac, Things | Obsidian 14893 (30 likes); Logseq 5762 (26 votes); AS Keep |
| 4 | Capture window that works over full-screen apps and video calls | Logseq, Bear | Logseq 12645, 12200 |
| 5 | Append to today's note or one running log with a timestamp, no file choice | Obsidian, Logseq, Bear | Obsidian 48920, 21808; Logseq 12645; Bear 15492; HN 39434635 |
| 6 | Link to the source (page, app, selection) attached automatically, from the keyboard too | Apple Quick Note, Things, Obsidian | MPU 42933; AS Things iOS; HN 27820000 |
| 7 | Tags, links and fields with autocomplete inside the capture field, optional | Logseq, Tana, Things, OmniFocus | Logseq 12200; Tana [snippet]; KM forum 12588 |
| 8 | Better natural-language dates and routing typed inline | Things | AS Things Mac (v7); KM forum 12588 |
| 9 | A way to switch every automatic trigger fully off | Apple Quick Note, SideNotes | MPU 31140; AS SideNotes |
| 10 | Undo, trash or version history for scratch text | Tot, Apple Notes, Keep | AS Tot Pocket; AS Apple Notes |
| 11 | Sync of scratch notes across devices | SideNotes, Antinote, Raycast Notes | AS SideNotes; Product Hunt [fetch]; Reddit [snippet] |
| 12 | Voice capture with transcript, original audio kept, rewrite level chosen | Voice tools, Obsidian | HN 32249550; AS AudioPen; Obsidian 14893 (audio button) |
| 13 | A fast processing pass with a visible unprocessed count | Drafts, Obsidian | Drafts 12428; Obsidian 21808 (19,870 views); AS Drafts Mac (badge) |
| 14 | A persistent floating or menu-bar note that stays over the work, translucent | Bear, Obsidian, iPhone Quick Note | Bear 15492 (9 likes), 17259; Obsidian 43424; MPU 44358 |
| 15 | Screenshot and share-sheet capture into the same inbox | Things, Tot, Roam, Logseq, Obsidian | AS Things iOS; AS Tot Pocket; AS Roam; logseq #9433 |

### What users love and say they would not give up

| # | Loved | Products | In their words |
|---|---|---|---|
| 1 | A blank page at once, no decision first | Drafts, Tot, Scrap Paper, Mem (2021) | "I don’t have to think upfront about workflows" (AS Drafts iOS) |
| 2 | One global key, in and out, place kept | Tot, Things, Drafts Mac, OmniFocus | "Bam, press the hotkey, type, hotkey, done." (AS Tot Mac) |
| 3 | An inbox that lets the thought go | Things, OmniFocus, Drafts | "Being able to jot down a thought and process it later (in your inbox) is a game changer." (AS Things iOS) |
| 4 | Staying on the current task | Drafts, Things | "Normally I'd get sidetracked by them." (AS Drafts Mac) |
| 5 | Capture from the wrist or by voice away from the desk | Drafts, Whisper Memos, Voicenotes, Letterly, Things via Siri | "The watch integration is brilliant." (AS Whisper Memos) |
| 6 | A fixed, known place for scratch text | Tot, Scrap Paper, SideNotes | "I know where to go, and when I need those notes, I know where to find them" (AS Tot Mac) |
| 7 | Limits that force emptying | Tot | "The constraint of seven pages, it turns out, is a feature." (AS Tot Pocket) |
| 8 | The corner as a mouse route | Apple Quick Note | "Can’t be any easier than that." (MPU 44338) |
| 9 | Page link and highlight that persist | Apple Quick Note | "being able to directly return to your note from the page is impressive" (MPU 27293) |
| 10 | Routing to other apps after capture | Drafts | "one universal surface for note capture" (HN 49244242) |
| 11 | A note that stays visible but quiet over the reading or video | Raycast Notes, SideNotes | "helps the note receed into the background while I’m reading something else" (Bear forum 17259) |
| 12 | A count of what is waiting | Drafts | "that little red badge motivates me" (Drafts forum 12428) |
| 13 | Sync that is never noticed | Tot, Drafts, Reflect, Things | "the nearly instantaneous iCloud syncing across devices" (AS Tot Pocket) |
| 14 | Chat-like stream to oneself | Strflow, and home-made versions (email, WhatsApp, Discord to self) | "I like the chat-like approach" (AS Strflow); HN 46234586, 46747278 |
| 15 | Plain files or export, so the notes outlive the app | Obsidian, Drafts | "in 10 years this product will be defunct, while markdown will stil…" ([HN 33198482](https://news.ycombinator.com/item?id=33198482)) |

### Why captured notes go unused, in users' words

| Reason | Words | Source |
|---|---|---|
| Processing needs energy that is gone by evening | "Often, I find myself too exhausted at the end of the day that I just want to close the computer and call it a day. Then, they start to pile up." | [Drafts forum 12428](https://forums.getdrafts.com/t/12428) |
| Capture only postpones the work | "Recording the thought or idea is the easy part, but it only defers the action." | [HN 46217964](https://news.ycombinator.com/item?id=46217964) |
| Never seen again once written | "if you can’t find it (or simply never see it after you write it), you’re really just hoarding" | Drafts forum 12428 |
| Looking back costs too many clicks | "I never looked back at what I'd written previously: opening a bunch of files was too tedious to ever do unless I was explicitly looking for something." | [HN 39434635](https://news.ycombinator.com/item?id=39434635) |
| The context stayed in the head | "When writing down notes I always have that required context in my head but I didn't capture that as well." | [HN 34186375](https://news.ycombinator.com/item?id=34186375) |
| Snippets without context | "an assortment of snippets with no context, organization, or urgency, often left to be rediscovered and decrypted months later" | AS SideNotes |
| Volume | "over time, the sheer volume becomes unmanageable and —for me— useless" | [Obsidian forum 115660](https://forum.obsidian.md/t/115660) |
| More goes in than comes out | "I tend to produce more than I consume." | HN 34186375 |
| Uncategorised means invisible | "if I don’t categorize them, I know I’ll never look at them again" | [Obsidian forum 89221](https://forum.obsidian.md/t/89221) |
| The quick-note folder is an inbox nobody owns | "Too many quick notes is like an overflowing Inbox." | [MPU 44338](https://talk.macpowerusers.com/t/44338) |
| No daily place to revisit | "I never revisited these notes. The most important thing is having a dedicated system that you revisit daily" | [HN 18838496](https://news.ycombinator.com/item?id=18838496) |
| Not searchable | "You almost never read your paper notes because you quickly can't search them." | [HN 23893805](https://news.ycombinator.com/item?id=23893805) |
| Hoped-for later use does not come | "I rarely look back to stuff I've saved" | [HN 44505898](https://news.ycombinator.com/item?id=44505898) |
| The capture app is not the notes app, and the move never happens | **[snippet]** Obsidian users who capture in Keep or To Do say they tend never to get to the transfer | forum.obsidian.md search result |

What the people who do use their captures describe: a fixed review slot (every morning, Obsidian 115660 #13; monthly with ruthless deletion, #2), an inbox defined as "untagged means unreviewed" with a badge (Drafts 12428), three random notes shown each day ([HN 44405286](https://news.ycombinator.com/item?id=44405286)), and one scrolling dated file where last week is in view (HN 39434635).

### Surprising and minority views

- **Unread notes are fine.** "the (almost-)never-read captured content induces two substantially different emotions in me: * safety * joy" ([HN 44403148](https://news.ycombinator.com/item?id=44403148)). "It’s perfectly ok if the vast majority of your writing ends up as temporary scratch notes. There was value in writing it down at the time." (Obsidian 89221)
- **Friction on review is wanted.** "This obviously takes time and effort. I see this as a feature: over time you stop yourself capturing every thought." (Obsidian 115660). Paper slips: "by the time I review/process the paper sometimes the idea ends up in the trash. I like the delay." (MPU 29775)
- **But friction on capture is not "small".** "The tiny bits of friction with other quick-capture systems I've tried add up to a substantial "loss factor" over time." ([HN 46234586](https://news.ycombinator.com/item?id=46234586)). "If capture isn’t one gesture, it doesn’t happen." (Obsidian 115660)
- **Distrust of AI sorting, from the capture enthusiasts themselves.** "For the love of god don’t have an AI review your thoughts." (Obsidian 115660). On Mem: note-taking "is (in my experience) largely useful because the process is manual" (HN 50529868). The opposite also appears: a Drafts user has "a script / ai post processing" file tagged lines into Obsidian (AS Drafts iOS, 5★ 2026-04), and an HN commenter wants a tool that "auto-magically tags + adds metadata to everything" ([HN 33198718](https://news.ycombinator.com/item?id=33198718)).
- **Fewer slots, not more.** Tot's seven pages are praised more often than criticised in the reviews read.
- **ADHD.** Capture tools are praised for stopping the detour ("Normally I'd get sidetracked", Drafts; "The ADHD Tamer", Things). The failure is later: "every attempt, over decades, from pen and paper to Obsidian to Notion, has ended in a mess that becomes unusable" (Obsidian 89221, 2,541 views). A scatterbrained SideNotes reviewer: "if I don't immediately write down important thoughts/reminders…goodbye forever." One Drafts reviewer with a brain injury rates any pop-up before the cursor as a reason to leave.
- **Students.** One Tot page per class, erased each day (AS Tot Mac). Drafts in lectures: "The lightweight UI is great for quick note-taking in cass." (AS Drafts Mac). A translucent note over a lecture video keeps attention on the video (Bear forum 17259). Lost lecture notes are the harshest reviews: "about an hour worth of pilot school notes disappear" (AS Apple Notes).
- **One tool per stage.** "What people normally try to accomplish with a note app should actually be like 4 - 5 different apps" with a separate "App for capture and inbox" ([HN 23893588](https://news.ycombinator.com/item?id=23893588)).
- **Existing chat or mail as the capture surface.** Notes emailed to self and filtered (HN 46234586); a WhatsApp group of one bridged to Markdown ([HN 46747278](https://news.ycombinator.com/item?id=46747278)); a Discord DM (AS Strflow).
- **Speaking distorts the thought for some** (HN 34186261), while others want no screen at all ("a screenless, voice-only experience", AS AudioPen).
- **Fear of the app dying.** Mem's shutdown thread and "until you've experienced a startup shutting down the product that you built your whole knowledge repo around" (HN 33198482).

### Sources that refused, and claims resting on snippets

| Source | What happened | Effect |
|---|---|---|
| Reddit (r/macapps, r/ObsidianMD, r/Notion, r/productivity, r/PKMS, r/thingsapp, r/ADHD) | old.reddit.com redirects to login, www `.json` returns 403, the fetch tool refuses the domain, the Pullpush archive did not answer; a try at third-party Reddit mirrors was blocked by the session's permission rules and not pursued | No Reddit text read. Student and r/ADHD voices are under-represented |
| Apple Support Communities (discussions.apple.com/thread/253323605) | Redirects to support.apple.com | Quick Note hot-corner complaints there are **[snippet]**; MPU 31140 and HN 34200417 carry the first-hand evidence |
| ideas.tana.inc/posts/192 | Timed out | Tana supertag-at-capture request is **[snippet]**, no vote count |
| Product Hunt (producthunt.com/p/raycast/raycast-notes) | Readable only through a summarising fetch | Raycast praise, platform requests and the five-note limit are paraphrased, **[fetch summary]** |
| Cultured Code support article 2249437 | Search snippet only | Autofill freeze is **[snippet]** |
| Raycast | No public forum; feedback lives in Slack | Raycast Notes row is thin: one detailed forum post, GitHub counts, Product Hunt summary |
| Alfred forum, Heptabase, Capacities feedback board | Not read or nothing found | No findings claimed |
| App Store feeds | Only the latest 500 "recent" and 500 "helpful" US reviews per app; Mac apps return few votes | Weights are relative to that sample |

Snippet-only claims in this document: Apple forum hot-corner complaints; Things Autofill freeze; Tana supertag recall and "cannot tag from Tana Capture"; Raycast free-tier limit and platform requests; Antinote requests (font size, sync, other platforms); Obsidian daily-note capture bug (forum 112619); Obsidian users never transferring notes captured in Keep; Notion third-party capture apps' stated motive.

## 10. Evidence: Learner feedback: notes while studying, recall tools, study planners and trackers

Research date 2026-12-21. Evidence only; no design.

### How this was read, and what it cannot say

| Source | How it was read | Volume |
|---|---|---|
| US App Store reviews | Apple's public review feed, per app: up to 300 most-helpful + 200 most-recent reviews, read as raw text | 37 apps, about 12,900 reviews |
| Hacker News | Algolia API, full comment text of 44 threads plus phrase searches | about 7,000 comments |
| Discourse forums | Public JSON of forums.ankiweb.net, forum.obsidian.md, forum.freecodecamp.org, community.deeplearning.ai | searches + single posts |
| GitHub | Issues API with reaction counts (Anki, obsidian-spaced-repetition) | 2 repos |
| Feedback board, Trustpilot, arXiv | Through a page summariser, so **paraphrase only** | 3 pages |

- **Reddit was not read at all.** Every route was refused (see the last section). Nothing below rests on Reddit, which leaves r/GetStudying, r/Anki, r/ADHD, r/medicalschool and the like unrepresented. HN skews to adult, self-paced, technical learners; App Store reviews skew to students on phones and tablets.
- Citation shorthand. `AS <app> #<review id>` is a review on `https://apps.apple.com/us/app/id<APPID>?see-all=reviews` (app ids in the table below; Apple gives reviews no permalink). `HN <id>` is `https://news.ycombinator.com/item?id=<id>`.
- `vN` after a review is its helpful-vote sum. "n/N" counts are regex matches over the sample: rough, for ranking only.
- Weight: **dominant** (many independent reports or a top-voted item), **several** (3 to 10), **once**.
- Quotes are verbatim from text read first-hand. Anything marked *paraphrase* or *snippet* is not.

App ids: Coursera 736535961 · Udemy 562413829 · LinkedIn Learning 1084807225 · edX 945480667 · Khan Academy 469863705 · Pluralsight 6737839588 · O'Reilly 881697395 · Kindle 302584613 · Apple Books 364709193 · Readwise 1476885528 · Reader 1567599761 · Zotero 1513554812 · LiquidText 922765270 · MarginNote 3 1348317163 · Goodnotes 1444383602 · Notability 360593530 · AnkiMobile 373493387 · RemNote 1545429784 · Mochi 1507775056 · Quizlet 546473125 · NotebookLM 6737527615 · Shovel 1467742357 · My Study Life 910639339 · YPT 1441909643 · Study Bunny 1478345385 · Forest 866450515 · Structured 1499198946 · Motion 1580440623 · Toggl 1291898086 · Otter 1276437113 · Granola 6739429409 · Turbolearn 6502794561 · Coconote 6479320349 · Flipd 1071708905.

### Per product: course platforms and video notes

| Product | ± | Theme | Evidence | Source | Weight |
|---|---|---|---|---|---|
| LinkedIn Learning | − | Notebook exists on web, missing in the app | "The biggest flaw is in the app you don't have access to the notebook feature which you can get through your desk/laptop's browser. I really love taking notes as I go through the lessons" | AS #7042681673 | dominant (v67, the most-voted review about notes across the course apps) |
| LinkedIn Learning | − | Watch or write, never both | "You can watch training videos or take notes, not both at the same time." | AS #4343648361 | several (11/414 mention split view or PiP) |
| LinkedIn Learning | − | Pausing to write costs several taps | "Having to use multiple taps to pause and start a restart a paused video is infuriating if you're trying to take notes." | AS #8330487805 | once |
| Udemy | − | No split screen; switching to a notes app crashes the player | "I downloaded this app to be able to watch courses on video on the left and take notes on the right - but YOU CANNOT" · "Every time I switch between this app and my note taking app, Udemy crashes." | AS #3445032363, #7974903683 | several (15/300) |
| Udemy | − | Web notes and bookmarks do not reach the phone | "there doesn't seem to be any way to bookmark in the iOS apps or see your bookmarks and notes you add from a computer web browser" | AS #5038147635 | several |
| Udemy | − | Nagging to schedule study time | "constant requests to schedule time to set alerts for each course ... with nagging reminders to allow notifications" | AS #9959261427 | once (a second review calls the app "Designed to sell you courses", #4312221997) |
| Udemy | + | Own pace, revisit after finishing | "I can complete them at my own pace without the stress of deadlines and even if I finish a course I can always revisit later" | AS #6862232500 | several |
| Coursera | − | Notes and assignments locked once access ends | "my access to the previous courses has become locked. I'm hoping to retrieve my assignments and the notes I saved." | community.deeplearning.ai/t/11247 (600 views, unanswered in the fetched post) | once here; the 2016 old-platform shutdown drew 266 HN comments, mostly about bulk-downloading before the deadline (HN 11881767) |
| Coursera | − | Notes plus watching is not learning (a learner says so) | "learners are kidding themselves if they think writing notes and/or just watching is enough" | AS #11760455517 | once |
| Coursera | − | Billing after completion; support | 78 of 184 low-star reviews in the sample mention charges or refunds. Trustpilot: 1.2/5 over 1,503 reviews, 81 % one-star, almost all billing and support; nothing on notes or deadlines (*paraphrase of page summary*) | AS sample; trustpilot.com/review/coursera.org | dominant |
| Coursera | + | Soft deadlines that push without punishing | "the quizzes' deadlines are set for encouragement and keeping you in track rather than killing you over missing out" | AS #5804302295 | several |
| edX, Pluralsight, O'Reilly | − | Losing your place in a video or book | "the ability to know where you left off in a video lecture. It is crucial." (edX, v8) · "No bookmarking. Every time, I have to start a chapter from scratch" (O'Reilly) | AS edX #2269115880, O'Reilly #11874684231, Pluralsight #13717044042 | several (resume/bookmark: edX 24/447, O'Reilly 28/418) |
| O'Reilly | − | Player pauses when you switch to your notes; highlights vanish | "The newest update pauses the book every time I go to my notes" · "my highlights went missing just minutes" | AS #8030868274, #6178357016 | several |
| Khan Academy | − | Nothing brings finished units back | "Sometimes when I finish a unit, I do forget some of the information given, so it'd be nice to be reminded to review important concepts when KA recognizes I haven't taken the initiative to review on my own." | AS #2119468230 | once (v21) |
| Khan Academy | − | Streak visible on web, gone in the app | "we no longer see our consecutive days streak" | AS #2490120785 | once (v90) |
| YouTube note tools | − | No dependable timestamped notes anywhere | "we watched tons of online-courses/videos but there is no proper tool for video note-taking. It's stupid and wasting time to watch that video again to locate the exact time" · "YiNote has too many bugs. Painful to use." | forum.obsidian.md/t/15884 | dominant in that forum (38 likes; a plugin answering it, t/39308, 13 likes) |
| YouTube note tools | − | Unusable without keys | "The one thing I need before I would start regularly using it: Hot keys" (new note at a new timestamp, submit, pause/play) | HN 24580498 | once |
| YouTube summarisers | ± | Used to triage a watch-later pile, with jump-back wanted | "Would be awesome to ask "Is X also explained?" and get a little summary back with the timestamp so I can jump to that point in the video." | HN 37618546 | once |
| Any video course | − | Descriptive notes triple the time | "if a topic is 10 mins long, it would take me more than half an hour to watch it while making notes. Because of this my productivity has declined." | forum.freecodecamp.org/t/462729 (3,301 views) | several (also HN 34442627; Treehouse forum, *snippet only*) |

Not covered first-hand: Frontend Masters, ReClipped, Eightify-style extensions, Glasp (6 App Store reviews; the Chrome Web Store page was refused), Pluralsight (25 reviews, rating 1.42, about the app's basics).

### Per product: reading and annotation

| Product | ± | Theme | Evidence | Source | Weight |
|---|---|---|---|---|---|
| Kindle | − | Highlights are write-only | "I often highlight some sentences or paragraphs in Kindle books that I like, but I actually never look back at the notes I took." | HN 13465736 | dominant across sources (same sentence in Readwise reviews below) |
| Kindle | − | Highlighting takes too many taps; copy is blocked by highlight | "It should not require 3 clicks to apply yellow highlighting" | AS #13124850869 (v18); #10434489024 (v99) | several |
| Apple Books | − | A reading streak that ended reading | "I had a nearly 300 day streak ... I started reading at 11:57 PM, and by the time I was reading for 5 minutes, it was 12:02AM and I technically missed a day. ... I stopped reading after that and haven't picked up the iPad to read a book in almost 2 years" | HN 31967751 | once, vivid |
| Readwise | + | Daily resurfacing fixes the never-reviewed pile | "even though I often highlight, I very rarely go back and look at them. ... With readwise, I am reminded everyday of all these great ideas." | AS #5879744058; also #12286230275, #5935827089 | dominant praise (102/218 reviews touch review or retention) |
| Readwise | − | Price for "just" resurfacing | "In want universe is this app worth $8 a month?" | AS #9769731741, #7172293159 | several |
| Readwise | + | A missed day can be repaired | "Readwise allows you to "recover" your streak if you miss a day for whatever reason." | HN 31991635 | once |
| Reader | + | Export to one's own Markdown is the reason to stay | "The killer feature is exporting highlights to Obsidian for me though." | HN 34007166; also 34017696, 34009561 | dominant praise in the launch thread |
| Reader | − | Lock-in fear; export not granular enough | "I'm interested in avoiding lock-in, and would love to be able to export every note as an individual markdown file" · "I've been burned so many times" | HN 34007892, 34008702, 34007840 | several |
| Reader | − | No reading stats, streaks or goals | "I deeply miss being able to see my reading progress, streaks, goals, etc for the year at a glance" | AS #12234693828, #12076512065; HN 34010838 asks for reading sessions (start, end) in the API | several |
| Reader | − | Slow, buggy | "The home screen and daily digest is basically unusable due to how slow it is" | AS #11469997590, #12427542059, #12214533814 | several |
| Reader | ± | Becomes a junk drawer too, less so with a processing step | "it sadly and continually became a junk drawer" (of an earlier app; Reader's "baked-in processing workflow has helped me abate that some") | HN 34009796 | once |
| Notability | + | Audio tied to what you wrote | "the recording ability is the star feature of this app" · "I loved it because I could follow along with what the professor was saying and what I wrote as well." | AS #6525869609 (v19), #5437285247 (v17) | dominant (73/497 mention recording) |
| Notability | − | Sync point is off by seconds; recordings lost | "when I click on a note, I know to automatically hit the "rewind 10 seconds" button" · "Not only are my recordings getting deleted" | same two reviews | several (60 of 170 low-star reviews mention lost or deleted data) |
| Notability, Goodnotes | − | Paid app turned subscription | "Notability is now "free" but you'll have to buy a subscription to continue to enjoy the basic features" | AS Notability #7979718108; Goodnotes #10460090809 (v45) | dominant (about 70 mentions each) |
| Goodnotes | − | Wants Notability's synced audio; lost lecture notes | "Notability also has audio/note-taking syncing which is invaluable" · "I have lost important lecture notes and audio recordings multiple times" | AS #5962565781 (v76), #10987349802 | several |
| LiquidText | + | Excerpts that link back to the source | "The little arrow in front of every "takeaway" takes you to the original." | AS #3032768778; "completely changed the way that I study and read" #9785965769 (v38) | several |
| MarginNote | + | Video timestamps | "the only one that can TIMESTAMP VIDEOS!!!" | AS MarginNote 3 #11052132394 | once |
| MarginNote | − | Learning curve; lost documents | "Lost Documents because of complexity ... when it loses documents (with 100s of annotations), it's a no-go." | AS #7013217932; "Amazing with a Learning Curve" MN5 #11760498322 | several |
| Zotero | − | Notes made on desktop do not render on iPad; no Pencil | "I can't properly view formatted notes created on the desktop version" | AS #14561785673, #13636936000 | several (thin sample, 119) |
| Hypothesis | − | Annotations bound to a URL you do not control | "you can't edit or have any control over the URLs that the annotations are based on" | HN 23575161 | once |

### Per product: recall and review

| Product | ± | Theme | Evidence | Source | Weight |
|---|---|---|---|---|---|
| Anki | − | A break turns into a wall of reviews, then quitting | "Daily review limits were introduced after observing many users returning to Anki after a break, being overwhelmed by the number of pending reviews, and giving up on the program completely." (maintainers) · "A backlog would break the habit for me making me unlikely to return." | forums.ankiweb.net/t/7646/25; HN 39169751, 35517587, 22494348 | dominant |
| Anki | − | Burnout from over-adding or over-sized cards | "I'm about to throw in the towel because I can't keep up with the reviews anymore. Yesterday I reviewed 1671 cards which took me all day" · "The biggest failure mode is adding to many notes at once, which leads to non obvious increased future workload." | forums.ankiweb.net/t/7502; HN 39169205, 24880081, 24879930 | dominant |
| Anki | − | Capture is slow at the moment of interest | "I like to make a card as soon as I come across something interesting, but the delay to get Anki started, and to create the card, etc just makes it frustrating." | HN 22493174 | several |
| Anki | − | Complexity, sync, lost media | "Overly complicated and unintuitive." · LaTeX: "after hours of trying to get this feature to work ... I gave up" | AS #5238884316, #9663596349, #5160696166 | dominant in App Store low ratings (192 of 451) |
| Anki | ± | Streak add-ons motivate and turn toxic | "the existing implementations can be toxic - users get overly disappointed when they miss a day for some reason, and feel inclined to do things like set the date back in time and/or do single-card reviews to maintain their streak." | github.com/ankitects/anki/issues/4085 (17 reactions, open); forums.ankiweb.net/t/62943 asks for daily and weekly goals instead | several |
| Anki | + | Open data; it works | "Open source guarantees your data won't be gone and/or unusable when the company goes bankrupt" · "Anki gave me a new approach in college that allowed me to stay in my program" | HN 35520063; forums.ankiweb.net/t/68610/15 | dominant praise |
| Anki | ± | Own cards vs premade: no agreement | "The actual act of creating the cards is also useful to the learning process." vs "The time spent on making cards is better spent on studying." (med student) | HN 22500108 vs 35513114 | several each |
| Obsidian spaced-repetition plugin | − | Old algorithm; no daily limit; cards locked until due | Issues by 👍: modern algorithm #516 (50), FSRS #748 (38), hour-level scheduling #503 (30), export to Anki #27 (21, open), daily limits #505 (14, open), view cards at any time #568 (14) | github.com/st3v3nmw/obsidian-spaced-repetition/issues | vote counts |
| RemNote | + | Notes and cards in one act | "I love being able to do my notes and create flashcards at the same time." | AS #13169409532 | several |
| RemNote | − | Feature churn, AI pushed and metered | "they roll new features out that are super buggy ... also the new ai is just obnoxi[ous]" · "the fatigue is real" | AS #12157154653, #14465206017, #14710978136 | several |
| RemNote | req | Users of a notes-plus-cards tool vote for a calendar and a study plan | Calendar Feature 528 · Calendar Notifications & Reminders 390 · Incremental reading 196 · Sync Google Calendar with dates 195 · Kindle Integration 108 · Study Plan linked to Calendar in Daily Notes 100 (*titles and counts as reported by a page summary*) | feedback.remnote.com | vote counts |
| Mochi | − | Retyping source material into cards | "I'm copying text from already printed materials, pasting it into the card, and formatting it so that it is readable. Some useful information from the original is lost, along with being time consuming." | AS #12472233483 | once |
| Quizlet | − | Learn mode moved behind a paywall (2022) | "The Learn feature was amazing ... And now to find that I can only do five rounds for free?" | AS #9036189215, #8946490769 (v98), #8805036854 (v37) | dominant (99 of 180 low-star reviews) |
| NotebookLM | + | Answers only from your own sources; audio overviews | "UNLIKE CHATGPT, IT WILL NOT PULL SOURCES OUTSI[DE]" · "turn any textbook chapter into a podcast" | AS #13391081326 (v11), #12811160900 (v44) | dominant praise; only 3 of 62 low-star reviews raise accuracy |
| NotebookLM | ± | Trust is assumed, not checked | "they are able to process all of the information given so I don't have to worry about something being left out" | AS #13532135372 | once |

### Per product: planners and trackers

| Product | ± | Theme | Evidence | Source | Weight |
|---|---|---|---|---|---|
| Shovel | + | Knows how long things take; calms | "It also takes into account how long an assignment will take which is what sets it apart for me." · "It's really helped me feel calmer knowing that everything has it's time to get done." | AS #4859977486, #6555195644 | several (small sample, 52) |
| Shovel | + | Speaks to the working student | "gives me, a grad student with a full time job, hope I can get everything done without any of my work suffering" | AS #9929757400 | once |
| Shovel | − | Hours of setup, then a server fault hides it | "not even being able to see all the info that I took hours to set up this week" | AS #6480537903 | several |
| My Study Life | − | A 2024 redesign erased data and added a paywall | "The update erased ALL of it." · "nothing syncs between the mobile and web accounts, and all of the new features are locked behind a paywall" | AS #11617379475, #12951552896, #11613256091, #11611406197 | dominant (192 of 412 low-star) |
| YPT | + | Seeing real hours; peers | "really realize how much time I really study" · "this is really about seeing what I'm doing and when and where I can do better" | AS #14042266019, #11103493348 | several |
| YPT, Study Bunny, Forest | − | Forgetting to start, and no way to add it later | "sometimes I begin studying and forget to turn the timer on" (YPT) · "I can't log the previous one without jeopardizing the current one" (Study Bunny) · "sometimes I forget to plant a tree before I begin" (Forest) | AS YPT #10635358369, Study Bunny #10294114081, Forest #6771977141 | several (one or two per app, every timer app) |
| YPT | − | Redesign made it cold | "it feels a lot more cold and clinical :((" | AS #13030991994 | once |
| Study Bunny | + | Works for ADHD; a streak that pulls | "I have severe ADHD, and this is the first app that has actually helped me." · "it's made me get on even when I don't feel like studying for the sake of my streak" | AS #5781626980, #11318069809 | several (ADHD 10/464) |
| Study Bunny | − | Ads inside a focus tool | "every time you open the app to see how much longer you have on the timer there is an ad!" | AS #11729976834 | dominant (48 of 64 low-star) |
| Forest | + | A stake you can see | "This app gives me a time limit that has a tangible consequence for breaking" (ADHD) | AS #9293210464 (v62) | dominant praise (ADHD 31/484) |
| Forest | − | Countdown only, no pause, punishes legitimate phone use | "the ability to pause that timer ... more of a stopwatch since it would be counting time forward" · "so you don't have to feel bad about killing a cute little tree when you actually legitimately needed to use your phone" · "as a student I don't always know how long homework will take" | AS #3608668669, #3369609280, #7030138891, #5033008215 | several (stopwatch 12/484); the stopwatch shipped after "years" of asking |
| Toggl (study use) | + | Idle detection asks instead of guessing | "if you get up from your work and forget to time out, it will separate that time and ask you when you come back if it should count that time or not! That has been a game changer for me!" | AS #7995106026 | several (forgot/edit 19/474) |
| Toggl (study use) | + | A weekly report turns slow days into visible progress | "seeing the progress I was making through their weekly emailed reports helped me realize that my slow daily progress was making a huge difference" | AS #13402019315 | once |
| Structured | + | The ADHD favourite: day as a timeline, plus an inbox | "have probably spend hundreds of $$ on planners just to use them for a few weeks and then forget they exist ... This app is finally a Planner I won't forget about." | AS #8490709607 (v45), #9048390119 (v94) | dominant (ADHD 81/490) |
| Structured | − | One slip means re-timing the whole day by hand | "why not let me simply drag my 30 minute 5pm task down to my 2pm slot and bump everything back" · "It happens quite often that I run behind with a task and I wish I could snooze it ... and that all the following tasks would be moved" | AS #9393196678 (v21), #6804458667 | several |
| Motion | + | Shows that the day does not fit | "I have ADHD and I tend to overschedule myself, thinking that "of course, I can finish all of these things in one day!" With Motion, the AI scheduling has been eye opening" | AS #12282443879 | several |
| Motion | − | Dumps tasks into slots; heavy setup; billing | "The AI just dumps tasks into available timeslots without optimizing my schedule ... I end up manually re-organizing everything" · "the worst app imaginable for ADHD just because it is comically complicated to set up" · a student cannot give subjects their own blocks | AS #11734069974 (v7), #11040928632, #11203815561 | dominant (76 of 140 low-star mention billing) |
| Flipd | − | Features moved behind premium one by one | "I watched over time as they slowly hid more of their features under the premium subscription." | AS #5739005339 (v13) | several |

Not covered first-hand: Athenify (no ratings on the US store), Reclaim (no on-theme comments in its HN thread), StudyTogether/StudyStream (30 reviews, about cameras and paywalls), Notion student templates.

### Per product: AI lecture and meeting notes

| Product | ± | Theme | Evidence | Source | Weight |
|---|---|---|---|---|---|
| Turbolearn, Coconote | + | Freed to listen | "the majority of my time is spent absorbing the professor's lectures, rather than frantically scribbling down something that half the time I cannot understand" · "I can fully listen and not worry about catching EVERY tiny thing because I can go back" (ADHD) | AS Turbolearn #11564088212; Coconote #12594507857 | dominant praise |
| Turbolearn, Coconote | − | Trial-to-annual billing traps | "charged for the full year's subscription—something I did not authorize" | AS Coconote #13176401794; Turbolearn #11917449715, #14632004376 | dominant (85 of 164 and 36 of 77 low-star) |
| Coconote | − | Recording cut off; no jump from a bullet to the audio | "It would be amazing if you could click on a bullet within the note and it takes you to that particular part in the recording so you can relisten." | AS #11423575069 (v21) | several |
| Coconote | ± | Uncritical trust | "knows important and essential from extra fluff since AI is all-knowing" | AS #12594507857 | once |
| Otter | + | Scroll back to what you missed | "I could simply scroll up the transcript and read verbatim what I had missed" | AS #11162855262 (v31) | several |
| Granola | + | Present in the room; or absent on purpose | "Ability to pay attention and look people in the eye while the notes are being taken care of" · "I love it I don't have to be present mentally" | AS #13762981262, #14561439723 | several |
| All four | gap | "I learned nothing" complaints | **Not found** in App Store reviews or HN. In the samples, accuracy is raised in 13/164, 4/77 and 15/105 low-star reviews; the rest is billing. The complaint may live on Reddit, which was not read. | AS samples | absence noted |

### Top 15 pain themes

Ranked by breadth across products, then by weight.

| # | Pain | Hits | Weight |
|---|---|---|---|
| 1 | Review debt: a few missed days become an unpayable queue, and people leave for good | Anki, WaniKani (HN 35517587), Obsidian SR plugin, Readwise streak | dominant; Anki's maintainers built daily limits because of it |
| 2 | Captured and never seen again: highlights, pads, bookmarks, watch-later | Kindle, Apple Books, paper, link savers, Reader | dominant; stated as the reason Readwise exists |
| 3 | A tool holding study material changes its price or model | Quizlet, Notability, Goodnotes, My Study Life, Flipd, RemNote, Turbolearn, Coconote, Motion | dominant in low-star reviews of all nine |
| 4 | Notes, recordings or schedules lost by sync or an update | Notability, Goodnotes, My Study Life, MarginNote, O'Reilly, AnkiMobile | dominant (Notability 60/170, My Study Life 29/192 low-star) |
| 5 | No room to write beside the video; notebook missing on mobile; switching apps pauses or crashes the player | Udemy, LinkedIn Learning, edX, Khan, O'Reilly | several per app (45 split-view mentions over five apps; top-voted LinkedIn note review) |
| 6 | Streak breaks at midnight, then abandonment; or the streak is gamed | Duolingo, Apple Books, Anki add-ons, Melodics, Wordle (HN 31966919) | dominant in that thread; confirmed by Anki's maintainer |
| 7 | Notes multiply watch time; pausing kills pace | any video course (fCC, HN 34442627), LinkedIn Learning | several |
| 8 | Notes and work trapped in the course platform when access ends | Coursera, deeplearning.ai; feared for Readwise and Reader | several; one large historical event |
| 9 | Forgot to start the timer, and the session cannot be added afterwards | YPT, Study Bunny, Forest, Toggl | several, in every timer app |
| 10 | Cannot return to the exact moment: no timestamps, or they are off | Obsidian, YiNote, Coconote, Notability, YouTube summarisers | several; top-voted where asked |
| 11 | Getting material into review form is slow | Anki, Mochi | several |
| 12 | One slip breaks the day's plan; re-timing is manual; auto-schedulers shuffle blindly | Structured, Motion, cohort MOOCs (HN 8221504) | several |
| 13 | Setup and complexity before any value | Anki, MarginNote, RemNote, Motion, Shovel | several to dominant |
| 14 | Rigid focus timers: countdown only, no pause, phone lock punishes study on the phone | Forest, Flipd, YPT (AS #13233339075), Study Bunny | several |
| 15 | Losing your place: no resume point, no bookmark inside a course | edX, O'Reilly, Pluralsight, Udemy | several (resume/bookmark mentions: O'Reilly 28, edX 24, Udemy 19) |

### Top 15 most-requested features

| # | Request | Where asked | Weight |
|---|---|---|---|
| 1 | A calendar, reminders and a study plan inside the notes-and-review tool | RemNote board | 528 · 390 · 195 · 100 votes (*page summary*) |
| 2 | A modern review schedule (FSRS) | Obsidian SR plugin #516, #748 | 50 · 38 👍 |
| 3 | Hotkey for a timestamped note, click to jump back | Obsidian forum t/15884; HN 24580498; Coconote #11423575069 | 38 likes; v21 |
| 4 | Notes beside the video on every device: split view, PiP, the web notebook in the app | LinkedIn Learning, Udemy, edX, Khan | v67 review; 45 mentions |
| 5 | Protection from review debt: daily limits, freeze days, catch-up mode | Obsidian SR #505 (14 👍, open); HN 39169751; Anki forum | several + maintainers |
| 6 | Goals that tolerate off days in place of a strict streak: weekly targets, rolling average, repair | Anki #4085 (17 reactions); forums.ankiweb.net/t/62943; HN 31969357 | several |
| 7 | Flexible time capture: add or edit a session afterwards, count-up stopwatch, pause, idle prompt | Study Bunny, YPT, Forest, Toggl | 19 mentions in Toggl, 12 in Forest |
| 8 | Export every note as one's own Markdown file; an API | Reader (HN 34007892, 34006804); Obsidian SR #27 export to Anki (21 👍) | several |
| 9 | Audio or recording synced to the notes | Goodnotes users asking for Notability's | v76, v38, v14 reviews |
| 10 | Bring reading sources in: incremental reading, Kindle, web highlights | RemNote board | 196 · 108 · 141 votes (*page summary*) |
| 11 | Resume where I left off; bookmarks inside a course | edX (v8), Pluralsight, O'Reilly, Udemy | several |
| 12 | Stats at a glance: progress, streak, yearly goal, session log | Reader (two 1★ reviews), HN 34010838, Khan (v90) | several |
| 13 | Move one block and the rest follows; snooze a task that ran over | Structured #9393196678 (v21), #6804458667 | several |
| 14 | Be reminded to review what I finished | Khan #2119468230 (v21); the Readwise promise | several |
| 15 | Cards or questions from my own notes without retyping | Anki forum t/27907 (16 likes); HN 22501327; Mochi #12472233483; YPT #10635358369 | several |

### What learners love and say they would not give up

| # | Loved | Product | In their words | Weight |
|---|---|---|---|---|
| 1 | My highlights come back to me daily | Readwise | "I am reminded everyday of all these great ideas" | dominant |
| 2 | My notes leave as my own files | Reader, Anki, Obsidian | "The killer feature is exporting highlights to Obsidian" | dominant |
| 3 | Tap a note, hear or see that moment | Notability, MarginNote, LiquidText | "the recording ability is the star feature of this app" | dominant |
| 4 | Listening fully because capture is handled | Turbolearn, Coconote, Otter, Granola | "I can fully listen and not worry about catching EVERY tiny thing" | dominant |
| 5 | A visible stake or companion for focus | Forest, Study Bunny | "a time limit that has a tangible consequence for breaking" | dominant, strongest among ADHD reviewers |
| 6 | The day as a visual timeline with an inbox for stray thoughts | Structured | "finally a Planner I won't forget about" | dominant (ADHD 81/490) |
| 7 | Seeing the real hours | YPT, Toggl | "really realize how much time I really study" | several |
| 8 | A plan that knows durations and so lowers anxiety | Shovel, Motion | "feel calmer knowing that everything has it's time to get done" | several |
| 9 | AI that answers only from my sources | NotebookLM | "IT WILL NOT PULL SOURCES OUTSI[DE]" | dominant |
| 10 | The timer forgiving a lapse | Toggl | "ask you when you come back if it should count that time or not" | several |
| 11 | Deadlines that nudge; self-pacing | Coursera, Udemy | "for encouragement and keeping you in track rather than killing you" | several |
| 12 | Free, simple active recall | Quizlet Learn before 2022, Anki | "it really helped me to internalize my vocabulary!" | dominant, voiced as loss |
| 13 | Keyboard-first reading | Reader | "I can do pretty much anything using the command palette and keyboard shortcuts" (HN 34007332) | once |

### Why learners abandon note-taking or a tracker, in their own words

| Reason | Quote | Source |
|---|---|---|
| Notes are never opened again | "I used to take notes on a pad, old school. Then I realized I never looked at them again." | HN 23854536 |
| The pile turns into a graveyard | "Your note pile ends up being a graveyard of stuff you don't even know you forgot" | HN 23606789 |
| Saving is not using | "In a year of use I think I only went back twice to find a link I saved." · "The problem is that I almost never come back to what I have saved." | HN 46835385, 46834559 |
| Review becomes a chore | "I have some cool decks, but I am terrible about reviewing them frequently. It just becomes another chore." | HN 22494348 |
| The queue after a break | "I still fell off the wagon after a few months, came back to a backlog in the thousands, and have had tremendous trouble getting back on the wagon." | HN 35517587 |
| The streak broke | "one day at 12:01am I lost a streak. That crushed me. From then on I haven't touched Dulolingo." · "once it's broken it can be a perfect moment for the user to churn" | HN 31969237, 31967460 |
| The streak replaced the goal | "I've broken 100+ day streaks twice now because I realized I was only putting in the minimum for the sake of the game." | HN 31967622 |
| Falling behind snowballs | "once I fall behind in the time sensitive classes I rarely manage to complete it on my own time. ... I throw my hands up and say screw it." | HN 8221504 |
| Notes slow the course to a halt | "I have been Stuck for about 2 months with an only course which is only 14 hours long" | forum.freecodecamp.org/t/462729 |
| The planner is forgotten | "use them for a few weeks and then forget they exist" | AS Structured #8490709607 |
| The tool took more time than the work | "I spent more time trying to make the app work for me than I did writi[ng]" | AS Study Bunny #10556624847 |
| The vendor changed the deal | "I guess I'll be going back to paper flash cards." | AS Quizlet #8971039849 |

### Surprising and minority views

Self-paced adults with a job:
- Time, not motivation, is the limit. "having a kid now, I can no longer" plough through big backlogs (HN 35520608). A grad student with a full-time job reviews a planner in terms of "hope" (Shovel).
- A weekly report was what made slow progress count for someone studying for a licensing exam (Toggl #13402019315). No reviewer described a session "counting" through a streak.
- Some stop pausing on purpose: "Now, I just watch the videos, acknowledging that I won't absorb everything and that I also need to work problems for long-term retention." (HN 34442627).
- Notes as an attention device, never an archive: "You will almost never revisit them in a meaningful way. It is better to just focus on using note-taking to pay attention." (HN 32229769); "I will never review my notes ... but I found that exam really easy the second time round" (HN 22326744); notes that "can literally be throwaway" (HN 23604204).
- The backlog number is the problem, not the backlog: "People focus way too much on the backlog - don't even look at it, just set your max cards per day to something you can actually DO" (HN 39193499); "The important thing is not that you consistently review, but that you consistently pick up reviewing again once you've stopped." (HN 35515362).
- Rituals named by learners, all after the session and all generative: "After each 2 hour module, write down your key takeaways of the trickiest part you learn and pause." (HN 22330727); write an exam on the material, "take the exam you created, first right after you're done with your learning session and then again the next day before you start" (HN 23844744); end of chapter, "go back and make long-form notes in markdown, then commit to a git repo" (HN 23596894).

People with ADHD:
- A timer must stay in sight. A browser-tab timer is "ADHD unfriendly because it is in the web browser. So now I need to open a browser and hunt down one tab among hundreds" (HN 35475331); "the ADHD version would be a physical egg timer you manually turn the dial on and can't lose sight of" (HN 35475376); a time-blind user asks for a timer in the window bar (HN 35471535).
- The timer's job can be to stop, not to start: after diagnosis, Pomodoro became "don't sit more than half an hour focused on one task without standing up" (HN 35478804).
- Fixed slots beat queues: "The only thing that worked for me (also ADHD) is to have fixed study sessions ... Beyond that, I wouldn't worry about backlog too much." (HN 35514246).
- External stakes work where private plans do not: "there's nothing stopping me from straying from that schedule only I have a stake in" (Forest #9293210464).
- Setup cost is disqualifying, and marketing to ADHD is resented: "Don't capitalize on us (ADHD folks)" (Motion #11688504825).
- Over-scheduling is the admitted failure, and being shown it is welcome (Motion #12282443879).

Other:
- An Anki-forum poster treats the review heatmap as a metric that replaces the goal (forums.ankiweb.net/t/1671/51).
- A medical student rejects the "make your own cards" advice outright (HN 35513114); another commenter says Anki "worked against" a spouse in med school because a deck cannot be finished in one sitting (HN 35514442).
- AI notes are praised for permitting inattention ("I don't have to be present mentally"), and trusted as "all-knowing"; neither reviewer sees a risk.
- Reader's own fans call an earlier read-later app a "junk drawer" and credit a forced processing step, not the highlights, for the difference (HN 34009796).

### Themes the brief asked about where evidence was thin

| Theme | What was found |
|---|---|
| Questions parked for later and never answered | Nothing first-hand. Nearest: an inbox for "fleeting thoughts" praised by ADHD users (Structured); scribbling tangents down to stay on task (HN 23604204). |
| Screenshots of slides, code, formulas | Split view wanted so an IDE sits beside the video (Udemy #3708809619); LaTeX in cards abandoned after hours (AnkiMobile #5238884316); flashcard images too big to capture (Goodnotes #12029609586, v115). No reports on slide screenshots. |
| Estimates of how long a module takes | Praised where a tool asks for durations (Shovel); "I don't always know how long homework will take" drives count-up requests (Forest #7030138891). |
| Hours tracked: anxiety or gaming | Motivating in every review found; gaming reported only for streaks. No anxiety reports about hour totals in these samples. |
| AI summaries distrusted by learners | Not found in reviews; see the AI table. |

### Learning-science findings that bear on the complaints

| Complaint | Finding | Citation |
|---|---|---|
| Typed notes become transcription | Laptop note-takers wrote more verbatim and did worse on conceptual questions. | Mueller & Oppenheimer (2014), *Psychological Science* 25(6), 1159–1168 |
| ...but the effect is not stable | Direct replication: performance "did not consistently differ" between groups, including a group that took no notes. A second replication (Urry et al., 2021, *Psychological Science*) found no conceptual difference. | Morehead, Dunlosky & Rawson (2019), *Educational Psychology Review* 31, 753–780 |
| Watching feels like learning | Short tests placed between segments of an online lecture reduced mind wandering, increased note-taking and improved final-test scores. | Szpunar, Khan & Schacter (2013), *PNAS* 110(16), 6313–6317 |
| AI takes the notes | 30 participants, three levels of AI help on lecture videos: fully automated notes gave the lowest post-test scores and were the most preferred; a mid level (live summary, own notes) scored highest. *Paraphrase of abstract.* | Chen, Ruan, Ju, Yap & Wang (2025), CSCW, arXiv:2509.03392 |
| Broken streaks end the habit | Seven studies: showing a broken streak lowers later engagement compared with an intact one, more so when the break is one's own fault, less when the streak can be repaired. | Silverman & Barasch (2023), *Journal of Consumer Research* 49(6), 1095–1117 |
| Re-reading notes vs recalling | Retrieval practice beat elaborative concept mapping on a delayed test. *Cited from memory, not re-read this round.* | Karpicke & Blunt (2011), *Science* 331, 772–775 |

### Sources that refused, and claims resting on less than a first-hand read

- **Reddit: refused everywhere.** `www.reddit.com/*.json` returned 403; `old.reddit.com` redirected to login; the search tool reports the domain as not accessible to its crawler; two public archives were down (503, 530). No workaround was pursued. Every subreddit named in the brief is therefore missing.
- **Chrome Web Store** (Glasp reviews): redirected to a consent page; not read. Other YouTube-note extensions were not attempted there.
- **Not attempted this round:** Google Play, Product Hunt, Zotero forums, Coursera's own community, a Readwise feedback board.
- **Read only through a page summariser (paraphrase, not quotes):** feedback.remnote.com titles and vote counts; Trustpilot's Coursera page (rating, distribution, themes); the arXiv abstract.
- **Search snippet only:** the Treehouse forum thread on constant pausing (teamtreehouse.com/forum/taking-notes-vs-following-along-in-a-code-editor-while-watching-videos); a Trent University study guide saying the same.
- **Cited from memory:** Karpicke & Blunt (2011). The page range for Morehead et al. (2019) is also from memory; journal, volume and finding were confirmed.
- **Thin or empty samples:** Athenify (no US ratings), Pluralsight (25), StudyStream (30), Glasp (6), Shovel (52), Mochi (48), Zotero (119); Frontend Masters, ReClipped, Eightify, Hypothesis, Reclaim and Notion templates have at most one comment each.
- Regex counts ("n/N") are over samples biased toward most-helpful and most-recent reviews; they rank themes, they do not measure them.
