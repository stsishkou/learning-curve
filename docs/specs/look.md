# Look rules

Reviewed: 2026-12-14 at 84643b8. Prefix: LOOK. Why and how: `docs/visual-system-research.md` (§2.4, §3.4, V1, V4, V6)
and the design `docs/superpowers/specs/2026-12-14-v2-look-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

How course colours are drawn in each theme, how a session's outcome is drawn, and what red means. Gestures and keys
on the grids are in `docs/specs/event-selection.md` and `docs/specs/keys.md`; the time-away layer's tint is in
`docs/specs/time-away.md`.

## Terms

- **stored colour**: the colour a calendar keeps in the plan, as the person picked it.
- **mark**: what says which calendar an event belongs to: a block's left edge, a chip's or a row's dot, a lane, a bar, a legend key.
- **derived colour**: the colour a mark is drawn in, made from the stored colour for the theme in use.
- **outcome**: what became of an event by now: done, skipped, missed, now or ahead.
- **missed**: a session neither done nor skipped whose end is at or before now.

## Course colours

- **LOOK-mark-contrast** (planned) Every mark is drawn in its derived colour, which keeps at least 3:1 against `--surface` in the light and the dark theme for any stored colour.
  Open: the design, task 3
- **LOOK-light-ceiling** (planned) In the light theme a stored colour of OKLCH lightness 0.60 or less is drawn as stored, and a lighter one at lightness 0.60 with its own hue and chroma.
  Open: the design, task 3
- **LOOK-dark-mirror** (planned) In the dark theme a stored colour darker than OKLCH lightness 0.62 is drawn at `1.085 − 0.75 × l`, so the darkest course becomes the lightest, and a lighter one is drawn as stored.
  Open: the design, task 3
- **LOOK-stored-kept** (planned) Deriving a colour never changes the stored colour: the plan, the files, the feed, synced calendars and the colour inputs keep it as picked.
  Open: the design, task 3
- **LOOK-no-raw-colour** (planned) Every mark reads the derived colour through `calendarColor()`; no mark draws a stored colour from a style of its own.
  Open: the design, task 4

## Outcomes

- **LOOK-outcome** (planned) An event's outcome is skipped when it is ticked skipped, done when ticked done, missed when it is a session whose end is at or before now, now while it runs, and ahead otherwise; without a clock nothing is missed or now.
  Open: the design, task 5
- **LOOK-mark-kept** (planned) In every outcome the mark keeps its derived colour at full strength.
  Open: the design, tasks 8–10
- **LOOK-done-quiet** (planned) A done session has a grey title without a strikethrough and a ✓ in the colour of done; in the week its edge is 2 px and its fill 6 %.
  Open: the design, tasks 8–10
- **LOOK-skipped-quiet** (planned) A skipped session has a grey title without a strikethrough and the word for skipped in grey, or, where there is no room, a hollow dot in the course colour; it is never red and never faded by opacity.
  Open: the design, tasks 8–10
- **LOOK-missed-loud** (planned) A missed session has a red hollow ring and the word for missed in red, or the ring alone with the word for a screen reader where there is no room; its title stays in ink.
  Open: the design, tasks 8–10
- **LOOK-missed-word** (planned) The word for missed differs from the word for skipped in every language: «не отмечено», "not marked", "sin marcar".
  Open: the design, task 6
- **LOOK-lane-skipped** (planned) A timeline lane draws a skipped session apart from a missed one.
  Open: the design, task 11

## Red

- **LOOK-red-roles** (planned) Red marks only now (the now line and the **Сейчас** dot), late (a plan past its deadline, hours past the budget or the day limit, a day set off, an error or a warning) and missed.
  Open: the design, tasks 8–11
- **LOOK-today-ink** (planned) Today's date is marked in ink: a filled ink badge in the week's and the month's header, bold ink in the list, the mini month and the year, and an ink line on the timeline, the runway and the burn-up.
  Open: the design, tasks 8–11
- **LOOK-all-day-colour** (planned) An all-day event in the week takes its calendar's colour.
  Open: the design, task 8
