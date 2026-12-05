# Competitive landscape: who learning-curve competes with, and where it can win

Fetched 2026-12-05, between 05:55 and 06:30 UTC (08:55–09:30 Europe/Minsk), against the repository at `e0ac9ba`. Every claim about
another product was read on that vendor's own pages that morning: pricing, features, help centre, changelog, blog,
App Store listing, or a company filing. This builds on `docs/feature-research.md` (demand from vote trackers, 22 Nov)
and does not repeat it. It answers the owner's ask: what would make learning-curve a real rival on the market.

Legend:

- **(d)** read on the page that owns the claim. Pages were read with WebFetch, which returns a summary of the page, so
  quotes are as that summary gave them. A few prices were read in the page's HTML source instead, because the visible
  text hid them behind a toggle.
- **(s)** seen only in a search-result snippet; the page itself could not be read.
- **(k)** my general knowledge, not re-verified here. Treat it as a lead, not a fact.
- **(c)** read in this repository's code or docs at `e0ac9ba`.
- Matrix cells: **Y** documented, **P** partial, **N** the vendor says it is not offered, **–** looked for and not found
  in the pages read, **n/a** does not apply. The mark after a cell is the source kind.
- Prices are in USD per person and were read on 2026-12-05. Some sites served prices for Hungary; where no US price
  could be seen, the row says so.

## 1. Short answer

1. **The category the owner would compete in is emptying out for individuals.** Clockwise shut down on 27 Mar 2026
   (d). Reclaim was bought by Dropbox in Aug 2024, and its 2.0 no longer schedules a task's hours before its due date
   (d). Motion now sells an "agentic work suite for businesses", from $29 a month billed yearly for one person (d).
   Daily and weekly planners (Sunsama, Structured, Akiflow, Tweek) plan a day or a week at a time. Course platforms
   (Coursera, now merged with Udemy, and edX) plan only their own course. Nobody checked plans **a pipeline of courses
   from several providers inside a weekly budget**.
2. **learning-curve is strictly ahead on four things.** No checked rival documents them:
   - a finish date given as a **range from your real pace** (Monte Carlo, p50 and p90). The best any rival shows is one
     date (Motion's ETA) or a red flag. The only Monte Carlo forecast found is in a team tool, Tempo's Portfolio
     Manager (formerly LiquidPlanner) (d).
   - a re-plan offered as **alternatives with a price** (finish date, sessions moved, sessions past the deadline, "13 h
     a week → finish 18 Dec") before anything is applied. Rivals preview **one** proposal (Reclaim, Morgen, Structured,
     Trevor, Sunsama Autoplan) or offer choices without a cost (Motion's AI Agenda).
   - **review sessions placed in the calendar inside the budget** after a module is done. Anki and Duolingo space
     reviews only inside their own apps; no planner does it.
   - **lateness in three named gaps, in days** (Сделано к плану, План к цели, Прогноз к цели). Rivals have a flag.

   Two more leads hold only with a condition: a pace per course learned from logged time (the forecast uses it, the
   placers do not yet), and the plan kept in the learner's own files (only while the app is self-hosted). §5 checks
   each claim.
3. **Much of what looked unique in November is now table stakes.** An MCP server is offered by Todoist, TickTick,
   Sunsama, Reclaim, Akiflow, Morgen, FlowSavvy, Tweek, Structured, Amie, Routine and even Power Planner (all d). An AI
   that shows its changes before applying them exists in Reclaim, Structured, Trevor and Motion, and Morgen's AI
   Planner opens in preview (d). A weekly hour cap
   per area exists in SkedPal (d). Two-way Google and Outlook sync is common, and Todoist, TickTick, Google and Outlook
   publish ICS feeds.
4. **The table stakes learning-curve lacks are about reach, not features.** For the owner: a phone surface that works
   with the tab closed, and an address reachable from outside the laptop. For a product: accounts and hosting,
   onboarding for an empty plan, easy course intake, a remote MCP endpoint, Google OAuth verification (an unverified
   app is "limited to 100 new users", d), and payments.
5. **Positioning:** *For self-directed learners who take several online courses at once on a fixed weekly budget,
   learning-curve is the study planner that tells you honestly when each course will finish and what any change will
   cost. Unlike auto-schedulers, which fill a calendar with tasks and flag what is late, and course platforms, which
   plan only their own course, it plans a pipeline of courses from any provider inside your hours, learns your real
   pace, brings back what you learned, and lets any AI agent change the plan through the same rules and preview.*
6. **Five pillars** carry that statement (§6): honest finish dates, re-plans with prices, a pipeline of courses from
   any provider, learning that stays, and open to agents and owned by you. The strongest items to build, by
   competitive value: **C11** queue forecast, **X6** re-balance shown on the calendar, **C1** course lifecycle and
   queue, **C6** spaced review of finished courses, and **C7** a WIP limit that re-balance obeys. X1, X2, X10, X11 and
   X12 are catching up, and X3, X4, X5, C8 and C13 are polish.
7. **The smallest credible path to a product** is a self-hosted template first (each learner runs their own instance
   with their own Google project, so no accounts and no OAuth verification), then a hosted beta with accounts. AI
   costs little at this scale: about $0.05 a month per user on the smallest current models and $1–2 on mid-size ones
   (computed, §7.4). The edge itself (solver, Monte Carlo, reviews) needs no model at all.

## 2. Rivals by category (question 1)

The user in mind: two or three self-paced courses at once, a new one about every month, 12 h a week, a target date per
course. Each row says what the rival does for that user and what it lacks. "Lacks" is my judgement from the pages read.

### 2.1 AI auto-schedulers

| Rival | Status since 2024 | Platforms | Price (5 Dec 2026) | For a course pipeline | Lacks |
|---|---|---|---|---|---|
| **Motion** | Active. Repositioned on 8 Sep 2025: "Motion is building the first end-to-end agentic work suite", with "AI Employees" for businesses ([blog][mo-blog]) (d). | Web, macOS, Windows, iOS, Android ([download][mo-dl]) (d). | Individuals: Pro AI $29/mo billed yearly or $49 monthly; Business AI $39 or $69. AI credits per seat. No free tier, no student discount ([pricing][mo-price], page source) (d). | Tasks and projects take a duration and a hard or soft deadline; work is chunked and auto-scheduled; past-due tasks move to the next open slot ([how it works][mo-how]) (d). Each task has a single ETA and a project gets **Scheduled Past Deadline** ([status][mo-status]) (d). AI Agenda offers Do ASAP, Extend deadline or Ignore warning ([agenda][mo-agenda]) (d). | No weekly hour cap; one date, not a range; options without a cost; $348+ a year; built for teams now. |
| **Reclaim** | Acquired: "Reclaim.ai has been acquired by Dropbox" (20 Aug 2024, [blog][re-dbx]) (d). Reclaim 2.0 for every account since May 2026; in 2.0 Tasks "no longer automatically schedule dedicated task time on your calendar" ([switching][re-2]) (d). | Web only; "Reclaim doesn't have native mobile apps", add it to the home screen ([mobile][re-mobile]) (d). | Lite free; Starter $10/mo yearly, $12 monthly; Business $15/$18. "50% discount for 12 months for students" ([pricing][re-price]) (d). | One overall **Focus Time weekly goal** with a minimum and maximum per day ([focus][re-focus]) (d). An **At Risk** task category ([tasks][re-tasks]) (d). Chat changes are staged in **Preview Mode** ([2.0][re-20]) (d). The "Plan tasks before deadlines" agent is "Coming Soon" ([agent][re-deadline]) (d). | Per-course hours to a date (gone in 2.0); a forecast; mobile apps. |
| **Clockwise** | **Shut down.** "Our product will no longer be available starting on March 27, 2026"; "the Clockwise team is joining Salesforce"; user data deleted ([site][cw]) (d). | — | — | — | Gone. Its page points users to Reclaim (d). |
| **Akiflow** | Active, changelog to 3 Dec 2026 ([changelog][ak-log]) (d). | Web, macOS, Windows, iOS, Android, Wear OS, iPad ([download][ak-dl], [log][ak-log]) (d). | Pro $19/mo yearly or $34 monthly; no free plan; 40% off yearly for students ([pricing][ak-price]) (d). | Daily planning and shutdown rituals, focus timer ([features][ak-feat]) (d). ASAP and Optimize work on **today only**: "Neither feature plans a whole week" ([optimizer][ak-opt]) (d). | Multi-week goals, hour budget, forecast. |
| **Morgen** | Active, 4.5.0 on 25 Nov 2026 ([changelog][mg-log]) (d). | Windows, Mac, Linux, iOS, Android, web ([pricing][mg-price]) (d). | Pro $15/mo yearly or $30 monthly; 25% off for students ([pricing][mg-price]) (d). | AI Planner makes plans up to **8 days** ahead, splits long tasks, opens in preview ([guide][mg-guide]) (d). At-risk warning when a task lands past its due date ([changelog][mg-log]) (d). Reschedules missed tasks after approval (d). | A horizon past 8 days, an hour budget, a forecast, Russian. |
| **SkedPal** | Active; no dated release notes read. | Web, a Status Tracker for Windows, macOS and Linux, iOS, Android ([apps][sk-apps]) (d). | Core $9.95/mo yearly; Pro $14.95/mo yearly ([pricing][sk-price], page source) (d). No student discount (d). | **The closest scheduler.** Zone budgets set a "maximum amount of time that can be scheduled per day and/or per week", also per project ([budgets][sk-budget]) (d). "Find time for my project to complete by May 10th" ([how it works][sk-how]) (d). Slack shown green, yellow and red; Suggestions propose one new date ([status][sk-status], [suggestions][sk-sugg]) (d). | A range forecast, compared options, data export ("planned", [export][sk-export]) (d), any API or AI chat. |
| **FlowSavvy** | Active; API and MCP since 30 May 2026 ([changelog][fs-log]) (d). | Web, iOS, Android ([pricing][fs-price]) (d). | Basic free (2 weeks out); Pro $10/mo yearly or $14 monthly (8 weeks out); students 50% off the first year ([pricing][fs-price]) (d). | Auto-schedules tasks to their due dates; "hit 'recalculate'" to re-plan missed ones ([home][fs-home]) (d); late tasks turn red ([late][fs-late]) (d). | Hour budgets, analytics, forecast. |
| **Trevor AI** | Active. | Web app only, "Add to Home Screen" ([docs][tr-docs]) (d). | Free; Pro $5/mo yearly or $6 monthly ([home][tr-home], page source) (d). | Plan My Day for one day to a week; Ask Trevor shows a preview and asks to confirm; a progress dashboard ([docs][tr-docs]) (d). | Multi-week goals, budget, forecast, API. |

#### Conclusion

SkedPal is the only scheduler that holds a weekly hour cap and a project deadline together, and it stops at slack
colours. Motion is the only one that gives a finish date, and it gives one date. None documents a range, compared
options with a cost, or reviews. The category is moving to business agents (Motion), being absorbed (Reclaim) or
closing (Clockwise). That leaves the long-horizon individual planner less served than it was in 2024.

### 2.2 Daily planners

| Rival | Status since 2024 | Platforms | Price | For a course pipeline | Lacks |
|---|---|---|---|---|---|
| **Sunsama** | Active, weekly changelog to 30 Nov 2026 ([changelog][su-log]) (d). "Agentic daily planning is in beta" (Autoplan) ([daily planning][su-daily]) (d). | iOS, Android, macOS, Windows, Linux, web ([pricing][su-price]) (d). | Pro $17/mo yearly or $22 monthly. "Sunsama doesn't have a free forever plan". Student discount by email ([pricing][su-price], [billing][su-bill]) (d). | A **daily** workload threshold ([settings][su-set]) (d). Planned vs actual time and analytics ([times][su-times], [analytics][su-ana]) (d). Weekly objectives with a "What remains this week" fit check ([objectives][su-obj]) (d). Incomplete tasks roll over at midnight ([rollover][su-roll]) (d). Remote MCP ([MCP][su-mcp]) (d). Sunny applies changes and offers Undo afterwards ([Sunny][su-sunny]) (d). | A goal with total hours and a date across weeks; a weekly cap; a forecast. |
| **Structured** | Active, 5.0.1; sharing "with others" in 5.0 ([App Store][st-app]) (d). | iPhone, iPad, Mac, Watch, Vision Pro, Android, web with fewer features ([App Store][st-app], [web][st-web]) (d). | Free tier; Pro in-app from $2.99–7.99/mo, $9.99–39.99/yr, $99.99 lifetime, by region ([App Store][st-app]) (d). | A day timeline. AI suggestions are reviewed before they apply ([AI edits][st-ai]) (d). MCP ([MCP][st-mcp]) (d). 28 languages including Russian (d). "doesn't include any analytics or statistics" ([analytics][st-ana]) (d). | Projects, estimates, budget, analytics, two-way calendar sync ("on our Roadmap", [export][st-exp]) (d). |
| **Amie** | Active, moved toward "AI meeting notes" and agents ([home][am-home]) (d). MCP 14 Jul 2026; Outlook two-way 5 Aug 2026 ([changelog][am-log]) (d). | Web, macOS, Windows, Linux, iOS ([install][am-inst]) (d). | Prices render by script. Last published (Feb 2025): Personal $6/$10, Pro $15/$20 ([changelog][am-log]) (d). | To-dos with a duration and a deadline are placed by AI Scheduling ([AI scheduling][am-ai]) (d). | Work spread over weeks, logging, budget; Android. |
| **Routine** | Active; Routine 2.0 with AI and agents on 21 Jul 2026; MCP 28 Aug 2026 ([changelog][ro-log]) (d). | macOS, Windows, Linux, web, iOS, Android ([pricing][ro-price]) (d). | Free; Personal $5/mo; Professional $10/mo ([pricing][ro-price]) (d). | Projects group tasks; no estimate or deadline described ([changelog][ro-log]) (d). Offline mode (d). Outlook "not supported yet" ([Outlook][ro-ol]) (d). | Estimates, deadlines, rollover, budget. |
| **Tweek** | Active; desktop apps in Nov 2026 ([changelog][tw-log]) (d). | Web, iPhone, iPad, Android, Mac, Windows, Garmin ([facts][tw-facts]) (d). | Free; Premium $5.99/mo or $49.99/yr; student promo codes by email ([pricing][tw-price], [help][tw-cost]) (d). | A weekly list; unfinished tasks move every night ([help][tw-move]) (d). MCP, a ChatGPT app and a Claude connector ([MCP][tw-mcp]) (d). | Durations, budget, logging, forecast. |
| **Notion Calendar** | "Cron is now Notion Calendar … free to all users" (17 Jan 2024, [blog][nc-blog]) (d). | Web, macOS, Windows, iOS, Android ([apps][nc-apps]) (d). | Free ([pricing][nc-price]) (d). | Dated items of Notion databases appear on the calendar ([with Notion][nc-db]) (d). | Any planning logic. |

#### Conclusion

Sunsama is the strongest daily planner for this user: it measures planned against actual, holds weekly objectives
and checks whether the rest of the week fits. It still plans a day at a time and has no multi-week goal or forecast.
The others are day or week lists with an AI layer. Every one of them has added MCP or an agent in 2026, so AI access is
no longer a differentiator in this category.

### 2.3 Task managers with planning

| Rival | Status since 2024 | Platforms | Price | For a course pipeline | Lacks |
|---|---|---|---|---|---|
| **Todoist** | Active. Deadlines (paid) Jan 2025, Outlook integration Jun 2025 ([2025][td-2025]) (d). Pro rose to $7 monthly and $60 yearly on 10 Dec 2025 ([update][td-up]) (d). An official MCP server ([AI][td-mcp]) (d). A security incident on 23 Nov 2026 exposed emails and old password hashes of about 6 % of users ([incident][td-sec]) (d). | Linux, Mac, Windows, iPhone, iPad, Android, Apple Watch, Wear OS, browser extensions ([downloads][td-dl]) (d). | Beginner free; Pro $5/mo yearly or $7 monthly; Business $8/$10 ([pricing][td-price]) (d). No student discount (d). | Tasks take a deadline and a duration on paid plans (d). Overdue work moves only with a **Reschedule** button ([Today][td-today]) (d). Karma, daily and weekly goals, streaks; it counts completed tasks, not time ([productivity][td-prod]) (d). An iCal feed per project ([feed][td-feed]) (d). | A course total, sessions spread over weeks, a weekly cap, logged time, a forecast. |
| **TickTick** | Active. v8.0 (8 Jan 2026) with a yearly heatmap; MCP on 29 Apr 2026; AI Assistant on 8 Oct 2026 ([updates][tt-log]) (d). | Web, Windows, Mac, phones, tablets, watches ([platforms][tt-plat]) (d). | Free; Premium $49.99/yr; education 25 % off, $37.99 ([upgrade][tt-up], [education][tt-edu]) (d). | The AI Assistant can "plan a day, week, or month" and "aims to avoid overloading any single day" ([assistant][tt-ai]) (d). Pomodoro and focus records with statistics ([focus][tt-focus]) (d). An official MCP with 54 tools ([MCP][tt-mcp]) (d). Google two-way; Outlook as a subscription ([Google][tt-g], [Outlook][tt-ol]) (d). | An hour budget, a deterministic re-plan, a forecast, pace per course. |
| **Things 3** | Active; 3.25 on 24 Nov 2026 ([release notes][th-rn]) (d). | Mac, iPhone with Watch, iPad, Vision; no web ([platforms][th-plat]) (d). | One-time: Mac $49.99, iPhone $9.99, Vision $29.99 (d), iPad $19.99 (s) ([buying][th-buy]). | Projects with deadlines only ([features][th-feat]) (d). "Things does not currently offer direct integration" with AI tools ([AI][th-ai]) (d). It "can't send to-dos … to Apple Calendar" ([calendar][th-cal]) (d). | Hours, budgets, dates at risk; anything off Apple devices. |

#### Conclusion

Task managers record what was finished, not how long it took. TickTick comes closest: focus records, and an AI that
plans a month without overloading a day. But its plan is a chat answer, not a budgeted solver, and it gives no
forecast. Todoist and TickTick ship official MCP servers, so an agent can already drive them. None models a course's
hours or a target at risk.

### 2.4 Study planners and learning apps

| Rival | Status since 2024 | Platforms | Price | For a course pipeline | Lacks |
|---|---|---|---|---|---|
| **MyStudyLife** | Active; rebuilt in 2024; "has not been sold, wound down or handed to anyone else" (page updated 3 Dec 2026, [what's changed][msl-w]) (d). Scout, an AI study coach, in 9.0.x ([App Store][msl-app]) (d). | Web, iOS, Android ([home][msl-home]) (d). | Free (5 tasks); MSL+ $6.99/mo or $39.99/yr ([MSL+][msl-plus]) (d). | A school timetable model. Scout "turns exam dates into revision plans" ([home][msl-home]) (d). A separate web tool splits weekly revision hours across subjects and saves nothing ([revision tool][msl-rev]) (d). LMS deadlines through 30+ calendar feeds (d). | A course with hours, sessions placed across weeks, re-plan, forecast; English only. |
| **Shovel** | Active; App Store 3.3.2 ([App Store][sh-app]) (d). Its site was behind a captcha. | Web, iPhone, iPad, Mac ([App Store][sh-app]) (d). | In-app "Lifetime plan" $46.99 or $13.99 ([App Store][sh-app]) (d); subscription price not verified. | **The closest study planner.** Tasks with estimates and deadlines; an "Ideal schedule" of free time; a per-task "time cushion" showing whether it fits; manual timeboxing; a timer; a study streak ([App Store][sh-app]) (d). | A range forecast, reviews, AI or API; calendar sync could not be confirmed. |
| **Power Planner** | Active, Dec 2026 build ([App Store][pp-app]) (d). | iOS, Android, Windows, Mac, web beta ([platforms][pp-plat]) (d). | Free; Premium $4.99 once ([pricing][pp-price]) (d). | Homework, grades and GPA; no study time. An **MCP server in beta** for ChatGPT ([MCP][pp-mcp]) (d). | Any notion of study hours. |
| **Coursera** (with Udemy) | The combination with Udemy completed on 11 May 2026 ([IR][co-ir]) (d). | Web, iOS, Apple TV ([App Store][co-app]) (d); Android (k). | Coursera Plus $59/mo with a 7-day trial; $399/yr in the page source ([Plus][co-plus]) (d). | Per-course deadlines; "if you fall behind, we'll automatically reset your deadlines" ([help][co-dl]) (s); deadlines sync one way to a calendar (s); a weekly goal tracker (s); Coach for practice and explanations ([Coach][co-coach]) (d). | Anything across courses or providers. |
| **edX** (2U) | 2U "emerged from Chapter 11 as a privately held entity" on 13 Sep 2024 ([2U][2u-out]) (d). | Web, iOS ([App Store][ex-app]) (d). | Courses "typically start around $50"; programs about $500 ([edX][ex-worth]) (d). | Suggested dates from enrollment and a "Shift due dates" button (s, [help][ex-ss]); a Weekly Learning Goal widget of 1, 3 or 5 days ([Open edX docs][ex-wg]) (d); Xpert assistant ([press][ex-x]) (d). | As Coursera. |
| **Duolingo** | Active; stops selling new Max subscriptions in Nov 2026 (s, shareholder letter). | iOS, visionOS (d); Android, web (k). | Free with ads; Super about $84/yr (k); App Store lists $9.99–119.99 without terms ([App Store][du-app]) (d). | Streaks with freezes, weekly leagues, spaced repetition inside its own content ([streak][du-vac], [SR][du-sr]) (d). | Anything outside its own curriculum. |
| **Brilliant** | Active ([home][br-home]) (d). | Web, iOS, Android, visionOS ([App Store][br-app]) (d). | US price only as unlabelled App Store items ($24.99–191.99); the site showed Hungarian forints ([subscribe][br-sub]) (d). | Streaks and "Streak Charges"; Koji "builds a learning plan" toward a target exam, with no calendar ([Koji][br-koji]) (d). Lessons "aren't available for download or offline use" ([offline][br-off]) (d). | As Duolingo. |
| **Khan Academy** | Active, nonprofit ([App Store][ka-app]) (d). | Web, iOS (d); Android (k). | Free; Khanmigo for learners $4/mo or $44/yr, US only ([learners][ka-km]) (d). | **A weekly streak**: at least one skill to proficient each week; levels ([streaks][ka-stk]) (d). | As Duolingo. |
| **Anki** | Business and open-source stewardship moving to AnkiHub (2 Feb 2026, [forum][an-f1]) (d). | Windows, macOS, Linux, AnkiWeb, AnkiDroid ([apps][an-apps]) (d); AnkiMobile ([App Store][an-am]) (d). | Free; AnkiMobile $24.99 once (d). | The reference for spaced review: FSRS, a workload simulator, "Future Due" load forecast, review-time graphs, "Easy Days" ([options][an-do], [stats][an-st]) (d). | Courses, hours, deadlines, calendar. Card level only. |

#### Conclusion

Study planners are shaped by school: semesters, timetables, homework, grades. Shovel is the nearest in concept (an
estimate, a deadline, a time cushion) but plans by hand and gives a fixed answer. Course platforms plan one course on
one platform and fix lateness by pushing deadlines. Learning apps own the habit mechanics (streaks, freezes, leagues,
spaced repetition) on closed content. Nobody plans courses from several providers against one weekly budget.

### 2.5 AI built into the big calendars

| Rival | Status since 2024 | Platforms | Price | For a course pipeline | Lacks |
|---|---|---|---|---|---|
| **Google Calendar with Gemini** | The Gemini app creates, finds, edits and cancels events (GA 13 May 2025). On 9 Sep 2026 Gemini began scheduling from any Workspace app, with a preview card before calendar actions; Google AI Pro is listed "excluding scheduling"; English only ([Workspace Updates][gw-0909]) (d). Whether Calendar "Goals" still exist could not be confirmed. | Web, Android, iOS (k). | "Help me schedule" is listed for Business and Enterprise Standard and Plus ([help][gc-hms]) (d). Workspace and Google AI prices were shown in euros and forints, not USD ([Workspace][gw-price], [Google AI][g1-plans]) (d). Students get Google AI Plus free for a year (d). | Booking meetings with people. Focus-time blocks that decline meetings ([focus][gc-focus]) (d). Time Insights shows scheduled time, not logged time, for work or school accounts ([insights][gc-ti]) (d). | Goals with hours, a budget, a re-plan of missed work, a forecast. |
| **Microsoft 365 Copilot in Outlook** | Chat suggests times for a "1:1 or focus session" (9 Apr 2025) ([updates][ms-upd]) (d). Scheduling from an email thread with a draft to review (roadmap #494154, Jul 2025) (d). Automatic rescheduling of personal appointments on a conflict ([help][ms-resched]) (d). | Outlook for Windows, Mac, web, iOS, Android ([FAQ][ms-faq]) (d). | Personal $9.99/mo or $99.99/yr; Family $12.99/$129.99; Premium $19.99/$199.99 ([compare][ms-cmp]) (d). Copilot Business $21 per user a month yearly ([pricing][ms-cop]) (d). Consumer plans are documented only for email summaries ([consumer][ms-cons]) (d); Copilot in Outlook "requires a Microsoft Copilot (work) license" ([FAQ][ms-faq]) (d). | Meetings and focus blocks. Viva Insights books focus time "up to four hours every day" ([focus plan][ms-viva]) (d). | As Google. |

#### Conclusion

The AI in the big calendars books meetings. The pieces near study (focus time, insights, scheduling help) sit on work
plans and mostly in English. Neither models self-study hours or a target date. Their role for learning-curve is the
destination calendar, and two-way sync with both is already built.

### 2.6 Substitutes: a chat assistant, a generated mini-app, a team tool

- **A general chat assistant.** ChatGPT's study mode (29 Jul 2025) tutors step by step; "Goal setting and progress
  tracking across conversations" is listed only as something OpenAI is exploring ([study mode][oa-study]) (d). The
  Google Calendar app in ChatGPT, published by OpenAI, can "create, update, or delete events directly from task
  prompts" ([listing][oa-gcal]) (d). Gemini has Guided Learning on LearnLM ([blog][g-guided]) (s). So a learner can ask a
  chat for a study plan and have it written into the calendar today. What the chat lacks is memory of the budget and
  of logged time, rules for a re-plan, and a forecast.
- **A generated mini-app.** Taskade publishes a free "Course Finish Plan" app kit: enter lessons with their minutes, a
  finish date and study days; it orders the lessons and "if you miss a day, it builds a new schedule starting from
  today" ([app][tk-cfp]) (d). Spreading one course over days is now a commodity.
- **A team project tool.** Tempo's Portfolio Manager, "formerly LiquidPlanner", "runs sophisticated Monte Carlo
  simulations" and forecasts "start and finish dates with a 90% confidence level" ([product][tp-pm]) (d). It is the
  only Monte Carlo finish forecast found, and it is a team portfolio tool.
- **Course trackers.** Class Central lets a learner mark a course "Taking right now" or "Completed" (s); its help
  centre returned 403.

#### Conclusion

The real substitute for a study planner is "ask a chatbot, then write events into Google Calendar". It is free and
already works. learning-curve has to beat it on what a chat cannot keep: the budget, the logged pace, the forecast and
the rules of a re-plan.

## 3. Capability matrix

Codes: C01 weekly hour budget or cap · C02 goal with total estimate and deadline, placed across weeks · C03 re-plan of
missed work · C04 preview of a re-plan with alternatives and their cost · C05 finish forecast (range or flag) · C06
actual time logged · C07 pace learned from history · C08 focus timer · C09 spaced review scheduled · C10 course
structure intake · C11 weekly review or goals · C12 streak, heatmap or analytics · C13 two-way Google and Outlook · C14
ICS feed out · C15 multi-step undo and trash · C16 API or MCP · C17 in-app AI changes the plan, with preview · C18
offline, local data or full export · C19 Russian and Spanish UI · C20 sharing. The learning-curve column is (c), from
the code at `e0ac9ba`; the files are named in §5.

### 3.1 Schedulers and daily planners

| Code | Motion | Reclaim | Akiflow | Morgen | SkedPal | FlowSavvy | Trevor | Sunsama | Structured | Tweek | **learning-curve** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C01 | – | P d (one weekly Focus goal) | – | P d (frames, no cap) | **Y d** | – | – | P d (daily only) | – | – | **Y** (week budget, day limit) |
| C02 | **Y d** | N d (2.0) | – | P d (8 days) | **Y d** | P d | – | N d | – | – | **Y** (New course) |
| C03 | **Y d** | P d | P d | P d (approve) | P d | P d (button) | P d | **Y d** (rollover) | P d | **Y d** | **Y** (Catch-up, re-balance; on request) |
| C04 | P d (options, no cost) | P d (one proposal) | – | P d (one proposal) | P d (one date) | – | P d (one proposal) | P d (draft review) | P d (review) | – | **Y** (priced alternatives) |
| C05 | P d (one ETA, flag) | P d (flag) | – | P d (flag) | P d (slack colours) | P d (flag) | – | P d (week fit) | – | – | **Y** (p50–p90 range) |
| C06 | P d (Business) | P d | P d | P d | **Y d** | P d | P d | **Y d** | N d | – | **Y** (Finish asks real length) |
| C07 | – | – | – | – | – | – | P d (predicts, source unstated) | P d (report only) | – | – | **Y** (pace per course feeds the forecast) |
| C08 | – | P d | **Y d** | – | P d | – | **Y d** | **Y d** | **Y d** | – | **Y** (shared stopwatch, Mac app) |
| C09 | – | – | – | – | – | – | – | – | – | – | **Y** (module reviews at 1, 3, 7 days) |
| C10 | P d (AI project from text) | – | – | – | – | – | – | – | P d (scan a paper list) | – | P (pasted syllabus; no platform import) |
| C11 | P d (daily) | P d | **Y d** | P d (daily) | – | – | P d | **Y d** | – | – | **Y** (week review, goals of the week) |
| C12 | P d | **Y d** | P d | – | P d | – | **Y d** | **Y d** | N d | – | **Y** (burn-up, heatmap, load) |
| C13 | P d (tasks one way) | **Y d** | **Y d** | **Y d** | **Y d** | P d | **Y d** | **Y d** | N d (import) | P d | **Y** |
| C14 | – | – | – | – | – | – | – | – | N d | P d (one-off file) | **Y** (feed per calendar) |
| C15 | – | – | P d (undo, 30-day trash) | P d | – | – | – | P d | – | P d (30-day restore) | **Y** (history timeline, 30-day trash) |
| C16 | P d (REST) | **Y d** (MCP) | **Y d** (MCP) | **Y d** (MCP beta) | P d (Zapier) | **Y d** (MCP) | – | **Y d** (MCP) | **Y d** (MCP) | **Y d** (MCP, API) | P (MCP on localhost only) |
| C17 | **Y d** (approve) | **Y d** (Preview) | P d | – | – | – | **Y d** (preview) | P d (undo after) | **Y d** (review) | P d | P (any chat via clipboard; preview, then apply) |
| C18 | – | – | P d (offline) | – | N d | – | P d (CSV) | P d (export) | P d (JSON) | P d | **Y** (JSON files, self-host) |
| C19 | N d (en) | – | N d (en) | P d (es) | – | N d (en) | N d (en) | – | **Y d** (28) | P d (16) | **Y** (ru, en, es) |
| C20 | **Y d** | **Y d** | P d | **Y d** | P d | – | P d | **Y d** | P d | **Y d** | N |
| Phone app | **Y d** | N d (web) | **Y d** | **Y d** | **Y d** | **Y d** | N d (web) | **Y d** | **Y d** | **Y d** | N (layout only) |
| Price, 1 person | $29–49/mo | free–$12 | $19–34 | $15–30 | $9.95–14.95 | free–$14 | free–$6 | $17–22 | free–$7.99 | free–$5.99 | free, self-hosted |

Amie, Routine and Notion Calendar are left out of the matrix: none of them holds an estimate or a forecast (§2.2).

### 3.2 Task managers and the big calendars

| Code | Todoist | TickTick | Things 3 | Google + Gemini | Outlook + Copilot | **learning-curve** |
|---|---|---|---|---|---|---|
| C01 | – | – | – | – | P d (Viva focus quota) | **Y** |
| C02 | P d (deadline, duration) | P d (AI plans a month) | N d | – | – | **Y** |
| C03 | N d (manual button) | P d (Postpone; AI on request) | – | N d (declined meetings only) | P d (conflicts only) | **Y** |
| C04 | – | P d (changes shown first if asked) | – | P d (meeting times) | N d | **Y** |
| C05 | – | – | – | – | – | **Y** (range) |
| C06 | N d | **Y d** | – | P d (scheduled, not logged) | P s | **Y** |
| C07 | – | P s (actual beside estimate, per task) | – | – | – | **Y** |
| C08 | N s (third-party only) | **Y d** | – | P d (focus blocks) | P d (focus blocks) | **Y** |
| C09 | – | – | – | – | – | **Y** |
| C10 | P d (CSV, templates) | P d (app imports) | P d (Todoist import) | P d (ICS import) | P s (ICS import) | P |
| C11 | P d (goals) | P d (summary reports) | P d (lists) | P d (Planner Gem) | – | **Y** |
| C12 | **Y d** (Karma, streaks) | **Y d** (heatmap, habits) | N d | P d (work accounts) | P s | **Y** |
| C13 | P d (events read-only) | P d (Google two-way) | N d | **Y d** | P k | **Y** |
| C14 | **Y d** | **Y d** | – | **Y d** | **Y d** | **Y** |
| C15 | P d (paid backups) | P s (trash) | P s | P d (undo notice) | P k | **Y** |
| C16 | **Y d** (MCP, REST) | **Y d** (MCP) | P d (URL scheme, no MCP) | P k (API) | P d (agents) | P |
| C17 | P d (capture only) | **Y d** | N d | **Y d** (undo after; preview card in Workspace) | **Y d** (partial preview) | P |
| C18 | **Y d** (offline) | P d (backup) | **Y d** (offline, SQLite export) | P d (export) | P k | **Y** |
| C19 | **Y d** | **Y d** | **Y d** | P d (Gemini English only) | P k | **Y** |
| C20 | **Y d** | **Y d** | N d | **Y d** | **Y d** | N |
| Phone app | **Y d** | **Y d** | **Y d** (Apple) | Y k | **Y d** | N |
| Price, 1 person | free–$7/mo | free–$49.99/yr | $9.99–49.99 once | work plans for scheduling | $9.99–19.99/mo; work licence for scheduling | free, self-hosted |

### 3.3 Study planners and learning apps

| Code | MyStudyLife | Shovel | Power Planner | Coursera | edX | Duolingo | Brilliant | Khan | Anki | **learning-curve** |
|---|---|---|---|---|---|---|---|---|---|---|
| C01 | P d (web tool) | P d (free-time schedule) | – | P s (days a week) | P d (days a week) | P d (daily goal) | – | – | P d (daily limits) | **Y** |
| C02 | P d (Scout drafts) | P d (manual boxes) | – | P s (own course) | P s (own course) | n/a | P d (Koji plan) | – | – | **Y** |
| C03 | N d (tool) | P d | – | **Y s** (reset deadlines) | **Y s** (shift dates) | – | – | – | – | **Y** |
| C04 | – | P d (effect on free time) | – | – | – | – | – | – | P d (FSRS simulator) | **Y** |
| C05 | – | **Y d** (time cushion, fixed) | – | – | – | – | – | – | P d (load, not finish) | **Y** (range) |
| C06 | – | **Y d** | – | – | – | – | – | – | **Y d** | **Y** |
| C07 | – | – | – | – | – | – | – | – | **Y d** (memory, not pace) | **Y** |
| C08 | **Y d** | P d | – | – | – | – | – | – | – | **Y** |
| C09 | – | – | – | P d (pilot) | – | **Y d** (in app) | P d | P d (mastery) | **Y d** (in app) | **Y** (in the calendar) |
| C10 | P d (photo, LMS feeds) | – | – | n/a | n/a | n/a | P d (homework) | n/a | P d (shared decks) | P |
| C11 | P d (reminders) | P d | **Y d** (reminders) | P s | P d | P d | P d | P d (weekly streak) | – | **Y** |
| C12 | P d | P d (streak) | P d (grades) | P d (progress bar) | – | **Y d** | **Y d** | **Y d** | P d (calendar graph) | **Y** |
| C13 | **Y d** (direction unstated, paid) | – | P d (one way) | P s (one way) | P s (one way) | – | – | – | – | **Y** |
| C16 | – | – | **Y d** (MCP beta) | P d (ChatGPT app) | – | – | – | – | P d (add-ons) | P |
| C17 | **Y d** (Scout writes) | – | – | P d (Coach tutors) | P d (Xpert) | P d (tutor) | P d (Koji) | P d (Khanmigo) | – | P |
| C19 | N d (en) | N d (en) | P d (es, no ru) | **Y d** | N d | **Y d** | N d | P d (es, no ru) | **Y d** | **Y** |
| Price | free–$39.99/yr | $46.99 lifetime | $4.99 once | $59/mo, $399/yr | ~$50 a course | Super ~$84/yr (k) | US price not read | free; $44/yr tutor | free; $24.99 iOS | free |

## 4. Table stakes learning-curve lacks (question 2)

A table stake here is something most rivals in §2 have and a newcomer would miss in the first week.

| Table stake | Who has it (checked) | Needed by the owner? | Needed for a product? | Size | Item |
|---|---|---|---|---|---|
| **A phone surface that works with the tab closed**: install, Today first, push reminders | Native apps in Motion, Akiflow, Morgen, SkedPal, FlowSavvy, Sunsama, Structured, Tweek, MyStudyLife; home-screen web app in Reclaim and Trevor (all d). Web Push works for Home Screen web apps since iOS 16.4 ([WebKit][wk-push]) (d). | **Yes.** Reminders call `new Notification` from an open tab only (experience review X11). | Yes. | S layout, M PWA | X11 |
| **An address outside the laptop** (hosting, TLS, a login) | Every hosted rival. | **Yes**, for the phone. | Yes. | M | `docs/deployment.md`; sign-in design |
| **A remote MCP endpoint** with OAuth, usable from claude.ai and ChatGPT | Todoist, TickTick, Sunsama, Reclaim, Akiflow, FlowSavvy, Tweek, Amie (all d). | Useful. | **Yes**: in 2026 a planner without it looks closed. | M | `docs/llm-integration-research.md` §4.3 |
| **Accounts and per-user storage** | Every hosted rival. | No. | **Yes.** | L | `docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md` |
| **Google OAuth verification** for calendar sync | Required: an unverified app "will be limited to 100 new users until it is verified" ([Google][g-unverified]) (d). Not needed for "apps created in Personal mode for use only by the creator" (d). | No. | **Yes**, before 100 users. | M, mostly paperwork | — |
| **Onboarding for an empty plan**: a sample plan, charts that wait for data, a first course in a minute | Every consumer rival (k). | No. | **Yes**: a new user always starts with little data. | S–M | X2 |
| **Course intake that is easy for any course** | Motion builds a project from a description (d); MyStudyLife scans a timetable photo (d). Coursera's integrations are for business customers: "Contact Sales" ([fact sheet][co-biz]) (d). No learner-side API was found for Coursera. Udemy's affiliate API closed on 1 Jan 2025, according to third-party pages only (s). | Partly: the parser reads Google Skills paths today (c). | **Yes**: paste a page or a URL and get modules and hours. | M (with a model) | New course |
| **Built-in AI** without the clipboard | Reclaim, Structured, Trevor, Motion, Sunsama (d). | Optional. | Yes, as an option with the learner's key or a small included quota. | M | `llm-integration-research.md` §9 |
| **Sharing**: an accountability partner, a read-only progress page | Sunsama, Structured, Tweek; leagues and friends in Duolingo and Brilliant (d). | No. | Nice to have. | M | — |
| **Payments, terms, privacy, data deletion** | Every paid rival. | No. | **Yes.** | M | — |
| **Day rituals** (plan the day, shut it down) | Sunsama, Akiflow (d). | Asked as a question. | Expected by planner users. | S–M | X10 |
| **Reward moments** | Duolingo, Brilliant, Khan weekly streak (d). | Asked as a question. | Expected by learning-app users. | M | X1 |

Already at parity or better, so not on the list: two-way Google and Outlook sync, ICS feeds, undo history and trash,
a focus timer with a desktop app, analytics, three UI languages including Russian, keyboard use.

#### Conclusion

For the owner, two stakes matter: the phone (X11) and a reachable address. Everything else on the list is for a
product. The order there is: a reachable host and onboarding (without them nobody else can start), then course intake
and a remote MCP endpoint (without them the first course takes too long), then accounts, verification and payments.

## 5. Where learning-curve is already ahead (question 3)

Each claim was checked against the closest rival's own docs (§2). "Ahead" means no checked rival documents it.

| Claim | Where it is in learning-curve (c) | Closest rival and what it documents | Verdict |
|---|---|---|---|
| A finish date as a **range** from the learner's real pace | `packages/plan-domain/src/insights/forecast.ts` ("Evidence-Based Scheduling's Monte Carlo", p50 and p90) | Motion: one ETA per task (d). SkedPal: slack colours (d). Shovel: a fixed time cushion (d). Anki: a load forecast, not a finish (d). Tempo Portfolio Manager: Monte Carlo at 90 %, for teams (d). | **Ahead** among personal planners and study apps. |
| A re-plan shown as **alternatives with a price** before applying, inside the weekly budget and day limit | `packages/plan-domain/src/rebalance/` (`lp.ts`, `options.ts`, `report.ts`); `docs/rebalancing.md` | Motion: Do ASAP / Extend deadline / Ignore, no cost (d). Reclaim, Morgen, Structured, Trevor: one proposal to accept (d). Sunsama Autoplan: a draft to keep or discard (d). Shovel: "see how changes affect future study time" (d). | **Ahead.** |
| **Reviews placed as calendar sessions** after a module is done | `REVIEW_GAPS = [1, 3, 7]` in `packages/plan-domain/src/insights/reviews.ts` | Anki, Duolingo: spaced review inside the app (d). No planner documents it (d, §3). | **Ahead** as a combination. |
| **Lateness in three named gaps**, in days, with one pace | `docs/specs/schedule.md` (C4, built 4 Dec) | Motion "Scheduled Past Deadline" (d); Reclaim "At Risk" (d); Morgen and FlowSavvy flags (d). | **Ahead**, but few buyers ask for it by name. |
| **Pace per course** learned from logged time and used by the forecast | `packages/plan-domain/src/core/accuracy.ts`, `forecast.ts` | Sunsama: planned vs actual as a report, not fed back (d). Trevor: predicts durations, source unstated (d). Morgen: time spent vs estimate (d). | **Ahead** in use, not in data. The placers do not use it yet ("Lengths from reality", Later). |
| A pasted syllabus becomes **module sessions with kinds** (study, lab, quiz, exam) | `packages/plan-domain/src/core/course-plan.ts` | Motion: a project with tasks from a description (d). Taskade: lessons with minutes spread to a date (d). | **Narrow lead**: course-shaped, but generic AI intake is close. |
| A weekly hour budget and a day limit as hard limits | `meta.weeklyBudgetHours`, `dayLimit` | SkedPal zone budgets per day and week, also per project (d). | **Tied** with SkedPal. |
| Deadline-driven placement over many weeks | New course placer | Motion, SkedPal (d). | Tied. |
| MCP server and an update protocol with a dry run | `apps/mcp`, `preview_update`, `/api/plan-update?dry=1` | Twelve checked products ship MCP, most as a remote endpoint with OAuth (d). | **Not ahead**: behind in reach, since the server runs on localhost over stdio. The dry run that checks the plan's rules is the one detail left. |
| AI chat with a preview before apply | `ReaderAssistant.tsx` (clipboard, any model) | Reclaim Preview Mode, Structured review, Trevor, Motion approval (d). | **Behind**: no built-in model. |
| Two-way Google and Outlook, ICS feeds | `packages/plan-domain/src/sync`, `/api/ics.$calendarId` | Sunsama, Reclaim, Akiflow, Morgen, SkedPal, Trevor two-way (d). No scheduler documents an ICS feed out, but Todoist, TickTick, Google and Outlook publish one (d). | Tied. |
| History of every change, undo and redo, a 30-day trash | `packages/plan-domain/src/core/history.ts`, `trash.ts` | Akiflow undo and a 30-day trash (d); Tweek 30-day restore (d). | Small lead; nobody buys a planner for it. |
| Your data in your files, self-hosted | `packages/plan-data/data/*.json`; Docker image | Routine offline mode (d); Anki local (d); SkedPal cannot export ("planned") (d). | **Ahead** among planners, but only while the app is self-hosted. |
| Russian, English and Spanish | `packages/i18n/messages/*.json` | Structured 28 languages (d); Tweek 16 (d); most schedulers English only (d). | Ahead of most schedulers; behind Structured. |

#### Conclusion

The strict list is short: the range forecast, the priced re-plan, reviews in the calendar and the three-gap lateness.
Pace learned from logs is ahead in use but not yet in the placers. Everything about AI access is now parity at best.
Every lead is deterministic code over a model of courses, budget and logged time. A rival can copy a feature, but it
first needs that model, which general planners do not have and do not sell to.

## 6. Edge or catch-up: X1–X12 and C1–C13, and the pillars (question 4)

### 6.1 Positioning statement

*For self-directed learners who take several online courses at once on a fixed weekly budget, learning-curve is the
study planner that tells you honestly when each course will finish and what any change will cost. Unlike
auto-schedulers, which fill a calendar with tasks and flag what is late, and course platforms, which plan only their
own course, it plans a pipeline of courses from any provider inside your hours, learns your real pace, brings back what
you learned, and lets any AI agent change the plan through the same rules and preview.*

### 6.2 The pillars

**P1. Honest finish dates.** "When will I really finish, and how sure is that?"

- Built: the Monte Carlo range (p50, p90) from real pace; the three gaps (C4).
- To build: **C10** health pill (on track, at risk, late, computed from the range); **C12** baseline, so a re-plan
  cannot hide a slip; **C11** queue forecast, so a new course shows what it costs the others; **X9** rhythm, so the
  pace knows the hour and the weekday.
- Beats: Motion (one ETA), SkedPal (colours), Reclaim, Morgen, FlowSavvy (flags), Shovel (a fixed cushion), Coursera
  and edX (deadline resets).
- Needs: enough logged sessions (`MIN_LOGGED`); a band that widens honestly while data is thin (X2).

**P2. Re-plans with prices.** "What does this change cost me?"

- Built: the LP re-balance inside the budget and day limit, outcome first, priced alternatives.
- To build: **X6** the moves shown on the calendar before Apply; **C7** a limit of courses at once that re-balance
  obeys; re-balance of several courses (trajectory, Soon); **C5** month and course reviews that end in a priced
  decision; **C9** "a place freed up, start the next course?" with a priced placement.
- Beats: every scheduler and planner with a one-proposal preview (Reclaim, Morgen, Structured, Trevor, Sunsama), and
  Motion's unpriced options.
- Needs: the solver to stay fast at 12 courses; the several-course model (L).

**P3. A pipeline of courses from any provider.** "Everything I am learning, in one plan."

- Built: New course from a pasted syllabus with module kinds; the Timeline with lanes and drafts.
- To build: **C1** lifecycle with a queue and a Пройдено logbook; **C2** past, now and next on the Timeline; **C3**
  the flow hero; **X7** the session brief (goal, module link, part n of m); course intake from any page or URL with a
  model; a shared library of course syllabi (for a product).
- Beats: Coursera and edX (one platform, one course), MyStudyLife and Shovel (semesters and homework), every task
  planner (no course object).
- Needs: intake that works on pages other than Google Skills.

**P4. Learning that stays.** "I remember what I studied."

- Built: module reviews at 1, 3 and 7 days, offered for 14 days and placed in free time.
- To build: **C6** course reviews about 3 weeks and 3 months after a finish, inside the budget; **X8** a one-line note
  after a session that shows up in the next brief and the reviews; the **C5** finish card.
- Beats: Anki and Duolingo (spacing only inside their apps, never in the calendar), and every planner (no reviews).
- Needs: C1 for the course states; the note as a new `PlanChange`.

**P5. Open to agents, owned by you.** "Any assistant can change my plan, and it cannot break it."

- Built: one update protocol with a dry run, a schema and a guide; MCP; two-way Google and Outlook; ICS feeds; JSON
  files and a Docker image.
- To build: a remote MCP endpoint with OAuth (`llm-integration-research.md` §4.3); a model call from the server with
  the learner's key (§9); an export of the whole plan as one file for a product.
- Beats: closed planners on ownership (SkedPal cannot export). It only **matches** them on MCP: Todoist, TickTick,
  Sunsama, Reclaim, Akiflow, FlowSavvy and Tweek already ship it. The edge left is that an agent's update goes through the same rules,
  budget check and preview as the UI.
- Needs: authentication before anything leaves localhost.

Not a pillar: rewards (X1), day rituals (X10), the phone (X11) and keys (X12). They are catching up, and they are
needed. A planner without them loses users in the first week, but having them wins nobody away from Sunsama or
Duolingo.

### 6.3 Ranked by competitive value

Competitive value means: does it widen a lead no rival has (§5), is it hard to copy without a model of courses, budget
and logged time, and would other learners want it. It is not the owner's order of work: `trajectory.md` keeps that.
"Edge" builds a lead; "amplifier" makes an existing lead visible or trustworthy; "catch-up" closes a gap; "polish"
makes it feel better.

| Rank | Item | Kind | Pillar | Rivals that have it (checked) | Size | Why here |
|---|---|---|---|---|---|---|
| 1 | **C11** Queue forecast | Edge | P1, P3 | None. | M–L | The only forecast across courses not yet started; shows what a new course costs the others. Uses the Monte Carlo that exists. |
| 2 | **X6** Re-balance on the calendar | Amplifier | P2 | One-proposal previews (Reclaim, Morgen) | M | Makes the strongest lead visible where the learner looks. |
| 3 | **C1** Lifecycle, queue, logbook | Edge (foundation) | P3 | None model a course pipeline. | L | C11, C7, C9, C6 and C5 all need it. |
| 4 | **C6** Spaced review of finished courses | Edge | P4 | None in a calendar. | S | Small, unique, and backed by research (`growing-plan-research.md` §3.5). |
| 5 | **C7** Courses at once, obeyed by re-balance | Edge | P2 | SkedPal caps hours, not courses. | S → L | Turns the budget into a pipeline rule. |
| 6 | **X9** Rhythm, then lengths from reality | Edge (data) | P1 | Trevor predicts durations, source unstated. | M | A lead that grows with the learner's own data. |
| 7 | **C10** Health pill | Amplifier | P1 | Flags in Motion, Reclaim, Morgen | S | Makes the range forecast readable at a glance. |
| 8 | **C12** Course baseline | Amplifier | P1 | None in personal tools. | M | Keeps the forecast honest across re-plans. |
| 9 | **C5** Reviews at landmarks ending in a priced decision | Partly edge | P2, P4 | Sunsama weekly review, Akiflow rituals | M | The decision at the end is new; the review is not. |
| 10 | **X7** Session brief | Amplifier | P3 | Course platforms inside their own course | S–M | Makes each block a learning unit, not a time slot. |
| 11 | **X8** Note after a session | Amplifier | P4 | Routine journal, Sunsama highlights (not per session) | M | Feeds the brief, the reviews and any future AI coaching. |
| 12 | **C9** Finish, then pull | Amplifier | P3 | None. | S | Small once C1 and C7 exist. |
| 13 | **C3** Flow hero | Amplifier | P1 | Sunsama and Akiflow analytics | M | Presentation of what is already computed. |
| 14 | **X11** Phone, install, push | Catch-up (table stake) | — | Nearly all (§4) | S → L | Highest need for the owner and for a product. |
| 15 | **X2** Progress with little data | Catch-up | — | — | S–M | Every new user starts here. |
| 16 | **X1** Reward moments, a weekly streak | Catch-up | — | Duolingo, Brilliant, Khan's weekly streak | M | Khan Academy's weekly streak backs the owner's choice of weeks. |
| 17 | **X10** Start and close the day | Catch-up | — | Sunsama, Akiflow | S–M | Expected by planner users. |
| 18 | **C2** Past / Now / Next Timeline | Polish | P3 | — | M | Clarity at 12 courses. |
| 19 | **X12** Keys and touch | Catch-up | — | Common | S | Cheap. |
| 20 | **X5** Motion that explains | Polish | — | — | M | Supports X6 (FLIP on apply). |
| 21 | **C8** Course tag, colour by the visible set | Polish | — | — | S–M | |
| 22 | **X3** Past, now, next styling | Polish | — | Google fades past events (experience review) | S | |
| 23 | **X4** Colour roles | Polish | — | — | S–M | Accessibility; dark mode loses a course today. |
| 24 | **C13** Map as a rolling window | Polish | — | — | S | |
| — | **C4** Lateness vocabulary | Edge, built 4 Dec | P1 | Flags only | — | Already counted in §5. |

#### Conclusion

The defensible edge is the pair P1 and P2: honest dates and priced re-plans, both deterministic, both resting on a
course and budget model that general planners lack. C11, X6, C1, C6 and C7 widen it most. P3 and P4 are what make it
a study product rather than a scheduler. P5 is now mostly parity: worth keeping, but not the headline. The X items
about feel and reach are needed and will not win anyone over on their own.

## 7. From a personal tool to a product (question 5)

### 7.1 Who the learners are

Only first-party or official figures. Where a number is not available, it says so.

| Group | Figure | Period | Source |
|---|---|---|---|
| Coursera registered learners (Coursera alone) | 205 million; "not intended as a measure of active engagement" | 31 Mar 2026 | Q1 2026 release ([SEC][co-q1]) (d). The Q2 and Q3 2026 releases no longer report it (d). |
| Coursera + Udemy paid subscribers | 1,687 thousand (+30 % a year) | 30 Sep 2026 | Q3 2026 release ([SEC][co-q3]) (d) |
| Coursera Consumer revenue | $175.8 million in the quarter | Q3 2026 | Q3 2026 10-Q ([SEC][co-10q]) (d) |
| Udemy paid consumer subscribers (before the merger) | 343,000 | 31 Dec 2025 | Q4 2025 release ([SEC][ud-q4]) (d) |
| Duolingo | 64.9 M daily actives, 153.1 M monthly, 13.1 M paid subscribers | Q3 2026 | Shareholder letter ([SEC][du-q3]) (d) |
| edX | "learner network now reaches more than 100 million people", undefined | 24 Feb 2026 | [press.edx.org][ex-100] (d). 2U stopped filing after 2024 (d). |
| Google Career Certificates | "more than 1 million graduates" worldwide | May 2025 | [Google blog][g-cert] (d) |
| Google Cloud certification holders | not available from a primary source | — | — |
| Adults doing an online course, EU | 16.21 % of people aged 16–74 in the last 3 months; 22.33 % at 16–24 | 2025 | Eurostat `isoc_ci_ac_i`, I_IUOLC ([API][eu-api]) (d) |
| Bootcamp students | England's Skills Bootcamps: 60,410 starts, 43,020 completions | Apr 2023–Mar 2024 | DfE official statistics ([release][dfe]) (d). They are free to learners and not all tech (k). US: not available from a primary source. |
| Learners who take courses from **several** providers at once | not available from a primary source | — | — |

### 7.2 What they pay today

| What | Price | Source |
|---|---|---|
| Coursera Plus | $59/mo; $399/yr | [Coursera][co-plus] (d) |
| Google Skills Pro (was Cloud Skills Boost) | $29/mo, 7-day trial | [Google Skills][g-skills] (d) |
| AWS Skill Builder Individual | $29/mo or $449/yr | [AWS FAQ][aws-faq] (d) |
| LinkedIn Premium Career (with Learning) | $39.99/mo or $239.88/yr | [LinkedIn][li] (d) |
| Codecademy Plus / Pro | $14.99 / $19.99 a month yearly | [Codecademy][cc] (d) |
| Pluralsight | $21–55/mo; the page contradicted itself during a sale | [Pluralsight][ps] (d) |
| Certification exams | Google Associate Cloud Engineer $125, Professional ML Engineer $200, Generative AI Leader $99 ([ACE][g-ace], [MLE][g-mle], [GAIL][g-gail]) (d); AWS Foundational $100, Associate $150, Professional $300 ([AWS][aws-exam]) (d); Microsoft "based on the country" (d) | — |
| Hugging Face courses | "The certification process is completely free"; "There's no deadline" | [Agents Course][hf] (d) |
| Study planners | MyStudyLife $39.99/yr; Power Planner $4.99 once; Shovel $46.99 lifetime | §2.4 (d) |
| Task managers | TickTick $49.99/yr; Todoist $60/yr; Things $9.99–49.99 once per device | §2.3 (d) |
| Schedulers | Trevor $60/yr; FlowSavvy $120/yr; Reclaim $120/yr; SkedPal $119–179/yr; Morgen $180/yr; Sunsama $204/yr; Akiflow $228/yr; Motion $348–468/yr | §2.1–2.2 (d) |

A certification seeker on this path pays about $30–60 a month for content and $100–300 per exam. A planner priced
like a study app or a task manager ($40–60 a year) is small beside that. Priced like a scheduler ($120–200 a year), it
competes with tools the learner may already pay for. Students get 25–50 % off at Reclaim, FlowSavvy, Morgen, Akiflow
and TickTick (d).

### 7.3 The smallest credible path

1. **Stage 0, the owner (now).** The phone surface and push (X11), a hosted address with a login, a remote MCP
   endpoint. These are the owner's needs anyway.
2. **Stage 1, a self-hosted template (tens of learners).** Publish the repository with a one-click deploy and a
   blank plan. Each learner runs their own instance and their own Google Cloud project, so Google's 100-user limit
   and verification do not apply ("apps created in Personal mode for use only by the creator", d). An app left in
   Testing status gets refresh tokens that expire after 7 days (k), so the setup guide must cover publishing it for
   one's own use. No accounts, no payments, no shared data. The deployment research gives about $0–5 a month per instance on Fly.io or Railway
   (`docs/deployment-research.md`). Missing pieces: onboarding (X2), a generic course intake, a sample plan.
3. **Stage 2, a hosted beta (hundreds).** Accounts and per-user storage behind the existing store port (the sign-in
   design), OAuth verification for Google and Microsoft, a remote MCP endpoint per user, backups, terms and privacy.
   AI with the learner's own key, or a small included quota.
4. **Stage 3, a paid product.** Payments, a mobile app or a polished PWA, a shared library of course syllabi (a network
   effect no scheduler has), sharing with an accountability partner.

**Local-first instead of hosted** is possible in principle: the domain is pure TypeScript and HiGHS runs as wasm.
But today the store writes Node files (`packages/plan-data/src/fs`), so it would be a new adapter and a sync design.
It is the larger change, and it is not needed to reach Stage 2.

### 7.4 Which AI features need a model, and what they cost

| Feature | Needs a model? | Today |
|---|---|---|
| Re-balance, forecast, lateness, reviews, rhythm, WIP | No: solver, Monte Carlo, rules, statistics | Built or planned in code |
| Course intake from any page or URL | Yes, for unstructured pages | A deterministic parser for pasted Google Skills paths (`course-plan.ts`) |
| Changing the plan by chat | Yes | Any chat through the clipboard, or MCP on localhost |
| A weekly or monthly coaching summary | Optional | None |
| The session brief (X7) | No: parse the description first | None |

Prices per million tokens, read on the providers' pages on 2026-12-05 (d): Claude Haiku 5.5 $0.10 in, $0.50 out,
$0.01 cache read; Claude Sonnet 5.5 $2 / $10 / $0.10 ([Anthropic][an-price]); OpenAI gpt-6-luna $0.10 / $0.50,
gpt-5.4-mini $0.75 / $4.50, gpt-6.2-sol $2 / $10 ([OpenAI][oa-price]); Gemini 3.5 Flash-Lite $0.30 / $2.50, Gemini 3.8
Flash $0.75 / $3.75 until 31 Dec 2026 and $1.50 / $7.50 from 1 Jan 2027 ([Google][gm-price]).

**Computed** for one learner a month: 2 syllabi (6,000 tokens in, 3,000 out each), 40 chat turns (a 12,000-token
brief, 1,500 out) and 4 summaries (8,000 in, 800 out). The brief today is 42,735 characters
(`llm-integration-research.md` §1), close to that size.

| Model | Without caching | With the brief cached (8 sessions of 5 turns) |
|---|---|---|
| Claude Haiku 5.5, gpt-6-luna | $0.09 | $0.05 |
| Gemini 3.5 Flash-Lite | $0.33 | $0.23 |
| gpt-5.4-mini | $0.70 | $0.45 |
| Claude Sonnet 5.5, gpt-6.2-sol | $1.74 | $1.06 |

Formula: month = 2·(6,000·in + 3,000·out) + 40·(12,000·in + 1,500·out) + 4·(8,000·in + 800·out), prices per token.
Chat turns are 70–90 % of it. Anthropic notes its newer tokenizer gives "approximately 30% more tokens for the same
text" (d), so treat token counts as nominal.

#### Conclusion

The learners exist in large numbers (Coursera and Udemy alone have 1.7 million paying subscribers), but nobody
publishes how many take courses from several providers at once, which is the exact niche. The cheapest test of demand
is Stage 1: a self-hosted template costs almost nothing, needs no accounts or verification, and shows whether other
learners finish a first course in it. AI is an interface over a deterministic core, so it costs cents to dollars a
month per learner and is not what a rival would copy first.

## 8. Decisions for the owner

1. **Is a product the goal, or a better personal tool?** It decides whether §4's product stakes (accounts,
   verification, payments) enter `trajectory.md` at all.
2. **The phone: PWA first, or a native iOS app next to the Mac app?** (X11, already asked.) The market answer is that a
   home-screen web app is enough for Reclaim and Trevor.
3. **Stage 1 or Stage 2 first?** A self-hosted template tests demand without accounts; a hosted beta needs the sign-in
   work first.
4. **Lead with P1 and P2 in the order of work?** That moves C11, X6 and C7 ahead of polish such as C8 and C13, which
   `growing-plan-research.md` ranked higher for the owner's own use.
5. **AI: the learner's own key, or an included quota?** At $0.05–2 a month per learner either is affordable; the key
   keeps the server free of model costs and of a billing system.

## Method and limits

### Method

- **The repository.** I read `docs/experience-review.md`, `docs/feature-research.md`,
  `docs/growing-plan-research.md` §1–2 and §5, `docs/usability-review.md` §1 and §3,
  `docs/llm-integration-research.md` §1–2, `docs/architecture.md` §1, `docs/deployment-research.md` §1,
  `.claude/skills/planner-scheduling/trajectory.md` and the sign-in design. I checked each learning-curve cell of the
  matrix in the code named in §5, and read `GET http://localhost:3000/api/plan` once (6 calendars, 145 events, budget
  12 h). Nothing was written to the app, no MCP tool was called and git was not run.
- **The web.** Five research agents read the vendors' pages in parallel, one per category plus one for the market and
  model prices, under the same source rules: first-party pages only, a mark on every claim. I read the substitutes in
  §2.6, Google's OAuth pages, the WebKit post and Anthropic's price page myself, and checked the computed costs by hand.
- **The capability codes** were the same 20 for every rival, so the matrix compares like with like.

### Exact queries (WebSearch)

Mine:

- `openai.com ChatGPT study mode introducing`
- `blog.google Gemini Guided Learning study`
- `help.openai.com ChatGPT Google Calendar connector create events`
- `Class Central "my courses" track courses taking completed feature`
- `Udemy Affiliate API deprecated 2025 announcement`
- `Coursera API learner progress developer documentation partner only`
- `study planner app "Monte Carlo" forecast finish date courses`
- `AI study planner online courses weekly hours budget deadline auto schedule app 2026`

The agents' (each list is complete for that agent):

- Schedulers: `Clockwise joining Salesforce shutting down March 27 2026`; `Reclaim.ai joins Dropbox acquisition
  announcement`; `Motion usemotion AI employees launch blog 2025`; `usemotion.com help auto-scheduling hard deadline
  past due reschedule projected completion`; `Motion help MCP server usemotion`; `Motion "free trial" days
  usemotion.com help billing pricing student discount`; `"Motion" MCP connector Claude ChatGPT tasks
  site:usemotion.com`; `usemotion.com "MCP" Motion AI calendar tasks connector`; `reclaim.ai help tasks due date
  duration auto-schedule "at risk" late`; `Reclaim.ai MCP server Claude`; `Reclaim.ai mobile app iOS Android help
  article`; `Reclaim.ai Focus Time weekly hours target help 2.0 agent`; `Reclaim.ai discount students education
  nonprofit`; `Akiflow help Aki AI assistant auto-schedule tasks MCP`; `Akiflow auto-schedule Aki "Schedule
  Optimizer" help article`; `Morgen AI Planner docs how it works tasks duration due date frames`; `SkedPal help Time
  Budgeting Status Tracker deadline at risk time map`.
- Daily planners: `Tweek calendar premium price per month`; `Structured Pro price subscription lifetime help`; `Amie
  pricing Pro Business per month`; `Structured replan incomplete tasks help`; `Sunsama MCP server help`; `Sunsama
  weekly objectives weekly planning weekly review help`; `Sunsama daily workload threshold warning planned time`;
  `Sunsama Autoplan`; `Amie AI scheduling todos documentation`; `Routine docs planner time blocking MCP`; `Tweek
  unfinished tasks move to next day automatically help`; `"Ask Tweek" AI planning assistant`; `Tweek language Russian
  Spanish change app language`; `Tweek publish calendar ics link export tasks to Google Calendar subscribe`.
- Study apps: `Shovel study planner app study hours budget`; `shovelapp.io pricing lifetime plan`; `Power Planner
  Google Calendar integration support.powerplanner.net`; `site:shovelapp.io`; `Shovel "time cushion" study planner
  Canvas import how to study smart`; `Coursera help center set learning goals schedule weekly goal reminders`;
  `Coursera reset deadlines personalized schedule calendar sync help`; `coursera.support article "learning goal"
  weekly goal days per week calendar`; `Coursera Coach AI learning assistant blog announcement 2025 2026`; `Coursera
  Udemy combine merger announcement investor relations`; `Coursera app in ChatGPT launch blog`; `Coursera help "add
  deadlines to your calendar" Google Calendar Outlook iCal course timeline`; `"coursera.support" "learner-0000" goals
  OR "learning plan" OR "weekly goal"`; `Coursera help center streaks weekly goal "days per week" learner`; `edX help
  center personalized learner schedule shift due dates self-paced`; `2U emerges chapter 11 private company press
  release 2024 edX`; `edX help weekly learning goal reminder email set goal course`; `edX Xpert AI learning assistant
  learners course`; `edX subscription plan price 2026 unlimited courses verified certificate price`; `edX "Dates" tab
  "sync to calendar" Google Calendar self-paced course dates help`; `edX help center "shift due dates" verified
  learners suggested schedule missed deadline`; `Duolingo help streak freeze how does it work`; `Duolingo Max price
  Super Duolingo price per month help center plans`; `Duolingo third quarter 2026 results press release Max sunset
  Video Call Super`; `blog.duolingo.com spaced repetition personalized practice birdbrain review mistakes`; `Duolingo
  leagues leaderboard help daily goal XP options`.
- Market: `Coursera Udemy merger completed investor relations`; `Coursera third quarter 2026 financial results
  registered learners consumer revenue`; `Duolingo Q3 2026 shareholder letter DAUs MAUs paid subscribers`;
  `investor.coursera.com "Coursera Reports Third Quarter 2026 Financial Results"`; `Coursera 10-K fiscal 2025
  "registered learners" December 31, 2025`; `Coursera second quarter 2026 results 8-K exhibit 99.1 registered learners
  paid subscribers`; `Udemy fourth quarter 2025 results consumer subscribers Personal Plan subscription revenue
  investors.udemy.com`; `Udemy first quarter 2026 results paid consumer subscribers 10-Q`; `"Udemy Reports First
  Quarter 2026 Results"`; `2U press release edX 2026`; `2U emerges from Chapter 11 press release September 2024 edX
  private company`; `2U announces voluntary Chapter 11 restructuring support agreement July 25 2024 2u.com newsroom`;
  `Google Career Certificates graduates number grow.google "graduates" positive career outcome`; `Eurostat
  individuals who did an online course isoc_ci_ac_i 2025`; `learn.microsoft.com credentials certification exam price
  USD 165 fundamentals 99 price based on country`; `AWS Skill Builder individual subscription price per month annual
  skillbuilder.aws`; `"Price based on the country or region" Microsoft exam "USD" "$165" site:learn.microsoft.com`;
  `LinkedIn Premium Career price per month includes LinkedIn Learning linkedin.com help`.
- Task managers and calendar AI: `todoist changelog what's new 2026`; `Todoist MCP server help article`; `Todoist
  help calendar sync Google Calendar Outlook two-way`; `Todoist Karma productivity goals daily weekly help article`;
  `Todoist "Add a Todoist calendar feed"`; `Todoist Assist AI features help article plan reschedule`; `"Todoist Pro
  pricing update" 2025`; `Todoist help change language supported languages Russian Spanish`; `Todoist help restore
  deleted task undo backups export data`; `Todoist help use Todoist offline`; `Todoist Pomodoro timer focus
  integration`; `TickTick MCP server official`; `TickTick help Google Calendar two-way sync Outlook calendar
  subscribe`; `TickTick help Pomodoro focus statistics estimated pomodoro duration`; `help.ticktick.com Focus
  Statistics estimation pomo`; `help.ticktick.com Outlook Calendar integration`; `help.ticktick.com backup export data
  trash restore deleted tasks`; `TickTick education discount students premium`; `TickTick help "Updates in 2024"
  release notes`; `help.ticktick.com offline use without internet sync`; `Things 3 price Mac iPhone iPad
  culturedcode`; `Things support calendar events show Google Outlook read-only`; `Things support export data backup
  restore Logbook trash undo`; `Things support share list collaborate with others`; `Things URL scheme AppleScript
  Shortcuts MCP AI integration Cultured Code`; `Things support Trash deleted to-dos put back undo`; `Gemini in Google
  Calendar support help use Gemini schedule events`; `workspaceupdates.googleblog.com Gemini in Google Calendar 2026`;
  `Google Calendar help "Gemini in Google Calendar" ask about your schedule side panel`; `Google Calendar goals feature
  removed discontinued`; `support.google.com calendar "goals" set goals Google Calendar app`. After the budget ran
  out, the vendors' own site search was used: the Workspace Updates blog for "Gemini Google Calendar", "Help me
  schedule" and "Time Insights"; support.microsoft.com for five Copilot and Outlook queries; and Microsoft's roadmap API
  (`microsoft.com/releasecommunications/api/v1/m365`).

### What could not be accessed, or came only from a snippet

- **The shared search budget ran out** for every agent before its list was done. Not searched: FlowSavvy splitting
  and MCP help (pages were reached by links instead), two Notion Calendar searches, Khan Academy goal help, US bootcamp
  statistics, NCES, the OECD Survey of Adult Skills (403), newer Google Career Certificate figures, Google Cloud
  certification counts, Shovel pricing.
- **Blocked or script-rendered:** shovelapp.io (captcha); coursera.support (renders in the browser, so Coursera's help
  claims are s); support.edx.org (403, so edX help claims are s); investors.duolingo.com (403; the letter was read on
  SEC EDGAR); duolingo.com help and Super pages; amie.so prices; udemy.com/pricing and about.udemy.com (403); the
  Microsoft exam price PDF (404); Class Central help (403); skillbuilder.aws (script only); structured.app/pricing and
  tweek.so/pricing (404); trevorai.com/pricing (404).
- **Served for another country:** Brilliant (forints), DataCamp and Notion (euros), Coursera's page source carried
  `priceCountryIsoCode":"HU"`. US prices may differ where only those were seen.
- **Unclear on the vendor's own page:** Motion's pricing page shows "This plan is not available" above both plans;
  Reclaim's yearly and monthly labels; SkedPal's monthly price; Structured's plan for each App Store price; Pluralsight
  during a sale.
- **Only (s) or (k):** Clockwise's announcement date (third-party press only); Motion's 7-day trial; Akiflow's lack of
  a public API; Udemy's affiliate API closure; Duolingo's Max sunset (shareholder-letter snippet); Super Duolingo's
  yearly price.

### Limits

- **Absence in the docs is not absence in the product.** "–" means "looked for in the pages read and not found". The
  §5 claims mean "no checked rival documents it", nothing stronger. Hands-on trials of SkedPal, Motion, Sunsama and
  Shovel would test them best.
- **WebFetch reads through a small model's summary,** so a feature named deep in a long page may have been missed, and
  quotes are as the summary gave them.
- **The market sizing has no number for the exact niche:** learners taking courses from several providers at once.
  Every figure in §7.1 is a proxy.
- **Product names and model prices change fast.** Every price is as of 2026-12-05; the Gemini 3.8 Flash price doubles
  on 2027-01-01.
- **"Lacks" and every ranking are my judgement** from the pages read and the repository, not a measurement.

[td-2025]: https://www.todoist.com/help/todoist/product-updates/whats-new-january-december-2025-LGktDaLpV
[td-up]: https://www.todoist.com/help/account-and-billing/plans/todoist-pro-pricing-update-in-2025-bxBvHZuJZ
[td-mcp]: https://www.todoist.com/help/todoist/todoist-and-ai/connect-todoist-to-an-ai-assistant-xMSzFfHng
[td-sec]: https://www.todoist.com/help/todoist/get-started/security-incident-in-november-2026-cG0EIACNU
[td-dl]: https://www.todoist.com/downloads
[td-price]: https://www.todoist.com/pricing
[td-today]: https://www.todoist.com/help/articles/plan-your-day-with-the-today-view-UVUXaiSs
[td-prod]: https://www.todoist.com/help/todoist/features/use-the-productivity-view-in-todoist-6S63uAa9
[td-feed]: https://www.todoist.com/help/articles/add-a-todoist-calendar-feed-pAk3tk
[tt-log]: https://help.ticktick.com/articles/7082552170989486080
[tt-plat]: https://help.ticktick.com/articles/7055780388337090560
[tt-up]: https://ticktick.com/about/upgrade
[tt-edu]: https://ticktick.com/education
[tt-ai]: https://help.ticktick.com/articles/7503016104470511616
[tt-focus]: https://help.ticktick.com/articles/7055781966800486400
[tt-mcp]: https://help.ticktick.com/articles/7438129581631995904
[tt-g]: https://help.ticktick.com/articles/7055781593733922816
[tt-ol]: https://help.ticktick.com/articles/7209436222337318912
[th-rn]: https://culturedcode.com/things/mac/help/releasenotes/
[th-plat]: https://culturedcode.com/things/support/articles/2803586/
[th-buy]: https://culturedcode.com/things/support/articles/2803552/
[th-feat]: https://culturedcode.com/things/features/
[th-ai]: https://culturedcode.com/things/support/articles/5510170/
[th-cal]: https://culturedcode.com/things/support/articles/2803583/
[gw-0909]: https://workspaceupdates.googleblog.com/2026/09/create-content-schedule-events-and-coordinate-tasks-across-Workspace-regardless-of-what-app-you-are-in.html
[gc-hms]: https://support.google.com/calendar/answer/13952129
[gw-price]: https://workspace.google.com/pricing
[g1-plans]: https://gemini.google/subscriptions/
[gc-focus]: https://support.google.com/calendar/answer/11190973
[gc-ti]: https://support.google.com/calendar/answer/10738043
[ms-upd]: https://support.microsoft.com/en-us/office/latest-updates-in-copilot-for-outlook
[ms-resched]: https://support.microsoft.com/en-us/office/automatically-reschedule-events-with-copilot-in-microsoft-outlook-and-microsoft-teams
[ms-faq]: https://support.microsoft.com/en-us/outlook/frequently-asked-questions-about-copilot-in-outlook
[ms-cmp]: https://www.microsoft.com/en-us/microsoft-365/buy/compare-all-microsoft-365-products
[ms-cop]: https://www.microsoft.com/en-us/microsoft-365-copilot/pricing
[ms-cons]: https://support.microsoft.com/en-us/microsoft-365-copilot/copilot-in-microsoft-365-personal-family-and-premium
[ms-viva]: https://support.microsoft.com/en-us/viva/insights/focus-plan-for-viva-insights
[mo-blog]: https://www.usemotion.com/blog/motion-raises-60m-to-build-the-agentic-work-suite-for-businesses
[mo-dl]: https://www.usemotion.com/download
[mo-price]: https://www.usemotion.com/pricing
[mo-how]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/how-auto-scheduling-works-behind-the-scenes
[mo-status]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/status-indicators
[mo-agenda]: https://www.usemotion.com/help/time-management/ai-agenda/ai-agenda-how-to-guide
[re-dbx]: https://reclaim.ai/blog/dropbox-acquires-reclaim
[re-2]: https://help.reclaim.ai/en/articles/17438753-switching-from-reclaim-1-0-to-2-0
[re-mobile]: https://help.reclaim.ai/en/articles/6916961-how-to-use-reclaim-on-your-mobile-device
[re-price]: https://reclaim.ai/pricing
[re-focus]: https://help.reclaim.ai/en/articles/17125004-focus-time-agent-overview-protect-deep-work
[re-tasks]: https://help.reclaim.ai/en/articles/16558552-tasks-overview-decide-what-to-work-on-when
[re-20]: https://help.reclaim.ai/en/articles/14846468-reclaim-ai-2-0-overview
[re-deadline]: https://reclaim.ai/ai-agent-library/deadline-back-planning
[cw]: https://www.getclockwise.com/
[ak-log]: https://product.akiflow.com/en/changelog
[ak-dl]: https://akiflow.com/download
[ak-price]: https://akiflow.com/pricing
[ak-feat]: https://akiflow.com/features
[ak-opt]: https://product.akiflow.com/en/help/articles/3161671-schedule-optimizer
[mg-log]: https://changelog.morgen.so/
[mg-price]: https://www.morgen.so/pricing
[mg-guide]: https://www.morgen.so/guides/plan-your-day-using-the-ai-planner
[sk-apps]: https://docs.skedpal.com/getting-started/mobile-and-desktop-apps
[sk-price]: https://skedpal.com/pricing/
[sk-budget]: https://docs.skedpal.com/zones/introduction-to-zones-and-budgets
[sk-how]: https://www.skedpal.com/how-it-works
[sk-status]: https://docs.skedpal.com/planning/scheduling-status
[sk-sugg]: https://docs.skedpal.com/planning/suggestions
[sk-export]: https://docs.skedpal.com/getting-started/exporting-your-data
[fs-log]: https://help.flowsavvy.app/en/articles/6966587-changelog
[fs-price]: https://flowsavvy.app/pricing
[fs-home]: https://flowsavvy.app/
[fs-late]: https://help.flowsavvy.app/en/articles/9381298-ignored-tasks-and-tasks-missing-their-deadlines
[tr-docs]: https://www.trevorai.com/docs
[tr-home]: https://www.trevorai.com/
[su-log]: https://roadmap.sunsama.com/changelog
[su-daily]: https://help.sunsama.com/docs/usage-guides/daily-planning/
[su-price]: https://www.sunsama.com/pricing
[su-bill]: https://help.sunsama.com/docs/billing/overview
[su-set]: https://help.sunsama.com/docs/settings/user-settings
[su-times]: https://help.sunsama.com/docs/planned-and-actual-times
[su-ana]: https://help.sunsama.com/docs/usage-guides/analytics
[su-obj]: https://help.sunsama.com/docs/weekly-objectives
[su-roll]: https://help.sunsama.com/docs/getting-started/basics/task-rollover-and-recurring-tasks-the-basics
[su-mcp]: https://help.sunsama.com/docs/ai/mcp/
[su-sunny]: https://help.sunsama.com/docs/ai/sunny
[st-app]: https://apps.apple.com/us/app/structured-day-planner/id1499198946
[st-web]: https://help.structured.app/en/articles/2050050
[st-ai]: https://help.structured.app/en/articles/3320002
[st-mcp]: https://help.structured.app/en/articles/9872962
[st-ana]: https://help.structured.app/en/articles/10668482
[st-exp]: https://help.structured.app/en/articles/333506
[am-home]: https://amie.so
[am-log]: https://amie.so/changelog
[am-inst]: https://amie.so/documentation/getting-started/installation
[am-ai]: https://amie.so/documentation/features/ai-scheduling
[ro-log]: https://feedback.routine.co/changelog
[ro-price]: https://routine.co/pricing
[ro-ol]: https://help.routine.co/articles/1370505-microsoft-outlook-calendar
[tw-log]: https://tweek.so/docs/changelog
[tw-facts]: https://tweek.so/docs/facts
[tw-price]: https://tweek.so/calendar/pricing
[tw-cost]: https://help.tweek.so/article/189-how-much-does-a-tweek-subscription-cost
[tw-move]: https://help.tweek.so/article/113-is-it-possible-to-automatically-move-uncompleted-tasks-to-the-next-day-so-i-dont-forget-to-complete-them
[tw-mcp]: https://tweek.so/docs/mcp
[nc-blog]: https://www.notion.com/blog/introducing-notion-calendar
[nc-apps]: https://www.notion.com/help/notion-calendar-apps
[nc-price]: https://www.notion.com/pricing
[nc-db]: https://www.notion.com/help/use-notion-calendar-with-notion
[msl-w]: https://mystudylife.com/whats-changed/
[msl-app]: https://apps.apple.com/us/app/my-study-life-school-planner/id910639339
[msl-home]: https://www.mystudylife.com/
[msl-plus]: https://mystudylife.com/msl-plus/
[msl-rev]: https://mystudylife.com/revision-timetable-maker/
[sh-app]: https://apps.apple.com/us/app/id1467742357
[pp-app]: https://apps.apple.com/us/app/power-planner-homework-grades/id1278178608
[pp-plat]: https://support.powerplanner.net/faq/platforms/
[pp-price]: https://powerplanner.net/pricing
[pp-mcp]: https://support.powerplanner.net/misc/mcp/
[co-ir]: https://investor.coursera.com/news/news-details/2026/Coursera-Completes-Combination-with-Udemy-to-Build-the-Worlds-Most-Comprehensive-Skills-Platform/default.aspx
[co-app]: https://apps.apple.com/us/app/coursera-learn-career-skills/id736535961
[co-plus]: https://www.coursera.org/courseraplus
[co-dl]: https://www.coursera.support/s/article/learner-000001570
[co-coach]: https://blog.coursera.org/coursera-coach-providing-essential-learner-support/
[co-biz]: https://www.coursera.org/business/ebook/coursera-for-business-integration-fact-sheet
[co-q1]: https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000023/cour-20260331xexx991.htm
[co-q3]: https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000068/cour-20260930xexx991.htm
[co-10q]: https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000072/cour-20260930.htm
[2u-out]: https://2u.com/newsroom/2u-successfully-completes-transaction/
[ex-app]: https://apps.apple.com/us/app/edx-courses-by-2u/id945480667
[ex-worth]: https://www.edx.org/about-us/is-edx-worth-it
[ex-ss]: https://support.edx.org/hc/en-us/articles/15635475725591-How-does-the-suggested-schedule-work
[ex-wg]: https://docs.openedx.org/en/ulmo/site_ops/install_configure_run_guide/configuration/enable_weekly_learning_goals.html
[ex-x]: https://press.edx.org/ai-innovations-on-edx-demand-and-outcomes
[ex-100]: https://press.edx.org/100-million-learner-network
[du-app]: https://apps.apple.com/us/app/duolingo-language-lessons/id570060128
[du-vac]: https://blog.duolingo.com/how-to-keep-your-streak-on-vacation/
[du-sr]: https://blog.duolingo.com/spaced-repetition-for-learning/
[du-q3]: https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm
[br-home]: https://brilliant.org/
[br-app]: https://apps.apple.com/us/app/brilliant-learn-by-doing/id913335252
[br-sub]: https://brilliant.org/subscribe/
[br-koji]: https://brilliant.org/help/features/how-does-koji-work/
[br-off]: https://brilliant.org/help/using-brilliant/can-i-download-brilliant-lessons-or-use-them-offline/
[ka-app]: https://apps.apple.com/us/app/khan-academy/id469863705
[ka-km]: https://www.khanmigo.ai/learners
[ka-stk]: https://blog.khanacademy.org/get-motivated-to-learn-with-khan-academys-new-streaks-and-levels-features/
[an-f1]: https://forums.ankiweb.net/t/ankis-growing-up/68610
[an-apps]: https://apps.ankiweb.net/
[an-am]: https://apps.apple.com/us/app/ankimobile-flashcards/id373493387
[an-do]: https://docs.ankiweb.net/deck-options.html
[an-st]: https://docs.ankiweb.net/stats.html
[oa-study]: https://openai.com/index/chatgpt-study-mode/
[oa-gcal]: https://chatgpt.com/plugins/plugin_connector_1p_f8509de903288191b14a160c6c5d20b0
[g-guided]: https://blog.google/products/gemini/guided-learning-google-gemini/
[tk-cfp]: https://www.taskade.com/app/course-finish-plan-l2d5o1gkletsb4wx
[tp-pm]: https://www.tempo.io/products/portfolio-manager
[wk-push]: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
[g-unverified]: https://support.google.com/cloud/answer/7454865
[ud-q4]: https://www.sec.gov/Archives/edgar/data/1607939/000160793926000006/q42025pressrelease.htm
[g-cert]: https://blog.google/company-news/outreach-and-initiatives/grow-with-google/google-career-certificates-impact-report-may-2025/
[eu-api]: https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_ci_ac_i?format=JSON&lang=EN&geo=EU27_2020&indic_is=I_IUOLC&time=2025
[dfe]: https://explore-education-statistics.service.gov.uk/find-statistics/skills-bootcamps-starts-completions-and-outcomes
[g-skills]: https://www.skills.google/payments/new
[aws-faq]: https://aws.amazon.com/training/faqs/
[li]: https://premium.linkedin.com/careers/career
[cc]: https://www.codecademy.com/pricing
[ps]: https://www.pluralsight.com/individuals/pricing
[g-ace]: https://cloud.google.com/learn/certification/cloud-engineer
[g-mle]: https://cloud.google.com/learn/certification/machine-learning-engineer
[g-gail]: https://cloud.google.com/learn/certification/generative-ai-leader
[aws-exam]: https://aws.amazon.com/certification/policies/before-testing/
[hf]: https://huggingface.co/learn/agents-course/unit0/introduction
[an-price]: https://platform.claude.com/docs/en/about-claude/pricing
[oa-price]: https://developers.openai.com/api/docs/pricing
[gm-price]: https://aistudio.google.com/docs/pricing
