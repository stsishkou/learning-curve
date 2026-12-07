# Session loop research: the brief before, the note after, and the hours that suit you

Researched 2026-12-05, 06:00–07:00 UTC (09:00–10:00 Europe/Minsk). The session started on `develop` at `e0ac9ba`;
`develop` moved to `7ef657f` meanwhile, and the line numbers cited were re-read at the end. The owner's uncommitted
plan data was read only through `GET http://localhost:3000/api/plan` and parsed by read-only
scripts in the session's scratchpad. Nothing in the app was changed, no non-GET request was sent, no MCP tool that
writes was called, and no plan data went into a web query.

This answers **X7** (the session brief), **X8** (a note after each session) and **X9** (personal rhythm) of
`docs/experience-review.md`. It does not repeat `docs/estimate-accuracy-research.md` (the stopwatch record, `MIN_LOGGED`,
the geometric mean, the reference class), `docs/growing-plan-research.md` (C5 landmark reviews, C6 spaced review of
finished courses, C12 baseline) or `docs/llm-integration-research.md` (MCP, a server-side model). It builds on them.

Legend: **(d)** = read on the page that owns the claim (the paper, its abstract in an index, the vendor's own help page);
**(s)** = a search snippet or a secondary page only; **(k)** = my knowledge, not re-verified today; **measured** = counted
from the owner's live plan on 2026-12-05; **inferred** = my derivation or simulation. Code claims cite `path:line`.

## 1. Short answer

1. **The one course being studied now has no brief to show.** Of 128 sessions, all carry a course link, 91 a `Done:`
   line and 61 a module link that differs from the course link. The 37 sessions of the Gemini path, the course of
   December, carry neither a goal nor a module link: only `Craft ADK Agents with Persistent Memories (7 ч 15 мин),
   часть 2 из 8.` (measured). New course writes them that way (`course-plan.ts:155-190`). Parsing cannot show a goal
   that was never written. So: parse first, and fix the intake (§3).
2. **At the start, show the goal as a finish line, the first step, and the link to the module.** A specific goal beats
   "do your best" (d = .42–.80, Locke & Latham). An if-then plan helps most with *getting started* (d = 0.61) and on hard
   goals (Gollwitzer). A short recall of the last part helps memory more than a re-read (56 % vs 42 % a week later,
   Roediger & Karpicke). The calendar already holds the "when"; the brief adds the "what" and the "how to begin" (§3).
3. **A one-line note helps, but only if the app asks.** Given the choice, most people practise instead of reflecting,
   yet reflecting wins (ten studies, N = 4,340, Di Stefano et al.). Writing in your own words helps memory (generation
   d = .40), and a one-minute "where to resume" plan cuts the residue the unfinished part leaves (Leroy & Glomb). Ask
   for one field at **Готово, записать**, empty by default, skipped with one key. A summary is the weakest form
   (Dunlosky): ask for recall or the next step (§4).
4. **The note closes the loop that no product closes.** It opens the next part's brief, fills **Итоги недели** and the
   C5 finish card, and gives the C6 review a cue in the learner's own words. A recall *question* can grow from it.
   The learner writing the question is itself as good as being tested (Ebersbach et al.). An LLM may draft one later,
   grounded in the note only (§4).
5. **Ten to thirty sessions cannot tell you your best hours.** In a simulation with no real difference, a raw ratio per
   window shows a ×1.25 gap between windows in 40–82 % of runs. A minimum of 6 per window only delays that. Shrinkage
   cuts it to 7–24 %, an interval test to about 4 %. But a real ×1.35 slowdown is then found in only 6–40 % of runs
   (inferred, §5.2). Group studies needed hundreds of people to see time-of-day effects, and a synchrony effect showed
   in only 29 of 64 studies of young adults (Chauhan et al. 2025).
6. **What the data says today needs no statistics.** Nine of the ten done sessions happened outside the hours the
   placers use, 11:00–14:00 on weekdays, while 117 open sessions sit inside them (measured). Show *when you really
   study* now. Show *when you study best* only once an interval says so, at about 60 or more measured sessions. Let the
   placers use it only after the owner rules, and only as a tie-break (§5).
7. **The market splits the loop in three.** Course platforms know the content but not your plan. Calendars and
   schedulers know your hours but not what a session is for; Reclaim and Motion place work at hours you set by hand,
   and Clockwise shut down on 27 March 2026. Trackers count activity by hour, not learning. learning-curve already stores
   the goal text, the real start, the real length, the pauses, done, skipped and unfinished. It is the only one placed
   to join them (§6).

## 2. What the app stores today

**The descriptions** (measured, 128 sessions in `GET /api/plan`, every kind but buffers, milestones and personal):

| Course | Sessions | Course link | Module line | Module link ≠ course link | `Done:` line | Other goal text |
|---|---|---|---|---|---|---|
| Certified Partner Specialist: Gemini Agent Development (`cal-mx3tsp2r3gxw`) | 37 | 37 | 0 | 0 | 0 | 0 (35 say only "title (length), часть i из n"; 2 add a lab's name) |
| Hugging Face: LLM Course | 35 | 35 | 35 | 35 | 35 | 0 |
| Hugging Face: AI Agents Course | 26 | 26 | 26 | 26 | 26 | 0 |
| Practical Python | 30 | 30 | 30 | 0 | 30 | 30 |
| **All** | **128** | **128** | **91** | **61** | **91** | **30** |

- Practical Python's module line is the course URL followed by `(раздел 1. Introduction to Python)`
  (`content.ts:202`). A **Открыть модуль** button there would open the course's home.
- In HF Agents, 5 module URLs are each shared by several sessions, 17 sessions in all (`unit2/llama-index/introduction`
  for three parts, `unit4/introduction` for six). The link is right, but it is the unit's first page, not the part's.
- **Three parsers read these descriptions, each its own way:**
  - the card turns every URL into a link and takes the first URL for **Открыть курс** (`EventDialog.tsx:62`, `301`,
    `644`);
  - Focus takes the first URL only (`FocusPage.tsx:100`, `298`);
  - module reviews keep the lines that are a label and a URL alone (`reviews.ts:25`, `76`). That pattern drops Practical
    Python's module line, which has text after the URL.
- Nothing reads the `Done:` line. The card prints the description as raw text in a `<pre>` (`EventDialog.tsx:641-644`).

**The record of each done session** (measured):

- 10 sessions are done, all in the Gemini course. All 10 have `actual`, 6 have the stopwatch's `measured`, `began` and
  `paused`. None is skipped or unfinished. One was taken ahead (`pulled`), and 2 carry `estimate`.
- Real starts of the 6 measured sessions: 09:34, 10:25, 12:28, 15:57, 16:51 and 23:24. The 4 recalled ones were
  planned at 22:00–23:00. Two measured sessions stood paused, for 54 and 279 minutes.
- Ratios of real to planned time: ×2.0, ×1.5, ×2.0, ×1.0, ×0.37, ×1.25, ×0.98, ×0.92, ×1.22 and ×0.72. The geometric
  mean is ×1.08 and the spread of log ratios σ = 0.50, or ×1.22 and σ = 0.35 without the ×0.37 lab, whose slot was
  stretched to 3 h 30 min after it was first planned at 1 h.
- The plan sets no study windows (`meta.studyTime` is absent), so the placers use Monday to Friday at the hours the open
  sessions keep (`study-time.ts:19-48`, `57-61`). That is **11:00–14:00** (inferred, the same rule rerun on the 117 open weekday
  sessions). Only one of the ten done sessions started inside it.

**Notes:** none per session. `weekNotes` is empty: no week has been reviewed yet (`edits.json` has no `weekNotes` key).

## 3. X7: the session brief

### 3.1 What the research says a learner needs at the start

- **A plan that names the situation and the first act.** An implementation intention links "anticipated critical
  situations to goal-directed responses ('Whenever situation x arises, I will initiate the goal-directed response y!')"
  (d, [Gollwitzer 1999][goll99], p. 493).
  - In his first study, students named one hard and one easy project for the holidays. Two thirds of those who had
    planned when and where to start finished the hard one; "Only one fourth" of the others did. The easy projects were
    finished at 80 % either way: "when action initiation is easy to begin with, automatization through implementation
    intentions does not produce an additional advantage" (d, same, p. 495).
  - The 2006 meta-analysis: "over 8,000 participants in 94 independent studies reported an effect size of d = 0.65"
    over goals alone, and d = 0.61 over 20 tests of seizing opportunities to start (d, through [Parks-Stamm &
    Gollwitzer 2009][ps09], pp. 365, 368; the meta-analysis itself, [Gollwitzer & Sheeran 2006][gs06], was not read).
  - It helps "difficult rather than easy goals". When the goal to study was weakly held, a plan "did not predict
    behavior" (d, [Parks-Stamm & Gollwitzer][ps09], pp. 384–385).
  - For the app: a session in the calendar is already the "if" (Monday, 12:00). The brief has to supply the "then":
    the first concrete act, such as "open Ch 3, section 4, run the notebook". A course link alone does not.
- **A specific goal, and for new complex material a learning goal.** "Specific, difficult goals consistently led to
  higher performance than urging people to do their best", with d from .42 to .80; "when people are asked to do their
  best, they do not do so" (d, [Locke & Latham 2002][ll02], p. 706).
  - On a complex task, a performance-outcome goal "actually interfered with acquiring the knowledge"; a "specific
    difficult learning goal" worked (d, same, p. 707).
  - Proximal goals help on new, complex tasks, and "the combination of goals plus feedback is more effective than goals
    alone" (d, same, pp. 707–708).
  - For the app: the `Done:` line ("модель дообучена на MRPC, accuracy/F1 до и после записаны") is exactly a proximal,
    checkable learning goal. It is the strongest line of the HF descriptions, and no screen shows it as a goal.
- **A short recall before new material.** Students who took a free-recall test without feedback recalled 56 % a week
  later, against 42 % after restudying, d = 0.83. Restudying raised their *confidence* (d, [Roediger & Karpicke
  2006][rk06], pp. 249, 251).
  - Recall tests give larger benefits than recognition tests (d, [Rowland 2014][rowland], abstract).
  - Even a failed attempt helps: questions asked *before* reading improved the later test, "even though only items that
    were not successfully retrieved on the pretest were analyzed" (d, [Richland, Kornell & Kao 2009][richland],
    abstract).
  - Practice testing and distributed practice are the two "most effective" techniques; rereading, highlighting and
    summarization are "less useful" (d, [Dunlosky 2013][dunlosky]).
  - For the app: a two-minute warm-up, "what do you remember from part 1?", is worth more than a re-read of last time's
    material. It needs part 1's note to check against (§4).
- **Residue from the last task.** "It is difficult for people to transition their attention away from an unfinished
  task", and finishing a task is "not enough" on its own (d, [Leroy 2009][leroy09], abstract). A one-hour part of a
  four-part module is unfinished by design (`growing-plan-research.md` §3.5).
  - The remedy that was tested is a "ready-to-resume" plan written when leaving the task. It reduced the residue
    (d, [Leroy & Glomb 2018][leroy18], abstract). It "needn't be long or elaborate"; "Even a minute's work will do"
    (d, [UW News][uw18]).
  - Making "specific plans for their unfulfilled goals eliminated the various activation and interference effects" of
    an unfinished goal (d, [Masicampo & Baumeister 2011][masicampo], abstract through Europe PMC).
  - For the app: the best start of part 2 is a line written at the end of part 1. That is X8.

### 3.2 What course platforms show at a lesson start

| Platform | What the learner sees before a lesson or module | What it does not show |
|---|---|---|
| Coursera (course page) | "What you'll learn"; per module a description ("This week, you'll extend linear regression…"), a time ("Week 2•10 hours to complete") and its contents (videos, readings, assignments, labs) (d, [course page][coursera-ml]) | Coursera's help centre and Coach did not load (§8), so what a signed-in learner sees inside a lesson is not checked |
| Hugging Face Learn | A chapter opens with a roadmap, not objectives: "This chapter will begin with an end-to-end example…"; no time estimate, no prerequisites (d, [LLM Course ch. 2][hf-llm-2]). Agents Unit 1 lists what it covers as bullets and ends with a quiz and a "Certificate of Fundamentals of Agents" (d, [Unit 1][hf-agents-1]) | Time per part; where you stopped |
| Google Skills | A course page gives duration ("45 minutes"), level, a description and an offer to skip to the challenge lab (d, [course 536][gskills-536]). The partner path lists its requirements and changes; its activity list did not load without sign-in (d, [path 4740][gskills-4740]) | Module objectives were not visible signed out |
| Brilliant | "A recommended topic order", "Interactive concepts that mix explanations with hands-on practice problems", a skill check after each concept and unit checks that mix in earlier material (d, [learning paths][brilliant-paths]) | A time per lesson or a goal page |
| Khan Academy | Not reachable (403 and a script-only page). From memory: mastery levels, unit tests, a course challenge and an "Up next" pointer (k) | — |

**Patterns.** Platforms describe *their content*: objectives or a roadmap, a time estimate, and a check at the end
(quiz, skill check, certificate). Brilliant builds retrieval of earlier material into the unit checks. None of the pages
read shows *your* plan: what you wrote last time, what is next for you, how long sessions like this take you, or where
this part sits in your week. That half of the brief is what only a planner can hold.

**A side finding for the owner (d).** The partner path page says the skill badge *Deploy an Agent with Agent Development
Kit (ADK)* "has been replaced by" *Serve and Query Authenticated A2A Agents with ADK* "for new earners and renewals"
([path 4740][gskills-4740]). The plan still has `Deploy an Agent with Agent Development Kit (ADK) (1/2)` and `(2/2)` on
10 and 11 December (measured). A brief that links each module to its page would have surfaced this.

### 3.3 Real descriptions: structure them in the model, or parse the text?

**What parsing gets today** (measured, §2): a course link for 128 sessions, a goal for 91, a real module link for 61.
For the course being studied now it gets only the module's length and the part number, which the title already says.

**Options.**

1. **Keep text, give it a grammar, parse it in one place.** One function in `plan-domain` (say
   `sessionBrief(event)` in `core/`) reads the lines `Course:`, `Module:`, `Done:` and the free goal lines, and the
   generated part line `…(7 ч 15 мин), часть 2 из 8`. It returns `{ courseUrl, moduleUrl, goal, done, part, length }`,
   with `moduleUrl` only when it differs from `courseUrl`. The card, Focus and `reviews.ts` call it instead of their
   three regexes. Nothing in the protocol changes: the schema and the guide already describe these lines
   (`schema.ts:78-82`, `guide.ts:198-200`).
2. **Structured fields in `PlanEvent`** (`goal`, `moduleUrl`, `resources`, `prerequisites`). This is a protocol change in
   the four places that must move together: `PlanEvent` and `EventPatch`, `parseChange` and `parsePatch`, `schema.ts`, and
   `guide.ts`. It also touches what is written to Google and Outlook, which is the description
   (`calendar-sync.ts:46`), the ICS feed, `compactPlan` (`guide.ts:24-28`) and the MCP `get_plan`. It buys validation
   and clean editing.
3. **Both:** a structured brief stored apart, and the description rendered from it for calendars and feeds.

**Judgement.** Option 1 now. The text form is what Google Calendar, the feeds, a chat and the owner all read and write;
the grammar is already in the guide; and the failures in §2 are *missing content*, not unparseable content. The one
real parse failure, Practical Python's module line, is a content bug: fix the line in `content.ts`. Move to option 2 only
if, after the intake is fixed, more than a few sessions still fail to parse, or if the owner wants fields such as
prerequisites that do not fit a line.

**What the brief should hold**, in order of the evidence:

1. **Цель** — the `Done:` line, as "Готово, когда: …". It is the specific, proximal goal (Locke & Latham).
2. **С чего начать** — the note left at the end of the previous part (X8), else the first free goal line. It is the
   "then" of the if-then plan and the ready-to-resume plan (Gollwitzer; Leroy & Glomb).
3. **Открыть модуль**, then **Открыть курс** — the module first, because it is where the work starts.
4. **часть 2 из 8 · модуль 7 ч 15 мин**, and the existing **Такие занятия курса шли ×1,35 · n 9** — position and the
   outside view (`FocusPage.tsx:625`).
5. **Вспомнить** (optional, folded) — "Что вы помните из части 1?", with part 1's note hidden behind **Проверить себя**.
   Recall before reveal (Roediger & Karpicke; Richland et al.).

**The intake has to change too.** New course takes a link and a pasted list of modules, and writes `Course: <link>`
plus the module's title, length and part (`course-plan.ts:155-190`). A Google Skills path copied from its page holds
titles and lengths but no URLs. So every course added through New course has the Gemini course's gap. Two fixes, which
do not exclude each other:

- **Ask for goals at intake.** New course's module list accepts an optional URL and a "Готово, когда" line per module.
  It is a form change, not a protocol change: the same lines go into the description.
- **Let an agent fill them, with the owner's approval.** The guide already tells a model the three-line format and
  forbids invented URLs (`guide.ts:198-200`). An agent can read a course's sessions with `get_plan` with
  `descriptions: true`, draft a `Done:` line per module from its title, and send `event.patch` descriptions through
  `preview_update`, for the owner to accept. That needs no code. A count such as **37 занятий без цели**, in the course
  panel or the Calendars dialog, would make the gap visible.

#### Conclusion

**What.** A **Бриф** block in Focus (above the watch), in the event card (above the raw text, which folds under
**Описание**), and later in the Day view (X3). It holds the goal, where to start, the module and course links, the
position and the typical length, and an optional warm-up recall. It is fed by one parser in `plan-domain`. Fix the intake
so that new courses get a goal and a module link, and let an agent backfill the Gemini course now.

**Why.** Specific, proximal learning goals ([Locke & Latham][ll02]); if-then plans help most with starting hard tasks
([Gollwitzer][goll99], [Parks-Stamm & Gollwitzer][ps09]); recall beats re-reading ([Roediger & Karpicke][rk06],
[Dunlosky][dunlosky]); a resume plan cuts residue ([Leroy & Glomb][leroy18]). Platforms show their content, never the
learner's plan (§3.2). Parsing works for 91 of 128 sessions; the rest lack content, not structure (§2).

**How.**

- `packages/plan-domain/src/core/brief.ts` (new): `sessionBrief(event)` and its tests over the fixture plan. Exported
  from `core/index.ts`.
- `modules/planner/src/pages/focus/ui/FocusPage.tsx`: replace `URL_PATTERN` and `courseUrl` (`100`, `298-308`) with the
  brief; the block goes under the title and its planned-time line (`690-695`).
- `modules/planner/src/features/edit-event/ui/EventDialog.tsx`: the same block above the description (`640-646`); the
  **Открыть курс** button (`499-507`) becomes **Открыть модуль** when a module link exists.
- `packages/plan-domain/src/insights/reviews.ts`: take the links from the brief instead of `LINK_LINE` (`25`, `76`).
- `packages/plan-content/src/content.ts:199`: Practical Python's module line points at each section's own page, or is
  left out.
- `packages/plan-domain/src/core/course-plan.ts:155-190` and `features/manage-calendars/ui/NewCourseDialog.tsx`: an
  optional link and goal per module.
- Strings in `packages/i18n/messages/{ru,en,es}.json`. No `PlanChange`, no schema or guide change.
- **Size:** S for the parser, Focus and the card; M with the Day view and the New course fields.

## 4. X8: a note after each session

### 4.1 What the research says

- **Reflection beats more practice, and people do not choose it.** "When given a choice between practicing a task and
  reflecting on their previously accumulated practice, most people opt for the former." Across "ten experimental
  studies (N = 4,340)", reflection was "mostly beneficial at the beginning of the learning curve, as long as one has
  accumulated a sufficient amount of experience on which to reflect" (d, [Di Stefano, Gino, Pisano & Staats][distefano],
  SSRN abstract through Crossref).
  - The field study was at Wipro's call centre, during training. On days 6–16 the reflection group spent "the last 15
    minutes of each workday" writing the lessons of the day. They scored 22.8 % higher on the final test than a control
    group that worked those 15 minutes instead (d, [HBS Working Knowledge][hbswk]; HBS's own write-up, not the paper).
  - The HBS listing calls a version "Learning by Thinking: The Role of Reflection in Individual Learning", Management
    Science, in press (s). Crossref held no Management Science record of it on 2026-12-05 (d, Crossref query), so this
    doc cites the working paper.
- **Writing in your own words is itself learning.** Over "445 effect sizes over 86 studies", generating material beat
  reading it by ".40 — a benefit of almost half a standard deviation" (d, [Bertsch et al. 2007][bertsch], abstract).
- **Recall is the strong form; summary is the weak one.** Free recall without feedback beat restudy a week later
  (d, [Roediger & Karpicke][rk06]). Summarization is "less useful" because it needs "extensive training" (d,
  [Dunlosky][dunlosky]).
- **Learner-made questions work like tests.** Students who wrote their own questions about each slide recalled more a
  week later than those who restudied, as much as those who answered questions; "generating questions and testing
  similarly benefit factual and transfer knowledge" (d, [Ebersbach, Feierabend & Barzagar Nazari 2020][ebersbach],
  abstract through OpenAlex).
- **Journals help when they are prompted.** The Freiburg programme, "16 experimental and 4 correlative studies", found
  that journal writing "needs to be instructionally supported", chiefly by prompts that ask for organisation,
  elaboration and monitoring (d, [Nückles et al. 2020][nuckles20], abstract through Crossref).
- **A next-step line frees the mind.** See the ready-to-resume plan ([Leroy & Glomb][leroy18]) and plan making
  ([Masicampo & Baumeister][masicampo]) in §3.1.

### 4.2 What note and review tools do

| Tool | When it asks | What it keeps | How it comes back |
|---|---|---|---|
| Sunsama, daily shutdown | Prompted daily by default: a **Daily shutdown** reminder at the end of the day, which can be snoozed or dismissed. A reflection that starts "Today was…", with an emoji; the highlights draft is optional (d, [shutdown and highlights][sunsama-shutdown]) | One reflection a day, and highlights drafted from your activity | Published highlights; nothing ties them to the next day's tasks |
| RescueTime, Daily Highlights | Offered; you pick moments from a timeline "grouped by hour into Morning, Afternoon" (d, [highlights][rt-highlights]) | A short daily record of accomplishments | Dashboard, weekly email |
| Readwise | You highlight while reading | Highlights; Mastery Q&A cards | Daily Review weighted by each document's share; "Each time a highlight is shown, its probability of resurfacing is significantly decreased"; Mastery starts at half-lives of 7, 14 or 28 days (d, [Daily Review][readwise]) |
| Anki | You write cards | "A question and answer pair is called a card"; a note can make several cards | "Anki will choose when to show you the card again" (d, [manual][anki]) |
| RemNote | You type a trigger (`>>`, `::`, `{{…}}`) inside a note | Notes become cards; pasted text can be reformatted into cards by AI (d, [creating flashcards][remnote]) | Spaced repetition; the page does not say whether AI cards are reviewed before study |
| Obsidian | Offered: "Open today's daily note" creates one, from a template if set (d, [daily notes][obsidian]) | A note per day | Only by search and links |
| Notion | Offered: repeating database templates add a page daily, weekly, monthly or yearly (d, [templates][notion-templates]). Notion Calendar can attach a page to an event (d, [Notion Calendar][notion-cal]) | Pages | Only by links |

**Patterns.** Review tools (Readwise, Anki, RemNote) are excellent at bringing material back, but only material you
put in, and they do not know your sessions. Note tools (Obsidian, Notion) give a page per day or per event and leave
the habit to you. Only Sunsama asks, and it asks once a day, about the day, not about a piece of learning. Nothing read
ties a note to the next session of the same subject.

### 4.3 Offered or prompted, and in what form

- **Prompted, but never blocking.** Di Stefano et al. found people choose practice over reflection; offered notes will
  mostly not be written (d). Sunsama's default is a daily prompt you can dismiss (d). So: at **Готово, записать** the
  field is there, focused and empty, under the logged time. Enter saves; Esc or leaving the page skips. The session is
  already logged before the note, so skipping costs nothing. In the event card the same field is offered, not focused.
- **One line, with a prompt that fits the moment** (inferred from §4.1):
  - after a part in the middle of a module: **С чего начать в следующий раз?** — the ready-to-resume plan;
  - after a module's last part: **Главное из модуля — своими словами** — free recall, which seeds the review;
  - after a session marked **Цель не достигнута: продолжу в следующий раз**: the next-step prompt, whatever the part.
- **Not a summary, not a rating form.** A summary is the weakest technique (Dunlosky); a "how was it" scale is a
  different measure (§5.3). One line of 280 characters, the length a week note already has (`NOTE_MAX`, `edits.ts:369`).
- **Measure the habit, then adjust.** Count the share of done sessions with a note. If it stays under about a third for
  two weeks, ask only at module ends (inferred). Di Stefano's effect needed days of reflection, not a single one.
- **Limits of the evidence.** Their reflection was 15 minutes of writing; one line is my extrapolation. The generation
  and testing effects are measured on the material itself; a note *about* a session is one step removed (inferred).

### 4.4 Where the note goes

1. **The next part's brief** (X7): its **С чего начать**, and the answer behind **Проверить себя** in the warm-up. The
   "next part" is the next session of the same module, or the next sitting of a linked session
   (`sitting-state.ts`), or failing those the next session of the course.
2. **Итоги недели** (`WeekReviewDialog.tsx`): under **Цели недели**, each goal shows the notes of its sessions. The
   week's own note (**Как прошла неделя?**, `WeekReviewDialog.tsx:241-250`) stays as it is.
3. **The C5 finish card and the Пройдено logbook**: the module-end notes in order are the course's own log.
4. **Spaced review** (the module reviews of `reviews.ts` and C6's course reviews):
   - Today a review's description is generic: "Вспомнить ключевые идеи модуля по памяти, затем свериться с материалом."
     (`reviews.ts:88`).
   - With notes, it becomes the learner's own cue: "Вспомните без конспекта: <note>". The note is shown *after* the
     attempt, as the answer to check against, not before it.
5. **A recall question.** Three ways, best first:
   1. **The learner writes it.** At the module end the field takes an optional **Вопрос себе на потом**. Writing it is
      itself as good as being tested ([Ebersbach et al.][ebersbach]). The review shows the question and hides the note.
   2. **An LLM drafts it from the note, the learner keeps or edits it.** It works through the MCP server today, with no
      new code in the app: an agent reads the notes, drafts questions and sends them as `event.patch` descriptions of the
      review sessions through `preview_update`, for the owner to approve. Later the built-in chat can do it
      (`llm-integration-research.md` §9, item 6). The vendor guidance applies: allow "I don't know", use "only
      information from provided documents", and "verify with citations" (d, [Anthropic, reduce
      hallucinations][anth-halluc]). The model sees only the note and the module title, so it must quote the note and
      never add facts.
   3. **A template**, "Объясните: <note>". It is weak, because it gives the answer away.

**Storage.** The note is the person's words about one session. It belongs on the event, not in the description:

- the description is the plan's text; the guide tells a model never to rewrite one it was not asked to change
  (`guide.ts:140-142`), and `compactPlan` drops it (`guide.ts:24-28`);
- it is written to Google and Outlook (`calendar-sync.ts:46`), where an edit can come back as a change.

So: `note?: string` on `PlanEvent`, set by `event.patch`, as `unfinished` was. The protocol changes together:

- `EventPatch` (`edits.ts:9-34`), `parsePatch`, `parseChange`'s `event.patch` case (`changes.ts`);
- `PLAN_SCHEMA`'s `EVENT` and the `event.patch` schema (`schema.ts`);
- a line of the guide: "a session's `note` is the person's own line after it; write one only when they dictate it";
- `history.ts` and `describe-step.ts` name the step **Заметка**.

Unlike `actual`, a note survives `done: false`: dropping someone's words silently is worse than keeping a stale note.
The focus protocol stays as it is (its fixtures are decoded by the Swift app). The Focus page sends the note as a
second change after the finish succeeds.

#### Conclusion

**What.** A one-line note per session, asked at **Готово, записать** and offered in the card. Its prompt changes with the
moment: next step mid-module, recall at the module end. It feeds the next brief, the week review, the finish card and
the reviews, and can carry an optional question to yourself. An LLM drafts questions only on request, through MCP, and
only from the note.

**Why.** Reflection beats more practice but is not chosen freely ([Di Stefano et al.][distefano]). Generation and
recall help memory ([Bertsch][bertsch], [Roediger & Karpicke][rk06]); summaries less ([Dunlosky][dunlosky]). Your own
questions work like tests ([Ebersbach][ebersbach]). Journals need prompts ([Nückles][nuckles20]). A resume plan cuts
residue ([Leroy & Glomb][leroy18]). No tool read links a note to the next session (§4.2).

**How.** `note` on `PlanEvent` through `event.patch`, with the four protocol files and `pnpm run test`; the field in
`FocusPage.tsx` under the logged line, beside the undo (`913-920`) and in `EventDialog.tsx` beside **Цель не достигнута**
(`666-681`); the next brief reads it; `WeekReviewDialog.tsx` lists it; `reviews.ts` builds cues from it. Strings in
three languages. **Size:** M.

## 5. X9: when you study best

### 5.1 What chronotype and time-of-day research says

- **Time of day matters, through chronotype.** "Time-of-day modulations affect performance on a wide range of
  cognitive tasks measuring attentional capacities, executive functioning, and memory", contingent upon "the
  synchronicity between the individuals' peak periods of circadian arousal and the time of the day at which testing
  occurs" (d, [Schmidt, Collette, Cajochen & Peigneux 2007][schmidt07], abstract).
- **The synchrony effect.** Older adults, mostly morning types, matched younger adults in the morning; in the late
  afternoon, younger adults' peak, the gap was large (d, [May, Hasher & Stoltzfus 1993][may93], abstract).
- **It is less reliable in young and middle-aged adults than its fame suggests.** A 2025 systematic review of 65
  studies: ">80%" found no main effect of chronotype; a synchrony effect appeared in "29 (45.31%) of 64 studies
  involving adults aged 18-45", mostly in attention, inhibition and memory, and in "10 (83.33%) of 12" studies of
  older adults (d, [Chauhan et al. 2025][chauhan], abstract through Europe PMC).
- **"Best" depends on the task.** Insight problems were solved better at the *non-optimal* time; analytic problems
  showed "no consistent time of day effects" (d, [Wieth & Zacks 2011][wieth], abstract through OpenAlex). A lab and a
  reading session may have different best hours.
- **The size of data that finds it.** A study of exam timing used "4734 grades … from 741 Dutch high school students"
  to show that early chronotypes did better in the morning and that the gap "disappeared in the early afternoon"
  (d, [van der Vinne et al. 2015][vinne], abstract). One person's 20 sessions are two orders of magnitude smaller.

**For one adult learner** (inferred): a time-of-day effect may well exist, but it is modest, depends on the kind of
session, and is entangled with sleep, the day's other work and the course. The research does not promise that the data
of one learner will reveal it.

### 5.2 How much signal 10–30 sessions hold

**The owner's data** (measured, §2): 10 done, 6 with a real start. By real start: morning 2, afternoon 3, night 1
measured, plus 4 recalled sessions planned at night. By weekday: Thursday 5, Friday 3, Monday 1, Tuesday 1. Skipped 0,
unfinished 0, so the share done says nothing yet. Course, logging method and hour are tied: every night session but one
was recalled, every day session measured.

**A simulation** (inferred; the setup is in §8):

- Each session's log ratio is normal with σ = 0.35 or 0.5 around ×1.2. σ = 0.35–0.50 is the owner's own spread (§2).
- Sessions fall into 3 windows used 45 %, 35 % and 20 % of the time, or into those windows × 5 weekdays (15 cells).
- A "pattern" is claimed when the best and worst windows differ by ×1.25 or more.
- Four rules:
  - **raw**: the geometric mean per window;
  - **min 6**: the same, for windows with at least 6 sessions;
  - **EB**: each window's mean shrunk toward the overall mean by empirical Bayes;
  - **CI**: a window is named only when its 95 % interval against the others excludes ×1, with pooled spread and a
    Bonferroni correction, and the gap is at least ×1.15.
- 4,000 runs per cell.

False patterns, when no window differs at all:

| Cells | σ | n | raw | min 6 | EB | CI |
|---|---|---|---|---|---|---|
| 3 windows | 0.35 | 10 | 69 % | 0 % | 19 % | 3 % |
| | | 20 | 53 % | 19 % | 10 % | 4 % |
| | | 30 | 40 % | 25 % | 7 % | 5 % |
| | | 60 | 14 % | 14 % | 2 % | 4 % |
| 3 windows | 0.5 | 10 | 82 % | 0 % | 24 % | 4 % |
| | | 20 | 71 % | 34 % | 17 % | 4 % |
| | | 30 | 62 % | 45 % | 12 % | 4 % |
| 15 window × weekday cells | 0.35 | 10–60 | 100 % | 0–55 % | 15–45 % | 2–5 % |

A real pattern: the least-used window truly runs ×1.35 slower. Share of runs that name that window:

| Cells | σ | n = 10 | 20 | 30 | 60 | 120 |
|---|---|---|---|---|---|---|
| 3 windows, raw | 0.35 | 58 % | 73 % | 77 % | 84 % | 89 % |
| 3 windows, EB | 0.35 | 27 % | 34 % | 40 % | 51 % | 67 % |
| 3 windows, CI | 0.35 | 6 % | 15 % | 26 % | 56 % | 89 % |
| 3 windows, CI | 0.5 | 3 % | 8 % | 12 % | 27 % | 57 % |
| 15 cells, CI | 0.35 | 0 % | 1 % | 2 % | 5 % | 13 % |

A done share has the same problem. With a true 90 % done in every window, some window shows 60 % or less in 22 % of
runs at n = 10 over 3 windows, and in 60–75 % of runs over 15 cells. The 95 % Wilson interval of 8 done out of 10 is
49–94 % (inferred).

**Reading.**

- At 10–30 sessions, a raw ratio per window mostly reports noise; it would name a "best hour" most weeks.
- A minimum n alone does not prevent this: it hides the noise until cells fill, then shows it (25–45 % at n = 30).
- Shrinkage halves or thirds the false patterns. An interval test holds them near 5 % but finds a real ×1.35 effect
  only about half the time at 60 measured sessions.
- Weekday × window is out of reach for a year of study at this pace.
- At about 10 sessions a week, 60 measured sessions is about 6 weeks of steady stopwatch use (inferred).

### 5.3 Which method avoids false patterns

1. **Few groups.** At most three windows by real start (`began`): before noon, afternoon, evening and night. Never
   weekday × window. Use the owner's own study windows once set, still at most three.
2. **Only measured sessions.** `measured` sessions have a real start and a clean time. A recalled time from the card is
   a different quantity (`estimate-accuracy-research.md` §2.1), and here it is tied to the night window.
3. **Partial pooling toward the course's pace.** Shrink each window's mean log ratio toward the course's typical
   session, by how much its n can say. Stein's estimator on 18 batting averages "shrink[s] about 80 percent of the
   distance to the grand average" and was "3.5 times as accurate" (.022 vs .077 total squared error); it was closer for
   16 of the 18 players (d, [Efron & Morris 1977][em77], pp. 119–121). Multilevel models "perform partial pooling
   (shifting estimates toward each other)", which addresses multiple comparisons "especially in settings with low
   group-level variation" (d, [Gelman, Hill & Yajima 2012][ghy], abstract). Within one course, pooling toward the course
   also removes the course confound. A full hierarchical model (windows within courses within the person) is the
   principled version, but it needs no new library: the normal–normal shrinkage above is a few lines in `insights`.
4. **Say a difference only when its interval says so.** Name a window only when its 95 % interval against the others
   excludes ×1, with a Bonferroni factor for the number of windows, and the shrunk gap is at least ×1.15. Before that,
   show the numbers with n and the word **пока не ясно**.
5. **Better outcomes than the time ratio.** A ratio above ×1 can mean slow or deep. More telling, and already stored:
   paused minutes per hour worked (interruptions), the skipped and missed share, and the **unfinished** share. A
   one-tap rating at Finish would measure focus directly. It is a new stored field and one more question, so it is a
   decision for the owner (§6, S7).

### 5.4 What the market does with time-of-day data

| Product | What it does with time of day | What it does not do |
|---|---|---|
| Reclaim (Habits) | "Ideal time" set by you; Reclaim schedules as close to it as it can, inside hours you choose; "Your ideal time must overlap with the scheduling hours you have selected" (d, [habits][reclaim-habits]). It weighs priority, due dates, rules and availability (d, [how Reclaim manages][reclaim-auto]) | Neither page says it learns the ideal time from when habits are really done (d) |
| Motion (auto-scheduling) | Places tasks by start date, duration, deadline, priority, chunking, "Schedules & breaks" and calendar events; custom schedules such as mornings for deep work (d, [auto-scheduling][motion-auto], [what it considers][motion-considers]) | Nothing on energy or learned hours; "adaptive" means recalculating when the calendar changes (d) |
| Clockwise | Focus Time blocks | Shut down: "will no longer be available starting on March 27, 2026", data deleted after (d, [home page][clockwise]) |
| RescueTime | The Productivity Report has a "By Hour" tab and a "Time of Day" tab for wider ranges (d, [productivity report][rt-productivity]) | It does not name a most productive time (d); it measures app activity, not learning |
| Rize | "Focus Score Average, Total Focus Time, and Average Focus Session Length", by week, month or year (d, [focus metrics][rize-focus]) | No breakdown by hour on that page (d) |
| Timing | Reports group by year, month, week, day or project (d, [reports][timing-reports]) | No time-of-day view on the reports page (d); its stats page returned 404 |

**Where they fall short.** The schedulers place work at hours *you* name and never check them against what happened.
The trackers show when you were *active*, not whether a session met its goal or ran long. None of the pages read links
the hour of a session to its outcome. learning-curve stores both: `began`, `actual`, `paused`, `done`, `skipped` and
`unfinished`, and soon the note.

### 5.5 Should the placers use it?

- **Show first, always.** The cheapest and most certain finding is not statistical: the sessions are done at other hours
  than the plan's (§2). Showing that, and offering to set the study windows (**Учебное время** in Settings,
  `SettingsDialog.tsx`), moves the plan to real life with no inference at all.
- **Use only after the owner rules, and only softly.** Re-balance has three steps (`rebalance/model.ts`,
  `placement.ts`):
  - Step 2 assigns days by an integer program; it should not see the rhythm.
  - Step 3 picks a start within the day, and it already prefers "the calendar's usual start for that weekday"
    (`placement.ts:7-18`). That start is computed from the sessions' slots in the plan, not from `began` (`plan.ts:22-48`).
  - The smallest honest use is to swap in a *measured* usual start, and to prefer a window only when §5.3's interval
    rule names it. That is a tie-break, never a constraint.
  - The re-balance report says so: «ставлю на 16:00 — там занятия шли ближе к плану (n 24)».
- **Not by default.** A wrong "best hour" would move dozens of sessions on noise (§5.2), and the research says the best
  hour depends on the kind of session (§5.1).

#### Conclusion

**What.** Two things, in order.

1. **Where you really study**, now. It needs no statistics: the share of done sessions that began outside the study
   windows, and a typical real start per weekday. It comes with the offer **Настроить учебное время**.
2. **When it goes best**, later: at most three windows by real start, measured sessions only, shrunk toward the
   course's pace, with n and an interval. A window is named only when the interval excludes ×1. Before that, the card
   says how many measured sessions it has of about 60.

The placers keep their behaviour until the owner rules. Then the measured usual start may break ties in step 3, never
more.

Name it **Лучшие часы**, not **Ритм**: **Ритм** already names sessions per study day in Reschedule
(`reschedule_rhythm`) and the work–break cycle in Focus.

**Why.** The effect exists in groups but is inconsistent in adults under 45 ([Chauhan][chauhan]) and task-dependent
([Wieth & Zacks][wieth]). At 10–30 sessions no rule both avoids false patterns and finds a real one (§5.2); shrinkage
and intervals are the known guard ([Efron & Morris][em77], [Gelman et al.][ghy]). The market sets hours by hand and
measures activity, not outcomes (§5.4).

**How.**

- `packages/plan-domain/src/insights/rhythm.ts` (new): `studyHours(plan)` for part 1 and `bestHours(plan)` for part 2,
  built on `paceSessions` and `MIN_LOGGED` from `core/accuracy.ts`, with tests.
- The Progress card in `modules/dashboard`; a hint beside the study windows in `features/plan-settings`.
- The MCP `get_accuracy` report (`insights/accuracy-report.ts`) gains the section, so a chat quotes n.
- Later: `rebalance/plan.ts:22-48` takes a measured usual start.
- **Size:** S for part 1, M for part 2, S–M for the placers.

## 6. Concepts for learning-curve

The owner wants learning-curve to rival the market. The market splits a session's life in three: course platforms know
the content, calendars and schedulers know the hours, and note and review tools keep what you write. No product read
here knows what a session is for, what came of it, and when such sessions go well. learning-curve already stores the
goal text, the real start, the real length, the pauses, done, skipped and unfinished, and the week reviews. These
concepts close the loop with that data. Each names its surface, backing, what it replaces, risk, size, competitive edge
and what only the owner can decide.

### S1. The brief from what is stored

A **Бриф** block in Focus and in the card: **Готово, когда: …**, **С чего начать: …**, **Открыть модуль** before
**Открыть курс**, **часть 2 из 8 · модуль 7 ч 15 мин**, the typical length, and a folded **Вспомнить** warm-up. One
parser in `plan-domain` replaces three.

| | |
|---|---|
| **Surface** | Фокус, the event card; later the Day view (X3) |
| **Backing** | Specific proximal learning goals ([Locke & Latham][ll02]); if-then plans for starting ([Gollwitzer][goll99], [Parks-Stamm & Gollwitzer][ps09]); recall before re-reading ([Roediger & Karpicke][rk06], [Richland][richland]) |
| **Replaces** | Raw description text in a `<pre>`; first-URL **Открыть курс** in two places; the `LINK_LINE` regex in reviews |
| **Risk** | Empty for the current course until S2; the block must collapse to the links when there is no goal, not show empty labels |
| **Size** | S (parser, Focus, card); M with the Day view |
| **Competitive edge** | Platforms show their content and calendars show the time; neither shows your goal, your next step and your typical length at the moment you start |
| **Decision** | Show the warm-up recall open by default, folded, or not at all? |

### S2. A goal and a module link for every session

New course takes an optional link and **Готово, когда** per module. A count, **37 занятий без цели**, appears in the
course panel. An agent backfills the Gemini course now through MCP, with the owner approving the preview.

| | |
|---|---|
| **Surface** | New course; the Timeline's course panel or the Calendars dialog; MCP |
| **Backing** | §2: 37 of 128 sessions, the whole current course, have no goal and no module link; [Locke & Latham][ll02] |
| **Replaces** | `Course: <link>` + "title (length), часть i из n" as the whole description (`course-plan.ts:155-190`) |
| **Risk** | Goals drafted by a model from titles alone may be vague or wrong; the owner reviews every preview. A module URL must never be invented (`guide.ts:198-200`) |
| **Size** | S (agent backfill: no code; the count); M (New course fields) |
| **Competitive edge** | A plan whose every session says how to tell it is done; no calendar or scheduler read has a "done when" per event |
| **Decision** | Backfill the Gemini course's goals by an agent now, or write them by hand? Should New course require a goal? |

### S3. A note after each session

One line at **Готово, записать** and in the card. Mid-module the prompt is **С чего начать в следующий раз?**; at a
module's end it is **Главное из модуля — своими словами**, with an optional **Вопрос себе на потом**. Stored as `note`
through `event.patch`.

| | |
|---|---|
| **Surface** | Фокус (after Finish), the event card |
| **Backing** | Reflection vs practice ([Di Stefano et al.][distefano], [HBS WK][hbswk]); generation ([Bertsch][bertsch]); ready-to-resume ([Leroy & Glomb][leroy18]); prompted journals ([Nückles][nuckles20]); own questions ([Ebersbach][ebersbach]) |
| **Replaces** | Nothing; today nothing is asked after a session but its length |
| **Risk** | Prompt fatigue: keep it one field, focused, skippable with Esc, after the time is already saved. A protocol change: `EventPatch`, `parseChange`, `schema.ts`, `guide.ts` together. Notes in feeds and synced calendars leave the app (S3 decision) |
| **Size** | M |
| **Competitive edge** | Sunsama asks once a day about the day; this asks once a session about the subject, and the answer comes back where it is needed |
| **Decision** | Asked after every session, or only at module ends? Do notes go to Google/Outlook and the ICS feed, and to chats (`get_plan`)? May the Mac app ask too (a focus protocol change)? |

### S4. Notes where they are read

The next part's brief shows the last note. **Итоги недели** lists each goal's notes. The C5 finish card and the
**Пройдено** logbook keep the module-end notes in order.

| | |
|---|---|
| **Surface** | Фокус and the card (brief), **Итоги недели**, the finish card, the logbook |
| **Backing** | Goals plus feedback beat goals alone ([Locke & Latham][ll02]); reviews end in an action and are about one's own items (`growing-plan-research.md` §3.4) |
| **Replaces** | A week review with numbers and one line, and no trace of what was learned |
| **Risk** | Low. Long lists: show the module-end notes first |
| **Size** | S (after S1 and S3) |
| **Competitive edge** | A course log written one line at a time, with no separate journal to keep |
| **Decision** | — |

### S5. Reviews in your own words

Module reviews (1, 3 and 7 days) and C6's course reviews take their cue from the notes. The question to yourself is
shown and the note hidden until **Проверить себя**. On request, an agent drafts questions from the notes through MCP,
grounded in the note alone.

| | |
|---|---|
| **Surface** | Review sessions in **План**; Фокус's warm-up; MCP |
| **Backing** | Recall over restudy ([Roediger & Karpicke][rk06]); own questions as good as tests ([Ebersbach][ebersbach]); grounding rules ([Anthropic][anth-halluc]); spacing (C6, `growing-plan-research.md` §3.5) |
| **Replaces** | "Вспомнить ключевые идеи модуля по памяти…" in every review (`reviews.ts:88`) |
| **Risk** | A model may invent facts from a one-line note; it drafts, the person keeps. Without notes, it falls back to today's text |
| **Size** | S (cues from notes); M (questions; agent drafting through MCP needs only a guide line and a prompt) |
| **Competitive edge** | Anki and Readwise review what you typed into them; this reviews what you studied, in your words, on the plan's own schedule |
| **Decision** | May an LLM draft recall questions from your notes, and should it go through MCP only or the future built-in chat? |

### S6. Where you really study

A line on **Прогресс** and in Settings: **9 из 10 занятий прошли вне учебного времени (11:00–14:00)**, the typical real
start per weekday, and **Настроить учебное время**. No statistics, only counts of measured starts.

| | |
|---|---|
| **Surface** | Прогресс, Settings (**Учебное время**) |
| **Backing** | §2: 9 of 10 done sessions outside the inferred default hours, 117 open sessions inside them |
| **Replaces** | Study hours inferred from where the placers put sessions (`study-time.ts:19-48`, `57-61`), a loop that never meets real life |
| **Risk** | Low. With few measured starts, say n |
| **Size** | S |
| **Competitive edge** | Reclaim and Motion keep the hours you typed; this shows when you actually work and offers to move the plan there |
| **Decision** | Set the study windows from it now? |

### S7. Лучшие часы

A card on **Прогресс**: three windows by real start, the shrunk ratio with its interval and n, the paused minutes per
hour and the unfinished share. A window is named only when the interval rule fires. Until then: **пока не ясно · 14 из
~60 измеренных**.

| | |
|---|---|
| **Surface** | Прогресс; a hint by the study windows; MCP `get_accuracy` |
| **Backing** | Synchrony effect, inconsistent under 45 ([Chauhan][chauhan], [May et al.][may93], [Schmidt et al.][schmidt07]); task-dependent ([Wieth & Zacks][wieth]); shrinkage and partial pooling ([Efron & Morris][em77], [Gelman et al.][ghy]); §5.2 simulation |
| **Replaces** | Nothing |
| **Risk** | False patterns if the rule is loosened; confounds of course, module and logging method; a long wait (about 6 weeks of steady stopwatch use) |
| **Size** | M |
| **Competitive edge** | RescueTime shows activity by hour; this shows whether sessions met their plan by hour, and says how sure it is |
| **Decision** | Add a one-tap "как прошло" rating at Finish as a better outcome measure? |

### S8. Placers that prefer the better hours

After S7 names a window and the owner agrees, re-balance's step 3 uses the measured usual start and prefers the named
window as a tie-break. The report says why.

| | |
|---|---|
| **Surface** | Re-balance (the Reschedule dialog's report), New course, free slot |
| **Backing** | §5.5; the placers already prefer a usual start (`placement.ts:7-18`, `plan.ts:22-48`) |
| **Replaces** | The usual start computed from planned starts |
| **Risk** | Moving many sessions on a weak signal; it stays a tie-break, never a constraint, and only behind S7's rule |
| **Size** | S–M |
| **Competitive edge** | No scheduler read learns placement from outcomes; Reclaim and Motion use hours you set |
| **Decision** | Once the app knows your better hours, may re-balance prefer them, or only show them? (experience review, question 5) |

### Ranked table

Ranked by the order of `.claude/skills/planner-scheduling/trajectory.md`: what the owner asked for, then what can
corrupt or lose the owner's data, then what blocks a stated goal (re-balance at the heart, the plan bending to real
life), then polish. A note not taken when a session ends is lost for good (`estimate-accuracy-research.md` §1.4 makes
the same point for the stopwatch); a view over stored data can be built at any time.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | S1 The brief from what is stored | Фокус, card | S | — | Warm-up open, folded or off |
| 2 | S2 A goal for every session (agent backfill first) | MCP, course panel, New course | S → M | — | Backfill by agent or by hand; require a goal |
| 3 | S3 A note after each session | Фокус, card | M | — | Every session or module ends; notes to calendars and chats |
| 4 | S6 Where you really study | Прогресс, Settings | S | — | Set the windows now |
| 5 | S4 Notes where they are read | Brief, **Итоги недели**, C5 | S | S1, S3 | — |
| 6 | S5 Reviews in your own words | Reviews, Фокус, MCP | S → M | S3; C6 for course reviews | LLM drafting, and where |
| 7 | S7 Лучшие часы | Прогресс | M | about 60 measured sessions | A focus rating at Finish |
| 8 | S8 Placers prefer the better hours | Re-balance | S–M | S7, the owner's ruling | Use or only show |

S3 ranks above S6 in value of waiting: every finished session without a note is a note lost, while the starts behind
S6 and S7 are already stored. S1 goes first because it is small, ships the surface the note will appear on, and
replaces three parsers with one.

## 7. Questions for the owner

1. **The brief.** Should the warm-up recall (**Вспомнить**, the last note hidden until **Проверить себя**) be open by
   default, folded, or left out? (S1)
2. **The Gemini course's goals.** May an agent draft a `Done:` line for each of its modules for you to approve, or will
   you write them? Should New course require a goal per module? (S2) Also: the path now lists *Serve and Query
   Authenticated A2A Agents with ADK* instead of *Deploy an Agent with ADK* (§3.2). Replan those two sessions?
3. **The note.** Asked after every session, or only at a module's end? Should notes appear in Google Calendar, Outlook
   and the ICS feed, and be sent to chats? (S3)
4. **Questions from notes.** May an LLM draft recall questions from your notes, through MCP now or the built-in chat
   later? (S5)
5. **Study hours.** Set the study windows to the hours you really use (S6)? Add a one-tap rating at Finish for **Лучшие
   часы** (S7)?
6. **Placers.** Once the app knows your better hours, may re-balance prefer them as a tie-break, or only show them? (S8)

## 8. Method and limits

### Method

- **Repository.** Read `docs/experience-review.md`, `docs/growing-plan-research.md` (C5, C6, C12),
  `docs/estimate-accuracy-research.md`, `docs/llm-integration-research.md`, `docs/architecture.md`, both `CLAUDE.md`
  files and `trajectory.md`. Code read by hand:
  - `core/types.ts`, `core/edits.ts`, `core/changes.ts`, `core/accuracy.ts`, `core/goals.ts`, `core/study-time.ts`,
    `core/study-window.ts`, `core/course-plan.ts`;
  - `focus/finish.ts`, `focus/commands.ts`, `insights/reviews.ts`, `insights/accuracy-report.ts`;
  - `rebalance/model.ts`, `rebalance/placement.ts`, `rebalance/plan.ts`;
  - `protocol/guide.ts`, `protocol/schema.ts`, `sync/calendar-sync.ts`;
  - `pages/focus/ui/FocusPage.tsx`, `features/edit-event/ui/EventDialog.tsx`, `features/week-review/ui/WeekReviewDialog.tsx`,
    `features/log-done/ui/LogDoneDialog.tsx`, `features/plan-settings/ui/SettingsDialog.tsx`;
  - `apps/mcp/src/tools.ts`, `packages/plan-content/src/content.ts`, `packages/i18n/messages/ru.json`.
- **Data.** `GET /api/plan` once, at 06:04 UTC, saved to the scratchpad. Read-only Python scripts counted the
  description lines, the done sessions, the stopwatch fields, real starts and ratios. They also reran the rule of
  `defaultStudyHours` (`study-time.ts:19-48`): the smallest window holding 90 % of open weekday sessions.
  `packages/plan-data/data/edits.json` was read once for its top-level keys (no `weekNotes`, no `studyTime`).
- **Papers.** PDFs were fetched with `curl` into the scratchpad and read with `pdftotext`, or as page images where the
  PDF was a scan (Efron & Morris 1977). This covers Gollwitzer 1999, Parks-Stamm & Gollwitzer 2009, Locke & Latham
  2002, Roediger & Karpicke 2006, Efron & Morris 1977 and Gelman, Hill & Yajima 2012.
- **Abstracts** came through the indexes' APIs:
  - Europe PMC REST: Masicampo & Baumeister, Bertsch et al., Rowland, Schmidt et al., Richland et al., van der Vinne
    et al., Chauhan et al.;
  - OpenAlex: Wieth & Zacks, May et al., Ebersbach et al.;
  - Crossref: Nückles et al. 2020, Di Stefano et al. (SSRN record), Efron & Morris 1975 (metadata only);
  - RePEc pages: Leroy 2009, Leroy & Glomb 2018, Di Stefano et al. (HEC 1181).
- **Vendor pages** were read with WebFetch, whose answer is a summary of the page; quotes are the short passages it
  returned verbatim.
- **The simulation** (§5.2), pure Python, seed 20261205, 4,000 runs per cell:
  - Log ratio ~ N(ln 1.2, σ²), σ ∈ {0.35, 0.5}; sessions assigned to 3 windows with probabilities 0.45 / 0.35 / 0.20,
    or to 15 cells (each window split evenly over 5 weekdays). Real effect: +ln 1.35 in the 0.20 window.
  - **raw** and **min 6**: the per-cell mean log ratio.
  - **EB**: method-of-moments τ² = max(0, (between-cell mean square − pooled within-cell variance) ÷ (N ÷ k)); each
    mean shrunk by τ² ÷ (τ² + s² ÷ nⱼ) toward the grand mean.
  - **CI**: pooled-variance t interval of each cell against the rest at α = 0.05 ÷ k, and a gap of at least ln 1.15.
  - A claim is a best-to-worst gap of ln 1.25 or more; for CI, any flagged cell.
  - The done-share rows draw done with p = 0.9 per session. The Wilson intervals are computed exactly.

### Exact queries (WebSearch)

- `Gollwitzer Sheeran 2006 "Implementation intentions and goal achievement: A meta-analysis of effects and processes" d = .65`
- `Di Stefano Gino Pisano Staats "Making Experience Count" reflection individual learning working paper 14-093`
- `Leroy Glomb 2018 "Tasks interrupted" attention residue "ready-to-resume plan" Organization Science`
- `Gollwitzer 1999 "Implementation intentions: Strong effects of simple plans" American Psychologist 54 493 pdf`
- `Locke Latham 2002 "Building a practically useful theory of goal setting and task motivation" American Psychologist pdf specific difficult goals`
- `Roediger Karpicke 2006 "Test-enhanced learning: Taking memory tests improves long-term retention" Psychological Science pdf`
- `Leroy 2009 "Why is it so hard to do my work? The challenge of attention residue when switching between work tasks" abstract unfinished task time pressure`
- `Masicampo Baumeister 2011 "Consider it done! Plan making can eliminate the cognitive effects of unfulfilled goals" JPSP`
- `Wieth Zacks 2011 "Time of day effects on problem solving: When the non-optimal is optimal" Thinking & Reasoning insight problems`
- `May Hasher Stoltzfus 1993 "Optimal time of day and the magnitude of age differences in memory" synchrony effect`
- `Ebersbach Feierabend Nazari 2020 generating questions testing restudying long-term recall university Applied Cognitive Psychology`
- `"Di Stefano" "Gino" "Pisano" "Staats" reflection "Management Science" published learning by thinking 2023 OR 2024 OR 2025`
- `synchrony effect chronotype time of day cognitive performance meta-analysis effect size 2022 OR 2023 OR 2024`
- `Reclaim.ai help habits "ideal time" time window how scheduling works habit priority`
- Not run, because the session's shared search budget ran out: `RescueTime help "most productive" time of day report
  productivity pulse hours` and `Rize app docs focus time by hour "time of day" productivity insights help center`.
  RescueTime, Rize, Timing, Motion and the note tools were reached instead from their own help indexes by direct URL.

Index API queries: Europe PMC `DOI:` and `TITLE:"…"` searches; OpenAlex `works/doi:`; Crossref `works/<doi>` and
`works?query.bibliographic=Learning by Thinking Role of Reflection in Individual Learning&query.author=Di Stefano Staats`.

### What could not be accessed, or came only from a secondary source

- **Blocked:**
  - HTTP 403: the HBS faculty page, SSRN, HEC Paris's article, Taylor & Francis (Wieth & Zacks), Khan Academy's help
    centre, Wiley's PDF of Ebersbach et al., the HBS working-paper PDF;
  - bot walls: HAL (the Di Stefano working paper), PubMed (a cookie wall);
  - pages that need a script or sign-in: Khan Academy course pages, Coursera's help centre, the Hasher lab abstract
    page, the activity list of the Google Skills partner path;
  - unreachable: Brunel's repository (Chauhan et al., connection refused);
  - 404: Google Calendar's Time Insights page (a guessed address), Timing's stats page;
  - OpenAlex answered 429 after a few calls.
- **Read only in part, or through someone else:**
  - **Gollwitzer & Sheeran 2006** itself was not read; its numbers come from Gollwitzer's own 2009 chapter with
    Parks-Stamm.
  - **Di Stefano et al.**: only the SSRN abstract (through Crossref), the HEC abstract (RePEc) and HBS's own write-up.
    The 22.8 % and the Wipro design come from the write-up. The Management Science status is (s).
  - **Leroy & Glomb 2018**: the abstract (RePEc) and the university's news release, not the paper; the release gives no
    effect sizes.
  - **Ebersbach et al. 2020**: abstract only. The often-quoted 56 % vs 42 % figures (Edutopia) are (s) and not used.
  - **Nückles et al. 2009** (learning protocols): no abstract found; the 2020 review stands in.
  - **Efron & Morris 1975** (JASA): metadata only; the 1977 Scientific American article was read instead.
  - **Coursera Coach** and Khan Academy's lesson pages: not verified; the Khan row in §3.2 is (k).
- **Not consulted:** Google Calendar Time Insights, Sunsama's planning ritual, Duolingo, Clockwise's documentation from
  before its shutdown.

### Limits

- **No study tests a one-line note after a one-hour self-study session.** The design in §4.3 combines reflection
  (15 minutes a day, call-centre trainees), generation and testing effects (on the material itself) and resumption
  plans (office work). The one-line form and the adaptive prompt are extrapolations.
- **The simulation's spread** comes from 10 of the owner's sessions, one of them a stretched lab. The windows' shares and
  the ×1.35 effect are assumptions. The tables show the shape of the answer, not a forecast for this owner.
- **Confounds the data cannot remove.** Hour is tied to course, logging method and module. Real starts drift from plan,
  which is what makes S6 possible, but it also means the plan cannot be used as the hour.
- **Vendor behaviour is as documented on 2026-12-05.** Reclaim's habits page is marked as covering "Reclaim 1.0"
  features. Absence on a page is absence on that page, not proof that a product lacks a feature.
- **The file names in "How"** come from reading the code on this day. They name where a change would land, not a
  reviewed design. `EventDialog.tsx` changed on disk during the session (not by this research); its line numbers were
  read after that change.

[goll99]: https://www.socmot.uni-konstanz.de/sites/default/files/99_Gollwitzer_Implementation_Intentions.pdf
[ps09]: https://kops.uni-konstanz.de/server/api/core/bitstreams/eb48c8cf-7855-478e-90ec-1ea6d44f8252/content
[gs06]: https://doi.org/10.1016/S0065-2601(06)38002-1
[ll02]: https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf
[rk06]: https://psychology.ecu.edu/wp-content/pv-uploads/sites/216/2019/03/Roediger-Karpicke-2006.pdf
[rowland]: https://doi.org/10.1037/a0037559
[richland]: https://doi.org/10.1037/a0016496
[dunlosky]: https://www.aft.org/ae/fall2013/dunlosky
[leroy09]: https://ideas.repec.org/a/eee/jobhdp/v109y2009i2p168-181.html
[leroy18]: https://ideas.repec.org/a/inm/ororsc/v29y2018i3p380-397.html
[uw18]: https://www.washington.edu/news/2018/01/16/task-interrupted-a-plan-for-returning-helps-you-move-on/
[masicampo]: https://doi.org/10.1037/a0024192
[distefano]: https://doi.org/10.2139/ssrn.2414478
[hbswk]: https://www.library.hbs.edu/working-knowledge/reflecting-on-work-improves-job-performance
[hec1181]: https://ideas.repec.org/p/ebg/heccah/1181.html
[bertsch]: https://doi.org/10.3758/BF03193441
[ebersbach]: https://doi.org/10.1002/acp.3639
[nuckles20]: https://doi.org/10.1007/s10648-020-09541-1
[schmidt07]: https://doi.org/10.1080/02643290701754158
[may93]: https://doi.org/10.1111/j.1467-9280.1993.tb00573.x
[wieth]: https://doi.org/10.1080/13546783.2011.625663
[chauhan]: https://doi.org/10.1080/07420528.2025.2490495
[vinne]: https://doi.org/10.1177/0748730414564786
[em77]: https://efron.ckirby.su.domains/other/Article1977.pdf
[em75]: https://doi.org/10.1080/01621459.1975.10479864
[ghy]: http://www.stat.columbia.edu/~gelman/research/published/multiple2f.pdf
[anth-halluc]: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
[coursera-ml]: https://www.coursera.org/learn/machine-learning
[hf-llm-2]: https://huggingface.co/learn/llm-course/chapter2/1
[hf-agents-1]: https://huggingface.co/learn/agents-course/en/unit1/introduction
[gskills-536]: https://www.skills.google/course_templates/536
[gskills-4740]: https://partner.skills.google/paths/4740
[brilliant-paths]: https://brilliant.org/help/features/what-are-learning-paths/
[brilliant-streak]: https://brilliant.org/help/features/what-is-a-streak/
[readwise]: https://docs.readwise.io/readwise/docs/faqs/reviewing-highlights
[anki]: https://docs.ankiweb.net/getting-started.html
[remnote]: https://help.remnote.com/en/articles/6025481-creating-flashcards
[obsidian]: https://obsidian.md/help/plugins/daily-notes
[notion-templates]: https://www.notion.com/help/database-templates
[notion-cal]: https://www.notion.com/help/use-notion-calendar-with-notion
[sunsama-shutdown]: https://help.sunsama.com/docs/usage-guides/daily-highlights
[rt-highlights]: https://help.rescuetime.com/article/64-the-daily-highlights-report
[rt-productivity]: https://help.rescuetime.com/article/61-the-productivity-report
[reclaim-habits]: https://help.reclaim.ai/en/articles/4129152
[reclaim-auto]: https://help.reclaim.ai/en/articles/6207587-how-reclaim-manages-your-schedule-automatically
[motion-auto]: https://www.usemotion.com/help/time-management/auto-scheduling.md
[motion-considers]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/what-auto-scheduling-considers.md
[clockwise]: https://www.getclockwise.com/
[rize-focus]: https://docs.rize.io/focus/focus-metrics
[timing-reports]: https://timingapp.com/help/reports
