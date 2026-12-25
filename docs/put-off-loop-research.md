# Put-off loop research: what the moves by hand really were, and what to build next

Written 2026-12-26 at `8a0c4028`. It follows `docs/next-features-research.md` and corrects two of its readings (§2.3).
Three questions: why sessions are moved so often, whether practice against watching deserves a feature, and whether Siri
can reach the planner.

Every fact is marked: **computed** from `plan.json` and `history.json`, **code** read in the source, **read** at its
source, **snippet** (search result only), **inferred**. The order in §1 is a judgement.

Built on 2026-12-26, in the owner's shape: rows 1, 2 and 4 of §1 as a put-off that grows (MAC-mark-grows,
MAC-mark-other-day, MAC-mark-put-off-step in `docs/specs/desktop-app-mark.md`), without "stop asking today".

## 1. The choice

| # | What | Size | Why |
|---|---|---|---|
| 1 | **A put-off that notices the second time.** From the second put-off of a session in a day, the reminder card offers three ways out beside "10 minutes": the next free study window today, the next free slot on a later day, and "stop asking today" | M | 41 of the last 100 steps set a start 20 minutes ahead or less; one pair of sessions was put off 18 times in six hours (§2) |
| 2 | **Put-offs in a row are one step of history** | S | They fill two fifths of the 100 steps Undo can reach (§2.2) |
| 3 | **Practice in the plan.** Mark a session as practice, show its share per course, and offer a practice session after a module that has none | M | A randomized study finds a large gain on the same day (§3); one coming course has 35 open sessions and one that names practice |
| 4 | **Say what a put-off costs** when it takes the session past the last study window or the day's end | S | Put-offs and shifts pass midnight in silence by rule (MAC-mark-past-midnight) |

Dropped: "lay out the next days" as a layout tool (§2.3), and Siri (§4). Take 1 and 2 together: they touch the same change.

## 2. Moves by hand are mostly put-offs

### 2.1 What the history shows

The 100 kept steps run from 17 to 26 December (all computed).

- 84 steps set a time. In **41** of them the new start is 20 minutes ahead or less: 18 move a pair, 23 one session.
- On 24 December the same two sessions were moved together **18 times between 13:35 and 19:47**, each time to a start 8 to
  18 minutes ahead. The first of them was started at 00:09.
- Of the 59 moves of one session, 52 stay within today and tomorrow. Only a few arrange a later day.
- The distance fits **Later** and **Shift later** on the Mac reminder card, whose choices are 5, 10, 15 and 30 minutes
  (code, `AppSettings.laters`). That the card made them is inferred: a step does not record which screen sent it.

So the push of what follows exists and was used. What is missing is any other answer: the card asks again in ten
minutes, and offers ten minutes again.

### 2.2 What it costs

- 41 of the 100 steps Undo keeps are put-offs. Older steps fold away sooner (HIS-limit-kept).
- Each one is a change of the plan, so a connected calendar is written again after it (code).
- The original time is lost. A session put off six hours counts as started on time.

### 2.3 Two corrections to the note of 25 December

- "71 of the last 100 steps are moves by hand" was read as a plan arranged by hand. About half are put-offs, so a tool to
  lay out several days answers the smaller half.
- "The typical start is within minutes of the plan" holds because the plan was moved to the person first. It is no
  sign of punctuality.

### 2.4 What rivals do

| App | What it does | Source |
|---|---|---|
| Sunsama | An overlap moves the other sessions on; meetings stay; what no longer fits leaves the calendar and stays on the list; one Undo; two switches | [help](https://help.sunsama.com/docs/usage-guides/timeboxing/auto-rescheduling), read |
| Sunsama, the request | 63 votes, 2020, done 2022: "shift all my remaining tasks for the day by 30 minutes instead of dragging each one individually" | [roadmap](https://roadmap.sunsama.com/improvements/p/shift-all-todays-future-events-by-x-minutes), read |
| Structured | 178 votes since 2023, not planned: "This is the only thing i get frustrated with on this app" | [feedback](https://feedback.structured.app/p/auto-move-tasks-when-overlapping), read |
| Alotis | Pushes the rest of the day; 3 ratings | [App Store](https://apps.apple.com/us/app/id1590967156), read |
| Tiimo | A request to shift the rest of the day | [board](https://tiimo.nolt.io/4281), snippet; the page refused |

learning-curve already has what these ask for. None of the pages read describes an answer to the repeated put-off. That is
a gap in what was read, not proof that no app has one.

### 2.5 Shape of the feature

- The count belongs to the server, so every client sees it. The free slot and the study windows already give the two
  times (`freeSlots`, code); no new placer is needed.
- "Stop asking today" keeps the session where it is and silences its reminder. Nothing is marked missed.
- No count is shown and no words judge, by the rule against nagging (REW-no-nudge).
- Open: whether a session put off to a later day should pull its course along. Free slot does not; start there.

## 3. Practice against watching

| Study | Design | Found |
|---|---|---|
| [Gold, Tjaden, Carvalho 2026](https://escholarship.org/uc/item/6vq9j198), read in full | Preregistered, randomized, 250 adults, mean age 39, a short Python lesson | Novel coding test: about 45 % after the video, 52 % after tracing code, 75 % after writing code (read off a chart; differences p < .001). Practice took no significantly longer than the video. The video group overrated itself |
| [Lekshmi-Narayanan and others 2025](https://par.nsf.gov/biblio/10632298), abstract read | Existing data of a school Java course online | **No** gain in learning outcomes found; more activities went with longer persistence |

The limits matter: one lesson of about five minutes, tested at once, with feedback on every answer. It says nothing about
weeks later, and the second study did not find the effect in a real course. It is enough to make practice visible and
easy to add, not to move sessions by it.

In the stored plan (computed, by session kind and by words in the text, so a rough count): the current course has 7 labs
in 38 sessions; the LLM course names practice in 1 of 35 open sessions and the Agents course in 6 of 26. Practical
Python cannot be counted this way, because its own name matches.

## 4. Siri and the calendar

- Apple's calendar schemas cover creating, updating and deleting an event
  ([domain](https://developer.apple.com/documentation/appintents/app-schema-domain-calendar), read). The
  [sample](https://developer.apple.com/documentation/appintents/integrating-your-calendar-app-with-apple-intelligence)
  names iOS, iPadOS and Mac Catalyst 27.3 (read).
- They are adopted in an app's own Swift code. The planner on a phone is a web page, and the native app is a Mac menu-bar
  app that is not Catalyst. So this needs an iPhone app first (inferred). Not now.

## 5. Questions for the owner, and limits

1. On 24 December, what would have helped after the second put-off: tonight, another day, or silence?
2. May "stop asking today" leave the session standing in the past until the evening, or should it move to the last
   window of the day?

Limits: ten days of one person's history, with holidays in them. The history does not say why a session was put off. No
feature here was tried as a prototype. The sweep of rivals was five pages, not a survey.
