# The shape of the planner: sections, next up, «Личное», the runway's spare, and what is missing

Written 2026-12-23 at `c7227302`. It answers the owner's ask of 23 Dec: review the features as a UX designer (icon
order, availability, panels), find why the **Spare days** label leaves its card, say somewhere what comes next ("in
1 h"), rethink «Личное» as a system calendar or a state that can be shared, and check the order of Plan / Timeline /
Focus / Progress. Nothing in the app was changed. A clickable mock-up of §3 to §6 is in
[`planner-shape-mockup.html`](planner-shape-mockup.html).

**How it was read.** The live app on :3000, driven by Playwright with every non-GET request aborted, at 1920, 1440,
1280, 1024, 800 and 390 px; the code behind each claim; the rules in `docs/specs`; and two web sweeps. Marks:
**(d)** read on the vendor's page, **(s)** a search snippet only, **(i)** an inference of this note. It does not repeat
`experience-review.md`, `rival-reviews-research.md` or `time-away-calendar-research.md`.

## 1. Short answer

1. **The Spare days label is a regression, and the card also states a false fact.** A phone fix of 15 Dec (`837817ea`)
   made the label rigid on every width. It runs 78 to 142 px past the strip and makes the page scroll sideways. The
   same card says «Запас 29 дек – 29 дек» for a course that has no spare at all: the timeline says «запас 0 д» (§2).
2. **"In 14 min" exists, but only in one place:** the side panel of the Plan page. Timeline, Focus, Progress, the
   expanded calendar, the browser tab and an idle Mac menu bar say nothing. One **Next** chip in the app bar covers the
   web pages (§3).
3. **The order feels odd because it follows no rule.** Order the sections by time horizon: **Today · Plan · Courses ·
   Progress** (the day, the weeks, the months, what came of it). Today grows out of Focus, Courses out of Timeline, so
   there are still four (§4).
4. **«Личное» is already a system calendar in the rules, but it does not look like one.** Give it a group of its own
   and draw it quieter. Before anything is shared, add a sharing level: today its titles leave in every feed (§5).
5. **The ⋮ menu is the main availability problem:** 18 rows in one list, with **Перепланировать**, "the heart of the
   application", at row 12 (§6).

## 2. The Spare days label

### What happens

Measured on the live plan with the card open. "Past the strip" is how far the label ends beyond the strip.

| Width | Past the strip, ru / en / es | Page scrolls sideways by, ru / en / es | «сегодня» lies on «Дедлайн: …» |
|---|---|---|---|
| 1920 | 78 / 110 / 80 px | 12 / 43 / 13 px | no |
| 1440 | 97 / 128 / 99 px | no | yes |
| 1280 | 97 / 128 / 99 px | 31 / 62 / 32 px | yes |
| 1024 | 104 / 135 / 105 px | 52 / 83 / 53 px | yes |
| 800 | 110 / 142 / 112 px | 128 / 132 / 121 px | yes |

### Why

- **The label.** `SegmentLabel` (`widgets/runway/ui/Runway.tsx`) puts an empty spacer before the text. `f58113ff`
  (27 Nov) let the spacer shrink, so a label near the end slid left. `837817ea` set `flex-none` on it, with no
  breakpoint. The comment above the function still describes the old behaviour.
- **The tests did not see it.** All 29 runway stories pass today. `ShortReserveStaysInside` finds the label by its
  text, and the same commit moved the word into a `<span>` of its own, so the story now measures the word without its
  dates.
- **A false spare.** The card hatches from the last session to the end of the deadline day. By SC-deadline-day the
  sessions must end before that day starts, so the last allowed day is 28 Dec and the spare is 0.
- **«сегодня» over the deadline.** The two share a row at 701 px and wider. RWY-today-clear moves them apart only on
  a phone.

### What to do

Letting the spacer shrink again is not enough: at 1024 px the label then lands on the course name. Tried in the
browser, in three languages at the five widths:

| Fix | Past the strip | Lands on the course name | «сегодня» clear |
|---|---|---|---|
| Shrink the spacer | no | **yes** at 1024 and 800 | no |
| **Say the spare in the deadline's line, with the dates one row under «сегодня»** | no, down to 1024 | no | yes |

So the recommendation is the second:

1. The strip keeps the hatching and loses the label. The line under it reads «Дедлайн: Вт, 29 дек · запас 3 д», which
   already ends with the strip.
2. The days come from `scheduleStatus().planGap`, as in the timeline. At 0 there is no hatching, and the line says
   «без запаса».
3. The phone's rows (dates under «сегодня») apply at every width. The card grows by 12 px.
4. The course name is cut with an ellipsis at every width. At 800 px it runs 173 to 184 px past the strip by itself.
5. The story measures the whole line and `scrollWidth`, and the two runway rules on the reserve and on today are rewritten.

Size S.

## 3. Next up, everywhere

### What rivals do

- **Notion Calendar's menu bar** previews the next event a chosen time ahead, with its title and time optional ([d][nc]).
- **MeetingBar** shows the current or next event with a countdown and joins in one click ([d][mb]).
- **Fantastical** has "Show upcoming item in menu bar" and "Show remaining time for current item" ([d][fa]).
- **Akiflow** gives the running item a progress bar and the time left, and the next one, inside an hour, its own card
  ([d][ak]).
- **Dato** shows a plain icon when nothing is on ([d][da]). A user complained that the item's width jumps with the text
  ([s][da2]).
- **Apple's Live Activities** guidance: short units, one control, end it when the event ends ([d][la]).
- **Accessibility:** `role="timer"` is not announced as it ticks ([d][tm]), and text that updates by itself must be
  possible to pause or hide ([d][ws]).

### Where it is missing here

| Place | Today |
|---|---|
| Plan, side panel and phone home | «Дальше … через 14 мин», with Start and Done |
| Plan, expanded | nothing, unless the panel is switched on |
| Timeline, Focus, Progress | nothing; the Focus queue shows clock times only |
| Browser tab | the date in the icon; the title never changes |
| Mac menu bar with nothing timed | a plain timer icon |

The wording also fails on long gaps. `fmtDuration` counts hours up to 48 h, so tonight tomorrow's 05:30 session reads
«через 6 ч 30 мин», where a person would say «завтра в 05:30».

### The Next chip

One chip in the app bar, right of the sections, the same on every page. It fits the one-app-bar rule, which allows
only what every page has. A press opens the session's card. Its one button starts Focus.

| Moment | The chip says (en) |
|---|---|
| More than 90 min ahead, today | `16:35 · Evaluate Agents 2/5` |
| 90 min or less | `in 45 min · Evaluate Agents 1/5` |
| 10 min or less | the same, tinted, with ▶ Start |
| Running | `12 min left · Evaluate Agents 1/5`, with a thin progress line |
| Past its start, not begun | `started 8 min ago`, with ▶ Start; never red |
| A gap of 30 min or more | `Free until 16:35` |
| «Личное» | `Gym until 10:30`, with no button |
| After the last one | `Done for today · tomorrow 05:30` |
| Nothing in 21 days | no chip |

- It changes once a minute, keeps a fixed width, and is never read out by itself.
- On a phone the bar is full (PH-bar-sections) and the home already says it, so there is no chip.
- Where the app bar is gone (expanded), the same words sit at the right of the calendar's own bar.

### Further, in order of worth

1. **The Mac menu bar when idle:** `15:05 · in 14 min`, off by default. This is the surface people see without the
   planner. Size S.
2. **The tab title:** `14 min · Evaluate Agents`. Size S.
3. **A label on the now line:** «ещё 14 мин» in the gap before the next block, in the Day and Week views. Size S.
4. **Start late, slide the rest:** when a session begins 20 min or more late, offer to move the rest of today by as
   much, previewed first and one undo step. Size M; it goes through the placers.

## 4. The sections

### What others put first

- **Sunsama:** Today, This week, Board, Calendar, Focus, Analytics, then the rituals ([d][su]). The review stands in
  the sidebar, the settings in a menu.
- **Todoist:** Inbox, Today, Upcoming ([s][to]). **Akiflow:** Today is a page apart from the calendar ([d][ak]).
- **Motion:** AI chat, Inbox and AI Agenda come before Calendar ([d][mo]).
- **Apple:** few tabs, one-word labels, no actions among them, none hidden when empty; no rule on their order
  ([d][hig]).
- Not confirmed: the full order in Reclaim, Morgen, Structured, MyStudyLife, Duolingo and Coursera.

### What is odd today

- Plan is weeks, Timeline is months, Focus is minutes, Progress is the past. The horizon jumps back and forth.
- **Focus's queue** and **the Plan page's Сегодня** are the same list in two places. The Mac app already has a Today
  view.
- **«Шкала курсов»** names a kind of chart, not what the page is about. Below four rows the page is empty, while New
  course, the course queue, pauses, labels and deadlines live in dialogs elsewhere.

### Options

| | Sections | For | Against |
|---|---|---|---|
| A | Plan · Focus · Timeline · Progress | one line of code | Focus and Today stay two copies |
| **B** | **Today · Plan · Courses · Progress** | one rule for the order; still four, so the phone's bar holds; no new store | Focus loses its name in the bar |
| C | B and Notes | notes get a home | five tabs do not fit 390 px; there is 1 note today |

**B is recommended:**

- **Today** is the Focus page with the day around it: the stopwatch, the day's list with its ticks, the gaps, the day's
  close. While a session runs, the stopwatch takes the page, as Focus does now. The `/focus` address stays, because the
  Mac app and the desktop window open it.
- **Plan** stays at `/` and stays the start page, so no link or habit breaks.
- **Courses** is Timeline with its empty half used: the chosen course's panel, the queue, New course, pauses, labels.
- **Progress** takes the week reviews, which are now reached only from the notice above the calendar and the insight
  card.

### What deserves a page, and what does not

| Feature | Now | Verdict |
|---|---|---|
| Today | side panel and Focus queue | page (B) |
| Courses | Timeline and three dialogs | page (B) |
| Settings | the bar's ⚙, ⋮ → Настройки, and separate dialogs for integrations, zone and file | one Settings page behind ⚙, not a tab |
| Sharing | does not exist | a part of Settings (§5) |
| Notes | a dialog, 1 note | stay; a page once there are about 20 |
| Review | not built, ruled a must-have on 22 Dec | no page: a queue page is the debt the ruling rejects. It lives as sessions in the calendar |
| History, Trash | dialogs | stay |

## 5. «Личное»: a system calendar that reads as a state

### Where it stands

The rules already make it a system calendar: it cannot be removed, hidden or filtered off, and its whole days tint
every view (`docs/specs/time-away.md`). What the screen says is different:

- In the calendars list it stands **sixth of seven, between two courses**, as a course row with a lock.
- A course carries the label **Personal**. The quick pick «Personal» therefore shows a course, and never «Личное».
- The gym is drawn just like a study session: the same block, bar and weight.
- Whole days are a tint already. So half of it is a state, and half is a course.

### What leaves the app today

- `/api/ics/personal` and `/api/ics/all` carry its titles in full. `all` includes it unless `?calendars=` leaves it out.
- The Export dialog has it ticked from the start.
- The feed's address holds no secret. On localhost or behind the proxy's password that is safe. But the `Caddyfile`
  shows how to open `/api/ics/*` to subscribers, and then anyone who guesses the address reads the titles.
- A reader of a public plan sees it whole: `accessOf` knows an owner and a reader, and nothing is hidden from either.

### What rivals do

- **Google:** sharing starts at "See only free/busy (hide details)" ([d][go]).
- **Outlook:** "Can view when I'm busy", "titles and locations", "all details" ([s][ou]).
- **Reclaim** and **Notion Calendar** copy personal events to a work calendar as busy blocks ([d][re], [s][nb]);
  **Morgen** sends "Busy" with no details by default ([s][mg]).
- **Fantastical** uploads only the unavailable times for its Openings ([d][fo]).
- **The standard gives no protection.** A `CLASS:PRIVATE` mark "cannot serve as an enforcement statement"
  ([d][cl]). The server must leave the text out.
- **Looks.** Outlook draws free white, tentative hatched, away purple, elsewhere dotted ([s][ol]). Google puts the
  working location in a strip under the date ([s][gw]).

### Four models

| | Model | Verdict (i) |
|---|---|---|
| 1 | A course-like row, as now | reads wrong, as the owner noticed |
| 2 | A group of its own in the list | clear and cheap, but the grid still shows a course |
| 3 | Only a background state | calm, but a gym slot must still be dragged and edited |
| **4** | **A group of its own, drawn as a state** | **recommended**; one store, so the two cannot disagree |

Model 4 in detail:

1. **The list** ends with **Вне учёбы**, apart from the courses: «Личное» with its lock and, beside it, what others
   see. The calendars of connected apps follow.
2. **The grid.** A timed personal event becomes a quiet block: a pale fill, no course bar, lighter text. It stays
   clickable and draggable. Whole days keep their tint. The hatching is not used for it, since it already means spare
   time and overrun.
3. **The state is said:** «Спортзал до 10:30» in the Next chip, «Отпуск до 5 янв» in the header.
4. **Sharing has four levels,** chosen for each address:

| Level | A subscriber sees |
|---|---|
| Full details | `Gym, 08:30–10:30` |
| Kind only | `Personal, 08:30–10:30`; whole days by kind, such as `Vacation` |
| **Busy only** (the default for a new shared address) | `Busy, 08:30–10:30` |
| Not shared | nothing |

5. **A shared address** has a random key, can be reset, and says that apps refresh it slowly (Google reportedly takes
   12 to 24 h, [s][gr]).
6. **Study can be shared the same way.** "Busy only" for the whole plan gives a colleague or family member one address
   that says when not to call.

What would not work: a Slack status through Google. Slack reads the primary calendar only ([s][sl]), and the plan
syncs into calendars of its own.

Sizes: the list and the look S; the levels and the keyed address M. It adds rules to `time-away.md` and
`calendar-list.md` and breaks none of the rules for the system calendar.

## 6. Icons, order and availability

### The ⋮ menu

18 rows, one list, no headings. It mixes three jobs. Each row moves to where its job is:

| Where | Rows |
|---|---|
| **The toolbar** | Перепланировать, as a button with its word |
| **⋮ The plan** | Догнать план · Дни без учёбы · Новый курс · Заметки · История · Корзина |
| **The display menu** | Скрыть сделанное · Второй часовой пояс · Печать, with the zoom buttons |
| **⚙ Settings** | Напоминания · Интеграции · Файл плана · Настройки · Горячие клавиши |
| **Removed as copies** | Подсказки and Только значки (already under ⚙), Календари (the button's last line) |

⋮ goes from 18 rows to 6. Every row stays in the command search.

### The toolbar and the bar

| # | Seen | Change | Size |
|---|---|---|---|
| 1 | At 1440 px the bar takes two rows, and the split means nothing: the calendars' filter sits with Undo | Row 1 is what I look at: period, view, calendars, display. Row 2 is what I do: search, undo, redo, re-balance, + Event, ⋮ | S |
| 2 | **Сегодня** stands after both arrows and the date | Today, ‹, ›, then the date | S |
| 3 | Two zoom buttons take the best place for a rare act | Into the display menu; `+` and `-` stay | S |
| 4 | **Развернуть** and **Полный экран** are the largest things in the app bar, on every page | Icons only, beside ⚙. The room goes to the Next chip | S |
| 5 | Two gears: ⚙ in the bar and Настройки in ⋮, with different contents | One | M |
| 6 | Five rows of Сегодня read «Evaluate… (1/5)» to «(5/5)» | Parts of one topic fold under one title: the topic once, then `1 · 15:05`, `2 · 16:35` | S |
| 7 | At 1440 × 900 the week card shows one line of its text, and the rest hides under a fade | Give the folded rows' height to it | S |

### Two numbers that disagree

- **The week of 4 Jan.** Progress lists its 10 h among the weeks over budget. The timeline draws it grey under a 12 h
  line. Progress is right: 7 Jan is a holiday, so that week's budget is 9.5 h (RB-budget). `TimelineLoad` compares
  every week with the flat budget, and Progress's own chart draws the line at 12 h without saying why the week is
  listed. Size S.
- **On time, just.** Progress says «✓ в срок» for the Gemini course, with 90 % by 29 Dec. But 29 Dec is the deadline
  day, so by SC-deadline-day that bound is a day late. The course has 14 sessions left and no spare. It should read
  «в срок, без запаса». Size S.

## 7. Panels worth adding

Ranked by worth to the owner's plan (i). Each uses data the plan already has.

| # | Panel | What it says | Where | Size |
|---|---|---|---|---|
| 1 | **Cushion** | "No spare: one missed session puts Gemini past its deadline", with what would buy a day back. It turns a deadline from a date into a margin | Courses, and the runway | M |
| 2 | **Today's load** | "5 h left today, the last one ends at midnight", and an offer to move one | Today | S |
| 3 | **Free windows** | The study windows still open this week, each a drop target | the Plan's side card | M |
| 4 | **From last time** | The last part's Next line and its open question, before Start | Today | S; the note is stored already |
| 5 | **Course page** | One course: goal, modules, pace, notes, links, pauses | Courses | M |
| 6 | **What others see** | A preview of the shared address, as a subscriber sees it | Settings | S, after §5 |
| 7 | **What if** | Two re-balance answers side by side: the finish, the hours a week, the late nights | Reschedule | L |

Left out on purpose: an AI chat as a section, a page of reviews due, badges, leaderboards, and any alert for each
change of the chip. The reviews in `rival-reviews-research.md` name clutter and guilt among the reasons people quit.

## 8. Order of work

| Step | Contents | Size |
|---|---|---|
| 1 | The runway: label, false spare, «сегодня», the story that missed it (§2) | S |
| 2 | The two numbers that disagree (§6) | S |
| 3 | The Next chip and its wording, then the tab title and the Mac menu bar (§3) | S–M |
| 4 | ⋮ sorted, Перепланировать on the toolbar, the row order (§6) | S–M |
| 5 | «Личное» in its own group and quieter (§5, 1–3) | S |
| 6 | Sharing levels and a keyed address (§5, 4–6) | M |
| 7 | Today and Courses (§4), with panels 1, 2 and 4 | L; needs a design of its own |

Steps 1 to 5 do not depend on the choice of sections. Step 6 must come before any feed is opened to the internet.

## 9. Questions for the owner

1. **The sections:** B (Today · Plan · Courses · Progress), or only the new order (A)?
2. **Who would «Личное» be shared with?** Family, colleagues or your own second calendar. It decides the default level
   and whether one address is enough.

## 10. Limits

- Several vendor pages were read only as search snippets, marked (s). The sizes are estimates.
- Screens were read on one day of one plan: 7 calendars, 1 note, one deadline 6 days away.
- The Mac app was read in code, not run.
- The fix in §2 was tried by changing the page in a test browser, not in the source.

[ak]: https://product.akiflow.com/articles/0741055-today-page
[cl]: https://icalendar.org/iCalendar-RFC-5545/3-8-1-3-classification.html
[da]: https://sindresorhus.com/dato
[da2]: https://mac.softpedia.com/progChangelog/Dato-Changelog-142943.html
[fa]: https://flexibits.com/fantastical/help/settings
[fo]: https://www.flexibits.com/fantastical/help/openings
[go]: https://support.google.com/calendar/answer/37082
[gr]: https://usecarly.com/blog/google-calendar-ics-refresh-rate/
[gw]: https://www.techrepublic.com/article/manage-working-location-google-calendar/
[hig]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
[la]: https://developer.apple.com/design/human-interface-guidelines/live-activities
[mb]: https://github.com/leits/MeetingBar
[mg]: https://www.morgen.so/faq
[mo]: https://www.usemotion.com/help/getting-started/navigation-basics/sidebar-navigation-guide
[nb]: https://www.notion.com/help/blocking
[nc]: https://www.notion.com/help/notion-calendar-settings
[ol]: https://www.slipstick.com/outlook/calendar/understanding-outlooks-calendar-patchwork-colors
[ou]: https://support.microsoft.com/en-us/Outlook/share-your-calendar-in-outlook-on-the-web
[re]: https://help.reclaim.ai/en/articles/12304433-how-to-enable-calendar-sync
[sl]: https://slack.com/help/articles/206329808
[su]: https://help.sunsama.com/docs/usage-guides/workspace-navigation
[tm]: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/timer_role
[to]: https://www.todoist.com/help/articles/customize-the-todoist-navigation-bar-L4qpkI0xj
[ws]: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
