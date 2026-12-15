# v2: the calendar list

Date: 2026-12-15. Branch `feat/v2-calendar-list`, off `v2`. Rules: [docs/specs/calendar-list.md](../../specs/calendar-list.md)
(CL).

## The ask

The owner, 15 Dec: "Review UX for calendar lists with its scroll in v2, it looks too odd, and with scrollable labels.
Review from UX designer and usage point of view." Then: "UX is first and user convenient … I like Recommendations,
hence follow them."

This overturns a call of `2026-12-15-v2-final-ux-design.md`: "the filters, scrolling sideways in the free width".

## What was measured

On the v2 build with the review data (7 calendars, labels Google, Cert and Personal, no other calendars), Chromium:

| Window | Filter strip visible | Strip content | What a person sees |
|---|---|---|---|
| 1920 | 562 px | 1750 px | the labels and half of one calendar chip |
| 1440, 1280 | 898 px | 1750 px | the labels and 2 of 7 calendars |
| 1024 | 671 px | 1750 px | the labels and 1 calendar |
| 768 | 717 px | 1750 px | the labels and 1 calendar, above the view switch |
| 390 | 355 px | 1750 px | only the labels, above the view switch |

## Findings

Every one is checked in the running build or in the code; none is a guess.

| # | Finding | Evidence |
|---|---|---|
| F1 | Most calendars are out of sight: a third to a half of the strip shows, a fifth on a phone. | Table above |
| F2 | The widest window shows the fewest: at 1920 the bar is one line, so the strip gets what is left. | 562 px at 1920, 898 px at 1440 |
| F3 | Nothing says the strip scrolls: no scrollbar on a phone, an overlay scrollbar on macOS, no fade, no arrow; a chip is cut at a hard edge. | Screens; `[scrollbar-width:none]` |
| F4 | A mouse wheel does not move it; only a trackpad, Shift + wheel or the hidden scrollbar does. | Wheel 400 px over the strip: `scrollLeft` stays 0 |
| F5 | A filter can be on with nothing in sight saying so: the hidden chip may be off screen, «Показать все» is at 1640 px of 1750, and the header still says «в 7 календарях». | Hid one calendar, looked at the page |
| F6 | Two controls show everything again: «Все» in the labels and «Показать все» after the chips. | `LabelFilter`, `CalendarFilter` |
| F7 | The label switch looks like the view switch (the same `Segmented`), and on a phone and a tablet it stands right above it. | Screens at 390 and 768 |
| F8 | Labels take 416 of 898 px at 1440, and each label here holds one calendar, so it repeats that calendar's "only this". «· 1» reads like a count of something else. | Measured; the plan's labels |
| F9 | One filter, two ways of choosing: labels pick one (radio), chips switch each. Switch one chip off and the label switch has nothing pressed. | Tried it |
| F10 | Bug: a picked label never shows as picked. «Личное» cannot be filtered, so "only Cert" never matches the screen. | Picked «Cert · 1»: no segment pressed |
| F11 | Bug: the «Личное» chip looks like a switch and does nothing. Commit e7278202 meant to keep it out of the filter. | Clicked it: still pressed |
| F12 | The eye means "only this", though an eye says show or hide, which is what the chip itself does. It covers the name's end and is gone on touch, where "only this" is a double tap nobody finds. | `CalendarFilter` |
| F13 | A long name is cut twice, at 26 characters and at the strip's edge; the whole name is only in the eye's tooltip, and on touch nowhere. | `max-w-[26ch]`; screens |
| F14 | 20 Tab stops in the strip before Search and + Событие. | Counted in the DOM |
| F15 | On a phone the switches are 28 to 32 px tall; the phone spec asks 44 px for what a finger presses. | Measured at 390 |
| F16 | A screen reader hears the labels as a group and then a flat run of buttons: the chips' name sits on a `div` without a role. | Accessibility tree |
| F17 | Two kinds of "hide": the filter (this browser) and «Скрыть» in the Calendars dialog (the whole plan, every view). The help text has to tell them apart. | `calendar_hide`, `help_calendars` |
| F18 | With a calendar app connected, its calendars make the same strip longer still. | `OtherChips` |
| F19 | A reload keeps a switched-off chip but drops a label pick or "only this", so a mixed filter comes back half undone. | `useHiddenCalendars`: `solo` is not stored |

## How other apps do it

| App | Pattern | What to take |
|---|---|---|
| Google Calendar (web) | A sidebar list, «My calendars» and «Other calendars», a checkbox in the calendar's colour; "Display this only" in a row's menu, with no one-click way back. | Colour checkboxes; a visible "only"; and a way back, which Google lacks |
| Apple Calendar (Mac) | A calendar list in a sidebar the toolbar shows or hides, grouped by account; ⌘-click a checkbox switches them all. | A list behind one toolbar control |
| Apple Calendar (iPhone) | «Calendars» at the bottom opens a sheet: the list with checks and Show All. | On a phone, one button and a full list |
| Outlook | A calendar list in the left pane with groups; «Show all calendars» per group. | Groups when calendars are many |
| Fantastical | Calendar sets: named sets of calendars switched from one menu, with the calendars of a set ticked inside. | Labels as quick sets, not a second filter |
| Notion Calendar | A sidebar list; an eye per calendar hides it, struck through when hidden. | An eye means hidden; not for "only" |

Research behind it: NN/g finds horizontal scrolling on the desktop draws negative responses and that even arrows go
unnoticed; Baymard finds filters in a horizontal bar hide their options, and that sites should show an overview of the
filters that are on.

## Options

| Option | For | Against | Mark |
|---|---|---|---|
| **A. One «Календари» button and a list in a popover** | Every calendar at full name, any count; one Tab stop; the bar has room; a filter that is on shows in the button | One more press to switch a calendar | **Recommended** |
| B. A calendar list always open in the side column | Glanceable, like Google and Apple on the desktop | Costs ~240 px of the week on every screen; the column already holds «Дальше» and the week; a phone needs A anyway | Later, as "pin the list", if asked |
| C. Calendar sets in a menu (Fantastical) | Fast between fixed groups | Labels here hold one calendar each; a set editor is more than 7 calendars need | No; its idea lives in A's label picks |
| D. Keep the chips, wrap them | No new control | 7 course names wrap to 3 lines at 1440: the week loses about an hour of height | No |
| E. Keep the strip, add fades, arrows and wheel scrolling | Smallest change | NN/g: arrows go unnoticed; F5 to F19 stay | No |

## Per finding, the options and the pick

| # | Options | Pick (all from A) |
|---|---|---|
| F1, F2, F13, F18 | A popover list; a sidebar; wrapping chips | A vertical list in a popover: full names wrap, no width limit, other calendars a section of it |
| F3, F4 | Fades and arrows; wheel scrolling; no sideways scroll | No sideways scroll. A long list scrolls down inside the popover, which a wheel and a finger expect |
| F5 | A notice on the grid; the button shows the filter; chips of what is hidden | The button: its dots are the calendars shown, it reads «Календари · 5 из 7», and a ✕ beside it shows all in one press |
| F6 | Keep both; keep one | One «Показать все», in the popover's head and as the button's ✕ |
| F7, F8, F9 | A segmented switch; label groups with a group checkbox; label quick picks | Quick picks in the popover's head («Только: Google · Cert · Personal · Без метки»), pressed when exactly those calendars are on, a second press shows all; no counts |
| F10 | Count «Личное» in; leave it out of the match | The match ignores calendars the filter cannot switch |
| F11 | Disabled switch; a row with a lock | «Личное» is a row with a lock and «всегда на календаре», not a control |
| F12 | Keep the eye; a menu; a word | A «Только» button at the row's end: shown under the pointer and with the focus, always on touch. Alt + click on a row too |
| F14, F16 | Roving focus; one button | One Tab stop, the button; inside, a dialog of checkboxes and buttons, Escape closes and the focus goes back |
| F15 | Bigger chips; rows | Rows 36 px tall, 44 px where the pointer is coarse |
| F17 | Rename one; say it where they meet | The popover is the filter; its footer says «Ещё N скрыты в плане» when the plan hides any, beside «Управлять календарями…» |
| F19 | Store nothing; store all; store toggles only | Store every state of the filter: what a person sees after a reload is what they left |

## The design

```
Bar:  [ ●●●●● Календари ⌄ ]                       filtered: [ ●●● Календари · 5 из 7 ⌄ ][✕]

      ┌──────────────────────────────────────────────┐
      │ Календари                      Показать все  │
      │ Только:  [Google] [Cert] [Personal] [Без метки]│
      │ ──────────────────────────────────────────── │
      │ [■] Certified Partner Specialist:      Только│
      │     Gemini Agent Development                 │
      │ [■] Hugging Face: LLM Course                 │
      │ [□] Hugging Face: AI Agents Course           │
      │ [■] Practical Python                         │
      │ [■] AI Journey                               │
      │  🔒 Личное · всегда на календаре             │
      │ [■] Testable Quizzy                          │
      │ Другие календари ─────────────────────────── │
      │ [■] Work · Outlook                           │
      │ ──────────────────────────────────────────── │
      │ Управлять календарями…    Ещё 1 скрыт в плане│
      └──────────────────────────────────────────────┘
```

- **The button** stands where the strip stood. Dots: the calendars shown, in order, at most five. A filter that is on
  gives it the focus colour's ring, the count «5 из 7», and the ✕ button after it («Показать все»). In the icons-only
  mode the word goes and the dots stay.
- **The popover** (`Popover` of `@lc/ui`, a dialog): opening puts the focus on its first control; a checkbox or a
  pressed button and «Показать все» keep it open; «Управлять календарями…» closes it; Escape, a click outside and Tab
  past the end close it. It is at most 520 px tall, cut to the room on the side it opens to, and scrolls inside.
- **A row** is a label around a checkbox drawn in the calendar's colour (filled when on, a ring when off, the way the
  chip's dot was), the full name wrapping, and «Только» at the end.
- **Order:** the plan's calendar order, as the dialog sets it; other calendars after, as a section with its own head.
- **The bar's lines:** a selection's bar lies over the slot and needs about 350 px, so the slot asks that room. From
  `md` it shares the actions' line: on a tablet the bar is three lines instead of four. On a phone, where + Событие
  and ⋮ leave about 200 px beside them, it keeps a line of its own, now under the view switch instead of above it.

## Review

One review of the branch, its code and the running build at five widths, found these; all are fixed and the fixes
have stories.

| # | Finding | Fix |
|---|---|---|
| R1 | Alt + click on a row's box left the calendar alone and then switched it off too | The box's change is skipped under Alt; CL-alt-click |
| R2 | On a phone the list ran off the screen: the fallbacks never flipped both ways, and from the middle of the screen neither side had room for it | Every flip, the side with the most height, and the panel's height cut to that side's room, so it scrolls inside (`Popover`) |
| R3 | The filtered button's border colour lost to the trigger's own border class | A focus-coloured ring instead |
| R4 | With every course labelled, «Без метки» still showed and hid every course; so did a label on «Личное» alone | Picks are built from the switchable calendars; CL-label-picks |
| R5 | ✕ left the focus on the page's start | The focus moves to the button; CL-says-filtered |
| R6 | The button, ✕, picks, «Только» and «Показать все» were 27 to 36 px on a touch screen | 44 px where the pointer is coarse |
| R7 | A light colour of another app's calendar would leave its box and tick near invisible | Its rows take the theme's derived colour, like a course; a story measures 3:1 for Google's banana in both themes |
| R8 | The picks were announced by name only | Their group is named «Показать только календари с меткой» |
| R9 | «Показать все» in the list closes it, a second press on a pick keeps it open | It keeps the list open too, `aria-disabled` so the focus stays on it (CL-show-all) |
| R10 | At 1440 the list opened leftward, past the page's column | It lines up with the button's start (`align="start"`) |
| R11 | The command palette offered «Показать все» for ids of calendars gone from the plan | It counts calendars on screen only |

## Calls made in this design

The owner, 15 Dec, on the calls below: "All decisions should follow best recommended option." Each call is the
option the research recommends; the cost is what undoing it would take.

| Call | Cost if wrong |
|---|---|
| A popover, not a sidebar list (option B) | A "pin to the side column" mode on top of the same list |
| Label picks in the popover's head instead of label groups with a group checkbox | Group heads instead of the pick row; the list component already takes sections |
| No counts on the label picks | One string per pick |
| Double click on a calendar no longer means "only this"; «Только» and Alt + click do | One handler on the row |
| «Показать все» and the ✕ show every calendar of the list, another app's too, and the button counts them all: a filter that is on always shows (Baymard) | Pass no `others` to the button and reset the plan's only |
| «Показать все» leaves the list open, as every other switch of it does and as Apple's iPhone sheet does | Drop `data-keep-open` |
| Every popover's panel is cut to the room on the side it opens to and scrolls inside | Drop the `--room` measure from `Popover` |
| Every filter state is remembered per browser, "only this" and label picks included | Leave `solo` unstored again |
| The button's dots show at most five calendars | One constant |
| On a phone the button keeps a line of its own, so a selection's bar (about 350 px) fits over it; the phone's bar stays four lines | Share the actions' line and shorten the selection bar on a phone |
| The list keeps the plan's calendar order, set in the Calendars dialog; it does not sort | A sort in the list |
