# Look rules

Reviewed: 2026-12-15 at c59a33e0. Prefix: LOOK. Why and how: `docs/visual-system-research.md` (§2.4, §3.4, V1, V4, V6)
and the design `docs/superpowers/specs/2026-12-14-v2-look-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

How course colours are drawn in each theme, how a session's outcome is drawn, and what red means. Gestures and keys
on the grids are in `docs/specs/event-selection.md` and `docs/specs/keys.md`; the time-away layer's tint is in
`docs/specs/time-away.md`.

## Terms

- **stored colour**: the colour a calendar keeps in the plan, as the person picked it.
- **mark**: what says which calendar an event belongs to: a block's left edge, a chip's or a row's dot, a lane, a bar, a legend key.
- **derived colour**: the colour a mark is drawn in, made from the stored colour for the theme in use.
- **outcome**: what became of an event by now: done, skipped, missed, waiting, now or ahead (LOOK-outcome).
- **missed**: a session neither done nor skipped that has ended, once its study day is over.
- **text size step**: one of default, large and larger, which set the root font size to 100 %, 112.5 % and 125 % of the browser's own.
- **waiting**: a session neither done nor skipped that has ended, while its study day lasts.

## Course colours

- **LOOK-mark-contrast** (holds) Every mark is drawn in its derived colour, which keeps at least 3:1 against `--surface` in the light and the dark theme for any stored colour.
  Pin: `packages/ui/src/calendar-color.stories.tsx` "export const EveryMarkKeepsThreeToOne"
- **LOOK-light-ceiling** (holds) In the light theme a stored colour of OKLCH lightness 0.60 or less is drawn as stored, and a lighter one at lightness 0.60 with its own hue and chroma.
  Pin: `packages/ui/src/calendar-color.stories.tsx` "export const TheDerivedColourPerTheme"
- **LOOK-dark-mirror** (holds) In the dark theme a stored colour darker than OKLCH lightness 0.62 is drawn at `1.085 − 0.75 × l`, so the darkest course becomes the lightest, and a lighter one is drawn as stored.
  Pin: `packages/ui/src/calendar-color.stories.tsx` "export const TheDerivedColourPerTheme"
  Yields to: LOOK-red-hue
- **LOOK-stored-kept** (holds) Deriving a colour never changes the stored colour: the plan, the files, the feed, synced calendars and the colour inputs keep it as picked.
  Pin: `packages/ui/src/calendar-color.stories.tsx` "export const TheDerivedColourPerTheme"
- **LOOK-no-raw-colour** (holds) Every mark reads the derived colour through `calendarColor()`; no mark draws a stored colour from a style of its own.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const NoMarkPaintsTheStoredColour"

## Outcomes

- **LOOK-outcome** (holds) An event's outcome is skipped when it is ticked skipped, done when ticked done, now while it runs, and for a session ended unticked waiting while its study day lasts and missed once that day is over; anything else is ahead. The study day is the calendar day, or the evening before for a moment after midnight inside a study window that opened then. Without a clock nothing is missed, waiting or now.
  Pin: `packages/plan-domain/src/core/outcome.test.ts` "a session neither done nor skipped waits for its mark while its study day lasts"
  Pin: `packages/plan-domain/src/core/outcome.test.ts` "a session neither done nor skipped is missed once its study day has ended"
  Pin: `packages/plan-domain/src/core/outcome.test.ts` "a study window past midnight keeps the day open until the window closes"
  Why: the owner, 15 Dec, on the v2 calls, this one named ("go ahead"): a session ended at 23:50 turns red at 00:00 unless a study window crosses midnight.
- **LOOK-parts-fold** (holds) In the day's list, parts of one topic that follow each other stand under its name, said once, each with its number and its time; events between them break the run, so the list reads by the clock.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const LongTopicsKeepTheirPart: Story"
- **LOOK-waiting-neutral** (holds) A waiting session is drawn as ahead, with «ждёт отметки» in grey (`--muted-ink`, 4.5:1 on a block's tint in both themes) where the word for missed would stand (for a screen reader alone in a month chip); it has no red, and it is not in the overdue count, the backlog chips, the missed lanes or the «не сделано» counts.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const TodayKeptSkippedAndWaiting"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AnEndedSessionWaitsUntilItsDayEnds"
  Pin: `packages/plan-domain/src/insights/lanes.test.ts` "a session ended earlier on its own study day waits for its mark: open, not missed"
  Pin: `packages/plan-domain/src/core/outcome.test.ts` "a week counts a session waiting for its mark as not missed until its study day ends"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` ".filter((e) => isMissed(e, now, plan.meta.studyTime))"
  Why: a session ended ten minutes ago read red «не отмечено» while the person was still ticking it (final review, 15 Dec).
- **LOOK-one-missed** (holds) Whatever counts, lists or moves missed sessions asks one test, `isMissed`, which is
  LOOK-outcome: the overdue count, the backlog chips, the missed lanes, a week's tally and Catch-up, whose numbers
  count no waiting session and whose scenarios never move one.
  Pin: `packages/plan-domain/src/insights/replan.test.ts` "catch-up leaves a session that waits for its mark, and takes it up once its study day is over"
  Pin: `packages/plan-domain/src/core/outcome.ts` "export const isMissed"
  Why: Catch-up counted a session ended ten minutes ago as missed and offered to move it while the look drew it
  waiting (re-check of v2, 15 Dec).
- **LOOK-mark-kept** (holds) In every outcome the mark keeps its derived colour at full strength.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const KeptSkippedAndMissed"
- **LOOK-done-quiet** (holds) A done session has a grey title without a strikethrough and a ✓ in the colour of done; in the week its edge is 2 px and its fill 6 %.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const KeptSkippedAndMissed"
- **LOOK-goal-quiet** (holds) A week goal met looks as a done session does: a grey title without a strikethrough and a ✓ in the colour of done.
  Pin: `modules/planner/src/widgets/goal-ladder/ui/GoalLadder.stories.tsx` "export const AMetGoalFadesWithoutAStrikethrough"
- **LOOK-skipped-quiet** (holds) A skipped session has a grey title without a strikethrough and the word for skipped in grey, or, where there is no room, a hollow dot in the course colour; it is never red and never faded by opacity.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthKeptSkippedAndMissed"
- **LOOK-missed-loud** (holds) A missed session has a red ring with «!» in it and the word for missed in red, or the ring alone with the word for a screen reader where there is no room; its title stays in ink, and in the week the mark and the word lead the title line and the block has a red outline.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const KeptSkippedAndMissed"
- **LOOK-missed-shape** (holds) The missed mark has a shape of its own, a ring with «!», which no skipped or course mark has, so missed is not told by colour alone.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const MonthKeptSkippedAndMissed"
- **LOOK-missed-word** (holds) The word for missed differs from the word for skipped in every language: «не отмечено», "not marked", "sin marcar".
  Pin: `packages/i18n/messages/ru.json` ""missed": "не отмечено""
- **LOOK-words** (holds) One word per idea in ru, en and es: a session missed is «не отмечено», "not marked", "sin marcar" (in a list, «не отмеченные»); waiting, «ждёт отметки»; skipped, «пропущено», "skipped", "omitida"; both together, «не сделано», "not done", "no hechas"; re-balancing, **Перепланировать**, "Reschedule", "Reprogramar". «без отметки», «пропущенное» for missed, «Перераспределить» and «Перебалансировка» are in no message; «Догнать план» names the catch-up dialog alone.
  Pin: `packages/i18n/src/words.test.ts` "one word per idea: missed, waiting, skipped, not done and reschedule read the same everywhere"
  Pin: `packages/i18n/src/words.test.ts` "the words that stood for the same ideas are gone from every message"
  Why: «без отметки», «пропущенное» and «не сделано» named overlapping things, and three verbs named one action (final review, 15 Dec).
- **LOOK-lane-skipped** (holds) A timeline lane draws a skipped session apart from a missed one.
  Pin: `packages/plan-domain/src/insights/lanes.test.ts` "a skipped session is skipped, apart from a missed one"

## Red

- **LOOK-red-roles** (holds) Red marks only now (the now line and the **Сейчас** dot), late (a plan past its deadline, hours past the budget or the day limit, a day set off, an error or a warning) and missed; on the week, month, list, year and timeline every red element is a mark that names its role in `data-red`, or an alert.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const RedOnlyForNowLateAndMissed"
- **LOOK-red-contrast** (holds) Red text keeps 4.5:1 on the surfaces and on the tints it sits on (a warning's, a picked row's and a course's fill), text on a red fill keeps 4.5:1, and a red mark keeps 3:1 on every surface, in both themes.
  Pin: `packages/ui/src/red.stories.tsx` "export const RedKeepsItsContrast"
- **LOOK-red-apart** (holds) Both reds stay ΔEOK 0.08 or more from every course colour of the owner's calendars and of a new calendar's palette as drawn, in both themes, and the palette offers no red.
  Pin: `packages/ui/src/red.stories.tsx` "export const RedKeepsClearOfEveryCourse"
- **LOOK-red-hue** (holds) In the dark theme a derived colour of OKLCH chroma above 0.04 whose hue lies within 30° of the dark `--today`'s hue (`--now-hue`, `--now-hue-band`) is drawn at the band's nearer edge with its lightness and chroma; in light no hue is turned.
  Pin: `packages/ui/src/red.stories.tsx` "export const NoCourseTakesTheNowLinesHue"
  Pin: `packages/ui/src/calendar-color.stories.tsx` "export const TheDerivedColourPerTheme"
  Why: the mirror drew the owner's #740f06 as a salmon beside the salmon now line (review of 15 Dec).
- **LOOK-today-ink** (holds) Today's date is marked in ink: a filled ink badge in the week's and the month's header and in the mini month, bold ink in the list and the year, and an ink line on the timeline, the runway and the burn-up.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const TodayIsInk"
- **LOOK-all-day-colour** (holds) An all-day event in the week takes its calendar's colour.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AnAllDayChipWearsItsCalendar"

## Month

- **LOOK-month-counter** (holds) A month chip's part counter is never cut: a day narrower than 10 rem drops the time before the title, and in a day narrower than 8 rem a chip with a counter sets its title on a line of its own, two lines at most, under the mark and the counter.
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const NarrowDaysKeepTheCounterWhole"
  Why: at 1440 px the title shrank to 1 to 3 letters and the counter to «2/», a wrong number (layout audit, 24 Dec).

## Motion

- **LOOK-motion-tokens** (holds) Durations and easings of the calendar's motion come from the motion tokens in
  `theme.css`, and reduced motion changes the tokens: no travel, opacity only.
  Pin: `packages/ui/src/motion.stories.tsx` "export const Tokens"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const ALandingFromTheFormTravels"

## Text size

- **LOOK-text-rem** (holds) Every text size is in rem, so the browser's own default size and the text size step both reach it; the root font size is a percentage, never px, and a layout that holds text (the side columns, the timeline's names column, the week's hour rows) is in rem or follows the root size.
  Pin: `packages/ui/src/text-size.stories.tsx` "export const ScalesTextAndIsRemembered"
  Pin: `packages/ui/src/theme.css` "font-size: 100%;"
  Why: `docs/product-gaps-research.md` §2 row 9 and §8: text was fixed px, so neither the browser's setting nor a larger default font reached it (owner's B2 request, 2026-12-24).
- **LOOK-text-floor** (holds) No text is under 12 px at the default step; an element's own size (`small`, a word set in em beside a larger one) never takes it under that, and only a decorative glyph such as a tick may be smaller.
  Pin: `packages/ui/src/text-size.stories.tsx` "export const ScalesTextAndIsRemembered"
  Pin: `modules/planner/src/shared/ui/MissedMark.tsx` "text-[max(0.75rem,0.85em)]"
  Why: `docs/product-gaps-research.md` §8: 49 nodes at 10 or 11 px on Plan and 101 at 11 px on Progress; 2026-12-24.
- **LOOK-text-size-step** (holds) The text size step is chosen in Settings and in the gear menu, kept per device in this browser, applied from the head before the first paint, and followed by the other tabs; the default step keeps nothing.
  Pin: `packages/ui/src/text-size.stories.tsx` "export const ScalesTextAndIsRemembered"
  Pin: `packages/ui/src/text-size.stories.tsx` "export const OpensAtTheRememberedStep"
  Why: `docs/product-gaps-research.md` §4 row B2 and personas P5 to P9, P11; 2026-12-24.
- **LOOK-text-no-compact** (holds) Density is the text size step alone: there is no compact mode.
  Pin: `packages/ui/src/theme.css` "html[data-text-size='larger']"
  Why: `docs/product-gaps-research.md` Risks row on density: a second density switch would double the states to keep right; 2026-12-24.
- **LOOK-text-grows-whole** (holds) At the larger step and at the default step with a 20 px browser size, the pages have no sideways scroll at 390 px wide, the app bar keeps its four tabs and the gear at 390 px, and an hour of the week is as tall as its text (the row height is multiplied by the root font size over 16 px) while a drag still snaps in minutes of the drawn row.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx` "baseHeight * useRootFontScale()"
  Why: `docs/product-gaps-research.md` §8; checked in a browser on 2026-12-24 (the timeline's names column and its date labels clamp instead of growing).
