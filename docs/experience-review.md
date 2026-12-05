# Experience review: feedback, motion, colour and what to grow into

Reviewed 2026-12-04 at `330f3f1`, on the live app (read-only).

This follows `docs/usability-review.md` (the same morning), which covered growth to 12 courses, and
`docs/growing-plan-research.md`, which answered it with concepts C1–C13. This review does not repeat them. It looks at
what they left out: how the app feels, how it rewards, how it moves and looks, and which features would grow it.

The major points are marked **X1** to **X12**. Each one is a question for its own research, with what was seen and a
first guess that the research should confirm or overturn. Small fixes that need no research are listed apart as **F1**
to **F7** (§5).

## 1. Short answer

1. **The app plans and measures well, but it hardly ever rewards.** Ticking a session is the one moment that
   celebrates: the check springs in and the block glows once. A module done, a course done, a week on budget and a
   7-day streak all pass silently. Progress opens on a 10 % ring and seven charts drawn for two weeks of data.
   (X1, X2)
2. **The past is louder than the present.** In the week grid a done session is green, struck through and checked,
   while the session that is running is plain text. Red means five things on one screen: today, the now line,
   lateness, the deadline course's own colour, and the week budget bar. (X3, X4)
3. **Motion is tasteful but stops at the calendar's edge.** Week and month slides, dialog fades, the done pop and the
   now pulse exist, and all respect reduced motion. Nothing ties one page to the next, a block to its card, or an undo
   to what it undid. Re-balance, "the heart of the application", shows its moves as a text list. (X5, X6)
4. **Dark mode loses a course.** Course colours are used as stored in both themes. The Gemini course (`#740f06`) has
   1.39:1 contrast on the dark surface, so its dots, bars and borders nearly vanish. (X4)
5. **The richest new features are about the session itself:** what it is for (its goal and module link), what came of
   it (a note), and when you study best (rhythm). The data for the first and the last is already stored. (X7, X8, X9)

## 2. Method

- **Driven like a user.** Playwright drove the Vite dev server on :3000 at 1440×900 in light and dark, and at 390×844
  as a phone. It visited the five planner views, Шкала курсов, Фокус, Прогресс, the event card, the palette, the ⋮
  menu and the shortcut sheet. Every non-GET request was set to abort; none was sent. The browser console had no
  errors. A Focus stopwatch was running on the live plan; nothing was pressed.
- **Code read for each claim:** `packages/ui/src/theme.css` (motion and colour tokens), `packages/ui/src/calendar-color.ts`,
  the week and month grids, Now/Next, Focus, the Reschedule dialog and `features/reminders`.
- **Contrast** is WCAG relative luminance of the stored calendar colours against `--surface` in each theme.

## 3. What the morning review left open

Done since: the Map (#1), Progress overflowing on a phone (half of #2), Today's `(1/2)` tail (#13) and the lateness
vocabulary (C4). Still open, and not repeated here: the phone tabs (#2), the course lifecycle (#3), short names (#4),
the course picker (#5), the flow hero (#7), the timeline window (#8), the chrome above the grid (#9), the intake queue
(#10), parallel courses (#11), the event card's icon row (#12), search by course (#14), the year view's first screen
(#15) and the history size (#16).

## 4. Major points

### X1. Moments that reward

**Seen.**

- `DoneMark` (`lc-done-pop`, `lc-done-glow`) is the only celebration in the code. Nothing reacts to a module's last
  part, a course's last session, a week that met its budget, or a streak milestone.
- The streak counts days. On 4 Dec the owner chose weeks that met a minimum (`growing-plan-research.md` §6, answer 5).
  That is not built.
- The week review (**Итоги недели**) opens as a duty in **Ждут ответа**, not as a reward.

**Question.** Which moments deserve a response, and how loud? How does a reward stay meaningful at 12 courses instead
of turning into noise? What do goal-gradient, post-reward reset and streak-loss research (and Duolingo's streak freeze)
say about a single adult learner?

**First guess.** A ladder of four moments, each louder than the one before:

1. A session: today's pop.
2. A module: its parts merge into one check.
3. A course: a finish card in the course colour (C5), with one short burst.
4. A streak milestone, counted in weeks.

One setting, **Отклик: тихий / обычный**. Every moment has a reduced-motion form.

**Size.** M. The course moment comes after C1.

### X2. Progress with little data

**Seen.** Ten days into the plan, Progress shows:

- a near-empty 10 % ring;
- a week chart with two clusters spread over 1100 px;
- the burn-up and the forecast table;
- a log-scale chart of each session against the plan;
- a 95 % band of the typical session over n = 6 to 10.

These are analyst views. A learner sees canvases that are mostly empty or statistical.

**Question.** How do Strava, Apple Fitness, Duolingo and Anki stage their statistics as the data grows? When should a
chart appear, and what stands in its place until then?

**First guess.** Progressive disclosure:

- A chart appears once it has enough data. Until then it says what will unlock it: «появится после 4 недель с
  записями».
- The analyst charts move under **Подробно**.
- The top of the page is the C3 flow hero.

**Size.** S for the gating; M together with C3.

### X3. Past, now and next

**Seen.**

- In Week, a done session is green text with a strikethrough and a ✓ on the course tint, and a skipped one is struck
  through in red. The running session is plain ink. On 4 Dec the four done blocks drew the eye before the one that
  was running.
- The side panel's **Сегодня** list is cut mid-row at 900 px, with no fade and no "ещё N".
- Day view draws a one-hour session as a bar 850 px wide, and the space says nothing about the session.

**Question.** How do Google Calendar, Fantastical, Amie and Notion Calendar mark the past, now and next? Google fades
past events. What should a done session look like, so its history is kept but does not compete with what is next?

**First guess.**

- The past fades: lower opacity, no strikethrough, a small ✓.
- Now is the strongest element on the page.
- Next looks as it does today.
- Day view becomes the day's agenda, with the session brief (X7) beside the grid.

**Size.** S for the fade; M for the Day view.

### X4. Colour roles and course colours that hold up in both themes

**Seen.** Course colours reach `--c` as stored (`calendar-color.ts`), in both themes. Their contrast against
`--surface`:

| Course | Colour | Light | Dark |
|---|---|---|---|
| Certified Partner Specialist: Gemini | `#740f06` | 11.6:1 | **1.39:1** |
| Hugging Face: LLM Course | `#C98A0B` | **2.95:1** | 5.5:1 |
| Practical Python | `#7A5AC8` | 5.1:1 | 3.2:1 |
| Личное | `#C2456E` | 4.8:1 | 3.4:1 |

WCAG 1.4.11 asks for 3:1 on marks that carry meaning.

Red has five meanings on the Plan page:

- today (`--today`);
- the now line;
- lateness (**План позже дедлайна**);
- the deadline course's own colour;
- the week budget bar. At **12 ч из 12 ч** it is drawn in the course colour, so a week exactly on budget reads as an
  alarm.

**Question.** How should a colour the person picked be adapted to each theme? The options are a lightness floor in
OKLCH through relative colour syntax (`oklch(from var(--c) …)`), or generated scales in the style of Radix. Which
roles need hues that no course may take?

**First guess.**

- Derive a mark colour and a tint for each theme from `--c`, with a lightness floor in dark and a ceiling in light.
- Keep red for late and for today.
- Draw the budget bar in a neutral colour until the week goes over.
- The Calendars dialog warns about a colour too close to another course or to a reserved hue (ties to C8).

**Size.** S–M.

### X5. Motion that explains

**Seen.** `theme.css` has a deliberate base, and every part of it is off under `prefers-reduced-motion`:

- blocks rise in (`lc-rise`, 180 ms);
- dialogs fade and grow from 0.97 with `@starting-style`;
- the calendar slides by view transition when the week or month turns;
- a done session pops;
- the now dot pulses;
- the course ring fills over 500 ms.

What is missing:

- **Page to page.** Nothing moves between План, Шкала курсов, Фокус and Прогресс. `viewTransition` is used only for the
  live calendar step (`apps/web/src/routes/index.tsx`).
- **Object to detail.** A block opening its card, a lane opening the course panel and **Начать в фокусе** opening Focus
  all cut.
- **Change made visible.** Undo, a drop, a move to the next free slot and a re-balance all redraw at once, so the eye
  cannot see what moved.
- **Numbers.** Hours, percentages and days jump.

**Question.** Which transitions carry meaning (where did this come from, what changed) rather than decoration? What do
Material 3 motion, the Apple HIG and the View Transitions API recommend for shared-element morphs in a single-page app
with a fixed app bar? The relevant API parts are same-document transitions, `view-transition-class` and nested groups.
How much motion can a 12-course plan afford and stay fast?

**First guess.**

- Motion tokens (durations and easings) in `theme.css`.
- Page transitions that keep the app bar named and still (the one-app-bar rule).
- Morphs from a block to its card and from a lane to its panel.
- FLIP for undo and for moves.
- Numbers that count.

Each gets a reduced-motion form that cross-fades or does nothing.

**Size.** M.

### X6. Re-balance you can see on the calendar

**Seen.** The Reschedule dialog shows the priced outcome first, then lists the moves as text (`PlanDiffList`). The
Timeline draws a ghost of the course as it was while it is dragged (`LaneRow`). The week and month grids never show
where sessions will land before **Применить**.

**Question.** `docs/timeline-preview-research.md` ranks "keep now on screen while showing after" first, for the
timeline. How does that carry to a week grid: ghosts at the old slot with a path to the new one, a before/after
toggle, or a split view? How does it scale to 27 moved sessions?

**First guess.** While the dialog is open, the grid behind it shows each moving session twice: dimmed in its old slot
and outlined in its new one, for the visible week, with a week stepper. **Применить** animates the sessions into place.

**Size.** M. It goes with re-balance Open item 5, show the room.

### X7. The session brief

**Seen.** Descriptions follow a rule: course URL, module URL, a goal of one to three lines. The app shows them as raw
text, so the card prints `Course: https://…` and then `Craft ADK … (7 ч 15 мин), часть 2 из 8`. Focus finds only the
first URL, for **Открыть курс**.

**Question.** Should the description become structured in the plan (goal, module link, resources), or stay text that
the UI parses? At the moment of starting, what does a learner want to see: the goal, the last note (X8), the module
link, the previous part?

**First guess.** A **Бриф** block in the card, in the Day view and in Focus. It holds the goal, **Открыть модуль**
before **Открыть курс**, and «часть 2 из 8 · 7 ч 15 мин». Parse first. Change the model only if parsing fails on real
descriptions; that is a protocol change (schema, guide and `parseChange` together).

**Size.** S to parse; M as a model change.

### X8. A note after each session

**Seen.** Finish asks how long the session took, but nothing asks what came of it. The week review, the planned C5
finish card and the C6 spaced reviews have nothing to draw on.

**Question.** What do learning journals, Readwise and retrieval-practice research say about one-line reflections?
Should the note be offered or asked for? How does it feed the next session's brief, the week review and a C6 review
session?

**First guess.** An optional one-line note in Finish and in the card: **Что запомнилось?** It shows at the top of the
next part's brief and is gathered per course in the logbook. It is a new `PlanChange` kind.

**Size.** M.

### X9. Personal rhythm: when you study best

**Seen.** Every logged session keeps its start time and its real length. Focus already says **Такие занятия курса шли
×1,35**. Nothing breaks that down by hour or weekday.

**Question.** Is there enough signal per hour and weekday at 10 to 30 sessions? Which method avoids false patterns: a
median ratio per window, or shrinking each window toward the course's pace? Should the placers use the result, or only
show it?

**First guess.** A **Ритм** card on Progress, shown after 20 logged sessions. For each study window and weekday it
gives the ratio, the share done and n. A hint about it appears by the study windows in Settings. The placers do not
change until the owner rules. It ties to "Lengths from reality" (`trajectory.md`, Later).

**Size.** M.

### X10. Start and close the day

**Seen.** **Ждут ответа** gathers what needs an answer, and the week has its review, but the day has nothing of its
own. A session left unticked at night waits in the bar. The next morning's first session shows only in Now or after a
scroll.

**Question.** Do morning and shutdown rituals (Sunsama, Routine, Cal Newport's shutdown) help a single learner, or do
they add review fatigue? What is the shortest form that helps?

**First guess.** One card that changes with the hour:

- In the morning: **Сегодня: 3 занятия, 2 ч**, with yesterday's leftovers to accept or move.
- After the last session: **Закрыть день**, to tick or skip what is left and write one note (X8).

It is never a dialog, and skipping it takes one click.

**Size.** S–M.

### X11. The phone, and reach outside the tab

**Seen.**

- On a 390 px phone, **Сейчас** starts at y≈550 of 844. Above it are the title, a 320 px countdown card (the **17**
  alone on a line, then three columns of red text), the awaiting bar, the filters, the views and the date row.
- The app bar shows `План · Шкала курсов · Фок…` beside Expand, Full screen (hidden on a real iPhone, which cannot do
  it) and Settings.
- There is no web manifest and no service worker, so the app cannot be installed or opened offline.
- Reminders call `new Notification` from an open tab (`features/reminders`), so they never fire when the tab is closed.
  The Mac menu-bar app covers only the desktop.

**Question.** Is the phone a real surface for the owner, for the agenda on the go or a tick from the gym? Or is that
the job of a later iOS app? If it is the phone: a PWA with a Today start page, today readable offline, and Web Push
(iOS 16.4 and later, for installed PWAs)? Or a native iOS target in `apps/apple` that shares FocusKit?

**First guess.** First a phone home that opens on Now and Today, with the countdown on one line and the calendar one
tap away. Then install and push. Ask before building a native app.

**Size.** S for the layout; M for the PWA; L for iOS.

### X12. Keys and touch for the current session

**Seen.** The shortcut sheet is broad: views, steps, zoom, moving, resizing and deleting the selected event, history.
No key acts on the running or selected session (done, skip, start in Focus, open the course), and no key opens another
page. On touch there is no swipe on a block.

**Question.** Which actions are daily? What do Linear, Superhuman and Things bind them to? Is a G-then-letter jump
worth it with four pages?

**First guess.** `Space` done, `S` skip, `Enter` open, `P` start in Focus, and `G` then `P`, `T`, `F` or `R` for the
pages. On a phone, swipe right for done and left for skip, both with undo.

**Size.** S.

## 5. Small fixes that need no research

All seven were fixed on 5 Dec, with an eighth found by the research (F8, letter keys in a Cyrillic layout); the
commits are listed in `docs/competitive-direction.md` §5, Stage 0.

| # | What | Where | Size |
|---|---|---|---|
| F1 | The Week toolbar wraps to a second row at 1440 px, because it has four more buttons. The grid starts at y≈367 in Week and y≈319 in Day, Month, Year and List, so it jumps on every switch. | `PlannerToolbar` | S |
| F2 | The event card's colour dot sits alone on a line under the title. | `EventDialog` | S |
| F3 | **Сегодня** in the side panel is cut mid-row. Fade the edge or say "ещё N". | `NowNext` | S |
| F4 | The week budget bar takes the course colour, so a week exactly on budget reads as an alarm. Keep it neutral until the week goes over. | `BudgetPanel` | S |
| F5 | Year opens on January 2026: nine empty months, then the plan below the fold. Open on the plan's span (morning review #15). | `YearGrid` | S |
| F6 | On a phone the countdown card spends 320 px on one number and three lines. Use one line. | `Runway` | S |
| F7 | Progress's heading sits 4 px lower than on the other pages, because of its segmented control. | dashboard page | S |

## 6. Plan

Superseded on 5 Dec by `docs/competitive-direction.md` §5, which orders these points with the growing plan's after
the research. This table is kept for the record.

The rank follows `.claude/skills/planner-scheduling/trajectory.md`: the owner's asks first, then data safety, then the
stated goals, then polish. The scheduling items in Next (Sync D5, ask on save, one room for every placer, the time
field) stay ahead. This plan fills the goal and polish tiers.

| Stage | Contents | Research first | Depends on | Size |
|---|---|---|---|---|
| 0 | F1–F7, the past fade (part of X3), colour floors (part of X4) | none | — | S |
| 1 | Motion: tokens, page transitions, block to card, counting numbers, FLIP on undo (X5) | X5 | — | M |
| 2 | The session: its brief (X7), its note (X8), keys and swipes (X12) | X7, X8, X12 | — | M |
| 3 | Moments: the reward ladder, the week streak, the finish card (X1 with C1, C5) | X1 | C1 | M |
| 4 | Re-balance shown on the calendar (X6), and the room per week | X6 | — | M |
| 5 | Progress that grows with its data (X2 with C3), and rhythm (X9) | X2, X9 | C3; enough logs | M |
| 6 | Day rituals (X10); the phone and reach (X11) | X10, X11 | X8 for the note | M–L |

Each stage gets a design spec in `docs/superpowers/specs` before code. Where it changes a rule, it also gets a rule
spec in `docs/specs`.

## 7. Questions for the owner

1. How loud should a finish be: a quiet check, or a moment in the course colour? (X1)
2. Should done sessions fade like past events in Google Calendar, instead of the green strikethrough? (X3)
3. Do you use the phone for the plan? Install it as an app now, or leave the phone to a later iOS app? (X11)
4. A one-line note after a session: asked every time, or only offered? (X8)
5. Once the app knows your best hours, may re-balance prefer them, or should it only show them? (X9)

## 8. Reproducing the evidence

- **The tour.** Playwright from `apps/stand` (where `playwright` resolves), `ru-RU`, `Europe/Minsk`, with
  `context.route('**/*')` aborting every non-GET request. Wait for `load` plus 2.5 s, not `networkidle`: the focus
  event stream keeps a request open.
- **Positions.** The grid's top was read from screenshots at 1440×900; the phone's from a 390×844 screenshot at scale 2.
- **Contrast.** WCAG 2 relative luminance of each `calendars[].color` from `GET /api/plan` against `#ffffff` (light
  `--surface`) and `#1a2130` (dark `--surface`).
