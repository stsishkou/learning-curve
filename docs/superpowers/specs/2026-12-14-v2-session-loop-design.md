# v2 session loop: the brief, a goal for every session, where you really study, and results apart

Status: rulings D7 and D8 of the owner, 2026-12-14 ("as recommended", `2026-12-14-v2-design.md`); Stage 1 items 4–6
of `docs/competitive-direction.md` §5 (S1 + S2, S6, M2) and S7 shown only (Stage 4 item 8, first half). The rest is
decided by the recommended trajectory, every call listed at the end. Size: `plan-domain` (core, insights, protocol),
`apps/mcp`, `apps/web`'s update route, the planner (Focus, the card, Now and Today, New course, Settings, the notices)
and the dashboard. The focus protocol and the Mac app do not change.

## Intent

The rulings, 2026-12-14, from `docs/competitive-direction.md` §6:

- **D7.** "A note after every session, empty by default, skipped with one key (built); an agent may draft each
  session's goal for approval; New course asks for a goal."
- **D8.** "Offer to set the study windows to the hours really used; «Лучшие часы» are only shown until about 60
  measured sessions."

And the order of work, Stage 1:

- **4. S1 + S2:** "the brief from stored text; a goal for each Gemini session", because "this month's course shows
  nothing at its start".
- **5. S6:** "where you really study", because "9 of 10 sessions fall outside the placers' window".
- **6. M2:** "results apart from duties in **Ждут ответа**", because it is "small, changes the tone of what exists".

What the owner's data says today (the scratch copy of 14 Dec, read only):

- 128 sessions. Every one of the 37 Gemini sessions (`cal-mx3tsp2r3gxw`, the course of December) has only
  `Course: <path>` and the generated `<module> (7 ч 15 мин), часть 2 из 8.` line: no `Done:`, no module link. The
  other 91 have a `Done:` line, and nothing in the UI shows it as a goal.
- 17 sessions are done, 13 of them measured by the stopwatch with a real start (`began`). The plan sets no study
  windows, so the placers guess one from the open sessions (`defaultStudyHours`, 11:00–14:00 on 5 Dec). The measured
  starts were 09:34, 10:05, 10:25, 12:28, 15:02, 15:20, 15:48, 15:57, 16:14, 16:51, 23:07, 23:24 and 00:59.
- One week was reviewed; **Ждут ответа** holds the week's review and a module's review offer beside the overdue and
  unlogged sessions, all as duties.

The session note D7 calls built is built: after Finish, Focus asks for one line, empty, which Enter keeps and Esc
skips, under Next mid-module and Key notes at its last part (NOTE-after-finish, `FocusPage.stories.tsx`
`AfterFinishAsksWhereToStart`, `AfterTheLastPartEscSkips`). It matches D7 and is left as it is.

## Goals

1. **One brief from the stored text,** read by one parser in `plan-domain` (`sessionBrief`): the goal (`Done:`), the
   free lines that say what the session is for, the part and the module's length, the module link and the course
   link. The card, Focus, Now/Next and the module reviews read it; three ad-hoc regexes go.
2. **The brief where a session starts:** Focus (under the title), the card (above the description, which folds), and
   the Now/Next block of the side panel (the goal line). From last time (NOTE-from-last-time) stays beside it.
3. **A goal for each session where the content has none,** by an agent's draft the person answers: two new changes,
   `goal.draft` (anyone, an agent first) and `goal.decide` (the person, in the planner). A draft is never the goal
   until the person keeps it; the agent's doors (MCP, `/api/plan-update`) refuse `goal.decide`.
4. **New course asks for a goal** and a link per module; each goes into every session of its module.
5. **Where you really study (S6):** the measured sittings against the study windows, the hours really used, and the
   offer to set the study windows to them in Settings, priced, stored as one `plan.studyTime` on Save.
6. **«Лучшие часы» (S7), shown only:** three bands by real start, each with n, a shrunk ratio, paused minutes per hour
   and the unfinished share; a band is named only from 60 measured sessions and an interval that excludes ×1. No placer
   reads it.
7. **Results apart from duties (M2):** last week's result and a finished module take one quiet line above
   **Ждут ответа** and leave its count; the week reads as a result with Итоги as an option, the module leads with its
   finish and numbers.
8. Every protocol change with its schema, guide and parser; every string in ru, en and es; rules in a new spec.

## Non-goals

- The warm-up recall (**Вспомнить**, S1's open question): not built. From last time already shows the last note;
  the warm-up waits for S5.
- S4 (notes in **Итоги недели** and the finish card), S5 (reviews in your words), S8 (placers prefer the better
  hours): later stages. D8 keeps S8 off.
- Notes are not touched (W2 owns them); the focus protocol and the Mac app do not change.
- No count of the plan's sessions without a goal in the planner's UI beyond the drafts notice (see the calls).
- Structured fields for the goal (`PlanEvent.goal`, research option 2): the text stays the source (option 1).

## Anti-goals

- **No goal written behind the person's back.** A draft is stored as a draft; only `goal.decide`, sent from the
  planner, writes a `Done:` line from it.
- **No "best hour" from noise.** Nothing is named below 60 measured sessions; the placers never read the bands.
- **No duty dressed as a result, and no result as a debt.** The week line never says «ещё не подведены»; closing it
  means "seen".
- **No session moves by the study-hours offer.** It changes the room, says what that leaves outside, and points at
  Перестроить for the moving.

## Constraints

- `CLAUDE.md`, `docs/architecture.md`: a new edit is a `PlanChange` in `applyChange`, with its schema, guide line
  and `parseChange` case; the adapters hold no rules; modules import only `@lc/plan-domain`, `@lc/ui`, `@lc/i18n`.
- Strict TypeScript, Minsk wall-clock helpers, UI strings in three languages, plan content in Russian.
- The v2 experience rules: design first, one change one undo step, nothing hides the edge, light and dark, phone and
  wide, keyboard, a story with a `play` test for each new UI.

## Approaches

**Where a draft lives.**

1. *(picked)* On the session, as `PlanEvent.goalDraft`, written by `goal.draft` and answered by `goal.decide`. It is
   plan data in `edits.json`, an undo step like any other, read by every client (`get_plan` shows it, so an agent sees
   what waits). It needs no new port or store.
2. A store of proposals apart from the plan (a port, an fs adapter, a route, a tool). More moving parts for the same
   guarantee, and an undo that cannot reach it.
3. No code: the agent previews `event.patch` descriptions and applies them once the person says yes in the chat. That
   is possible today and stays possible, but 37 drafts are answered better in the planner, one by one, than in a chat.

**Where the person says yes to the real hours.** (a) *(picked)* In Settings, where the study windows are set: the offer
fills the editor, Save stores it. (b) A button that stores at once from Progress: Progress is read-only and the
dashboard cannot write. (c) A bar in **Ждут ответа**: one more duty for a hint that is not urgent.

**Which bands for «Лучшие часы».** (a) *(picked)* Three fixed bands by real start: before 12:00, 12:00–18:00, from
18:00 through the night. (b) The plan's own study windows: zero to many per day, so the bands would change with every
setting and could not be compared over time.

**Where results go.** (a) *(picked)* One line above the fold, each result with its own action and close. (b) A card in
the side panel: further from where the week is planned.

## The design

### Domain (`@lc/plan-domain`)

**`core/brief.ts`**: `sessionBrief(event)` reads `title` and `description`:

- `Course: <url>` (or `Курс:`) is the course link; a lone `Label: <url>` or bare URL line counts as one when no
  `Course:` line is there.
- `Module: <url>` (or `Модуль:`) is the module link, only when it differs from the course link; text after the URL
  (Practical Python's `(раздел 1. …)`) becomes a free line without its brackets.
- `Done: <text>` is the goal.
- The generated line `<title> (<length>), часть i из n.` or `<title> (<length>).` gives the part and the module's
  length and is not shown as a line. Otherwise the part comes from the title's counter `(2/4)`.
- Every other non-empty line is a free line, in order.

`withGoal(description, goal)` writes the goal as the `Done:` line, in place of the one there or at the end.
`goalOf(event)` is the goal or null. `reviews.ts` takes its links from the brief instead of `LINK_LINE`.

**`PlanEvent.goalDraft?: string`**: "A goal drafted for the session, by an agent first, waiting for the person: not
the goal until kept with `goal.decide`." `EventPatch.goalDraft?: string | null` (null takes it off); `event.patch`
refuses the field (as it refuses the stopwatch's), only the two goal changes write it.

**The changes** (`core/changes.ts`):

- `{ type: 'goal.draft', goals: { uid, goal }[] }`: each named session takes the draft, its description unchanged; a
  draft over a draft replaces it. A goal is one line of 1–300 characters (line breaks become spaces); an event that
  is not a session is refused; at most 400 a change.
- `{ type: 'goal.decide', keep: { uid, goal }[], drop: string[] }`: each kept session's description gets the goal as
  its `Done:` line (`withGoal`, the text as the person left it), each dropped one only loses the draft; every named
  session must have a draft. One change, one undo step.

**`protocol/`**: `goal.draft` in `UPDATE_SCHEMA` and `UPDATE_CHANGE_TYPES` (`goal.decide` in neither), `goalDraft`
in `PLAN_SCHEMA`'s event, the two cases in `parseChange`, the guide's table and a section "Goals of sessions":

> A session's goal is its `Done:` line. To give sessions that have none a goal, send `goal.draft` with one line per
> session: how to tell that session is finished, drawn from its title, its module and its place in the module; never
> invent a URL. The person keeps, edits or drops each draft in the planner; `goal.decide` is theirs alone, and the
> tools refuse it. Never write a goal you drafted into a description yourself.

The guide's calendar lines gain `N without a goal` per course, so an agent sees the gap without reading every
description. Both agent doors, MCP `apply_update` and `POST /api/plan-update`, read an update with `parseUpdate`, which
already refuses a type outside `UPDATE_CHANGE_TYPES`; `PERSON_ONLY_CHANGES` in `schema.ts` gives `goal.decide` its own
reason there. The planner saves through its server functions with `parseChange`, so the person's answer passes.

**`insights/study-hours.ts`** (S6 and S7):

- `measuredSittings(plan)`: the done, not skipped sessions with `measured` and `began`, each with its real start,
  its real end (`began` + `actual` + `paused`, the pause only up to 30 minutes: a longer total is a break, and the
  sitting ends with its work), whether its real start falls in a study window of its study day
  (`studyDayOf` over `studyTimeOf(plan)`), and its ratio of `actual` to planned minutes.
- `realHours(sittings)`: the hours really used. Each sitting becomes a span on the half-hour grid (start floored,
  end ceiled; a start before 05:00 is the night before's); spans are merged across gaps under an hour; a cluster
  needs two sittings; at most three, the fullest; a night one may end past midnight. Null below `MIN_LOGGED`.
- `studyHoursOffer(plan, now)`: `{ measured, outside, current, guessed, proposal, openOutside, weekBefore, weekRoom,
  night }` where
  `proposal` is the real hours on each study day of `studyTimeOf(plan)` (the days stay), checked by
  `parseStudyTime`, null when the same as now; `openOutside` counts the open sessions from now that start outside
  the proposal; `weekBefore` and `weekRoom` are the hours a week the windows hold now and with the proposal; `night`
  says the proposal reaches past midnight.
- `bestHours(plan)`: three bands by real start; per band n, the shrunk ratio (each sitting's log ratio centred on its
  course's mean, shrunk toward 0 with a prior of 6 sittings, shown around the overall mean), paused minutes per hour
  worked and the unfinished share; `settled` only from `BEST_HOURS_AT = 60` measured sittings; a band is `named` when
  settled, its 95 % interval against the others (Bonferroni over 3) excludes ×1, and the shrunk gap is at least ×1.15.

### The brief in the planner (`shared/ui/SessionBrief.tsx`)

One component, three densities: `focus`, `card`, `line`.

Focus, under the title and its planned time, above From last time:

```
  ● Craft ADK Agents with Persistent Memories (3/8)
    сегодня 21:00–22:00 · по плану 1 ч

  ┌──────────────────────────────────────────────────────────┐
  │ Готово, когда: агент помнит факт из прошлой беседы и     │
  │ отвечает по нему.                                        │
  │ Память сессии против долговременной; Memory Bank.        │
  │ часть 3 из 8 · модуль 7 ч 15 мин                         │
  │ Открыть модуль ↗   Открыть курс ↗                        │
  └──────────────────────────────────────────────────────────┘
  ┌ С прошлого раза · «… (2/8)», 13 дек ─────────────────────┐
  │ начать с §4: Memory Bank                                 │
  └──────────────────────────────────────────────────────────┘
```

Without a goal and free lines (the Gemini sessions today) the block keeps only the position and the links:

```
  часть 3 из 8 · модуль 7 ч 15 мин · Открыть курс ↗
```

With a draft waiting:

```
  ┌──────────────────────────────────────────────────────────┐
  │ Цель от агента — ждёт вашего ответа                      │
  │ «Агент сохраняет и находит факт в Memory Bank»           │
  │ [Оставить]  [Изменить]  [Убрать]                         │
  │ часть 3 из 8 · модуль 7 ч 15 мин · Открыть курс ↗        │
  └──────────────────────────────────────────────────────────┘
```

**Изменить** turns the line into a field with **Оставить** and **Отмена**; Enter keeps, Esc cancels. Each answer is
one `goal.decide`; the block then shows the kept goal as **Готово, когда**. A person who cannot edit sees the draft
without buttons.

The card: the same block above the description, without the links (the card's own button opens the module, labelled
**Открыть модуль**, and **Открыть курс** only without one). While the brief shows a goal, a free line or a draft, the
raw description folds under **Описание** (a disclosure, closed); otherwise it stays open as today.

Now/Next, under the session's time:

```
  ДАЛЬШЕ                                    через 25 мин
  ● Ch 2: Using Transformers (2/4)
    сегодня, 12:00–13:00
    Цель: модель загружена, сохранена и перезагружена…   (two lines at most)
  [ Начать в Фокусе ]
```

### Goal drafts (`features/goals/drafts`)

In **Ждут ответа**, a duty, while any session holds a draft:

```
  Цели от агента: 37 занятий «Gemini Agent Development» ждут ответа · Посмотреть
```

(several courses: «Цели от агента: 40 занятий ждут ответа»). **Посмотреть** opens the dialog:

```
  Цели от агента                                                    ✕
  Оставьте, поправьте или уберите. Оставленная цель встанет в описание
  занятия строкой «Done: …». Ответ — один шаг, его отменяет Ctrl+Z.

  ● Certified Partner Specialist: Gemini Agent Development
  [✓] Craft ADK Agents … (3/8) · пн 14 дек
      [ Агент сохраняет и находит факт в Memory Bank            ]
  [✓] Deploy an Agent with ADK (1/2) · пн 14 дек
      [ Агент развёрнут в Agent Engine и отвечает на запрос      ]
  …
  Не отмеченные (2) будут убраны.
                          [Отмена]  [Убрать все]  [Оставить 35]
```

Checked rows are kept with the text in their field (an emptied field drops the row); unchecked are dropped. One
`goal.decide`. A failed save says so in the dialog and keeps it open.

### New course asks for a goal

Under the module list, once it holds modules:

```
  Цели модулей
  Как понять, что модуль пройден? Цель встанет в каждое занятие модуля
  строкой «Done: …». Пустые можно оставить: цель потом предложит агент.

  1. Craft ADK Agents with Persistent Memories · 7 ч 15 мин
     Готово, когда [ агент помнит прошлую беседу                ]
     Ссылка        [ https://…                                  ]
  2. Лаба: Deploy an Agent with ADK · 2 ч
     Готово, когда [                                            ]
     Ссылка        [                                            ]
  …
  Без цели: 1 модуль из 2.
```

The values are kept by module title, so editing the pasted list does not move them to another module. A link that is
not an `http(s)` address is refused at Save with the field marked. Each session of a module gets `Module: <link>`
after `Course:`, its generated line, and `Done: <goal>`.

### Where you really study, in Settings

In **Учебное время**, under the editor, when `studyHoursOffer` has a proposal:

```
  Где вы занимаетесь на деле
  9 из 13 измеренных занятий начались вне учебного времени.
  Реальные часы: 09:30–14:00, 15:00–18:00, 23:00–02:30.
  [Поставить эти часы]
  Занятия не сдвинутся; 84 открытых окажутся вне этих часов — их
  можно перестроить в «Перестроить».
```

Below 6 measured sessions: «Пока измерено 3 занятия из 6 — по ним часы ещё не видны.» **Поставить эти часы** fills
the editor and ticks "keep as mine"; the line then reads «Часы в редакторе — сохраните, чтобы оставить.» Save stores
one `plan.studyTime`. When the proposal holds fewer hours a week than the budget, the price adds «В этих часах
помещается 9 ч в неделю — меньше бюджета 12 ч.»

### On Progress (`widgets/study-hours`)

One card, **Где и когда вы занимаетесь**:

```
  Где и когда вы занимаетесь                                   (?)
  9 из 13 измеренных занятий начались вне учебного времени
  (11:00–14:00, по догадке плана) · Настроить учебное время

  05   08   11   14   17   20   23   02   05
  ░░░░░░░░░░████████░░░░░░░░░░░░░░░░░░░░░░░░   учебное время
     ▮ ▮▮  ▮    ▮▮▮▮▮ ▮          ▮▮  ▮        занятия по реальному началу

  Лучшие часы — только показ, план по ним не строится
               занятий   обычно    пауз на час   не успели
  до 12:00          3     ×1,30        4 мин          0 %
  12:00–18:00       7     ×0,93        6 мин          0 %
  вечер и ночь      3     ×1,25        0 мин          0 %
  Пока не ясно · 13 из ~60 измеренных.
```

The strip runs from 05:00 to 05:00 so a night session stays with its evening; windows are a band, each sitting a
mark at its real span, its readout a tooltip and a list for the keyboard and screen readers. Once settled and named:
«Лучше всего идёт: 12:00–18:00 · ×0,93 против ×1,25 (n 64)». **Настроить учебное время** is there when the host passes
it (the planner opens Settings, `/?open=settings`).

### Results apart from duties (M2)

One quiet line above **Ждут ответа**, in done ink, not counted in it:

```
  ✓ Прошлая неделя (7–13 дек): 9 ч из 11 ч · целей 3 из 4 · Итоги   ✕
    Модуль «Craft ADK Agents…» пройден: 8 занятий, 7 ч 5 мин при плане 8 ч ·
    Запланировать повторы  вт 15 дек 16:00 · чт 17 дек 16:00 · пн 21 дек 16:00   ✕
```

- The week: from Monday, while last week had sessions, has no review kept, and was not closed in this browser. It says
  done of planned hours and the module goals met; **Итоги** opens the week review; ✕ means seen, remembered per
  browser per week.
- The module: the finished module that waits for its reviews, led by its numbers from `moduleOverruns` (sessions,
  logged hours against the plan when every session has a time, else the plan alone); **Запланировать повторы**
  stays its action with the dates; ✕ means "not needed for this module", as before. More modules: «и ещё 2 модуля».
- **Ждут ответа** keeps the duties: away elsewhere, sick, the proposal, overdue, unlogged, held calendar events,
  changes from other apps, and now the goal drafts.

On a phone each result is its own row; the actions wrap under the text.

### Agents

`get_plan` returns `goalDraft` on the sessions that hold one; the guide says how to draft; `apply_update` refuses
`goal.decide` with «goal.decide is the person's answer in the planner; send goal.draft». `get_accuracy` is not
changed in this pass (see the calls).

### Rules (`docs/specs/session-loop.md`, prefix LOOP)

New spec: the brief, goals and drafts, New course's goal, where you really study, «Лучшие часы», results apart.
Each rule is written `planned` first and moves to `holds` with its pin as it lands.

## Left to the builder

- The exact Tailwind of the brief and the results line, within the existing notice and card shapes.
- Whether the brief's free lines render as Markdown (they are description text: yes, with `MarkdownText`).
- The strip's marks: segments or dots, whichever reads at 375 px.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Of the four named, this list holds agents can't set goals: `goal.decide` is refused to agents, and so is any agent
change to a `Done:` line (LOOP-goal-person-only, LOOP-goal-patch-refused). So the row that lets an agent write a
`Done:` line through `event.patch` when the person agrees gives way to the later row of 15 Dec that refuses it in
every agent door.

| Call | Cost if wrong |
|---|---|
| A draft is plan data (`goalDraft` in `edits.json`) through the update protocol, not a store of proposals | A draft takes an undo step of its own; history grows by one step per draft batch. Moving drafts to a store later is a port and a migration of the field |
| MCP `apply_update` and `/api/plan-update` refuse `goal.decide`; `event.patch` cannot write `goalDraft` | An agent cannot keep a goal even when the person tells it to in the chat; the person answers in the planner. Lifting it is one line in `UPDATE_CHANGE_TYPES` |
| Superseded by the 15 Dec row on `Done:` lines below: an agent may still write a `Done:` line through `event.patch` when the person agrees in the chat, as today | A careless agent can still skip the draft step; the guide forbids writing a drafted goal |
| A module's goal goes into every session of the module, not only the last | Part 2 of 8 shows the module's finish line, not the part's; an agent's per-part drafts can refine it |
| The real hours are one set for every study day; which days are study days does not change | A person who studies mornings on Monday and nights on Friday gets both windows on both days |
| Real hours need two sittings a cluster, at least 6 measured sessions, merge gaps under an hour, at most three windows | A single late session never makes a window; two close windows become one long one |
| The offer fills the editor and Save stores it, instead of storing at once | One more press; the person sees the hours before they are kept |
| «Лучшие часы» bands are fixed (before 12, 12–18, evening and night), not the plan's windows | A window that straddles 12:00 or 18:00 is split between two bands |
| The shrinkage prior is 6 sittings and the gap ×1.15, the bar for naming 60 measured sittings | Too strict names nothing for months; too loose names noise. Both are constants in one file |
| The week result is "seen" per browser; another browser shows it again | A second device shows last week once more |
| A result's ✕ on the module still declines its reviews, as before | No way to keep the offer but hide the line |
| The brief in Now/Next shows the goal only, not the links or the draft | The draft is answered in the card, Focus or the dialog, one click further |
| The card folds the raw description under **Описание** while the brief shows something | A link written in free text sits one click away |
| No warm-up recall (**Вспомнить**) | The research's recall step waits for S5 |
| `get_accuracy` does not report the study hours yet | A chat cannot quote the measured hours; the planner and Progress show them |
| No count of sessions without a goal in the planner's UI (the guide has it for agents) | The person learns of the gap from the brief's missing goal, not from a number |
| The drafts' bar and dialog live in `features/goals/drafts`, a slice group of its own, not beside New course in `features/manage-calendars` (review, 15 Dec: Steiger counts its twenty slices per group) | The next goal feature goes into `features/goals` too; a group of one slice is a folder more to open |
| Where you study on Progress reads the whole plan, hidden courses too, as Settings does; the other charts there leave hidden courses out (review, 15 Dec) | A hidden course's sittings show on this card and in no other chart on the page |
| A band's ratio is real ÷ planned per measured sitting, each session's own length; Focus's "обычно" pools the linked sittings of a session (`paceSessions`) | On the owner's plan the bands read ×0.8 while Focus says ×1.06 for the same course: two honest numbers over different units |
| A sitting's span on the strip and in the real hours is its start plus worked minutes and paused ones up to 30; a longer total is a break and the sitting ends with its work (review, 15 Dec) | The stopwatch keeps only the total, so a sitting with a long break and short pauses loses the short ones too, and work done after a break is drawn before it |
| An agent's change that adds, changes or removes a `Done:` line of a session in the plan is refused in every agent door, pointing to `goal.draft` (the conductor's rulings, 15 Dec). Any `Done:` line counts, not only the first that `goalOf` reads, so a second one appended is refused too. The update is applied change by change over the plan the door read and judged by its effect, so no path is missed; an `event.patch` with `patch: null` is refused outright, as the schema already did, since its reset to the base cannot be seen in that plan. A repeat of a series is not a session, so a detached repeat or a series' tail keeps the text it is given | An agent fixing a typo in a description must leave the `Done:` line byte for byte (whitespace aside) or be refused; an agent can no longer reset an event to the generated text, and names the fields instead |
| A study window's fields wrap on a phone (`StudyTimeEditor`, shared with Reschedule) | Two windows a day now take four short rows at 375 px instead of pushing Settings sideways |
