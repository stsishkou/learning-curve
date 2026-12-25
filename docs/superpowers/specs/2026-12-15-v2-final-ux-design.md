# v2 final: the calendar above the fold, one word per idea

Status: designed 2026-12-15 for the design-and-UX findings of the second review of `v2`
(`2026-12-14-v2-design.md`, "How each workstream is run", step 9). Branch `feat/v2-final-ux`. The correctness
findings are fixed apart, on `feat/v2-final-correctness`.

## Intent

The reviewer looked at the built `v2` on the owner's real data, Tue 15 Dec at 10:30, 12:30 and 23:50, at 1440×900,
1024×768 and 375×812. What they found, and the owner's rulings on it (15 Dec):

- The calendar is pushed below the fold: at 1024×768 the grid starts at y = 510, under the runway, a results box of
  two lines, an ask, a hint, a row of backlog chips, the filters and a toolbar of two rows.
- The desktop day card hides the day: under Insights it may take half the column, so **Дальше** is cut after its
  first button and the ticks, the close strip and the finish card are out of sight.
- The change preview scrolls its own price away: it lights a row the moment it opens (the pointer happens to be over
  a block), scrolls its list to that row, and at 1024×768 **Применить** is below the fold.
- Words: «без отметки», «пропущенное» (meaning missed), «не сделано» and «пропущено» stand for overlapping things;
  «Перепланировать», «Перераспределить» and «Перебалансировка» name one action.
- Red: in dark the owner's darkest course (#740f06) is drawn as a salmon next to the salmon now line; the Progress
  card of study hours paints sessions outside study time red.
- Smaller: the Days off dialog opens 113 px sideways at 375 px with **Добавить** buried; the tick dialog drops focus
  on `body` and its chips are 29 px tall; one tick is announced three times; Help mode misses six places; Progress is
  eleven cards in one column and its forecast table scrolls sideways on a phone, and Focus says «×1,06 · дольше» while
  Progress says «×0,95 · быстрее» the same morning; on a phone the ✕ buttons are small and the app bar scrolls its
  tabs so each page shows a different set; done week goals are still struck through; the finish card says «В день
  дедлайна (25 дек)» for a course finished on 24 Dec; the sick-leave bar's filled button is the loudest thing on the
  page.

The owner's rulings of 15 Dec, quoted by the rules below:

| # | Ruling |
|---|---|
| R1 | One word per idea: a session not answered after its study day is **не отмечено** (missed, red); one the person skipped is **пропущено**; both together are **не сделано**. «без отметки» and «пропущенное» meaning missed go; chips say «не отмеченные». |
| R2 | Re-balancing is **Перепланировать** wherever a person acts; «Перераспределить» and «Перебалансировка» go. «Догнать план» stays only if it names the separate catch-up feature. |
| R3 | Grace before red: within the same study day (the day limit's study day, across midnight) an ended unanswered session is neutral **ждёт отметки**, not red, not missed, not in the missed chips; when its study day ends it is missed. |
| R4 | The tick dialog chooses the planned length by default, so a quick tick records a time. |

## Goals

1. At 1024×768 at least 6 hours of the week grid are visible with the owner's real notices; at 1440×900 at least 8.
2. The day card shows its whole day without scrolling the card at 1440×790; Insights scrolls in what is left.
3. The change preview keeps its summary and its three buttons on screen at 1024×768 and lights nothing until the
   pointer moves.
4. R1–R4 hold in ru, en and es, in the specs with pins.
5. Red only for now, late and missed: no course is drawn near the now line's hue in dark; Progress paints no study
   hour red.
6. The smaller findings, each with a story whose `play` failed first.

## Non-goals

- Changing what a notice asks or what its buttons do; the fold changes where they stand, not what they say.
- A new layout for the phone's home card or the expanded (wide) calendar; both keep theirs.
- Changing the forecast pool or how the pace is learned (W9); Focus only reads the same pool.

## Anti-goals

- A notice that appears over the grid, or a row that grows taller than one line until it is opened.
- A control that leaves the app bar on one page and stays on another.
- Red on anything that is not now, late or missed.

## Constraints

The experience every workstream keeps (`2026-12-14-v2-design.md`): ru, en, es; light and dark; 375 px without a
sideways scroll; keyboard; reduced motion; stories with `play` tests and axe. The layer rules of
`docs/architecture.md`. The other fixer's lines of `PlannerPage.tsx` (the placers' busy windows, about 339–345) are
left alone.

## Approaches: where the attention goes

1. **One attention row (picked).** Every notice that waits, warns or reports folds into one line above the toolbar,
   asks first, then warnings, then results; it opens in place. Costs one press to reach a notice's buttons.
2. **Notices into the day card.** The side column is already full on a 1024 screen and absent on a phone; the day
   card would hide them in a second scroll.
3. **A notifications popover in the toolbar.** Hides what waits behind an icon; the north star wants the edge where
   the person looks, and the line keeps it in sight.

## The design

### 1. One attention row, the runway beside the title, the filters in the toolbar

Desktop, 1440×900 and 1024×768, closed (the row is one line, `data-attention`):

```
AI Agent Engineer  150 событий в 7 календарях, до Ср, 10 мар   [10 ● Certified Partner Spec… · Пт, 25 дек ━━●━●━|━ ⌄]
[Ждут ответа: 2  «Больничный» закончился вчера… · Прошедших занятий не отмечено: 3     ✓ Итоги: 2   ⌄]
[День|Неделя|Месяц|Год|Список] [‹ 14 дек – 20 дек 2026 ›] [Сегодня] [−][+][⚙]
[Все · Google 1 · Cert 1 · … ● Certified… ● Hugging Face… → (сдвиг вбок)]     [🔍][↶][↷][+ Событие][⋮]
┌ неделя ────────────────────────────────────────┐ ┌ Сейчас · Сегодня ┐
```

- **The heading row** holds the title, its summary and the runway's line, which takes the rest of the row (at least
  320 px; narrower, it wraps under the title). Opened, the runway's card drops below the row, as today.
- **The attention row** is one button-line: «Ждут ответа: N» (asks and warnings) and their titles, cut with «…»,
  then «✓ Итоги: N» in the done colour at the right when there are results, then the chevron. It folds from one
  notice on. With only results it reads «✓ Итоги: прошлая неделя 7 ч из 7 ч · модуль пройден». Opened, below it in
  order: the asks (sick leave, away elsewhere, take-ahead offer, goal drafts, held calendar changes, edits from the
  apps), the warnings (не отмечено with its backlog hint and chips, done without a time), then the results (the week,
  the module, a finish without the day card). Open, the region scrolls inside 40 % of the page height.
- **Not folded:** an error (`role="alert"`) and the rule warnings of the change just made stay above the row; the
  Undo bar floats as today; the row of unfinished sittings shows when the day card is hidden, as today.
- **The toolbar is two lines:** the period (view, ‹ period ›, Сегодня, zoom, display); then the filters, scrolling
  sideways in the free width, and the actions at the right end (search, undo, redo, + Событие, ⋮). A selection covers
  the filters only. The filters have no row of their own.
- **Sick leave (13):** its two buttons are normal buttons, «Уже в строю» first; nothing in the row is filled.

Phone, 375×812: the home card first, as today; then the title and the runway's line under it; then the attention
row, one line with «Ждут ответа: 2 · …  ⌄», opening in place; then the toolbar. Its ✕ buttons and links are 44 px
tall to the touch (11).

### 2. The day card keeps its day

At `lg` the side column gives **Сейчас · Сегодня** its content height (the next session, its buttons, the day's
rows with their ticks, «Выполнено», the close strip, the finish card), up to the column less 8 rem; Insights takes the
rest and scrolls inside itself. Under 1800 px only: from `2xl` the panels stand side by side, as today.

### 3. The preview keeps its price on screen

- Opening the preview lights nothing. A row is lit by a block only after the pointer has really moved (a
  `pointermove` after the panel opened), or by a key or a press; a block under a still pointer does nothing.
- The list opens at its top; choosing a row scrolls only the row into view.
- The panel is three parts: a header that stays (Предпросмотр, the finish and the late count, the weeks), the list
  that scrolls, and a footer that stays (Изменить · Отбросить · Применить). The panel is no taller than the column,
  which at 1024×768 fits the viewport. The phone's sheet keeps its own layout, with the same sticky footer.

### 4. One word per idea (R1, R2) and grace before red (R3)

| Idea | ru | en | es |
|---|---|---|---|
| ended, unanswered, its study day over (red) | не отмечено · не отмеченные | not marked | sin marcar |
| ended, unanswered, same study day (neutral) | ждёт отметки | awaiting a mark | por marcar |
| ticked skipped | пропущено | skipped | omitida |
| missed and skipped together | не сделано | not done | no hechas |
| re-balance | Перепланировать | Reschedule | Reprogramar |
| the catch-up dialog (its own feature) | Догнать план | Catch up | Ponerse al día |

- Every «без отметки», «пропущенное» meaning missed, «Перераспределить», «перераспредел…» and «Перебалансировка» in
  the three message files is rewritten with these words; keys stay. The Reschedule dialog's mode reads
  «Сдвинуть | Перепланировать».
- `outcomeOf` gains **waiting**: a session neither done nor skipped whose end has passed while `now` is still in its
  study day (`studyDayOf` of the plan's study windows; without windows, the calendar day). Waiting is drawn as ahead
  is, with the word «ждёт отметки» in grey where the word for missed would stand; it is not in the overdue count, the
  backlog chips, the missed lanes or the «не сделано» counts. When the study day ends it is missed.

Sketch, Tue 15 Dec 12:30, the 12:00–13:00 session done-less at 13:10 → «Evaluate… (1/3) · ждёт отметки» grey; at
Wed 00:05 with no late window → «не отмечено» red; with a window to 01:00 → still «ждёт отметки» until 01:00.

### 5. Red only for now, late and missed

- **Hue band (a):** in dark, a derived course colour whose OKLCH hue lies within 25° of the now line's red hue is
  turned out of the band to its nearer edge (lightness and chroma kept), so it never reads as the now line. The
  owner's #740f06 in dark becomes an orange-brown, not a salmon. A story pins it with #740f06 beside the now line.
- **Study hours (b):** the Progress card draws a session outside study time in ink (a grey dot), one inside in the
  done colour; the legend says «вне учебного времени» in grey.

### 6. Days off at 375

The dialog never scrolls sideways: its form fields wrap to one column under 420 px. The footer holds the primary
action: «Добавить» (or «Сохранить» while editing) filled at the right, «Закрыть» beside it; «Импорт из файла» moves to
the head of the list as a link.

### 7. The tick dialog

- Focus returns to the control that opened it after «Выполнено», or to the day card's next row when that control is
  gone.
- Its time chips are 44 px tall where the pointer is coarse.
- «Как по плану» is chosen when it opens (R4): «Выполнено» at once records the planned length.

### 8. One announcement per tick

The overdue warning's live region is its text alone, not its buttons. A tick says one polite message: the Undo bar's
(«Отмечено: Evaluate… (1/3)»); the close strip and the count of the attention row change silently.

### 9. Help mode

A `Hint` in the existing style beside: the results («Итоги»), «Ждут ответа», the close strip, the finish card, the
change preview's head and «Лучшие часы». Each in ru, en, es.

### 10. Progress and Focus

- Progress groups its cards under three headings: **Сейчас** (done, hours, sessions, ahead of plan, to the deadline),
  **Темп и сроки** (forecast, burn-up, courses, module overruns, bias), **Привычки** (streak, study hours, weekly load,
  week outcomes).
- On a phone the forecast table keeps **По плану** and **Прогноз**: the least needed column folds into the row as a
  second line, so nothing scrolls sideways.
- Focus reads the pace from the one forecast pool (W9 `forecastPools`), the same number Progress shows; if what it
  shows is another measure, it says so in plain words.

### 11. Phone

- Every ✕ and notice link has a 44 px hit area.
- The app bar shows the same four tabs on every page: on a phone Expand and Full screen leave the bar on every page
  alike (they are in the ⚙ panel there), so План · Шкала курсов · Фокус · Прогресс fit at 375 px; narrower, the tabs
  scroll.

### 12. Goals and the finish card

- A done week goal fades as a done session does (grey text, ✓), without a strikethrough (D6).
- The finish card names the relation of the finish to the deadline: «в день дедлайна», «за день до дедлайна»,
  «за N дн. до дедлайна», «через N дн. после дедлайна».

## Rules

- The look spec (`docs/specs/look.md`): the outcome rule changes for R3 with a new rule for the neutral waiting
  outcome, the missed-word rule keeps «не отмечено», a new rule names the words of R1, and a new rule keeps course
  colours out of the now line's hue (5a). The re-balance spec for R2's word. The session loop spec for the attention
  row, the tick dialog (R4, 7) and the one announcement (8).

## Calls made in this design, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Of the four named, this list holds red at midnight: «ждёт отметки» lasts until its study day ends, so a session ended
at 23:50 turns red at 00:00 unless a study window crosses midnight (LOOK-outcome).

| Call | Cost if wrong |
|---|---|
| The attention row folds from a single notice on, so one ask costs one more press. | One condition in the fold; the owner says "show one alone". |
| Errors and the rule warnings of the change just made stay outside the fold. | They take a line when present; fold them too if they crowd. |
| The toolbar is two lines at every desktop width: the filters share the actions' line. | At 1440 a single line would win 40 px; the 8-hour goal holds without it. |
| The Reschedule dialog's mode reads «Сдвинуть \| Перепланировать», the dialog's own name. | One string if it reads as a loop. |
| The hue band is ±25° around the now line's hue, in dark only (light is apart by lightness). | A course near the band in light could still read as red; widen to light. |
| «ждёт отметки» counts for nothing until its study day ends; a session ended at 23:50 is missed at midnight unless a window crosses it. | A night owl sees red at 00:00; a window past midnight fixes it. |
| Expand and Full screen leave the bar on a phone on every page; the ⚙ panel keeps them. | A phone user who used Expand reaches it in ⚙. |

## Left to the builder

- The exact colour the hue band lands on, checked against LOOK-mark-contrast and LOOK-red-apart.
- Which forecast column folds on a phone.
