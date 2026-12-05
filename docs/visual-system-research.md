# Visual system research: past, now and next; course colours in both themes; motion that explains

Fetched 2026-12-05, 06:05–06:50 UTC (09:05–09:50 Europe/Minsk). Code read at `e0ac9ba`, plus the uncommitted work in
the tree on that morning: a neutral week budget bar (F4) and a scroll fade for **Сегодня** (F3) were being built while
this was written. This answers X3, X4 and X5 of `docs/experience-review.md`. It does not repeat
`docs/calendar-timeline-research.md` (lanes, WCAG 2.5.7, the drag basics), `docs/timeline-preview-research.md` (ghosts,
the 700 ms flash, staged re-balance) or C8 of `docs/growing-plan-research.md` (the course tag, Ware's ten codes). It
cites them where they apply.

Legend: **(d)** = read on the linked page, spec or source file; **(s)** = only a search engine's excerpt or a
secondary page was read; **(k)** = my general knowledge, not re-verified. Treat (s) and (k) as leads, not facts.
Numbers marked **(c)** were computed here (see **Computation** under Method and limits). Paths are relative to the
repository root.

## 1. Short answer

1. **Calendars mark the past by the clock; this app can mark it by the outcome.** Google dims past events "so you can
   focus on today" (s). Fantastical dims "items on previous days" only, so this morning stays bright (d). Outlook's My
   Day lists upcoming events and "is cleared at midnight" (d). None of the pages read tells *kept* from *missed*: a
   calendar event is over once its time passes. learning-curve knows done, skipped and missed for every session. So:
   a done session goes quiet (thin course mark, faint fill, grey title, small ✓, no strikethrough). A missed one is the
   only loud thing in the past. The running one is the loudest thing on the page.
2. **Fade with colour, never with opacity.** Opacity lowers the title's contrast as well, and WCAG 1.4.3 has no
   exception for past events. The week grid already fades done blocks through their colours (`EVENT_DONE`). But its
   45 % border falls to 1.07–2.68:1 (c), below the 3:1 of SC 1.4.11. Keep the course mark at full strength and quiet
   the fill and the text.
3. **Derive each course colour per theme with relative colour syntax.** Keep the stored colour. Cap OKLCH lightness at
   0.62 in light. In dark, mirror any colour darker than 0.62 to above it: `max(l, 1.085 - 0.75 * l)`. Every hue then
   passes 3:1 on both surfaces (c). Gemini `#740f06` goes from 1.39:1 to 8.28:1 in dark, and HF LLM `#C98A0B` from
   2.95:1 to 3.72:1 in light. A plain floor would pull Gemini to 7 ΔEOK of **Личное**; the mirror keeps them 10+
   apart (c). Material's fixed tones and Radix's "keep step 9" both fail here (§3.2). Relative colours are in Chrome
   122, Safari 18 and Firefox 128 (d).
4. **Red has too many jobs, and the palette hands it out.** The default palette's third colour, `#d8473b`, *is* light
   `--today` (d, `palette.ts`). Four more sit within 7–9 ΔEOK of done, today or focus (c). Reserve three hues for
   roles: red for now and late, green for done, blue for focus and selection. Warn when a course comes near one. Twelve
   contrast-safe colours cannot all stay far apart: the best two-tier set found reaches only 7 ΔEOK (c). That is why
   C8's tag matters. An 8-colour default in two lightness tiers keeps 9.4+ ΔEOK in both themes (c).
5. **Motion should answer "where did this come from" and "what changed", and stop there.** Material's four patterns
   (container transform, shared axis, fade through, fade) and Apple's "add motion purposefully" agree (d). WCAG 2.3.3
   counts movement, not opacity or colour, so every motion here has a reduced form: the same change as a cross-fade
   or a held highlight (d).
6. **Split the work between two tools.** Use **view transitions** for changes of URL: the page, the period, a block
   opening its card. Give the app bar its own name and no animation, so it never moves. Use **FLIP with the Web
   Animations API** for changes of data: a drop, **Перенести в ближайшее свободное время**, undo and re-balance. A view
   transition freezes the page while its update runs (d), and these updates wait on the server. React 19.3's
   `<ViewTransition>` is installed and stable in the package (d). React says it "will interrupt" any other running
   view transition (d), so adopting it means taking transitions away from the router.
7. **One motion token set in `theme.css`,** named for what it does: `--lc-dur-layer` 150 ms, `--lc-dur-step` 260 ms,
   `--lc-dur-travel` 400 ms, `--lc-dur-mark` 700 ms. Material's easings are `--lc-ease-move`, `--lc-ease-arrive` and
   `--lc-ease-leave`, and the existing spring is `--lc-ease-spring`. A `--lc-shift` distance becomes 0 under reduced
   motion, so the same keyframes turn into cross-fades.

## 2. X3: past, now and next

### 2.1 What the products do

| Product | Past | Now | Done vs not done | Beyond the day grid |
|---|---|---|---|---|
| Google Calendar | "Reduce the brightness of past events" under **View options** (s, [Zapier, Kopyst, iorad excerpts][gcal-q]). Google's 2011 reason: "so you can focus on today"; the setting then also dimmed future recurring events (s, [secondary][gcal-2011]). The current help lists **View options** without its items (d, [settings][gcal-settings]). | Red current-time line (k) | Completed tasks can be hidden with **Show completed tasks** (d, [tasks][gcal-tasks]); they are crossed out (s, search excerpt of the same page). **Pending tasks** lists "all uncompleted tasks from the last 365 days" (d, [tasks][gcal-tasks]). | Pending tasks list (d) |
| Outlook (new) | No dimming documented. The search found only working-hours shading and a Mac menu-bar option, "Automatically hide past events" (s). | (k) a time line | Tasks: **Mark as completed** (d, [My Day][ms-myday]) | **My Day**: upcoming events and To Do tasks, agenda or day view; "My Day is cleared at midnight every night" (d, [My Day][ms-myday]) |
| Apple Calendar | Past events faded on iPhone: only a community thread title, "Past iPhone Calendar events are no longer faded out" (s) | Red time line (k) | — | Day/Week hours, Focus filters, event windows (d, [views][apple-views]). The Mac Day view shows the selected event beside the day (k). |
| Fantastical | **Dim items on previous days**: "Dims all events and tasks on days in the past. Affects List, Month, Week and Day Views" (d, [settings][fant-settings]). Fixed in 4.1.12 for Maybe invitations (d, [notes][fant-notes]). | (k) | **Show completed tasks** (d, [settings][fant-settings]) | (k) a list beside the calendar |
| Notion Calendar | No past dimming on the settings page (d, [settings][notion-settings]) | — | — | "Choose how much in advance an upcoming meeting should be shown in your context panel" (d, [settings][notion-settings]); a menu bar of upcoming meetings (s) |
| Amie | — | — | Scheduled todos are "colored blocks"; `D` is **Mark done** in Calendar view; the look of a done block is not documented (d, [tasks][amie-tasks]) | — |

What they share:

- **The past fades by the clock.** Google dims events. Fantastical dims whole days, so today's morning stays bright.
  Google said the reason was focus on today.
- **Next gets its own place outside the grid.** Notion's context panel and menu bar and Outlook's My Day all show what
  is next. So does this app's own Mac menu-bar app.
- **Done is a task idea, not an event idea.** Tasks get completed, hidden or listed as pending. Events are never
  "done": they only pass.

### 2.2 Where they fall short

- **A missed event looks like a kept one.** A calendar has no idea whether the hour was used. Only Google's Pending
  tasks list comes near, and only for tasks.
- **Dimming by opacity dims the words.** A faded event keeps its title, and its title still has to be read. WCAG
  1.4.11 exempts only "inactive components" (d, [1.4.11][wcag-1411]). A past event is not inactive: it opens, it can
  be edited, and here it can be unticked.
- **Day dimming stops at midnight.** Fantastical's rule, by design, leaves 9:00 bright at 17:00.

### 2.3 What learning-curve does today

- **Week** (`WeekGrid.tsx`):
  - A done block has a 6 % tint, a 45 % border and muted text, a struck-through title and a ✓ (`EVENT_DONE`, the
    `line-through` on lines 1016 and 1088).
  - A skipped block is the same at 60 % opacity, struck through in `--today`.
  - Elapsed hours of today are shaded 7 % (line 963).
  - The running block keeps plain ink and gets a 3 px progress line at its foot (line 1117).
  - **A past session that is neither done nor skipped looks exactly like a future one.** Only **Сегодня** and the
    List's **Просрочено** filter mark it.
- **Now/Next** (`NowNext.tsx`) knows five states: done, skipped, now, missed, later. **In Russian, missed and skipped
  are the same word, «пропущено»** (`messages/ru.json`: `missed` and `skipped_mark`). English says "missed" and
  "skipped", Spanish "perdida" and "omitida". The one state that asks for action reads like the one that was a choice.
- **The contrast of a done block** (c), with the stored colours:

  | Course | Light: 45 % border on `#fff` | Dark: 45 % border on `#1a2130` |
  |---|---|---|
  | Gemini `#740f06` | 2.68 | **1.07** |
  | HF LLM `#C98A0B` | **1.58** | 2.13 |
  | HF Agents `#14897A` | 1.82 | 1.76 |
  | Practical Python `#7A5AC8` | 1.90 | 1.63 |
  | Личное `#C2456E` | 1.93 | 1.62 |

  The muted title on the 6 % tint is fine: 5.25–6.10:1 (c). The course is no longer identifiable by colour, though,
  and titles carry only the module (the owner's title rule).

### 2.4 A done session that keeps its history but does not compete

Six states, each with one job. "Mark" means the 4 px left border, the dot or the bar in the course's derived colour
(§3.4).

| State | Fill | Course mark | Title | Sign | Loudness |
|---|---|---|---|---|---|
| **Done** (past or early) | 6 % tint | full colour, 2 px | `--muted`, no strikethrough | small ✓ in `--done-ink` | quiet |
| **Skipped** | none (surface) | dashed, 2 px | `--muted` | word **пропущено** | quiet |
| **Missed** (past, not ticked) | 6 % tint | full colour, 4 px | `--ink` | hollow ring and **не отмечено** in `--today-ink` | loud, the only loud past |
| **Now** | 16 % tint | full colour, 4 px, plus a 2 px ring in the mark colour and a lift shadow | `--ink`, semibold | **Сейчас · ещё 25 мин** and the progress line | loudest |
| **Next** (first open session ahead) | 16 % tint | 4 px | `--ink` | none: the side panel names it | as today |
| **Later** | 16 % tint | 4 px | `--ink` | none | as today |

Why:

- **Quiet by fill and text, not by mark.** The derived mark keeps 3.47–10.33:1 against the 6 % tint (c), so the
  course stays readable. The muted title keeps 5.2:1 or more.
- **No strikethrough.** A struck title says "cancelled" or "wrong". A done session is neither, and the strike cuts
  through the very text the history is for. The ✓ carries "done". The word carries "skipped".
- **Missed gets red, and only missed.** It is the one past state that needs an answer: tick, skip or move. That is
  the job **Ждут ответа** already does elsewhere.
- **Now gets a ring and a word, not a pulse.** The now line already pings three times and the **Сейчас** dot twice.
  Both stay well under the five seconds of WCAG 2.2.2 (d, [2.2.2][wcag-222]). A permanent ring is static and costs
  nothing.

### 2.5 What a strong Day view shows

The products put "what is next" beside the grid, not inside it: Outlook's My Day (agenda or day view, events and
tasks) and Notion's context panel, which shows the next meeting a set time ahead (d). Google adds a list of what was
left undone (d, Pending tasks).

For a study plan, a one-hour session does not need 850 px of width. A Day view that earns its space:

1. **A narrow time grid,** about 320 px, with the six states above.
2. **An agenda column beside it:**
   - the **Сейчас** card (time left, progress, **Начать в фокусе**);
   - the session brief: goal, **Открыть модуль**, «часть 2 из 8 · 7 ч 15 мин» (X7);
   - **Дальше** with its countdown;
   - **Не отмечено** for today and yesterday, each with tick, skip or move;
   - the day's study hours against **Больше всего часов учёбы в день** (`dayLimit`), and the week against 12 h.
3. **Nothing new to fetch.** All of it is in the plan today, except the parsed brief.

#### Conclusion

**What.**

- Replace the green strikethrough with a quiet done: full mark, 2 px; 6 % tint; muted title; a small ✓.
- Make missed the only loud past state, and give it its own word in Russian: **не отмечено**.
- Make now the loudest element: a ring, a word and the progress line.
- Turn Day into a grid plus an agenda column.

**Why.**

- Every product read fades the past by the clock. None tells kept from missed. That is this app's data advantage.
- Opacity fades the text too; a colour fade keeps 1.4.3 and 1.4.11.

**How.**

- `EVENT_DONE` and the `line-through` in `WeekGrid.tsx`, the same in `MonthGrid.tsx` and `AgendaList.tsx`.
- A `missed` branch next to `o.done`, using `o.e < now` as `AgendaList.tsx` line 48 already does.
- `missed` in `packages/i18n/messages/ru.json` (and the en and es files checked).
- The Day view: a new layout in the planner page that reuses `NowNext` parts.
- **Size:** S for the states, M for the Day view (with X7).

## 3. X4: course colours that hold up in both themes

### 3.1 What WCAG asks

- **SC 1.4.11 Non-text Contrast.** "Parts of graphics required to understand the content" need 3:1 "against
  adjacent color(s)" (d, [1.4.11][wcag-1411]).
  - A chart is exempt when its labels and values say the same thing.
  - Lines in a graph "should have 3:1 contrast against their background".
- **What that means here:**
  - A course dot, a lane bar, a budget segment and a block's left border carry *which course*. They need 3:1 against
    the surface they sit on.
  - The border sits between the page and the block's tint, so it needs 3:1 against both.
  - Text in a course colour (the hourglass sand label, any future course name in colour) needs 4.5:1 under SC 1.4.3.
  - A course tag (C8) beside the mark would make the colour redundant and lift the duty. Until then, the colour has
    to pass.

### 3.2 Four ways to adapt a colour the person picked

**A. CSS relative colour, lightness floor and ceiling.**

- The syntax: `oklch(from <origin> l c h)`. In `oklch()`, `l` is "a number … 1.0 is equivalent to 100%", `c` a
  number where "0.4 is equivalent to 100%", and `h` is in degrees (d, [CSS Color 5][css-color-5]).
- "Math functions can also use these keywords" (d). `min()`, `max()` and `clamp()` are math functions (k).
- Channels "are not clamped to the reference ranges" (d), so the browser gamut-maps the result.
- MDN confirms `calc()` on channels, custom properties as origin, and a pitfall: "Including a custom property in the
  `@supports` test doesn't work", so test with a literal like `red` (d, [MDN][mdn-relative]).

**B. Radix Colors' generated scales.** The custom tool ([source][radix-gen], read in full for these points):

- It finds the closest Radix scales to the input by ΔEOK, mixes two of them, takes the input's hue and chroma, and
  rebuilds the lightness for the chosen background (d).
- **Step 9 stays the picked colour** unless it is within ΔEOK 25 of the background. In that case the scale's own
  step 9 takes over: `if (distance < 25) return [scale[8], …]` (d).
- Steps 11 and 12 (text) are "guaranteed to Lc 60 and Lc 90 APCA contrast ratio on top of a step 2 background"
  (d, [scale][radix-scale]). That is APCA, not WCAG 2.
- Applied here (c): Gemini sits at ΔEOK 19–21 from a dark background, so Radix would *replace* it with its own red.
  Python (33.6) would keep `#7A5AC8` at 3.16:1. The rule is a distance check, not a contrast check, and step 9 is
  meant as a fill under text, not a mark on the page.

**C. Material dynamic colour (HCT).**

- HCT tone is L\*. "A difference of 40 in HCT tone guarantees a contrast ratio >= 3.0, and a difference of 50
  guarantees a contrast ratio >= 4.5" (d, [hct.ts][mcu-hct]).
- A custom colour becomes a tonal palette with fixed tones per role (d, [theme_utils.ts][mcu-theme]):
  - light `color` tone 40, `colorContainer` 90;
  - dark `color` tone 80, `colorContainer` 30.
- `harmonize` turns a custom hue toward the theme's source by half the difference, at most 15° (d,
  [blend.ts][mcu-blend]).
- Contrast is safe: 6.4:1 in light and 9.4:1 in dark (c). But every colour lands on the same tone, so courses differ
  by hue and chroma alone. Gemini and **Личное** end 4.1 ΔEOK apart in dark (c), next to indistinguishable. Material
  also discards the lightness the person chose.

**D. Google Calendar.**

- The API pairs every palette colour with a `foreground` "that can be used to write on top of" it (d,
  [colors][gcal-api]).
- The web app offers two colour sets, "Modern (with white text)" and "Classic (with black text)". "To change the
  color set" the background must be "Light" (d, [color set][gcal-colorset]).
- The 2026 update brings 24 default colours and "up to 200 custom colors" from "a full RGB color picker". The post
  says nothing about dark mode or contrast (d, [custom colours][gcal-custom]).
- Fantastical's notes show the same work done piece by piece: "Improved the appearance of some calendar colors in
  dark mode" (4.1.17, July 2026) and "increase contrast accessibility setting" support (3.7.16) (d,
  [notes][fant-notes]).
- **The gap:** no vendor page read documents how an arbitrary picked colour is kept readable in dark mode.

**E. `contrast-color()`.**

- It returns `white` or `black`, "whichever has the greatest contrast" with the input (d,
  [MDN][mdn-contrast-color]).
- MDN warns that mid-tones get poor contrast either way, for example `#2277d3` gets black text.
- Support: Chrome 147, Safari 26, Firefox 146 (d, [BCD][bcd]).
- It suits text *on* a course fill, not the fill itself.

### 3.3 Browser support

From MDN's compat data and caniuse, fetched as JSON (d, [BCD][bcd], [caniuse][caniuse]):

| Feature | Chrome | Safari | Firefox |
|---|---|---|---|
| `light-dark()` (already used in `theme.css`) | 123 | 17.5 | 120 |
| `oklch()` | 111 | 15.4 | 113 |
| Relative syntax in `oklch()` | 122 | 18 | 128 |
| Relative syntax with `currentcolor` and system colours (caniuse "full") | 131 | 18 | 133 |
| `contrast-color()` | 147 | 26 | 146 |

Where relative colour is missing, the declaration is invalid at computed time and the property falls back to its
initial value. A `bg-cal` block would turn transparent. Hence the `@supports` guard in the sketch (§3.7).

### 3.4 The stored colours, computed

WCAG 2.1 contrast against `--surface` (`#ffffff` light, `#1a2130` dark). The derivation is §3.7's: light
`min(l, 0.62)`; dark `max(l, 1.085 - 0.75 * l)`, a mirror below 0.62; text light `min(l, 0.52)`, dark `max(l, 0.72)`.
Chroma and hue are kept, then gamut-mapped by the CSS Color 4 method (c).

| Course | Stored | Stored light | Stored dark | Light mark | :1 | Dark mark | :1 | Light text | :1 | Dark text | :1 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Gemini | `#740f06` | 11.58 | **1.39** | `#740f06` | 11.58 | `#ffa290` | 8.28 | `#740f06` | 11.58 | `#ed8270` | 6.14 |
| HF LLM | `#C98A0B` | **2.95** | 5.46 | `#b67800` | 3.72 | `#c98a0b` | 5.46 | `#925c00` | 5.61 | `#d69725` | 6.36 |
| HF Agents | `#14897A` | 4.30 | 3.75 | `#14897a` | 4.30 | `#3ea696` | 5.42 | `#007b6c` | 5.20 | `#53b9a8` | 6.79 |
| Practical Python | `#7A5AC8` | 5.09 | 3.16 | `#7a5ac8` | 5.09 | `#9c7def` | 5.06 | `#704fbd` | 5.91 | `#ab8dff` | 6.14 |
| Личное | `#C2456E` | 4.80 | 3.35 | `#c2456e` | 4.80 | `#de5f86` | 4.67 | `#b0335f` | 6.03 | `#f5739a` | 6.00 |

What the numbers show:

- **The worst case over the whole sRGB gamut** (c, every in-gamut hue and chroma at each lightness):
  - At L 0.62, nothing falls below 3.37:1 on white or 3.74:1 on `#1a2130`.
  - For 4.5:1 text, L ≤ 0.55 on white (4.53) and L ≥ 0.68 on dark (4.75).
  - So 0.62 is one safe mark lightness for both themes, and 0.52 / 0.72 are safe text bounds with a margin.
- **The light ceiling moves only HF LLM.** Every other stored colour already passes, so the owner's colours look as
  chosen in light.
- **The block border against its own 16 % tint** goes from 2.52 (HF LLM light) and **1.38** (Gemini dark) to 3.09
  and 5.97 (c). All derived borders pass on both sides.
- **The `--ink` title on the tint** stays at 9.6:1 or more (c).
- **Floor or mirror** (dark theme, the six live courses, c):

  | Method | Closest course pair | Closest to a role | Lowest contrast |
  |---|---|---|---|
  | Stored colours | 10.9 (HF Agents–AI Journey) | — | 1.39 |
  | Floor `max(l, 0.62)` | **7.4** (Gemini–Личное) | 10.2 (Gemini~today) | 4.06 |
  | Mirror `max(l, 1.085 - 0.75 l)` | 10.3 (HF Agents–AI Journey) | 7.9 (Python~focus) | 4.43 |
  | Material tone 80 | **4.1** (Gemini–Личное) | 9.0 (HF Agents~done) | 9.43 |

  Distances are ΔEOK × 100. A floor stacks every dark colour at the same lightness, where only hue tells them apart.
  The mirror keeps the order of lightness: Gemini, the darkest course, becomes the lightest in dark mode. It reads as
  a lighter salmon instead of a deep red. That change in look is the owner's call (V4 below).

### 3.5 Colours reserved for roles

Today the reds carry five meanings (`experience-review.md` X4). Hue angles in OKLCH:

| Role | Light | Dark | Hue |
|---|---|---|---|
| `--today` (today's header, the now line, late, over budget) | `#d8473b` | `#ff6b5e` | 28° |
| `--done` | `#1f9d6b` | `#46c692` | 161° |
| `--focus` (focus ring, selection, links, drag) | `#2f5bea` | `#7c9bff` | 266° |

How near the courses come after derivation (c, ΔEOK × 100):

- **Личное** to today: 8.2 in light, 9.3 in dark.
- HF Agents to done: 7.3 in light.
- Python to focus: 11.0 in light, 7.9 in dark.

The default `PALETTE` in `features/manage-calendars/model/palette.ts` (c):

- `#d8473b` is `--today` itself, 0.
- `#5b8c2a` and `#00897b` are 7 from done.
- `#3f51b5` is 9 from focus.
- `#b0562b` is 8 from today.

`freeColor()` hands these out in order.

**Proposal.**

- **Red (about 15–45°) means now and late only.**
  - Today's date header moves to ink (bold, a filled ink badge), so red stops meaning "this day".
  - The week bar's red is already limited to the hours past the budget by the F4 change in the tree.
- **Green (about 145–175°) means done.**
- **Blue (about 250–280°) means focus and selection.**
- **Courses stay free.** They are not forbidden from these hues, which would take away a third of the circle. The
  Calendars dialog and New course warn when a course comes within 12 ΔEOK of a role, or within 10 of another active
  course, in either theme.
- The thresholds are my judgement, not a standard. CSS's own gamut mapping treats 2 ΔEOK as just noticeable (k). Tiny
  marks need far more: Colorgorical rejects candidates closer than Stone et al.'s noticeable difference for small
  marks, multiplied by 3 "for extra caution" (d, [Colorgorical][colorgorical]).

### 3.6 Twelve courses

- **Ware's limit.** Ware puts reliable colour coding at five to ten codes. That is cited in
  `growing-plan-research.md` §3.6 and not repeated here.
- **ColorBrewer.** Its qualitative schemes "rely on differences in hue with only subtle lightness differences", and a
  subset may be taken from a longer legend (d, [ColorBrewer][colorbrewer]).
- **Tableau.** Its help says only that categorical palettes "contain distinct colors that are appropriate for fields
  with values that have no inherent order" (d, [Tableau][tableau-help]). That Tableau 20 is "light-dark pairs" of the
  10 base hues comes from its blog (s).
- **Colorgorical** (Gramazio, Laidlaw & Schloss, IEEE TVCG 2017) (d, [paper][colorgorical]):
  - It scores palettes by CIEDE2000 distance, by name difference (two colours with different common names), and by
    pair preference.
  - It clamps CIELAB lightness to [25, 85] "so that all colors are visible on black or white backgrounds". That is the
    same floor-and-ceiling idea as §3.4, in another space.
  - Its palettes were "as discriminable" as ColorBrewer, Microsoft and Tableau.

Computed here (c), with the §3.7 derivation and the reserved roles:

- **Twelve colours in two lightness tiers** (6 hues × L 0.46 / 0.60, chroma 0.13, avoiding the role hues) reach a
  closest pair of only **7.0 ΔEOK** in either theme. Contrast keeps the tiers inside a narrow band, so lightness
  cannot separate them. Twelve contrast-safe colours are as close as Gemini and **Личное** under a plain floor.
- **Eight colours with alternating tiers** keep 9.4 (dark) to 11.5 (light) between any two. They stay 7.5+ from
  every role, and 3.6:1+ on both surfaces:

  | Hue | Tier | Stored (light) | :1 on `#fff` | Dark mark | :1 on `#1a2130` |
  |---|---|---|---|---|---|
  | 65° amber | 0.50 | `#945000` | 6.19 | `#d88e50` | 6.04 |
  | 100° olive | 0.60 | `#938100` | 3.91 | `#9d8b19` | 4.72 |
  | 130° leaf | 0.50 | `#4a710a` | 5.75 | `#86b156` | 6.50 |
  | 195° teal | 0.60 | `#009697` | 3.63 | `#149c9c` | 4.79 |
  | 230° sky | 0.50 | `#006e9b` | 5.67 | `#54aada` | 6.22 |
  | 300° violet | 0.60 | `#8d6cc2` | 4.15 | `#9777cd` | 4.47 |
  | 330° plum | 0.50 | `#8b4486` | 6.44 | `#cf82c8` | 5.89 |
  | 355° rose | 0.60 | `#bb5c84` | 4.23 | `#c6668f` | 4.39 |

- **So the answer to 12 is not twelve colours.** Colour the active set (C1, C8), take free colours from this 8 by
  greatest distance (C8's `freeColor()` change), grey the done courses, and let the `short` tag carry identity where
  colours meet.

### 3.7 CSS sketch: the derivation

`calendarColor()` in `packages/ui/src/calendar-color.ts` sets `--c` to the stored colour, and every consumer reads
`--c`: `bg-cal`, `border-cal`, `ring-(--c)`, the `color-mix(in_srgb,var(--c)_16%,…)` tints, and the hourglass probe
(`text-cal`). The least invasive change keeps all of them and moves the stored colour to `--c-pick`:

```css
/* packages/ui/src/theme.css */

/* An element that owns a course colour derives the colours it draws with, on itself, so its children inherit the
   result. Without relative colour the stored colour is used as is. */
[style*='--c-pick'] {
  --c: var(--c-pick);
  --c-text: var(--c-pick);
}
/* A literal in the test: a custom property in @supports always passes. */
@supports (color: oklch(from red l c h)) {
  [style*='--c-pick'] {
    /* Marks (borders, dots, bars, the sand) keep 3:1 on --surface for any hue. In light no lighter than L 0.62. In
       dark a colour darker than 0.62 is mirrored above it, so two dark courses stay apart instead of meeting at
       the floor. */
    --c: light-dark(
      oklch(from var(--c-pick) min(l, 0.62) c h),
      oklch(from var(--c-pick) max(l, 1.085 - 0.75 * l) c h)
    );
    /* Text in the course colour keeps 4.5:1. */
    --c-text: light-dark(
      oklch(from var(--c-pick) min(l, 0.52) c h),
      oklch(from var(--c-pick) max(l, 0.72) c h)
    );
  }
}

@theme inline {
  --color-cal: var(--c);
  --color-cal-text: var(--c-text);
}
```

```ts
// packages/ui/src/calendar-color.ts
export const calendarColor = (color: string | undefined): CSSProperties => ({ '--c-pick': color })
```

Notes:

- **Declare where the colour is set, not on `:root`.** A custom property that uses `var()` is resolved where it is
  declared (k). A `--c` derived on `:root` would read `:root`'s empty `--c-pick`. The attribute selector declares it
  on the element that carries the inline style.
- **The alternative is the JS side.** `calendarColor()` could write the whole `light-dark(oklch(from …))` string into
  `--c` itself, with no selector. Then the formula lives in TypeScript.
- **`light-dark()` resolves at the element that uses the value,** by that element's `color-scheme` (k). This is how
  the tokens on `:root` already work.
- **Swatches in the colour inputs** (`CalendarsDialog.tsx`, `NewCourseDialog.tsx`) keep showing `--c-pick`. Beside
  them, a pair of small chips in light and dark previews the derived marks, with the §3.5 warning under them.

#### Conclusion

**What.**

- Derive a mark and a text colour per theme from the stored colour: a ceiling in light, a mirror in dark.
- Reserve red for now and late, green for done, blue for focus. Warn near them.
- Replace the 8-colour `PALETTE` with the computed two-tier set.

**Why.**

- WCAG 1.4.11 needs 3:1 for course marks. Four of six courses fail somewhere today (c): Gemini in dark (1.39 on the
  surface, 1.38 against its own tint), HF LLM in light (2.95, 2.52), and Practical Python and **Личное** in dark, whose
  borders fall to 2.71 and 2.92 against their own tints.
- No vendor page read documents keeping an arbitrary colour readable across themes. Google limits colour sets to
  light, and Fantastical fixes colours one release at a time.
- Of the four methods, only floor/mirror on OKLCH keeps the owner's colour where it passes and also keeps courses
  apart.

**How.**

- `theme.css`, `calendar-color.ts` (§3.7).
- `BudgetPanel.tsx` legend dots and `WeeklyLoad.tsx`, which set `background: c.color` directly, change to
  `calendarColor()`.
- `palette.ts` and a distance check in `CalendarsDialog.tsx` and `NewCourseDialog.tsx`.
- **Size:** S for the derivation, S–M with the palette and the warning (with C8).

## 4. X5: motion that explains

### 4.1 Which motion carries meaning

**Material.** Four transition patterns, each defined by a relationship (d, [Motion.md][mdc-motion]):

- **Container transform** "is designed for transitions between UI elements that include a container" and "creates a
  visible connection between two UI elements". Here: block → card, lane → course panel.
- **Shared axis** is "for transitions between UI elements that have a spatial or navigational relationship". Here:
  the four pages in tab order, and the week or month step that already slides.
- **Fade through** is for "UI elements that do not have a strong relationship to each other".
- **Fade** is for elements that "enter or exit within the bounds of the screen", such as a dialog. Here: what
  `.lc-layer` does.
- On Android, Material keeps "system bars … persistent throughout the transition" (d). That is the one-app-bar rule
  in Material's own words.

**Apple** (d, [HIG Motion][hig-motion], [HIG Accessibility][hig-a11y]):

- "Add motion purposefully, supporting the experience without overshadowing it."
- "Aim for brevity and precision in feedback animations."
- "In apps, generally avoid adding motion to UI interactions that occur frequently."
- "Let people cancel motion": "don't make people wait for an animation to complete".
- Under Reduce Motion: tighten springs, track gestures directly, avoid z-axis depth changes, replace x, y and z
  transitions "with fades", and avoid animating blurs.

**WCAG 2.3.3** (AAA) (d, [2.3.3][wcag-233]):

- Motion from interaction must be possible to turn off "unless the animation is essential".
- "Motion animation does not include changes of color, blurring, or opacity". An erratum takes blurring back out of
  that list.
- Its non-essential example is a page transition.
- So an opacity cross-fade is a valid reduced form; a slide is not.

**WCAG 2.2.2** applies to motion that "starts automatically", "lasts more than five seconds" and runs beside other
content (d, [2.2.2][wcag-222]). The now ping (3 cycles) and the **Сейчас** dot (2 cycles) are within it.

**Sorted by those rules, the app's needs:**

| Moment | Question it answers | Pattern | Today |
|---|---|---|---|
| Page to page (**План** → **Шкала курсов** → **Фокус** → **Прогресс**) | Where am I in the app? | shared axis X in tab order, app bar still | cut |
| Week or month step | Which way did time go? | shared axis (exists: `lc-slide`, `lc-axis-y`) | done |
| Block → its card; lane → course panel; **Начать в фокусе** → Фокус | Which thing is this the detail of? | container transform | cut |
| Drop, move to next free slot, re-balance **Применить** | Where did it go? | FLIP travel plus a landing mark | redraw |
| Undo, redo, **История** step | What did that just undo? | FLIP back plus a landing mark, named in the Undo bar | redraw |
| Hours, percentages, days | By how much did it change? | count from old to new | jump |
| Done | Did it register? | the existing pop and glow | done |

Decoration this rules out: motion on hover, motion on load, and motion on every list render. `lc-rise` on every
block mount is borderline. It replays when a block re-mounts after a move, which hides the move instead of showing
it. FLIP should replace it for moved blocks.

### 4.2 The platform

**CSS View Transitions Level 1** (CR Draft, 28 March 2024) (d, [L1][vt1]):

- An element with a `view-transition-name` "is animated independently of the rest of the page".
- The default is "a quarter-second cross-fade".
- Names must be unique, or "the view transition will abort".
- Rendering is paused while the update runs.
- While a transition is active, "all pointer hit testing must target its document element": clicks do not reach the
  page.

**Level 2** (Editor's Draft, 31 August 2026) (d, [L2][vt2]):

- `view-transition-class` declares one style for many named elements.
- Types are set through `startViewTransition({update, types})`.
- Nested groups (`view-transition-group: normal | contain | nearest | <ident>`) solve clipping: "The most prominent
  use-case is clipping".
- Cross-document transitions need both same-origin documents to opt in with `@view-transition`.
- Elements "can host their own scoped view transitions".

**Support,** from MDN's compat data (d, [BCD][bcd]) and the release notes:

| Feature | Chrome | Safari | Firefox |
|---|---|---|---|
| `document.startViewTransition()` | 111 | 18 | 144 (14 Oct 2025, d, [Firefox 144][ff144]) |
| `view-transition-class` | 125 | 18.2 (d, [WebKit][webkit-182]) | 144 |
| Types: the `{types}` option and `:active-view-transition-type()` | 125 | 18.2 | **147** |
| `document.activeViewTransition` | 142 | 26.2 | 147 |
| Nested groups (`view-transition-group`) | 140 | — | — (experimental) |
| Cross-document | 126 | 18.2 | Level 1 only (caniuse "partial", d) |

This app is one document, so cross-document transitions do not apply. Firefox 144–146 runs view transitions but not
types. That matters for the router (next).

**Chrome's own guide** (d, [same-document][chrome-vt]):

- A named header "stays in place and cross-fades". To keep one still, its old and new views need `animation: none`
  and `mix-blend-mode: normal`, as the thumbnail example does.
- "During this time, the page is frozen, so delays here should be kept to a minimum." Network fetches belong
  *before* the call.
- On reduced motion: "a preference for 'reduced motion' doesn't mean the user wants *no motion*".
- Width and height animation "runs layout per frame".

**TanStack Router** (d, docs [NavigateOptions][tsr-nav] and the installed `router-core@1.171.39`, `src/router.ts`):

- `viewTransition` takes `true` or `{ types }`. `types` may be a function of `{ fromLocation, toLocation,
  pathChanged, … }` returning an array or `false`.
- The router calls `document.startViewTransition({ update, types })`, and only when
  `CSS.supports('selector(:active-view-transition-type(a))')` holds.
- **Otherwise it calls `document.startViewTransition(fn)` without consulting the function.** In Firefox 144–146, a
  `types` function that returns `false` still produces a default cross-fade. Set transitions per `<Link>`, not as
  `defaultViewTransition`, or every search change would cross-fade there.

**React 19.3** (d, [React][react-vt]; installed `react@19.3.1` exports `ViewTransition` and `addTransitionType`
without the `unstable_` prefix):

- `<ViewTransition>` activates only for updates in a Transition, `<Suspense>` or `useDeferredValue`, not for plain
  `setState`.
- A pair with the same name, one unmounting and one mounting, runs a "share" animation. That is a container
  transform.
- But "if you have something else on the page running a ViewTransition React will interrupt it".
- And React "will skip animations from popstate" unless the router uses the Navigation API.
- The router already owns `startViewTransition` here (`index.tsx`). Using both would fight.

**FLIP** (d, [Paul Lewis, 2015][flip]):

- First, Last, Invert, Play. Measure the start and end, apply the inverse transform, then remove it with a
  transition.
- "There is a window of 100ms after someone interacts with your site where you're able to do work without them
  noticing."
- Animations that "can be remapped to `transform` and `opacity` changes are the perfect fit".

**web.dev** (d, [animations guide][webdev-anim]): "restrict animations to `opacity` and `transform` to keep animations
on the compositing stage". Use `will-change` "sparingly".

**The split that follows:**

| Change | Tool | Why |
|---|---|---|
| URL changes: page, view, period, open card | View transition through the router | The router already runs it; snapshots need no measuring code |
| Data changes: drop, move, undo, re-balance | FLIP with `element.animate()` | The update waits on the server; a view transition would freeze the page and block clicks for that time |
| Numbers | A short JS tween on an `aria-hidden` copy | Text cannot be transformed into a number |

### 4.3 Four recipes, each with its reduced form

**R1. Page to page, with the app bar still.** Name the bar and the current tab's pill. Leave everything else in the
root snapshot.

```css
.lc-appbar { view-transition-name: lc-appbar; }
/* Identical on both pages: show the new picture only, unmoved. */
::view-transition-group(lc-appbar) { animation: none; }
::view-transition-old(lc-appbar) { display: none; }
::view-transition-new(lc-appbar) { animation: none; }

/* The pill of the current tab slides from the old tab to the new one: "you moved from here to there". The pill is
   its own empty element behind the label, so the words do not travel with it. */
[aria-current='page'] > .lc-tab-pill { view-transition-name: lc-tab; }
::view-transition-group(lc-tab) {
  animation-duration: var(--lc-dur-step);
  animation-timing-function: var(--lc-ease-move);
}
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(lc-tab) { animation: none; }
}

/* The page itself: a short shared-axis step in tab order. */
html:active-view-transition-type(lc-page) {
  &::view-transition-old(root) { animation: var(--lc-dur-step) var(--lc-ease-leave) both lc-page-out; }
  &::view-transition-new(root) { animation: var(--lc-dur-step) var(--lc-ease-arrive) both lc-page-in; }
}
html:active-view-transition-type(lc-page-forward) { --lc-dir: 1; }
html:active-view-transition-type(lc-page-back) { --lc-dir: -1; }
@keyframes lc-page-out { to { opacity: 0; translate: calc(var(--lc-shift) * var(--lc-dir) * -1) 0; } }
@keyframes lc-page-in { from { opacity: 0; translate: calc(var(--lc-shift) * var(--lc-dir)) 0; } }
```

```tsx
// apps/web/src/shell/ShellBar.tsx: per Link, so search changes never get a page transition
const ORDER = ['/', '/timeline', '/focus', '/dashboard'] as const
<Link to="/timeline" viewTransition={{ types: ['lc-page', `lc-page-${dirTo('/timeline')}`] }} … />
```

- **Reduced form.** `--lc-shift: 0px` turns the same keyframes into a 150 ms cross-fade. The tab pill jumps to its
  new tab.
- **Firefox 144–146.** A default cross-fade, with the bar still because it is named.
- **Risks.**
  - The theme's blanket `animation: none !important` on every `::view-transition-*` under `reduce` also kills the
    cross-fade. That is allowed, but Chrome's guide argues for keeping a subtle one.
  - While the transition runs, clicks go to the document. 260 ms is the ceiling.

**R2. A block becomes its card** (container transform). `index.tsx` today turns transitions off for opening an event,
"or the grid would blink under its card". The blink is the root cross-fade. Scope a type that keeps the root still and
morphs one named element:

```ts
// on click, before navigating: the block alone carries the name
block.style.viewTransitionName = 'lc-event'
navigate({ search: (p) => ({ ...p, event: uid }), viewTransition: { types: ['lc-open'] } })
// the card takes the name when it mounts; the block drops it (one name at a time, or the transition aborts)
```

```css
html:active-view-transition-type(lc-open, lc-close) {
  &::view-transition-old(root) { display: none; }
  &::view-transition-new(root) { animation: none; }
  &::view-transition-group(lc-event) {
    animation-duration: var(--lc-dur-travel);
    animation-timing-function: var(--lc-ease-move);
  }
  /* Stretch both pictures to the box instead of the default aspect-ratio fit. */
  &::view-transition-old(lc-event),
  &::view-transition-new(lc-event) { height: 100%; }
}
```

- **The same recipe** serves a lane → **course panel**, and **Начать в фокусе** → the **Фокус** hourglass (the
  session block's name passed to the glass).
- **Reduced form.** No group animation. The card uses `.lc-layer`'s existing fade (opacity only).
- **Risk.** The card is a modal `<dialog>` in the top layer. Prototype before building: Chrome's examples do not show
  the top layer (k).

**R3. Changes you can watch: drop, move, undo, re-balance** (FLIP). Every edit already passes through `plan.change`,
`plan.changeAll` or `plan.travel` (`index.tsx`). Wrap them once in the planner page:

```ts
async function withFlip(grid: HTMLElement, run: () => Promise<void>) {
  const first = new Map(
    [...grid.querySelectorAll<HTMLElement>('[data-key]')].map((el) => [el.dataset.key, el.getBoundingClientRect()]),
  )
  await run() // server and router.invalidate(): the page stays live meanwhile
  requestAnimationFrame(() => {
    for (const el of grid.querySelectorAll<HTMLElement>('[data-key]')) {
      const a = first.get(el.dataset.key ?? '')
      if (!a) continue
      const b = el.getBoundingClientRect()
      if (a.left === b.left && a.top === b.top && a.height === b.height) continue
      el.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], {
        duration: reduce ? 0 : travel,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      })
      el.querySelector('.lc-landed')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700 }) // where it landed
    }
  })
}
```

- **Duration grows with distance.** Material: "duration should increase as the area/traversal of an animation
  increases" (d, [Motion.md][mdc-motion]). Within a day, 200 ms. Across days, 400 ms.
- **Re-balance staggers.** 30 ms per block, capped so that 27 moves end within 600 ms. Blocks that leave the visible
  week slide to the edge they left by. A chip there says **+5 на следующей неделе →**.
- **Undo** runs the same code backwards, and the Undo bar names the result. How long a "changed" mark persists, and
  the 700 ms flash, are covered by `timeline-preview-research.md` §3.2.
- **Reduced form.** No travel. The landing mark (an opacity fade of a 2 px `--focus` ring) runs alone. That is not
  "motion animation" under 2.3.3.
- **Cost.** One `getBoundingClientRect` per block, about 30–60 in a 12-course week, inside FLIP's 100 ms window.
  Animations are `translate` and `opacity` only.

**R4. Numbers that count** (hours, %, days). Count only when the person's own action changed the number: a session
ticked adds 1 h to **7,5 ч из 12 ч**. Never count on page load or on a period step.

```tsx
// The real value stays in the DOM for a screen reader; the moving digits are a picture of it.
<span className="sr-only">{fmtHours(value)}</span>
<span aria-hidden className="tabular-nums">{fmtHours(shown)}</span>
// shown: tweened from the old to the new value over --lc-dur-travel with --lc-ease-move; set at once under reduce
```

- `tabular-nums` (already on these numbers) keeps the width steady while digits change.
- The progress ring's 500 ms `stroke-dasharray` transition (`progress-ring.tsx`) moves to `--lc-dur-travel` so the
  ring and its number finish together.
- **Reduced form.** The number changes at once, and the landing mark blinks under it once (opacity).

### 4.4 How much motion a 12-course plan can afford

- **Name few things.** Each named element is a separate snapshot. Name the app bar, the tab pill, the calendar
  (exists) and at most one event. Never name every block. Moves use FLIP, which costs no snapshots.
- **Compositor only:** `translate`, `scale` and `opacity`. No animated `width`, `height`, `top` or `box-shadow`. The
  current `hover:shadow` transition is a single element at a time, which is fine.
- **Cap the total, not the count.** Page and period changes 260 ms. Travel 400 ms. A staggered landing 600 ms in all.
  The pop and the flash 700 ms, and they never block input.
- **Let motion be interrupted.** A new action cancels running FLIP animations (`el.getAnimations().forEach(a =>
  a.finish())`), in the spirit of Apple's "Let people cancel motion".

### 4.5 CSS sketch: motion tokens in `theme.css`

Named against what exists: `.lc-layer` 150 ms ease-out, `lc-rise` 180 ms, the calendar cross-fade 180 ms, `lc-slide`
260 ms ease-in-out, the ring 500 ms, `lc-turn` 500 ms linear, the hourglass turn 650 ms `cubic-bezier(.55,0,.25,1)`,
the pop 700 ms `linear(…)`, the glow 900 ms. The values are Material's tokens where one fits (d,
[material-web tokens][mw-motion]): standard `cubic-bezier(0.2, 0, 0, 1)`, emphasized decelerate `(0.05, 0.7, 0.1,
1)`, emphasized accelerate `(0.3, 0, 0.8, 0.15)`; short3 150, short4 200, medium1 250, medium4 400, extra-long1 700.

```css
:root {
  /* How long: by how far a thing travels. */
  --lc-dur-tap: 100ms;    /* press feedback; every reduced-motion cross-fade */
  --lc-dur-layer: 150ms;  /* menus, hints, dialogs (.lc-layer), hover colour */
  --lc-dur-enter: 200ms;  /* a block appears; a move inside one day (was lc-rise 180ms) */
  --lc-dur-step: 260ms;   /* a period or a page: lc-slide, lc-page; the tab pill */
  --lc-dur-travel: 400ms; /* across days or weeks; block → card; a number counting; the ring */
  --lc-dur-mark: 700ms;   /* the done pop; the landing mark after a move or an undo */

  /* How it moves. */
  --lc-ease-move: cubic-bezier(0.2, 0, 0, 1);     /* starts and ends on screen (Material standard) */
  --lc-ease-arrive: cubic-bezier(0.05, 0.7, 0.1, 1);  /* arrives: a page, a card (emphasized decelerate) */
  --lc-ease-leave: cubic-bezier(0.3, 0, 0.8, 0.15); /* leaves (emphasized accelerate) */
  --lc-ease-spring: linear(0, 0.226 2%, 1.116 5.4%, 1.527 7.7%, 1.585 8.8%, 1.559 9.8%, 0.937 14.3%, 0.693 16.6%,
    0.657 17.7%, 0.729 19.8%, 1.13 24.5%, 1.201 26.7%, 1.156 28.8%, 0.925 33.4%, 0.882 35.6%, 0.907 37.7%,
    1.069 44.5%, 0.96 53.4%, 1.024 62.3%, 0.986 71.2%, 1); /* the done pop, moved here from .lc-done-pop */

  /* How far a shared-axis step shifts the page. */
  --lc-shift: 24px;
  --lc-dir: 1;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    /* Same keyframes, no distance: slides become cross-fades. Travel becomes a jump plus the landing mark. */
    --lc-shift: 0px;
    --lc-dur-step: var(--lc-dur-layer);
    --lc-dur-travel: 0ms;
  }
}

@theme {
  /* Tailwind utilities ease-move, ease-arrive, ease-leave (k: v4's --ease-* namespace). New names, so Tailwind's own
     ease-in and ease-out keep their meaning. */
  --ease-move: var(--lc-ease-move);
  --ease-arrive: var(--lc-ease-arrive);
  --ease-leave: var(--lc-ease-leave);
}
```

Then:

- `lc-slide` reads `var(--lc-dur-step) var(--lc-ease-move)`.
- `.lc-layer` reads `var(--lc-dur-layer)`.
- `WeekGrid`'s `animate-[lc-rise_180ms_ease-out]` becomes `animate-[lc-rise_var(--lc-dur-enter)_var(--lc-ease-arrive)]`.
- The hourglass `animate(TURN, { duration: 650, … })` reads the token through its existing probe pattern
  (`getComputedStyle`).
- The blanket `animation: none !important` for `::view-transition-*` under `reduce` (theme.css) can then go. The
  tokens already reduce.

#### Conclusion

**What.**

- Motion tokens first.
- Then page transitions with a named, still app bar and a sliding tab pill.
- FLIP for drop, move, undo and re-balance, with a landing mark.
- A container transform from block to card.
- Numbers that count after the person's own action.
- Each has a reduced form that keeps the information: a cross-fade, a jump plus a held mark, or the final value at
  once.

**Why.**

- Material's patterns and Apple's guidance tie motion to a relationship, and WCAG 2.3.3 lets opacity carry that
  relationship when motion is off.
- View transitions need no measuring code for URL changes, but they freeze the page during a server round trip. FLIP
  does not.

**How.**

- `theme.css` (tokens, page and open types).
- `ShellBar.tsx` and `AppBar` (names, per-Link types).
- `index.tsx` (`lc-open` instead of `false` for events).
- A `withFlip` helper beside `build-actions.tsx` in the planner page, `data-key` on blocks in `WeekGrid.tsx` and
  `MonthGrid.tsx`.
- `BudgetPanel.tsx`, `CourseProgress.tsx` and the dashboard tiles for counting.
- **Size:** M in total, shipped as four S steps.

## Concepts for learning-curve

The goal: a visual identity and a motion language that show the plan bending (moves, re-balance, undo), not
decoration. Each concept names its surface, its backing, what it replaces, its risk, its size, the edge it gives over
the products in §2–§4, and what only the owner can decide.

### V1. Kept, skipped, missed: a quiet past with one loud state

Done sessions lose the green strikethrough. They become a thin full-colour mark, a faint fill, a muted title and a
small ✓. Skipped sessions are dashed, with the word. A past session left unticked is the only loud past state: a
hollow ring and **не отмечено** in `--today-ink`. In Russian, missed stops sharing «пропущено» with skipped.

| | |
|---|---|
| **Surface** | Week, Month, List, **Сегодня**, Day |
| **Backing** | Google dims the past "so you can focus on today" (s); Fantastical dims previous days (d); WCAG 1.4.11 and 1.4.3 (d) |
| **Replaces** | `line-through` and `decoration-done` / `decoration-today` in `WeekGrid.tsx`; the 45 % done border (1.07–2.68:1) |
| **Risk** | Missed must not fire for a session still within its grace (the end not yet passed). Uses `o.e < now`, as the List does. |
| **Size** | S |
| **Competitive edge** | Calendars fade by the clock; none of the products read tells kept from missed. This one can, because it is a plan. |
| **Decision** | Owner's question 2 in the review: fade instead of strikethrough? And is missed red or amber? |

### V2. Now is the loudest thing on the page

The running block gets a 2 px ring in its course colour, a lift shadow, a semibold title and **Сейчас · ещё 25 мин**
over the existing progress line. Today's header stops being red (V6), so the now line is the only red line on the
grid.

| | |
|---|---|
| **Surface** | Week, Day, Month (the cell), **Сегодня** |
| **Backing** | Notion's context panel and Outlook's My Day give "next" its own place (d); WCAG 2.2.2 keeps any pulse under five seconds (d) |
| **Replaces** | Plain ink for the running block; red today header competing with the now line |
| **Risk** | Low. The ring must not look like selection, which is `ring-focus`: use the course colour, not blue. |
| **Size** | S |
| **Competitive edge** | Calendars draw a line at now; this one raises the session you should be in. |
| **Decision** | — |

### V3. Day view as the day's agenda

A narrow grid beside an agenda column:

- **Сейчас**;
- the session brief (X7);
- **Дальше** with its countdown;
- **Не отмечено** with tick, skip or move;
- the day against **Больше всего часов учёбы в день**, and the week against 12 h.

| | |
|---|---|
| **Surface** | **План**, Day view |
| **Backing** | Outlook My Day (d), Notion context panel (d), Google Pending tasks (d) |
| **Replaces** | An 850 px bar for a one-hour session |
| **Risk** | Duplicates the side panel at wide widths. In Day view, the side panel's Now/Next folds away. |
| **Size** | M (after X7's brief) |
| **Competitive edge** | Puts the why (goal, module) and the debt (missed) next to the when. No calendar read shows either. |
| **Decision** | Does Day replace the side panel's **Сейчас** while open, or show both? |

### V4. Course colours derived per theme

The stored colour stays as the owner picked it, in `--c-pick`. `--c` becomes the mark colour, under a 0.62 ceiling in
light and a mirror above 0.62 in dark. `--c-text` becomes the text colour. All present consumers read `--c` unchanged
(§3.7).

| | |
|---|---|
| **Surface** | Every course colour: blocks, dots, lanes, bars, chips, the hourglass sand |
| **Backing** | CSS Color 5 relative syntax (d); WCAG 1.4.11 (d); Colorgorical's L\* clamp [25, 85] (d); computed table §3.4 (c) |
| **Replaces** | `--c` as stored in both themes (Gemini 1.39:1 dark, HF LLM 2.95:1 light) |
| **Risk** | The attribute selector `[style*='--c-pick']` is unusual; the JS-side alternative puts the formula in TypeScript. Wide-gamut screens may show more chroma than the sRGB numbers (k). |
| **Size** | S |
| **Competitive edge** | Any colour the person picks stays at 3:1 in both themes. No vendor page read promises that for custom colours. |
| **Decision** | Mirror (Gemini turns light salmon in dark, stays apart from **Личное**) or floor (stays deep red, 7 ΔEOK from **Личное**)? |

### V5. Reserved hues, a colour check, and a better default palette

Red means now and late, green means done, blue means focus. The Calendars dialog and New course show the derived pair
(light and dark) beside the picker. They warn within 12 ΔEOK of a role or 10 of another active course. `PALETTE`
becomes the 8-colour, two-tier set of §3.6, and `freeColor()` picks the farthest free one (C8).

| | |
|---|---|
| **Surface** | Calendars dialog, New course, `palette.ts` |
| **Backing** | Ware's ≤10 (growing-plan §3.6); ColorBrewer subsetting (d); Colorgorical distance and name difference (d); §3.5–§3.6 (c) |
| **Replaces** | A palette whose third colour is `--today` and whose greens sit on `--done` |
| **Risk** | Warnings nag on old courses. Show them only when a colour is picked, never as a banner. |
| **Size** | S–M (with C8) |
| **Competitive edge** | Google now offers 200 custom colours with no word on telling them apart; this one says when two meet. |
| **Decision** | Warn only, or also block a colour equal to a role? |

### V6. Red for now and late only

Today's date header uses ink (bold, a filled ink badge) instead of `--today`. The deadline course's own red stays the
owner's choice, but V5 warns about it. The week bar's red is already limited to the hours past the budget (F4, in the
tree).

| | |
|---|---|
| **Surface** | Week and Month headers, mini month, Timeline's today line |
| **Backing** | `experience-review.md` X4 (five meanings of red); §3.5 |
| **Replaces** | `shadow-[inset_0_2px_0_var(--today)]` and `text-today-ink` on today's header |
| **Risk** | The **выходной** label and the over-limit day chip also use `--today-ink`. They are warnings, so they stay red. |
| **Size** | S |
| **Competitive edge** | One colour, one meaning: red always asks for action. |
| **Decision** | Today in ink, or in the focus blue? |

### V7. Motion tokens

`--lc-dur-*`, `--lc-ease-*`, `--lc-shift` and `--lc-dir` in `theme.css` (§4.5). The reduced-motion block changes the
tokens instead of switching animations off one by one.

| | |
|---|---|
| **Surface** | `theme.css`, then every animation |
| **Backing** | Material motion tokens (d); WCAG 2.3.3 (opacity is not motion) (d); Apple's Reduce Motion fades (d) |
| **Replaces** | Ten literal durations and five easings spread over `theme.css`, `WeekGrid.tsx`, `progress-ring.tsx`, `Hourglass.tsx` |
| **Risk** | Low. Behaviour stays the same until a value changes. |
| **Size** | S |
| **Competitive edge** | Unblocks V8–V11. |
| **Decision** | — |

### V8. Page transitions with a still app bar

Each of the four tabs carries `viewTransition: { types: ['lc-page', 'lc-page-forward' | 'lc-page-back'] }`. The app bar
is named and never animated, and the current tab's pill slides to the new tab. The page steps 24 px in tab order and
cross-fades in 260 ms (R1).

| | |
|---|---|
| **Surface** | `ShellBar.tsx`, `AppBar`, `theme.css` |
| **Backing** | Material shared axis and persistent system bars (d); View Transitions L1/L2 (d); TanStack `viewTransition` (d, source) |
| **Replaces** | A cut between pages |
| **Risk** | Clicks are blocked while it runs. Firefox 144–146 has no types, so it gets a plain cross-fade. |
| **Size** | S |
| **Competitive edge** | Keeps the owner's one-bar rule visible: the bar is the only thing that never moves. |
| **Decision** | Shared axis (a small slide in tab order) or fade through (opacity only)? |

### V9. A block becomes its card

A container transform from a week block or list row to `EventDialog`, from a lane to the **course panel**, and from
**Начать в фокусе** to the **Фокус** glass. It uses the router's transition with an `lc-open` / `lc-close` type that
holds the root still (R2).

| | |
|---|---|
| **Surface** | Week, Month, List, Timeline, Focus |
| **Backing** | Material container transform (d); Chrome's shared-element guide (d) |
| **Replaces** | `viewTransition: false` for an open event (`index.tsx`); cuts to panels and to Focus |
| **Risk** | The card is a top-layer `<dialog>`: prototype first (k). React's `<ViewTransition>` would interrupt the router's, so do not mix them. |
| **Size** | M |
| **Competitive edge** | The card visibly comes from its block, so the eye never loses its place in a 12-course week. |
| **Decision** | — |

### V10. Changes you can watch: drop, move, undo, re-balance

The FLIP helper (R3) around `plan.change`, `plan.changeAll` and `plan.travel`:

- Blocks travel from where they were to where they are, over 200–400 ms by distance.
- A landing ring fades over 700 ms.
- Moves off the visible week leave toward their edge, with a **+N →** chip.
- Undo plays the same path backwards.
- **Применить** in the Reschedule dialog staggers its moves within 600 ms.

| | |
|---|---|
| **Surface** | Week, Month, Timeline lanes, Undo bar, **История**, Reschedule |
| **Backing** | FLIP (d); compositor-only properties (d); Material duration by traversal (d); persistence of change marks (timeline-preview §3.2) |
| **Replaces** | The redraw after every change; `lc-rise` replaying on a moved block |
| **Risk** | Blocks need a stable `data-key` (`keyOf(o)` exists). Interrupt running animations on the next action. Off-screen moves need the edge chip, or they vanish. |
| **Size** | M |
| **Competitive edge** | The heart of the app is the plan bending. Calendars redraw, and no vendor page read documents animating a change into place. Every change here is a discrete, undoable `PlanChange`, so each one can be shown. |
| **Decision** | Does **Применить** animate all moves, or only those in the visible week, with a count for the rest? |

### V11. Numbers that count

Hours, percentages and days tween from old to new over 400 ms, only after the person's own action. The ring and its
number finish together. Screen readers get only the final value.

| | |
|---|---|
| **Surface** | **План** budget panel and line, **Прогресс** tiles and rings, course progress |
| **Backing** | Apple "brevity and precision in feedback" (d); WCAG 2.3.3 (d) |
| **Replaces** | Numbers that jump |
| **Risk** | Counting on every render would be noise. Gate it on an action. |
| **Size** | S |
| **Competitive edge** | The tick that adds an hour is felt, not only read. That ties into X1's reward ladder. |
| **Decision** | — |

### Ranked table

Ranked by the rule in `.claude/skills/planner-scheduling/trajectory.md`: broken first, then what blocks a stated goal,
then trust, then polish. Within a rank, the smaller item that unblocks a bigger one goes first.

| Rank | Concept | Surface | Size | Depends on | Decision |
|---|---|---|---|---|---|
| 1 | V4 Course colours per theme | all | S | — | Mirror or floor |
| 2 | V1 Kept, skipped, missed | Plan | S | — | Fade; missed red or amber |
| 3 | V2 Now on top | Plan | S | V6 for the red | — |
| 4 | V6 Red for now and late | Plan, Timeline | S | — | Today in ink or blue |
| 5 | V7 Motion tokens | `theme.css` | S | — | — |
| 6 | V10 Changes you can watch | Plan, Timeline | M | V7 | Animate all moves or the visible week |
| 7 | V5 Reserved hues, check, palette | Calendars, New course | S–M | V4; C8 | Warn or block |
| 8 | V8 Page transitions, still bar | shell | S | V7 | Slide or fade |
| 9 | V9 Block to card | Plan, Timeline, Focus | M | V7, V8 | — |
| 10 | V11 Counting numbers | Plan, Progress | S | V7 | — |
| 11 | V3 Day view agenda | Plan | M | X7 | Side panel in Day |

- V4 is first because Gemini's marks fail SC 1.4.11 in dark today.
- V1 and V2 answer the review's "the past is louder than the present".
- V10 is the motion that serves re-balance, "the heart of the application"; V7 unblocks it.
- The rename of missed to **не отмечено** is an F-sized fix that can ship with V1.

## Method and limits

### Method

- **The repository.**
  - Docs: `docs/experience-review.md`, `docs/growing-plan-research.md` (§3.6, C8, the format),
    `docs/calendar-timeline-research.md` and `docs/timeline-preview-research.md` (to avoid repeating them).
  - Code: `packages/ui/src/theme.css`, `calendar-color.ts`, `progress-ring.tsx`; `WeekGrid.tsx`, `DoneMark.tsx`,
    `NowNext.tsx`, `BudgetLine.tsx`, `BudgetPanel.tsx` (re-read after it changed in the tree), `UndoBar.tsx`,
    `AgendaList.tsx`, `Hourglass.tsx`, `SandStrip.tsx`, `palette.ts`; `apps/web/src/routes/index.tsx`, `__root.tsx`,
    `shell/ShellBar.tsx`, `router.tsx`.
  - Messages: `packages/i18n/messages/{ru,en,es}.json`.
- **The live plan.** One `GET http://localhost:3000/api/plan` for the calendars and their colours. No other request
  was sent to the app. No MCP tool was called.
- **Installed sources.**
  - `node_modules/.pnpm/@tanstack+router-core@1.171.39/…/src/router.ts` and `link.ts`.
  - `react@19.3.1` (`cjs/react.production.js` exports).
  - `@types/react@19.3.0` (`ViewTransition` typings).
- **Web pages** were read with WebFetch on 2026-12-05. Apple's HIG pages were read through their JSON
  (`developer.apple.com/tutorials/data/design/human-interface-guidelines/<page>.json`).
- **Raw data and source files** were fetched with `curl` into a scratch directory:
  - caniuse: `Fyrd/caniuse/main/features-json/{css-relative-colors,view-transitions,cross-document-view-transitions}.json`;
  - MDN compat data: `mdn/browser-compat-data/main/{css/properties/view-transition-class,
    css/properties/view-transition-group, css/selectors/active-view-transition-type,
    css/selectors/view-transition-group-children, css/types/color, css/at-rules/property, api/Document}.json`;
  - Radix: `radix-ui/website/main/{components/generate-radix-colors.tsx, data/colors/docs/overview/custom-palettes.mdx}`;
  - Material colour utilities: `material-foundation/material-color-utilities/main/typescript/{contrast/contrast.ts,
    blend/blend.ts, hct/hct.ts, dynamiccolor/contrast_curve.ts, utils/theme_utils.ts}`;
  - Material Web: `material-components/material-web/main/{tokens/versions/latest/sass/_md-sys-motion.scss,
    labs/gb/styles/motion/md-motion-tokens-easing.scss}`.
- **The Colorgorical PDF** came through WebFetch as binary and was converted with `pdftotext`. Quotes were taken
  from the text.

### Exact queries (WebSearch)

- `Google Calendar help "reduce the brightness of past events"`
- `Notion Calendar help settings past events dim "past events"`
- `Fantastical Flexibits help "past events" dim OR fade settings calendar`
- `support.google.com calendar "View options" "brightness of past events"` (domain: support.google.com)
- `"Use Dark theme in Calendar" Google Calendar help event colors dark theme`
- `"Reduce the brightness of past events" Google Calendar` (extended)
- `Amie calendar help completed todo calendar event "done" strikethrough OR checkbox docs`
- `Outlook calendar past events dimmed OR faded OR greyed support.microsoft.com new Outlook`
- `Apple Calendar Mac user guide day view event details "Day view" inspector support.apple.com guide calendar`
- `Outlook "My Day" pane calendar day view support.microsoft.com "My Day" upcoming events` (domain:
  support.microsoft.com)
- `Notion Calendar "context panel" OR "upcoming" next meeting "join" menu bar help notion.com`
- `Tableau help "Tableau 10" "Tableau 20" color palette categorical help.tableau.com`
- `Gramazio Laidlaw Schloss 2017 Colorgorical categorical color palettes IEEE TVCG perceptual distance name difference`
- Refused by the session's search budget, so not run:
  - `developer.chrome.com nested view transition groups view-transition-group Chrome 140`
  - `webkit.org blog Safari 18.2 view transitions types view-transition-class cross-document`

### Computation

- **Library.** Python 3 in a scratch venv with `coloraide` 8.17.1 for:
  - WCAG 2.1 contrast;
  - OKLCH conversion;
  - ΔEOK (reported × 100);
  - CSS Color 4 gamut mapping (`oklch-chroma`).
- **Material tones.** `materialyoucolor`, a Python port of Material Color Utilities, for the HCT tones 40 and 80.
- **Tints.** `color-mix(in srgb, <c> p%, <surface>)` was reproduced as an sRGB mix.
- **Worst cases** scanned every in-gamut colour at hue steps of 3° and chroma steps of 0.01, for each lightness.
- **Palettes.** The palette search tried 6 hues × 2 tiers at chroma 0.12–0.14, and 8 hues with fixed or alternating
  tiers. It reports the closest pair and the closest role after the §3.7 derivation, in each theme.

### What could not be accessed, or came only from a secondary source

- **Google's past-event setting.** No Google help page fetched lists it. The settings page lists **View options**
  without its items, and the visibility and view pages are silent or truncated. Its name and place come from search
  excerpts of Zapier, Kopyst and iorad, and Google's 2011 reason from a secondary blog. Hence (s).
- **Google's dark-mode treatment of event colours** is undocumented on the pages read: the colour set, dark theme,
  2024 redesign and 2026 custom colours pages.
- **Apple Calendar.** Neither the Mac user guide pages nor any Apple page read documents past-event fading or what Day
  view shows beside the grid. The community thread redirected to the support home page.
- **Fantastical's views help** (`/fantastical/help/views`) returned 404. The release notes were read to character
  100,000 of 191,812.
- **Notion Calendar and Amie** document nothing about past or done appearance.
- **m3.material.io** pages render only a title to the fetcher. Material's patterns and tokens were read from the
  Android `Motion.md` and Material Web's token source instead.
- **Chrome's nested view transitions post** (`/blog/nested-view-transitions`) returned 404. Nested-group support
  comes from MDN's compat data only.
- **Tableau 20 as light–dark pairs** is a search excerpt of Tableau's blog (403 in the previous research too).
- **Stone, Szafir & Setlur's noticeable-difference model** is known here only as Colorgorical describes it.
- **The search budget** (shared by every agent in the session) ran out after 13 queries. Later sources were reached by
  known URL, or are listed above as not read.

### Limits

- **Contrast is WCAG 2.1's formula.** APCA (which Radix uses) would rank some pairs differently, dark-on-light
  especially. WCAG 2.2 still uses the 2.1 formula.
- **Wide-gamut screens.** The derived colours were gamut-mapped to sRGB. On a P3 screen a browser may show more
  chroma, which shifts contrast slightly (k). Capping chroma (`min(c, 0.16)`) would trade a little colour for
  certainty.
- **The ΔEOK thresholds (10 and 12) are judgement.** They are set from the computed cases here, not from a study of
  1-hour blocks or 9 px dots. Mark size matters, per Stone et al. via Colorgorical.
- **`materialyoucolor` is a port.** Its tones were not cross-checked against Google's TypeScript build.
- **The motion recipes are sketches.** None was run. The top-layer behaviour of a named `<dialog>` in a view
  transition, and the router's timing of `router.invalidate()` within FLIP, need a prototype.
- **Vendor behaviour is as documented on the dates read.** Fantastical changed its dimming in 2026; Google's colours
  were rolling out in mid-2026.

[gcal-q]: https://www.iorad.com/player/2101027/Google-calendar---How-to--reduce-the-brightness-of-past-events-in-Google-calendar-
[gcal-2011]: http://googlesystem.blogspot.com/2011/08/google-calendar-grays-out-old-events.html
[gcal-settings]: https://support.google.com/calendar/answer/6084644?hl=en&co=GENIE.Platform%3DDesktop
[gcal-tasks]: https://support.google.com/calendar/answer/6285327?hl=en
[gcal-colorset]: https://support.google.com/calendar/answer/15619910?hl=en
[gcal-custom]: https://workspaceupdates.googleblog.com/2026/06/custom-event-colors-in-google-calendar.html
[gcal-api]: https://developers.google.com/workspace/calendar/api/v3/reference/colors
[ms-myday]: https://support.microsoft.com/en-us/outlook/calendar/use-my-day-with-to-do-in-outlook
[apple-views]: https://support.apple.com/guide/calendar/icl28064/mac
[fant-settings]: https://flexibits.com/fantastical/help/settings
[fant-notes]: https://flexibits.com/fantastical/releasenotes
[notion-settings]: https://www.notion.com/help/notion-calendar-settings
[amie-tasks]: https://amie.so/documentation/features/tasks
[wcag-1411]: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
[wcag-233]: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
[wcag-222]: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
[css-color-5]: https://drafts.csswg.org/css-color-5/#relative-colors
[mdn-relative]: https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_colors/Relative_colors
[mdn-contrast-color]: https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/contrast-color
[bcd]: https://github.com/mdn/browser-compat-data
[caniuse]: https://caniuse.com/css-relative-colors
[radix-scale]: https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale
[radix-gen]: https://github.com/radix-ui/website/blob/main/components/generate-radix-colors.tsx
[mcu-hct]: https://github.com/material-foundation/material-color-utilities/blob/main/typescript/hct/hct.ts
[mcu-theme]: https://github.com/material-foundation/material-color-utilities/blob/main/typescript/utils/theme_utils.ts
[mcu-blend]: https://github.com/material-foundation/material-color-utilities/blob/main/typescript/blend/blend.ts
[colorbrewer]: https://colorbrewer2.org/learnmore/schemes_full.html
[tableau-help]: https://help.tableau.com/current/pro/desktop/en-us/viewparts_marks_markproperties_color.htm
[colorgorical]: http://gramaz.io/pdf/gramazio-2016-ccd.pdf
[mdc-motion]: https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md
[mw-motion]: https://github.com/material-components/material-web/blob/main/tokens/versions/latest/sass/_md-sys-motion.scss
[hig-motion]: https://developer.apple.com/design/human-interface-guidelines/motion
[hig-a11y]: https://developer.apple.com/design/human-interface-guidelines/accessibility
[vt1]: https://www.w3.org/TR/css-view-transitions-1/
[vt2]: https://drafts.csswg.org/css-view-transitions-2/
[chrome-vt]: https://developer.chrome.com/docs/web-platform/view-transitions/same-document
[ff144]: https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/144
[webkit-182]: https://webkit.org/blog/16301/webkit-features-in-safari-18-2/
[tsr-nav]: https://tanstack.com/router/latest/docs/framework/react/api/router/NavigateOptionsType
[react-vt]: https://react.dev/reference/react/ViewTransition
[flip]: https://aerotwist.com/blog/flip-your-animations/
[webdev-anim]: https://web.dev/articles/animations-guide
