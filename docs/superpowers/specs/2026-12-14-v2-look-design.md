# v2 look: course colours per theme, a quiet past with one loud state, and letter keys that can be turned off

Status: directed by the owner 2026-12-14 through the v2 index (`2026-12-14-v2-design.md`, rulings D5, D6 and D9, "as
recommended"). Workstream W5, branch `feat/v2-look`. Size: S each, three together; Stage 1 items 1–3 of
`docs/competitive-direction.md` §5.

## Intent

The rulings this workstream builds, each the "Recommended" column of `docs/competitive-direction.md` §6, made the
owner's on 2026-12-14 ("I would like to have a separate branch v2 with all mentioned features as recommended"):

| | Question (§6) | Ruling |
|---|---|---|
| D5 | In dark mode, mirror dark course colours (Gemini turns light salmon) or floor them (Gemini nears **Личное**)? | Mirror |
| D6 | Done sessions fade instead of the strikethrough? Missed in red or amber, and its own Russian word instead of «пропущено»? | Fade; red; a word of its own |
| D9 | The switch for letter keys: per device or in the plan? | Per device |

Why each matters, from the notes:

- **D5.** Gemini's stored `#740f06` is 1.39:1 on the dark surface, and HF LLM's `#C98A0B` is 2.95:1 on white: both
  fail WCAG 1.4.11's 3:1 for a mark that says which course it is (vis §3.4). The before screenshot of the owner's
  week in dark shows it: the Gemini edge and dots are close to invisible.
- **D6.** "The past is louder than the present" (experience review X3): on 4 Dec four done blocks, green and struck
  through, drew the eye before the one running. A past session left unticked looks exactly like a future one, and in
  Russian it shares «пропущено» with a session skipped on purpose, so the one state that asks for an answer reads like
  the one that was a choice (vis §2.3).
- **D9.** WCAG 2.1.4 (Level A): a shortcut of one character must be possible to turn off, remap, or be active only on
  focus. Today D, W, M, T, N and the rest cannot be turned off (rb K1).

## Goals

1. **Every course colour keeps 3:1 against the surface it is drawn on, in both themes, for any colour a person
   picks.** The stored colour stays as picked; the colour drawn is derived from it per theme with CSS relative colour
   syntax: a lightness ceiling in light, a mirror in dark. «Личное» stays distinct from every course, and two courses
   stay as far apart as they were.
2. **Kept, skipped and missed are told apart everywhere a session is drawn**: the week and day grid, the month, the
   list, **Сегодня**, the event card's title, the command search, the plan file reader and the timeline lanes.
   - A done session fades: the course mark stays at full strength, the fill and the title go quiet, a ✓ says done.
     No strikethrough anywhere a session is drawn.
   - A skipped session is quiet too and says «пропущено» in grey, never in red.
   - A missed session (a session not ticked done or skipped whose end has passed) is the one loud past state: a red
     hollow ring and the word **не отмечено**.
3. **Red means now, late and missed, and nothing else.** Today's date is marked in ink. A skipped session is not red.
   An all-day event takes its calendar's colour, not red.
4. **One switch turns every single-character shortcut off,** kept in this browser (per device), on by default, in the
   app bar's settings and in **Горячие клавиши**. Every single-character shortcut of the planner, Focus, the Timeline
   and Progress obeys it.
5. **Keys work in any keyboard layout.** A shortcut fires by the character typed; where that character is not a
   Latin letter or a digit and no shortcut has it, the physical key's Latin letter or digit is used.

## Non-goals

- V2 (now on top: a ring and a word on the running block), V3 (Day view as agenda), V5 (reserved hues, a warning near
  a role or another course, a new default palette), V7–V11 (motion). Each stays in `visual-system-research.md`'s
  ranked table.
- `--c-text`, a text colour derived from the course colour: no text is drawn in a course colour today (the two
  `text-cal` probes paint the hourglass sand, a graphic).
- K2–K4 (keys on a focused session, a palette on every page, G-chords, swipes).
- The study streak's flame (Progress), which W10 redesigns with the rewards.

## Anti-goals

- Fading by opacity. It lowers the title's contrast with the fill, and a past session is not an inactive control
  (WCAG 1.4.3 and 1.4.11 have no exception for it). The `opacity-60` on a skipped block goes too.
- Changing the stored colour in the plan, the files, the feed or a synced calendar. Only what this app draws changes.
- A missed state on something that cannot be ticked: a personal event, a repeat, an all-day event or a free block
  just passes.
- A letter key that fires while the switch is off, and a ⌘/Ctrl shortcut, an arrow or Esc that stops when it is off.

## Constraints

- Relative colour syntax: Chrome 122, Safari 18, Firefox 128 (vis §3.3). Where it is missing, the stored colour is
  drawn as before (an `@supports` guard tested with a literal, since a custom property in `@supports` always passes).
- The desktop window is WebKit; the stories run in Chromium. The derived colours are checked in both engines.
- A rule that a later reader could undo goes into a rule spec with a pin: `docs/specs/look.md` (LOOK) and
  `docs/specs/keys.md` (KEY), both new.

## Approaches

### Where the derivation lives

| | Approach | For | Against |
|---|---|---|---|
| A | **CSS: `calendarColor()` sets `--c-pick`; `theme.css` derives `--c` on `[style*='--c-pick']`** (vis §3.7) | One formula in the stylesheet; every consumer of `--c` (`bg-cal`, `border-cal`, `ring-(--c)`, the `color-mix` tints, the probes) changes without an edit; `@supports` gives a clean fallback | An attribute selector on the inline style is unusual |
| B | JS: `calendarColor()` writes the whole `light-dark(oklch(from …))` string into `--c` | No selector | The formula lives in TypeScript; no fallback where relative colour is missing (the property becomes transparent) |
| C | Precompute both colours in TypeScript with OKLCH maths | Works everywhere | Duplicates gamut mapping the browser already does; a second source of truth |

**Pick: A.** `packages/ui/src/contrast.ts` repeats the formula only for checks (the contrast table, the story's
expectation). Consumers that set a raw colour in a style today (`Runway`, `PlanMap`, the dashboard's legend keys,
chart tips, `RatioStrip`, `WeeklyLoad`, the labels' dots) move to `calendarColor()` and `bg-cal`/`fill-cal`, or they
would keep drawing the stored colour.

### The light ceiling: 0.62 or 0.60

The note proposed a ceiling at OKLCH lightness 0.62. Swept over the whole sRGB cube and painted both ways a browser may
bring a colour into the gamut (the CSS Color 4 mapping and a plain clip), 0.62 leaves a worst case of 3.06:1 on white
and lets the owner's Testable Quizzy (`#66b8db`) fall to 2.98:1 against its own block tint. **0.60** gives 3.30:1 on
white for any colour and keeps every palette and owner colour at 3:1 or more on the surface, on the page background
and against its own tint, in both themes. It moves only colours lighter than 0.60 in light: HF LLM, AI Journey (0.62 to
0.60, barely), Testable Quizzy and the default palette's sky blue. The dark mirror keeps the note's formula,
`max(l, 1.085 − 0.75 l)`, whose fixed point is 0.62.

### States: one rule or one per view

Today each view decides by itself: `NowNext` knows five states, the List filters "overdue" with `o.e < now`, the
timeline lanes call a skipped session "missed", and the week and month know only done. **Pick: one function in
`@lc/plan-domain`,** `outcomeOf(event, now)`, answering `done | skipped | missed | now | ahead`; missed only for a
session (`isSession`) whose end is at or before now. The lanes' `LaneSessionState` gains `skipped`.

### The keys switch: where it is kept

D9 says per device. **Pick: `localStorage` in `@lc/ui`, beside `useIconsOnly`,** with the same store pattern (other tabs
follow through the `storage` event, a blocked storage keeps it for the page's life). `useShortcuts` reads it at the
moment of the key press, so every page that registers shortcuts obeys without a prop.

## The design

### 1. Course colours

```css
/* packages/ui/src/theme.css */
[style*='--c-pick'] { --c: var(--c-pick); }
@supports (color: oklab(from red l a b)) {
  [style*='--c-pick'] {
    --c: light-dark(
      oklab(from var(--c-pick) min(l, 0.6) a b),
      oklab(from var(--c-pick) max(l, 1.085 - 0.75 * l) a b)
    );
  }
}
```

`calendarColor(color)` returns `{ '--c-pick': color }`. The colour inputs in Calendars and New course show the stored
colour, as picked.

**Contrast, before and after** (WCAG 2; light surface `#ffffff`, dark surface `#1a2130`; "tint" is the block's own 16 %
fill, which the mark borders; "after" is the lower of the two ways the colour may be painted, and the lower of the
surface and the page background `#edf1f6` / `#121722`). Bold is below 3:1.

| Calendar | Stored | Light before | vs tint | Light mark | Light after | vs tint | Dark before | vs tint | Dark mark | Dark after | vs tint |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Gemini | `#740f06` | 11.58 | 8.45 | `#740f06` | 10.21 | 8.45 | **1.39** | **1.38** | `#ffa290` | 8.15 | 5.93 |
| HF LLM | `#C98A0B` | **2.95** | **2.52** | `#af7200` | 3.55 | 3.32 | 5.46 | 4.34 | `#c98a0b` | 5.46 | 4.34 |
| HF Agents | `#14897A` | 4.30 | 3.51 | `#14897a` | 3.79 | 3.51 | 3.75 | 3.14 | `#3ea696` | 5.42 | 4.24 |
| Practical Python | `#7A5AC8` | 5.09 | 4.12 | `#7a5ac8` | 4.49 | 4.12 | 3.16 | **2.71** | `#9c7def` | 5.06 | 4.00 |
| AI Journey | `#7D8796` | 3.63 | 3.07 | `#778190` | 3.48 | 3.30 | 4.43 | 3.57 | `#7d8796` | 4.43 | 3.57 |
| Личное | `#C2456E` | 4.81 | 3.86 | `#c2456e` | 4.24 | 3.86 | 3.35 | **2.92** | `#de5f86` | 4.67 | 3.83 |
| Testable Quizzy | `#66b8db` | **2.22** | **1.97** | `#368bac` | 3.40 | 3.20 | 7.24 | 5.32 | `#66b8db` | 7.24 | 5.32 |
| Palette 1 | `#0f8fc4` | 3.65 | 3.03 | `#018bc0` | 3.40 | 3.17 | 4.41 | 3.59 | `#1893c8` | 4.62 | 3.73 |
| Palette 2 | `#5b8c2a` | 4.02 | 3.33 | `#5b8c2a` | 3.54 | 3.33 | 4.01 | 3.32 | `#6d9f3f` | 5.13 | 4.07 |
| Palette 3 | `#d8473b` | 4.30 | 3.46 | `#d8473b` | 3.80 | 3.47 | 3.75 | 3.24 | `#e45245` | 4.30 | 3.63 |
| Palette 4 | `#b0562b` | 4.99 | 4.02 | `#b0562b` | 4.40 | 4.02 | 3.23 | **2.81** | `#d6784e` | 5.09 | 4.08 |
| Palette 5 | `#3f51b5` | 6.87 | 5.39 | `#3f51b5` | 6.06 | 5.39 | **2.34** | **2.09** | `#839eff` | 6.37 | 4.80 |
| Palette 6 | `#00897b` | 4.32 | 3.51 | `#00897b` | 3.81 | 3.51 | 3.73 | 3.14 | `#38a698` | 5.45 | 4.26 |
| Palette 7 | `#9c27b0` | 6.30 | 4.88 | `#9c27b0` | 5.56 | 4.88 | **2.55** | **2.32** | `#d866ec` | 5.39 | 4.28 |
| Palette 8 | `#6b7280` | 4.83 | 3.96 | `#6b7280` | 4.26 | 3.96 | 3.33 | **2.81** | `#8f96a5` | 5.41 | 4.21 |

- Before: 3 colours fail on the surface and 9 against their own tint, over the two themes. After: none.
- Any colour (the sRGB cube in 25 steps per channel): at least 3.30:1 on white and 3.77:1 on the dark surface.
- **Told apart** (ΔEOK × 100 between derived marks, six live calendars and Testable Quizzy): the closest pair is
  HF Agents–AI Journey at 10.3 in dark (10.9 stored); in light, AI Journey and Testable Quizzy at 7.4 (grey and blue).
  **Личное** stays 17.3 or more from every course in both themes. The floor the ruling turned down would have put
  Gemini 7.4 from **Личное** in dark.
- Light Gemini is unchanged; dark Gemini becomes the light salmon `#ffa290` (the ruling).

**Red's own contrast** (added on 14 Dec at the coordinator's request: four `PlannerPage` stories failed axe on v2
once the real date fell in the fixtures' month; revised after the review). Text in `--today-ink` needs 4.5:1 on every
ground it sits on: the page background, the surface, `--surface-2`, the 14 % red tint of a warning, the 16 % focus
tint of a picked row or a draft, and the 16 % fill of every course (a missed block's word sits on it). Text on a
`--today` fill needs 4.5:1; `--today` as a mark needs 3:1. And both reds keep **ΔEOK 0.08** from every course colour
as drawn, the owner's and the palette's, in both themes: four steps of the least difference a person sees side by
side, so a missed ring is not read as a course and the now line not as a lane. Grounds in the order above (the course
fills given as their worst):

| Token | v2 | First fix | After review | Contrast after review |
|---|---|---|---|---|
| light text `--today-ink` | `#b93026` | `#ab261e` | `#ab261e` | 6.12 / 6.94 / 6.46 / 5.64 / 5.51 / 5.06 |
| light fill `--today`, its white text | `#d8473b` (**4.30**) | `#d03e33` | `#d7352a` | 4.74 |
| light mark `--today` | `#d8473b` | `#d03e33` | `#d7352a` | 4.18 / 4.74 / 4.41 |
| dark text `--today-ink` | `#ff6b5e` | `#ff8f80` | `#ff7977` | 7.05 / 6.33 / 5.80 / 5.14 / 4.81 / 4.58 |
| dark fill `--today`, its dark text | `#ff6b5e` | `#ff6b5e` | `#ff7271` | 6.06 |
| dark mark `--today` | `#ff6b5e` | `#ff6b5e` | `#ff7271` | 6.74 / 6.06 / 5.55 |

The nearest course to a red, ΔEOK, after review: light terracotta `#b0562b` 0.085 from `--today`, Личное 0.088; dark
Gemini's mirror `#ffa290` 0.087 from `--today-ink`, Личное 0.088, terracotta 0.089. The first fix had put dark
`--today-ink` at 0.037 from Gemini's mirror (the review's finding), and the palette's third colour was `#d8473b`, red
itself (0.023 from light `--today`): a new calendar is now offered plum `#783b6f` there, the colour farthest from every
other course and from red (0.12). Stored colours are never changed, so a calendar already red stays red.

The two failures axe found were today's white number on the red circle (4.30) and today's red bold number on a busy
year day (4.01 on `#c7d3f9`). Both marks are ink now (LOOK-today-ink), and the tokens pass on their own, so no date
can bring them back. Busier focus tints (the year's busy days) carry no red text since. Stories `UI kit/Red`:
`RedKeepsItsContrast` and `RedKeepsClearOfEveryCourse`, in both themes.

### 2. Kept, skipped, missed

The outcome of a session, by the clock:

| Outcome | When | Loudness |
|---|---|---|
| **done** (выполнено) | ticked done | quiet |
| **skipped** (пропущено) | ticked skipped | quiet |
| **missed** (не отмечено) | a session neither done nor skipped whose end is at or before now | loud, the one loud past |
| **now** | running, neither done nor skipped | as today: the red now line, the progress line |
| **ahead** | everything else | as today |

Late is a course's plan past its deadline, drawn where it is drawn today (the Timeline's band, the runway, Progress),
in red.

Signs, the same in every view: **✓** in the colour of done for done; the word «пропущено» in grey for skipped (a
hollow dot in the course colour where there is no room for the word); a **red hollow ring** and «не отмечено» for
missed (the ring alone, with the word for a screen reader, where there is no room). The course mark (edge, dot) keeps
its full derived colour in every state, so the course is always told by colour.

**Week and day** (a column of Wednesday, light; `▌` a 4 px edge, `▎` a 2 px edge, `┆` a dashed 2 px edge, `░` the
16 % fill, `·` the 6 % fill):

```
 Ср 16                                    state
┌─────────────────────────────────┐
│▎· ✓ ADK: tools        1/3       │      выполнено: thin edge, faint fill, grey title, green ✓
│▎· 10:00–11:00                   │
├─────────────────────────────────┤
│┆  пропущено ADK: tools  2/3      │      пропущено: dashed edge, no fill, grey title and word
│┆  12:00–13:00                    │
├─────────────────────────────────┤
│▌░ ○ ADK: tools        3/3       │      не отмечено: full edge and fill, ink title, red ring,
│▌░ 14:00–15:00 · не отмечено     │      the word in red after the time
├─────────────────────────────────┤
│▌░ HF: tokenizers                │      сейчас: as today; the red line of now crosses the column
│▌░ 16:00–17:00                   │
│▌▀▀▀▀▀▀▀▀▀▀▀▀▀ (time gone)        │
└─────────────────────────────────┘
```

The day's header: `Ср` and a date in a filled ink badge for today (white on ink, `#172033` light / `#e5eaf1` dark), no
red line. An all-day event's chip takes its calendar's colour (16 % fill, ink title, a dot), like the month's.

**Month** (one cell; `●` the course dot, `◌` a hollow dot in the course colour):

```
┌ 16 ─────────────── 3 ч ┐
│ ● ✓ 10:00 ADK: tools 1/3│   выполнено: grey title, ✓
│ ◌ 12:00 ADK: tools   2/3│   пропущено: hollow dot, grey title (the word for a screen reader)
│ ● ○ 14:00 ADK: tools 3/3│   не отмечено: red ring before the time, ink title
└─────────────────────────┘
```

Today's number: a filled ink circle instead of a red one.

**List** (a day heading, then rows):

```
Ср, 16 дек. — сегодня                        3 ч     ← ink, bold; not red
10:00–11:00   ● ADK: tools (1/3)  ✓
12:00–13:00   ● ADK: tools (2/3)  пропущено           ← grey
14:00–15:00   ● ADK: tools (3/3)  ○ не отмечено       ← red ring and word
16:00–17:00   ● HF: tokenizers
```

**Сегодня** (the side card), the right-hand column of each row: `✓` / `пропущено` (grey) / `○ не отмечено` (red) /
`сейчас` / `16:00`. Done and skipped titles are grey, without a strikethrough; the dot keeps full colour.

**Elsewhere:**
- The event card's title: grey for done and skipped, no strikethrough; the card's own status line says which.
- The command search and the plan file reader: grey title and ✓ for done, the word for skipped.
- Timeline lanes: done a filled mark, open a light mark, missed a red ring (as today), **skipped a hollow mark with a
  grey ring** (today it is drawn as missed). The legend gains «пропущено».
- Today's line on the Timeline, the runway and the burn-up chart, today in the mini month, the year and the plan map,
  and the current week's row on Progress: ink instead of red.
- Stays red: the now line and the **Сейчас** dot; over budget and over the day limit; **План позже дедлайна** and the
  late band; a day set off («выходной»); errors and warnings; a missed session.

**Words.** `missed`: ru «не отмечено», en "not marked", es "sin marcar" (the visual note's word; en and es follow its
meaning: the plan does not know whether the hour was used, only that it was not ticked). `skipped_mark` stays
«пропущено» / "skipped" / "omitida". The timeline legend takes the same two words.

### 3. Keys

Every single-character shortcut, found by reading each `useShortcuts` call and `keys:` of the planner's actions:

| Page | Keys |
|---|---|
| План | `N` new event, `H` history, `C` calendars, `T` today, `D` `W` `M` `Y` `L` views, `F` 24 hours, `5` work week, `X` hide done, `K` connect the parts, `+` `=` `-` zoom, `E` expand, `Shift+F` full screen, `?` shortcuts, `/` search |
| Фокус, Шкала курсов, Прогресс | `E` expand, `Shift+F` full screen |

Not character keys, so they stay with the switch off: `⌘K`/`Ctrl+K`, `⌘Z`, `⌘⇧Z`, `←` `→` (the period), and on a
focused event `Alt`+arrows, `Alt Shift ↑ ↓`, `Delete`, `Shift Enter`, `Esc`.

**The switch** in the app bar's settings, a row among the browser's own switches:

```
⚙
  Язык      [Русский ▾]
  Тема      [Система · Светлая · Тёмная]
  ─────────────────────────────
  Aa  Только значки
  ⌨  Клавиши-буквы                ✓
  ?   Справка
```

Its tooltip: «Одиночные клавиши без ⌘ и Ctrl: D, W, M, T, N, ? и другие. Выключите, если они мешают программе чтения
с экрана или голосовому вводу. Хранится в этом браузере.»

**Горячие клавиши** opens with the same switch at the top, and while it is off every single-character row is grey
and says «выкл.»:

```
Горячие клавиши
  [✓] Клавиши-буквы — одиночные клавиши без ⌘ и Ctrl. Хранится в этом браузере.
  ───────────────────────────────────
  Поиск                         ⌘ K
  Новое событие                   N        (with the switch off: grey, «выкл.»)
```

With the switch off, the menus and the command search show no single-character key beside an action.

**Any layout.** In ЙЦУКЕН the D key types «в»; it is `D`. On AZERTY the `5` key types «(» without Shift; it is `5`.
A typed `?`, `+`, `-`, `=` or `/` is itself, wherever the layout puts it.

## Rules

New specs, written before the code, status `planned`:

- `docs/specs/look.md` (LOOK): the derived mark and its contrast; the stored colour unchanged; the outcome of a
  session; done, skipped and missed as drawn; the words; red's roles; today in ink.
- `docs/specs/keys.md` (KEY): the switch and what it turns off; per device; any layout; the hints follow the switch.

## Left to the builder

- Exact classes, and whether the 2 px done edge needs a padding change to keep the title where it was.
- Story names, and which existing stories change their assertions.
- Where `outcomeOf` sits inside `@lc/plan-domain` core.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| Call | Why | If it is wrong |
|---|---|---|
| Light ceiling 0.60, not the note's 0.62 | 0.62 left any-colour worst case at 3.06:1 and Testable Quizzy at 2.98:1 on its tint | HF LLM and two light blues are a little darker in light than at 0.62; one constant in `theme.css` and `contrast.ts` |
| en "not marked", es "sin marcar" for missed | They say what the Russian says; "missed" judges an hour the plan cannot see | Three strings |
| All-day chips in the week take their calendar's colour instead of red; the year's all-day dot is ink | Red is for now, late and missed (D6); the month already draws them in their colour | A deadline no longer shouts in the week; Timeline and the runway still show it |
| Today's markers on Timeline, runway, burn-up, mini month, year, plan map and Progress move to ink with the week and month | One meaning for red across pages | Today is a little harder to find on the Timeline; the date label stays |
| The streak flame stays red | W10 redesigns rewards | Red keeps one meaning more on Progress until W10 |
| A past buffer block is never missed (corrected after review: the first draft said it was) | A buffer is free time, not a session: `isSession` leaves out every event marked free, so a buffer has no outcome but ahead | None: the outcome follows `isSession`, which the plan's counts already use |
| The key switch lives in the app bar's settings and in **Горячие клавиши**, not in the plan's Settings | D9 says per device; the app bar holds this browser's switches | One more row in a short popover |
| Key hints vanish from menus and search while the switch is off | A hint for a key that does nothing misleads | The person has to open **Горячие клавиши** to see what the keys would be |
| Red tokens: light `--today` `#d7352a`, `--today-ink` `#ab261e`; dark `--today` `#ff7271`, `--today-ink` `#ff7977` | White on red was 4.30:1, and red must keep 4.5:1 on a course's fill and ΔEOK 0.08 from every course | Red reads a shade deeper in light and a little pinker in dark; four values in `theme.css` |
| The palette's red `#d8473b` becomes plum `#783b6f` | A course in red is read as now, late or missed | A new calendar is offered plum where it was offered red; one value in `CALENDAR_PALETTE` |
| ΔEOK 0.08 as "clear of red" | Four steps of the least visible difference; 0.10 cannot be met in dark with Gemini's mirror and Личное both near red | Raise it in `red.stories.tsx` and move the reds again |
| Missed is a red ring with «!» (Lucide `CircleAlert`), not a hollow ring; in the week its mark and word lead the title and the block has a red inset outline | A hollow ring matched a skipped chip's hollow dot when a course sat near red; the word after the time was cut in an hour's block | One component, `MissedMark`, and one class in `WeekGrid` |
| No `--c-text` | No text is drawn in a course colour | Added when the first such text appears (V5's chips) |
