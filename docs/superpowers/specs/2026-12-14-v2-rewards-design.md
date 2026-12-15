# v2 rewards: a streak of weeks with a spare, a course's finish card, and the day's close

Status: directed by the owner 2026-12-14 through the v2 index (`2026-12-14-v2-design.md`, ruling D10, "as
recommended"). Workstream W10, branch `feat/v2-rewards`. Stage 4 items 3–5 of `docs/competitive-direction.md` §5:
M4 (**Закрыть день**), M1 (a streak of weeks with a spare week) and M3 with C5 (the finish card). Size: M together.
Every call not settled by a ruling is listed at the end.

The numbers follow `docs/motivation-research.md` §6, where they are defined: **M1** is the streak, **M3** the ladder
of moments whose course step is the finish card of **C5** (`docs/growing-plan-research.md`), **M4** the close of the
day. (The W10 brief named them in another order; the concepts are the research's.)

## Intent

The ruling, 2026-12-14, the "Recommended" column of `docs/competitive-direction.md` §6:

> **D10.** "Streak minimum is half the week's planned hours; one spare week per 8; a course finish is a card with one
> short burst; the close strip appears after the day's last session."

Earlier words of the owner that hold: "As recommended": weeks that met a minimum; the daily heatmap stays
(`growing-plan-research.md` §6, answer 5, 4 Dec).

What the owner's data says (the scratch copy of 14 Dec, read only, at 15 Dec):

- Weeks of 23 Nov (2 of 2 h), 30 Nov (11 of 11 h, reviewed) and 7 Dec (7 of 7 h) are all done: a run of **3 weeks**,
  the spare unused. This week (14 Dec) plans 11 h of a 12 h budget, so its bar is 5,5 h.
- The week of 21 Dec has a 9,5 h budget (25 Dec is a holiday), the week of 28 Dec plans nothing.
- No course is finished yet: Gemini's last session is on 18 Dec; the other three start on 4 Jan.
- The plan places sessions at 11:00–14:00, and the owner studies them at night (measured starts 23:07, 23:24, 00:59):
  the clock says a day's sessions are over hours before they are done.
- Progress headlines a run of study **days** in red (`StudyStreak.tsx`: the flame in `text-today`, a missed day in a
  tint of `--today`), and the Mac menu bar says «N дн. подряд» from the same count (`DayStrip.swift`).

## Goals

1. **M1, a streak of weeks scaled to the plan.** A week counts when at least half of what it planned is done, never
   more than half of its budget, which holidays lower. One spare week per 8 keeps the run through a short week. It is
   shown where it helps: Progress (the headline, the rule, this week against its bar, the spare), last week's result
   line on Plan, the day's close on the day the week counts, and the Mac menu bar.
2. **M3 with C5, the finish card.** When a course's last open session is done, a card in the course colour says what
   was finished: from–to, sessions, hours, the logged time and the target. One short burst plays when the person's own
   tick finished it; reduced motion has none. It shows once: until it is closed, in that browser.
3. **M4, the day's close.** Once the day's last session is answered, a strip under **Сегодня** says what the day held
   and what tomorrow holds. With nothing open it asks nothing.
4. All three are derived from what the plan stores (sessions done and skipped, logged time, the reviews kept, the
   budget, the days off): pure functions in `@lc/plan-domain/insights` with tests. No new stored state in the plan; the
   card's "seen" is a per-browser memory, as the week result's is.
5. Every string in ru, en and es; the Mac's in `Localizable.xcstrings`; rules in a new spec `docs/specs/rewards.md`.

## Non-goals

- Milestone marks at 4, 8, 13, 26 and 52 weeks (M1), the week-met glow of the budget bar and the module pop (M3), the
  **Отклик: тихий / обычный** setting (M3): not in D10.
- The finish card's **Запланировать повторения** (C6) and **Взять следующий** (C9), the **Пройдено** logbook (C1), the
  month and year reviews (C5): Stage 3, not in v2. The note field of C5's card waits for S4.
- A note or a rating in the close strip: Focus already asks for a note after every session (D7, NOTE-after-finish).
- The close strip and the finish card in the Mac app (see the calls).
- Changing the day heatmap into weeks: it stays as history (the owner, 4 Dec).

## Anti-goals

- **No shaming.** No word, colour or count for a run that ended, for a short week, or for a course finished late.
  A run that ended reads «0 недель · лучшая: 3», in ink. Red keeps its three roles (LOOK-red-roles): the streak, the card
  and the strip use none.
- **No nagging.** Nothing says a run is at risk, nothing counts the hours left to keep it outside Progress, nothing
  appears on Sunday night. The strip appears on the person's own answer, never on the clock.
- **No prize.** No points, levels or badges (completion-contingent rewards lower motivation, Deci et al. 1999, d =
  −0.36); every moment states facts.
- **No reward for going over.** A week's bar never rises above half its budget; nothing marks a week past its budget.

## Constraints

- `CLAUDE.md`, `docs/architecture.md`: rules shared by the planner and the dashboard live in
  `packages/plan-domain/src/insights`; modules import only `@lc/plan-domain`, `@lc/ui`, `@lc/i18n`; a per-browser
  preference is not plan data and needs no `PlanChange`.
- The focus protocol is shared with Swift: types, `parseProgress`, the schema and the fixtures change together, then
  `swift-test` and `xcode-build`.
- Strict TypeScript, Minsk wall-clock helpers, UI strings in three languages.
- v2's experience rules: a story with a `play` test for every new UI, axe in both themes, 375 px without a sideways
  scroll, keyboard reach, motion only under `prefers-reduced-motion: no-preference`. Stories pin their clock.

## Approaches

**What a week's bar is measured against.**

1. *(picked)* Half of the smaller of the week's planned hours and its budget (`weekBudget`, a fifth less for each
   weekday off). The light week asks little, a holiday week asks less, an overfull week never asks more than half the
   budget, and a week with nothing planned asks nothing.
2. Half of the budget alone: steady, but a week the plan fills with 2 h (the owner's first) could never count.
3. A setting of its own (M1's "M if stored"): a `plan.weekMinimum` change, a field in Settings. D10 fixed the rule, so
   there is nothing to set.

**Freezing a past week's plan.** A week's planned hours fall when its missed sessions move on, which would lower its
bar after the fact. (a) *(picked)* A reviewed week keeps the planned hours its review kept (`weekNotes`, as
`weekOutcomes` already does); an unreviewed week reads the plan as it is. (b) Store a snapshot each Monday: someone
would have to write it without the person's act. (c) Read the history (`history.json`): server-only, and the planner
and the Mac read the plan.

**When the close strip appears.** (a) *(picked)* When the day's last session is answered (done or skipped). (b) After
the end of the day's last session by the clock (M4's wording): on the owner's plan that is 14:00, nine hours before
the sessions are studied, and the strip would read as a debt all evening. (c) At a fixed hour: a setting nobody asked
for.

**Where the finish card shows.** (a) *(picked)* Where the tick happens: in the day card (**Сейчас / Дальше** with
**Сегодня**, the side panel or the phone's home) under today's rows, and in Focus under the line Finish writes; in the
results line above the notices when the day card is hidden (expanded layout). (b) A dialog: it would cover the grid
(v2 rule 3). (c) Only the results line: on a phone it sits below the home, off the screen where the tick was.

**The "once" of the card.** (a) *(picked)* Per browser, as the week result's "seen" (`use-seen-weeks.ts`): no undo
step, no history. (b) A `PlanChange`: a step of the history for a card closed, and an agent could close it.

## The design

### Domain (`@lc/plan-domain/insights`)

**`streak.ts`** keeps `studyStreak` (the days, for the heatmap and nothing else) and adds `weekStreak(plan, now)`:

```ts
interface StreakWeek {
  monday: number            // Minsk wall-clock ms
  planned: number           // hours; a reviewed week's are its review's
  budget: number            // weekBudget(plan, monday)
  bar: number               // min(planned, budget) / 2
  done: number              // hours as planned of the done sessions; a reviewed week's never below its review's
  state: 'met' | 'spare' | 'short' | 'open' | 'empty'
}
interface WeekStreak {
  current: number           // weeks met in the run, this week once met
  best: number
  weeks: StreakWeek[]       // from the first session's week to this one
  thisWeek: StreakWeek | null
  spare: { ready: boolean; used: number | null; back: number | null }   // Mondays
}
```

- A week's sessions are the sessions that start in it (as `weekReview`).
- **met**: done ≥ bar and at least one session done. **empty**: nothing planned or a budget of 0; it neither adds nor
  ends. **open**: this week, not met yet; it never ends the run.
- A past week that is not met is **spare** when the run is above 0 and no week of the 7 before it was spare; the run
  goes on without adding. Otherwise it is **short** and the run is 0.
- `SPARE_EVERY = 8` weeks; `spare.back` is the Monday 8 weeks after the spare week.

`weekBar(plan, monday, now, without?)` holds the one rule for a week (used by `weekStreak` and the close).

**`day-close.ts`**: `dayClose(plan, now)`, null unless today has a session and its last one (by end) is done or
skipped:

```ts
interface DayClose {
  day: number
  sessions: number; done: number; skipped: number
  open: number              // neither done nor skipped
  hours: number             // as planned, of the done
  tomorrow: { sessions: number; hours: number; first: { start: number; title: string } } | null
  next: { start: number; title: string } | null   // the first session after tomorrow, when tomorrow has none
  weekMet: boolean          // today's work made this week count
}
```

**`finishes.ts`**: `courseFinishes(plan)`, every course that is finished: it has a session that is not a review, every
such session is done or skipped, and one at least is done. For each: `calendar`, `key` (`<calendar>:<uid of its last
session>`), `first` and `last` (the first session's day, the last done session's day), `sessions`, `skipped`, `hours`
(as planned), `logged` (hours really spent, when any session has its time) and `target` with `gap` (days, via
`courseTarget` and `gapTo`). `FINISH_RECENT_DAYS = 7`.

**`progress.ts`**: `StudyProgress` gains `weeks: number`, the run of weeks (`weekStreak().current`). `streak` (days)
stays for clients built before it.

### The streak on Progress (`widgets/study-streak`)

The card **Серия недель** replaces **Серия занятий**:

```
  Серия недель                                                        (?)
  🔥 3 недели                     Эта неделя: 2 ч из 5,5 ч для серии
     лучшая: 3                    Запасная неделя есть — одна на 8 недель

        ноя       дек
   пн   ▢  ▣  ▣  ▣  ▢
   ср   ▢  ▣  ▣  ▣  ▢
   …
        ━  ━  ━  ┅                 ← одна метка на неделю
  ■ сделано  ▨ не отмечено  □ впереди   ━ неделя в серии  ┄ запасная
```

- The headline counts weeks; under it the best run. The flame is in the colour of done while the run is above 0 and
  muted at 0; never red.
- To the right, two lines: **Эта неделя: 2 ч из 5,5 ч для серии** (or **засчитана**, or **занятий нет** for an empty
  week), and the spare: **Запасная неделя есть — одна на 8 недель** or **Запасная неделя ушла на 7–13 дек, снова с
  1 фев**.
- The (?) states the rule: «Неделя идёт в серию, когда сделана хотя бы половина её плана — не больше половины бюджета
  недели — и хотя бы одно занятие. Неделя без занятий серию не прерывает. Если неделя вышла короче, серию сохраняет
  запасная — одна на 8 недель.»
- Under each week column a mark: a bar in done for a week in the run, an outline for the spare, a dashed outline for
  this week while open, nothing for a short or empty week. Each has a label («7–13 дек: сделано 7 ч, для серии 3,5 ч —
  в серии») as a tooltip and for a screen reader.
- The day cells stay; a past day with nothing done is a neutral hatch in `--line`, not red; today's ring is ink
  (LOOK-today-ink).

At 0: «0 недель · лучшая: 3», the flame muted, nothing else changes. In dark, the done bar takes `--done`, the hatch
`--line`; the same tokens, no colour of its own.

At 375 px the two lines wrap under the headline; the day grid scrolls inside the card, as today.

### Last week's result on Plan (M2's line)

```
  ✓ Прошлая неделя (7–13 дек): 7 ч из 7 ч · целей 3 из 4 · серия 3 недели · Итоги   ✕
```

The clause **серия N недель** is added when last week is in the run and the run is 2 or more; for a spare week it
reads **запасная неделя · серия 3 недели**. Nothing is added when the week was short.

### The day's close (in `widgets/now-next`)

Under the rows of **Сегодня**, once the day's last session is answered:

```
  СЕГОДНЯ
  ✓ Evaluate Generative… (1/3)                         ✓
  ✓ Evaluate Generative… (2/3)                         ✓
  ─────────────────────────────────────────────────────
  ☾ День закрыт: сделано 2 из 2, 2 ч · неделя в серии
    Завтра: 2 занятия, 2 ч · первое в 12:00 — Evaluate Generative… (3/3)
```

- With an earlier session left open: **☾ Закрыть день: без ответа 1 занятие — отметьте его выше** and the tomorrow
  line. The rows above keep their tick and menu (done, skip, move); the strip adds no buttons.
- **неделя в серии** only on the day today's work made the week count.
- Tomorrow without sessions: **Завтра занятий нет · следующее: пн 21 дек, 12:00 — …**. Nothing ahead: **Дальше
  занятий в плане нет**.
- The header's **всё сделано** goes: the strip says it.
- Desktop: one quiet block, `text-[13px]`, the moon in done ink; phone (`layout="home"`): `text-[15px]`. Light and
  dark take `--done-ink`, `--muted` and `--line-soft`; no course colour, as the day is every course's.

### The finish card (`features/results/course-finish`)

```
  ┃  (✓)  Курс пройден                                              ✕
  ┃       Certified Partner Specialist: Gemini Agent Development
  ┃       23 ноя – 18 дек · 4 недели
  ┃       37 занятий · 37 ч по плану · записано 40 ч 10 мин (×1,08)
  ┃       На 3 дня раньше плановой даты (21 дек)
```

- The left edge, the check and the burst take the course's derived colour (`calendarColor`), so the card reads in
  both themes (LOOK-mark-contrast); the text is ink and muted.
- Lines leave out what is not there: no **записано** without a logged time, no target line without a target; skipped
  sessions add «, ещё 2 пропущено». The target line: **На 3 дня раньше плановой даты (21 дек)**, **Точно в плановую
  дату**, **На 2 дня позже плановой даты (21 дек)**; for a deadline **За 9 дней до дедлайна (15 янв)** or **На 2 дня
  позже дедлайна**. In ink, never red.
- **The burst**: twelve sparks in the course colour leave the check outward and fade, 800 ms, once, with the check's
  existing pop. Only under `prefers-reduced-motion: no-preference`; with reduced motion the card simply appears.
- **When**: a course turns finished on this page by the person's tick (the hook compares the plan across renders, as
  `useJustDone`): the card with the burst. A finish found on load, from another device, an agent or a reload: the card
  without the burst, and only when its last done day is within the last 7 days.
- **Once**: ✕ (**Закрыть**) remembers the course's key in this browser; the card never returns for it. Undoing the tick
  makes the course open again and the card goes; ticking it again later brings it back with the burst if it was not
  closed.
- **Where**: in the day card under the close strip; in Focus under the line Finish writes; in the results line when the
  day card is not on screen. On a phone it is full width under **Сегодня** in the home.

### The Mac menu bar

`DayStrip` shows **🔥 3 нед. подряд** from `progress.weeks` in place of **N дн. подряд**, from 2 weeks, as before from
2 days. `StudyProgress.weeks` is optional in Swift, so a server older than this branch shows nothing there.

### Rules (`docs/specs/rewards.md`, prefix REW)

The streak, the finish card and the close, written `planned` first and moved to `holds` with pins as they land.

## Left to the builder

- The exact Tailwind of the strip and the card inside the notice and card shapes that exist.
- The spark count and their distance, within 900 ms and the course colour.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| Call | Cost if wrong |
|---|---|
| A week's bar is half of min(planned hours, budget); budget lowered by weekdays off | A week overfilled by hand asks only half the budget; a week underfilled by the plan asks little |
| Done hours are the planned hours of done sessions, not the time logged | A slow week with long sittings on few sessions may not count; the plan's progress is what counts |
| A week needs at least one done session: it follows from done hours reaching a bar above 0, so no clause of its own; a review's kept done hours stand for its sessions | A week planned at 30 minutes still needs that session; a week reviewed and reopened since still counts on its review |
| A reviewed week keeps its review's planned hours; an unreviewed one reads the plan as it is (superseded by the next row) | Moving an unreviewed week's missed sessions on afterwards lowers its bar and can let it count |
| Ruling (conductor, 15 Dec; M1 Risk): a begun week's plan is the one it held at Monday 00:00; adds after Monday do not raise the bar. Kept as `weekPlans` hours per calendar in the edits by the first change that alters a begun week, not rebuilt from PlanHistory, which keeps 100 steps (the owner's reaches 9 Dec) and is not where `weekStreak` reads | A new course added mid-week asks nothing of that week; weeks begun before this shipped, and a plan whose content is regenerated, still read their sessions as they are; one more field in `edits.json` |
| A reviewed week's done hours are the more of the review's and the plan's | A session ticked after the review counts for the streak though the review kept fewer hours |
| The spare is ready at the start, spent only while the run is above 0, back 8 calendar weeks after its week | Two short weeks 8 weeks apart both pass; a short first week costs nothing |
| A spare week keeps the run without adding to it | The count is weeks met, so a spare is never a free week |
| This week adds once met and never ends the run | The run on Monday morning may look one shorter than on Sunday evening, until the new week is met |
| The day streak leaves the headline; the heatmap stays; missed days neutral; the flame never red | Someone who liked the day count sees it only as cells |
| The Mac shows weeks in a row from `progress.weeks`; `streak` (days) stays in the protocol | An older Mac build keeps saying days until it is rebuilt |
| The close strip appears on the answer of the day's last session, never by the clock | A person who never ticks gets no strip; tomorrow's Overdue bar asks, as before |
| The strip has no buttons of its own: the rows above keep their tick and menu | Skip and move stay two taps (menu, item), not one |
| The strip's day is the calendar day of **Сегодня**, not the study day | A session started after midnight belongs to the new day's strip |
| **неделя в серии** shows only on the day the week came to count; nothing when it does not | The strip never says how far the week is from counting; Progress does |
| The finish card plays the burst only after a tick on that page; a finish from elsewhere is quiet | A finish from the Mac app arrives on Plan without the burst |
| A finish older than 7 days shows no card on load | A course finished during a long absence is not celebrated on return |
| The card's "seen" is per browser | A second browser shows the card once more |
| Review sessions do not keep a course open; skipped sessions do not either | A course with reviews still ahead is "finished" when its own sessions are |
| No milestone marks, no **Отклик** setting, no C6/C9 actions on the card | The card ends without a next step until Stage 3 |
| The close strip and the finish card are not in the Mac menu bar | Ticking the last session there brings the card on Plan later, quietly |
| Built: the slice is `features/results/course-finish`, a group, since `features` was at Steiger's 20-slice limit | `week-review` and `plan-reviews` may want to join the group; a later move is a rename only |
| Built: finishes read the stored plan, never a proposal's preview | An agent's proposal that would finish a course shows no card until it is applied |
| Built: the Mac shows the days in a row only when the server sends no `weeks` | A Mac build against this server never shows the day count again |
| Built: **всё сделано** left Сегодня's heading (PH-day-done now points at the close) | A day answered by skips alone reads «сделано 0 из N» in the strip, not «всё сделано» |
| Built: the logged time on the card is in hours (`fmtHours`), not `fmtDuration` | `fmtDuration` turns 48 h and more into days; hours read the same for every course |
| Built: on a wide screen the close sits in the panel's scroll, under Сегодня, as the rows do | With both panels shown the strip can be below the panel's fold until it is scrolled |
| Built: the burst's sparks may overflow the card; nothing clips them except a scrolling panel's edge | At the very top of a scrolled panel the upper sparks are cut |
