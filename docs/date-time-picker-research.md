# Date and time pickers in the desktop window: research

8 December 2026 (sources read 8–9 December), at `1f3d67a`. This note looks at what the macOS WebKit view in the
desktop window (`apps/desktop`) does with `<input type="date">` and `<input type="time">`. It then asks whether the
planner should swap its native inputs for a picker library, and which one. WebKit source was read at
[`89ae82d`][wk-commit] (main, 8 December), Chromium at `83d5c61`, and npm data came from the registry and Bundlephobia
on 8 December. Nothing was installed or built. The installed bundle was not run: only its `Info.plist` was read.

Legend: **(d)** means the claim was read in the linked source, document or tracker. **(u)** means it is an inference or
was not reproduced, so check it by hand (see Open questions).

## What we had

- The planner uses native inputs styled with `INPUT` from `packages/ui/src/field.ts`. Their values are strings:
  `YYYY-MM-DD` for dates and `HH:mm` for times. Event times use `step={900}` (15 min), and `StudyTimeEditor` uses
  `step={1800}`. The inputs are in `EventForm`, `EventMoveTo`, `NewCourseDialog`, `CountdownDialog`, `DaysOffDialog`
  (a from/to pair), `RescheduleDialog`, `StudyTimeEditor` and `CoursePanel`. Almost all of them sit inside the kit's
  `Modal`, which is a native `<dialog>` opened with `showModal()`.
- "Jump to date" in `PlannerToolbar.tsx` (~148–163) is a hidden date input: `opacity-0`, `size-px`,
  `pointer-events-none`, `tabIndex={-1}`. The title button opens it with `showPicker()`.
- Eight story files drive these fields, mostly with `fireEvent.change`. `RescheduleDialog.stories.tsx` finds its
  fields with the selector `input[type="date"]` and checks them with `toHaveValue`. The browser tests
  run in Chromium only (`apps/stand/vitest.config.ts`, `instances: [{ browser: 'chromium' }]`), so no test has ever
  rendered these fields in WebKit.
- The owner's report (8 December): "No calendar and time icons, time selector is missing." Chrome draws a calendar
  icon and a clock icon, and opens a picker for both.

## 1. What WebKit on macOS does with the native inputs

**Short answer.** This is not a WKWebView fault. Safari draws the same thing, because the code is in WebKit itself.
WebKit never draws a calendar or clock icon. A date field still opens a small calendar when it is clicked, and that
calendar needs nothing from the host app. A time field has no picker at all, and Apple says this is intentional. So
the date calendar can be kept, and given an icon of our own. A time selector cannot come from the native input in
WebKit.

| Behaviour | Chrome (Blink) | WebKit on macOS (Safari and WKWebView) |
|---|---|---|
| Field | Editable segments | Editable segments. `DateTimeInputsEditableComponentsEnabled` is on by default for Mac WebKit ([prefs][wk-prefs-editable], [shadow tree][wk-shadow]) (d) |
| Icon | A `PickerIndicatorElement` is added to every date/time field ([source][cr-indicator]) and styled as `::-webkit-calendar-picker-indicator` ([UA sheet][cr-css]) (d) | None. The UA sheet styles only the value and the edit segments ([html.css][wk-html-css]), plus the datalist button `::-webkit-list-button` ([html.css][wk-list-button]). The pseudo-element registry has no calendar indicator ([registry][wk-pseudo]). Icons for date and time fields under `appearance: base` (`::picker-icon`) are only a filed bug: [305900][b305900], NEW (d) |
| Date popup | Its own calendar | A click fires `DOMActivate`, which calls `showPicker()`. So do Space in a segment and a script's `showPicker()` ([source][wk-activate]). WebKit's own page client builds the popup ([PageClientImplMac][wk-pageclient]), so no `WKUIDelegate` is involved. The popup is an `NSDatePicker` in clock-and-calendar style, year-month-day only, in a 139 × 148 pt child window ([source][wk-picker-mac]). It shipped with [214946][b214946] (2020). "Safari date picker is too small" is open: [299353][b299353] (d) |
| Time popup | A picker, as the owner sees it | None. `TimeInputType` overrides `handleDOMActivateEvent` and `showPicker` with empty bodies ([source][wk-time]). A request to use NSDatePicker's time elements was closed WONTFIX: "This is an intentional design decision on macOS" ([261744][b261744], 2023). Time editing came in as segments only ([216188][b216188]) (d) |
| `showPicker()` | Date and time, Chrome 99+ ([BCD][bcd-input]) | Date: works from Safari 17.4 ([BCD][bcd-input]; fixed in [257308][b257308]). It needs a user gesture ([source][wk-showpicker]). Time: the method exists and throws nothing, but it opens nothing ([source][wk-time]) (d) |
| `step` | Arrow keys on the minute segment move by the step ([source][cr-step]) (d) | Arrow keys always move by 1 ([source][wk-step]). `step` only affects validity and whether a seconds segment shows ([source][wk-seconds]) (d) |
| Language of the field | The browser's UI locale (u) | `defaultLanguage()`, which is the macOS preferred-language list ([LanguageCF][wk-language]). The page's `lang` is ignored because `LangAttributeAwareFormControlUIEnabled` defaults to false ([Settings.yaml][wk-settings-lang], [Document.cpp][wk-doc-locale]). The format is built from that language tag ([LocaleCocoa][wk-locale-cocoa]) (d). So with English (US) as the first macOS language, a time field likely shows AM/PM (u) |
| Language of the calendar popup | — | WebKit sets no locale on the `NSDatePicker` ([source][wk-picker-mac]), so the app's current locale applies. Apple says that when an app supports only English, `NSLocale.current` returns an English locale ([NSLocale.current][apple-locale]) (d). The installed bundle declares `CFBundleDevelopmentRegion` English and no localizations (read from its `Info.plist`). So in the window the calendar is likely English even on a Russian system, while Safari's follows the system. **This is the one WKWebView-specific difference found** (u) |
| Closing | — | The popup closes when the input loses focus ([source][wk-blur]). Choosing a date does not close it ([source][wk-choose]). A popup opened on an input that never had focus does not close on a click elsewhere ([261743][b261743], NEW). Escape closes only a popup opened from the keyboard ([261873][b261873], NEW). The toolbar's hidden, never-focused input fits that case, so its calendar may stick (u) |
| Dark mode | — | The popup follows the page's `color-scheme` ([params][wk-params], [picker][wk-dark]) (d) |

**Tauri and wry.** The bundle uses `tauri` 2.13.0 and `wry` 0.58.2 (`Cargo.lock`). No Tauri or wry setting touches
date or time controls. A search of both trackers on 8 December found no report about them ([tauri][tauri-search],
[wry][wry-search]). Neither of the two WebKit switches named above is exposed by wry or Tauri (u). Turning either
would add neither an icon nor a time picker, because one changes only how the field is drawn and the other only its
language (d). The shell could change only the calendar's language, through the bundle's localizations (u).

**Verdict.** Native date inputs can be kept: add a visible calendar button that calls `showPicker()`. The calendar
stays small and in the system's or app's language, not the planner's. Native time inputs are a dead end for a time
selector in WebKit on macOS. They also cannot promise 24-hour time, because their format follows the system language.

## 2. Native inputs on iOS Safari and on touch

- A date field opens an inline calendar, and a time field opens wheels ([WKDateTimeInputControl][wk-ios]) (d). That
  source sets no minute interval, so the wheels likely list every minute whatever `step` says (u). The wheels do not
  wrap around, and Apple says that is iOS, not WebKit ([298218][b298218]) (d).
- `showPicker()` does nothing on iOS for date or time ([BCD][bcd-input], [268114][b268114]) (d).
- The phone cannot reach the planner yet (`docs/phone-reach-research.md`, §1). When it can, the native pickers are the
  best touch controls available. Section 4 and the costs in section 5 say what each option loses there.

## 3. The libraries

Facts from the npm registry and Bundlephobia (min+gzip of the package's entry with its dependencies, not its peers)
on 8 December. "Open" is the GitHub repo's open issues plus PRs, which counts the whole monorepo where there is one.

| Library | Latest (date) | Licence | React 19 | Open | Size (gzip) and what it pulls in |
|---|---|---|---|---|---|
| [React Aria Components][npm-rac] | 1.23.0 (2 Dec 2026) | Apache-2.0 | peer `^19` | 722 | Per export: DatePicker 33.7 kB, DateRangePicker 33.2, DateField 41.1, TimeField 36.0, Calendar 25.0, RangeCalendar 26.2, ListBox 27.8, Popover 21.9 ([Bundlephobia][bp-rac]). These share most of their code, so a set costs well under the sum (unmeasured). Pulls in `react-aria`, `react-stately`, `@internationalized/date`, `/string`, `/number` |
| [react-day-picker][npm-rdp] (also `@daypicker/react`) | 10.0.2 (30 Sep 2026) | MIT | `>=16.8` | 30 | 19.8 kB, including `date-fns` and `@date-fns/tz` ([Bundlephobia][bp-rdp]) |
| [Ark UI][npm-ark] / [Zag date-picker][npm-zag] | 5.40.1 (23 Nov) / 1.49.1 (7 Dec) | MIT | `>=18` | 4 / 7 | Zag date-picker 31.5 kB, plus `@zag-js/react` and `@internationalized/date` (11.1 kB whole) ([Bundlephobia][bp-zag]) |
| [Base UI][npm-base] | 1.9.0 (9 Oct) | MIT | `^19` | — | No date or time component (below) |
| [Mantine Dates][npm-mantine] | 9.9.0 (4 Dec) | MIT | peer `^19.2` | 113 | 33.1 kB, plus `@mantine/core` (204 kB for the whole package), `@mantine/hooks` and `dayjs` ([Bundlephobia][bp-mantine]) |
| [MUI X Date Pickers][npm-muix] | 9.19.0 (3 Dec) | MIT; ranges need Pro | `^19` | 1230 | 58.9 kB, plus peers `@mui/material`, `@emotion/react`, `@emotion/styled` and a date library ([Bundlephobia][bp-muix]) |
| [react-datepicker][npm-rdpk] | 9.1.0 (19 Dec 2025) | MIT | `^19` | 94 | 45.0 kB, including `date-fns` and `@floating-ui/react` ([Bundlephobia][bp-rdpk]). Last push to main: 2 Apr 2026 |
| [react-calendar][npm-rcal] + [react-time-picker][npm-rtp] | 6.0.1 (7 Apr) + 8.1.0 (28 Jul) | MIT | `^19` | 25 / 9 | 7.9 + 9.8 kB ([Bundlephobia][bp-rcal]) |
| [antd][npm-antd] (`@rc-component/picker` 1.18.0) | 6.7.3 (7 Dec) | MIT | `>=18` | — | Picker 36.7 kB, plus antd's CSS-in-JS. The older `rc-picker` stopped at 4.11.3 (Feb 2025) |
| [HeroUI v3][npm-heroui] | 3.2.9 (8 Dec) | Apache-2.0 | `>=19` | — | Styled React Aria. Peers: `react-aria-components ^1.23`, `tailwindcss >=4`. Adds its own theme, `@heroui/styles` |

| Library | Value model | Time picker | ru / en / es and week start | Range | Accessibility | Styling with Tailwind 4 |
|---|---|---|---|---|---|---|
| React Aria | `CalendarDate`, `Time`: `parseDate('2022-02-03')` round-trips through `toString()`. `parseTime('09:45')` gives back `'09:45:00'` ([CalendarDate][rac-cd], [Time][rac-time]). No `Date` and no zone | `TimeField`: segments with `hourCycle={24}`, but no step. The docs suggest validating `minute % 15` ([TimeField][rac-tf]), and a step was closed as not planned ([#4410][rac-4410]). No list popup | Formats with `Intl`. It ships 34 sets of strings, including ru-RU, en-US and es-ES ([intl files][rac-intl]). Locale comes from `I18nProvider`; `firstDayOfWeek="mon"` ([DatePicker][rac-dp]) | `DateRangePicker`, `RangeCalendar` | Calendar follows the ARIA grid pattern. Segments are labelled. It was tested with mobile screen readers ([blog][rac-blog]). Segments are `spinbutton`, and `textbox` on iOS for VoiceOver ([source][rac-segment]). Open: VoiceOver's VO+arrows do not step a segment ([#8591][rac-8591]) | Headless. Uses `className`, render props and `data-*` states. A Tailwind 4 plugin exists, and there are Tailwind examples ([styling][rac-styling]) |
| react-day-picker | `Date`, or `TZDate` with a `timeZone` prop ([time zone][rdp-tz]) | None: "DayPicker does not include a built-in time picker". Its example uses `<input type="time">` ([guide][rdp-time]) | `date-fns` locales. The ru and es locales carry translated ARIA labels ([ru.js][rdp-ru]). Week start via `weekStartsOn` ([locale][rdp-locale]) | `mode="range"` | Follows the APG date picker. The app adds the dialog and the live region ([guide][rdp-a11y]) | Default CSS or `classNames`. shadcn styles it with Tailwind |
| Ark / Zag | `DateValue` from `@internationalized/date`. `timeZone` defaults to `'UTC'` ([Ark][ark-dp]) | None, only `setTime` ([Zag][zag-dp]) | `locale`, `startOfWeek` | `selectionMode="range"` | A keyboard table. No APG claim ([Ark][ark-dp]). The picker's input is free text parsed by `parse`. A segmented Date Input exists since March 2026 ([Ark][ark-di]), and its segment labels were English-only until a recent fix ([changelog][ark-changelog]) | Headless, with `data-part` attributes |
| Base UI | — | — | — | — | No date, calendar or time export in 1.9.0. Calendar was taken out of the public API ([#4505][base-4505]), and the pickers issue is open ([#1709][base-1709]). There, a contributor guesses they will be paid "Base UI Plus" (u) | — |
| Mantine | Strings `YYYY-MM-DD` and `YYYY-MM-DD HH:mm:ss`, with no zone ([getting started][mantine-start]) | `TimePicker`: `HH:mm` strings, 24 h, `minutesStep`, a dropdown of hours and minutes ([TimePicker][mantine-time]) | `dayjs` locales; `DatesProvider` `firstDayOfWeek` | `type="range"`, a tuple of strings ([DatePickerInput][mantine-range]) | Labels for each time input | Needs `@mantine/core` and its stylesheet: a second design system |
| MUI X | The adapter's object, e.g. dayjs | `TimePicker`: `ampm`, `minutesStep`, `timeSteps` ([API][muix-api]) | Through the adapter library | Range pickers are Pro, "Requires a commercial license" ([overview][muix]) | — | Material UI and Emotion |
| react-datepicker | `Date`; zones left to `date-fns-tz` ([README][rdpk-readme]) | `showTimeSelect`, a list at `timeIntervals` (default 30) | `registerLocale` with `date-fns` locales | `selectsRange` | Keyboard list in the README | Its own CSS file |
| react-calendar + react-time-picker | `Date`; the time picker also takes `'22:15:00'` | Segments plus a clock face. No step, only `maxDetail` ([README][rtp-readme]) | `Intl`; `calendarType="iso8601"` starts weeks on Monday ([README][rcal-readme]) | `selectRange` | The author: "consider using native time input instead. It's more accessible … and works better on mobile" ([README][rtp-readme]) | Its own CSS |
| antd | dayjs | `TimePicker` with `minuteStep` and `format` ([docs][antd-time]) | `ConfigProvider` | `RangePicker` | — | antd's CSS-in-JS |

**shadcn/ui** is not a package. Its Calendar is react-day-picker in the Radix and Base flavours, and React Aria's
`Calendar` in the new "aria" flavour ([source][shadcn-aria]). The Date Picker is "a composition of the `<Popover />` and
the `<Calendar />`" ([docs][shadcn-dp]). Its time examples use `<input type="time" step="1">` ([source][shadcn-time]).
So shadcn brings back exactly the WebKit gap the owner reported.

**Known WebKit and iOS issues.** React Aria: the open VoiceOver issue above ([#8591][rac-8591]). Also, a popover
renders under a native modal `<dialog>`, because it portals to `body` and the dialog is in the top layer. The fix is to
portal into the dialog ([#4183][rac-4183], [`UNSAFE_PortalProvider`][rac-portal]), which this kit's `Modal` would
need. react-day-picker: Safari and iOS reports, all closed (e.g. [#2589][rdp-2589]). Ark: a closed Safari report of a
picker inside a dialog ([#3268][ark-3268]). Searches of the other trackers found nothing specific to WebKit (u).

**Testing.** React Aria's `DatePicker` and `DateField` render a hidden native `<input type="date">`. It is
`aria-hidden` and `tabIndex=-1`, and it is kept out of form submission. Its `change` event sets the field's value
([source][rac-hidden]). So `fireEvent.change` with `'2027-02-16'` still works on date fields, but the stories have to
find that input inside the field, not by its label. `TimeField` has no such input, so time tests type into the
`spinbutton` segments. React Aria's test utilities have no date pattern ([testing][rac-testing]). react-day-picker:
pick a day by its button's label. That label comes from the locale, so a test has to build it the same way.

## 4. A hybrid

- **A native field plus our own popovers.** Keep `<input type="date">` and `<input type="time">`. Add a calendar
  button that opens react-day-picker in the kit's `Popover`, and a clock button that opens a list of slots at the
  field's step. Nothing in the libraries is needed for the time list. This is the runner-up below.
- **A library field on a fine pointer, the native input on a coarse one.** None of the libraries does this for you.
  MUI switches between its own two variants on `@media (pointer: fine)` ([API][muix-api]), and its mobile variant is
  not native. React Aria's hidden native input is for autofill, not a fallback. A switch on pointer type is not a
  check for the desktop window, which has a fine pointer like any Mac browser, so it keeps the window's rule
  (`.claude/skills/planner-window/SKILL.md`). But it doubles the code paths and the tests. Leave it until the phone
  reaches the server.

## 5. Recommendation

**Switch. Use React Aria Components, wrapped once in `@lc/ui`, and build the time-slot list ourselves.**

The kit gets a `DateField` (segments plus a calendar button), a range form for `DaysOffDialog` and
`RescheduleDialog`, a `TimeField` (segments, 24 h, plus a clock button that opens a list of slots at the field's
step), and a bare `Calendar` for "jump to date". The wrapper takes and returns the strings the modules already use.
The conversion is one line each way: `parseDate(v)` and `toString()`, `parseTime(v)` and `toString().slice(0, 5)`.
The locale comes from `getLocale()`, with `firstDayOfWeek="mon"` and `hourCycle={24}`. The calendar opens in the kit's
own `Popover`, which uses the native top layer and so sits above a modal `<dialog>`. React Aria's `DatePicker` popover
would need `UNSAFE_PortalProvider` to do the same. Confirm that choice in a spike.

Why:

1. **One behaviour everywhere.** Safari, the desktop window, Chrome and Firefox all show the same icon, calendar and
   time list. The web app does not learn what it runs in.
2. **The planner's locale, not the system's.** Month and day names, segment order, Monday and 24 hours all come from
   ru, en or es, as `CLAUDE.md` asks. Native fields follow the macOS language (section 1).
3. **No `Date`.** `CalendarDate` and `Time` are plain values with ISO strings, so they fit Europe/Minsk wall-clock
   strings with no zone glue.
4. **Ranges and accessibility come built in.** It has the strongest documented record of the candidates (section 3).
   The APG date picker keys are in `docs/calendar-timeline-research.md` §3.2.
5. **Headless, kept up and widely used.** It styles with Tailwind data attributes. Adobe shipped 12 stable releases
   in 2026, about one a month, with nightly builds in between ([npm][npm-rac]). shadcn's "aria" flavour and HeroUI v3
   are both built on it.

Costs:

- A new dependency tree: `react-aria`, `react-stately` and `@internationalized/*`. That is a large step for a kit whose
  only runtime dependency is `lucide-react`. Measure the real bundle in a spike, because the per-export sizes
  overlap. With TanStack Start's SSR the locale must match on server and client ([frameworks][rac-frameworks]).
- No time list and no minute step in React Aria. We build the list and validate or snap off-step minutes.
- On an iPhone it gives segments with a numeric keyboard and a web calendar, not iOS's wheels and inline calendar.
- About eight story files change their queries (see Testing), and the kit needs a test helper in
  `packages/ui/src/testing.ts`.

**Runner-up: native fields plus react-day-picker v10 and our own time list, all in the kit's `Popover`.** It is the
smallest change: 19.8 kB, translated ru and es labels, a range mode, native typing, native pickers on iOS, and stories
that keep `input[type="date"]`. It comes second for four reasons. The fields keep the system's order and 12- or
24-hour format. In WebKit a click in the field still opens Apple's small calendar beside ours. WebKit's arrow keys
ignore `step`. And its `Date` model needs `TZDate` in `Europe/Minsk`, or Dates built from parts, plus tests for that
glue.

Rejected, and what each would cost:

| Option | Why not |
|---|---|
| Keep native inputs as they are | WebKit has no icons and no time selector, the calendar is tiny and probably English in the window, and the toolbar's calendar may not close (section 1) |
| Native date with our own button calling `showPicker()` | Fixes only the missing date icon. The calendar stays Apple's, and time is unsolved |
| Mantine Dates | The best value model (strings) and a real `TimePicker`, but it needs `@mantine/core`, its stylesheet and its theming beside our kit |
| MUI X | Material UI and Emotion, and the range pickers that two dialogs need are commercial (Pro) |
| antd / rc-picker | antd's whole design system and CSS-in-JS. `rc-picker` itself is superseded |
| react-datepicker | `Date` and `date-fns`, its own CSS, and no release since December 2025 |
| react-calendar + react-time-picker | `Date`, a clock-face time picker with no step, and an author who points to the native input |
| Ark UI / Zag | A good value model, but the picker's input is free text, the segmented Date Input is nine months old, `timeZone` defaults to UTC, there is no time picker, and the accessibility record is thinner |
| Base UI | No date or time component is published |
| shadcn/ui | Not a library: its calendar is react-day-picker or React Aria, and its time field is the native input |
| HeroUI v3 | It is React Aria with a second theme. Style React Aria in our own kit instead |

## 6. Spike, 9 December

Branch `spike/react-aria` (`5b67092`, never to merge) built a date field, a time field with our own list at 15
minutes, and a range field in `@lc/ui` (`date-time.prototype.tsx`), with stories that pass in Chromium and in
Playwright's WebKit 27.2.

- **Language and format hold.** ru, en and es with Monday first and 24 hours, from the language tag alone (`ru`
  works, no `ru-RU` needed). Strings go in and come out. `en` gives `12/9/2026`, as the app's own `en` dates do. In the
  same story the native fields show `12/15/2026` and `08:45 PM` in every language: they follow the machine.
- **A popover inside a modal `<dialog>` needs the kit's `Modal` to change.** A popover outside the dialog is inert
  under `showModal()`. One portalled into the dialog was clipped, because the dialog itself scrolls. With the scroll
  moved to the dialog's body it is drawn whole and on top in both engines. Two `Modal` stories that scroll the dialog
  then fail and would scroll the body instead. React Aria's popover has no top-layer option.
- **No step in `TimeField`** (as found above): the list is a `ListBox` of ours. React Aria writes its own
  `max-height` on the popover, so the list holds the height.
- **`DatePicker` takes no `createCalendar`,** so every calendar system of `@internationalized/date` stays in.
- **Cost.** The three fields alone, React and the icons outside: 115 kB gzip, 98 kB with
  `@react-aria/optimize-locales-plugin` kept to `ru-RU`, `en-US`, `es-ES`. Most of it is React Aria's shared core
  (interactions, focus, overlays, selection, collections), paid once. Today's client JS is 538 kB gzip in all, so the
  set adds about 18%. The runner-up's calendar is 19.8 kB (section 3).
- **Styling and extending.** React Aria ships no CSS. Every part takes a `className` written with the kit's tokens,
  and its states are data attributes (`data-[selected]`, `data-[focus-visible]`) that Tailwind 4 reads with no plugin.
  Behaviour extends at three levels:
  - our own parts inside theirs, as the time list and the calendar's header are;
  - slots and contexts;
  - its hooks (`useDateField`, `useCalendar`) under markup that is all ours.

**The owner's call (9 Dec):** "I would prefer to have a React Aria, because of its popularity". They made it on the
condition that the components are easy to style with Tailwind and to extend; the spike shows both (above).

## 7. Built, 9 December

Every date and time field of the planner is now the kit's `DateField` or `TimeField`, and the toolbar title's "jump
to date" is the kit's `MonthPicker`. No native date or time input is left in `modules/` or `apps/web`. The planner
passes them its language and words through `shared/ui/DateTimeFields.tsx`.

- **Enter saves the form,** as it did in an input. React Aria stops a part's keys from bubbling, so the kit catches
  Enter on the way down and calls `requestSubmit()` (story "Enter submits the form").
- **A date typed part by part sends the dates on the way.** Typing `12` into the month sends January first. Chrome's
  native input did the same. On the timeline each one asks the solver for a finish, and the older answers are
  dropped (story "Stale answer is dropped").
- **Stories type the way a person does:** `typeDateTime` and `dateTimeField` in `@lc/ui/testing` click each part
  that changes and type its digits, and a field's value is read from its `data-value`.
- **Cost, measured on the web build:** client JS grew from 527 to 605 kB gzip (+78 kB, about 15%), with
  `@react-aria/optimize-locales-plugin` keeping `ru-RU`, `en-US` and `es-ES`. The toolbar's month is on the first
  screen, so lazy-loading the fields would save little unless the title's month loads on its first press.
- **WebKit, run once with Playwright** over the kit's date-time and modal stories and the planner's dialogs, pages and
  study-time editor: 250 of 251 pass. The failure is not a picker: the Repeat `<select>` is 23 px high on a phone
  width, because WebKit ignores `min-height` on a select the system draws.

## Open questions

1. **Check by hand in the installed bundle** (`pnpm exec nx run @lc/desktop:install-local`, with `pnpm run dev`):
   in an event's dialog the calendar and the time list open and pick; the title's month opens, picks, and closes on
   a click elsewhere and on Escape; the fields read Russian with Monday first and 24 h.
2. **Should the stand's browser tests keep Playwright's WebKit?** One run (section 7) found the Repeat select's
   height, which Chromium never shows. It would double the stand's test time.
3. Revisit native inputs on a coarse pointer once the phone reaches the server (section 4).

[wk-commit]: https://github.com/WebKit/WebKit/commit/89ae82dbb4ca21f0257a17b10bde854f0b703f8b
[wk-prefs-editable]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml#L2008-L2017
[wk-shadow]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L377-L397
[wk-activate]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L321-L375
[wk-seconds]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L294-L312
[wk-blur]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L480-L483
[wk-choose]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L640-L644
[wk-params]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/BaseDateAndTimeInputType.cpp#L652-L700
[wk-time]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/TimeInputType.cpp#L113-L119
[wk-showpicker]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/HTMLInputElement.cpp#L1484-L1506
[wk-picker-mac]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebKit/UIProcess/mac/WebDateTimePickerMac.mm#L193-L258
[wk-dark]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebKit/UIProcess/mac/WebDateTimePickerMac.mm#L290
[wk-pageclient]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebKit/UIProcess/mac/PageClientImplMac.mm#L654-L657
[wk-html-css]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/css/html.css#L509-L583
[wk-list-button]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/css/html.css#L699
[wk-pseudo]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/css/CSSPseudoSelectors.json#L323-L380
[wk-settings-lang]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/page/Settings.yaml#L166-L168
[wk-doc-locale]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/dom/Document.cpp#L10485-L10494
[wk-locale-cocoa]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/platform/text/cocoa/LocaleCocoa.mm#L74-L85
[wk-language]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WTF/wtf/cf/LanguageCF.cpp#L88-L90
[wk-step]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebCore/html/shadow/DateTimeNumericFieldElement.cpp#L139-L153
[wk-ios]: https://github.com/WebKit/WebKit/blob/89ae82dbb4ca21f0257a17b10bde854f0b703f8b/Source/WebKit/UIProcess/ios/forms/WKDateTimeInputControl.mm#L100-L150
[b214946]: https://bugs.webkit.org/show_bug.cgi?id=214946
[b216188]: https://bugs.webkit.org/show_bug.cgi?id=216188
[b257308]: https://bugs.webkit.org/show_bug.cgi?id=257308
[b261743]: https://bugs.webkit.org/show_bug.cgi?id=261743
[b261744]: https://bugs.webkit.org/show_bug.cgi?id=261744
[b261873]: https://bugs.webkit.org/show_bug.cgi?id=261873
[b268114]: https://bugs.webkit.org/show_bug.cgi?id=268114
[b298218]: https://bugs.webkit.org/show_bug.cgi?id=298218
[b299353]: https://bugs.webkit.org/show_bug.cgi?id=299353
[b305900]: https://bugs.webkit.org/show_bug.cgi?id=305900
[cr-indicator]: https://github.com/chromium/chromium/blob/83d5c6101837c6265d3b7b9a8fa16859506240f4/third_party/blink/renderer/core/html/forms/multiple_fields_temporal_input_type_view.cc#L385-L392
[cr-css]: https://github.com/chromium/chromium/blob/83d5c6101837c6265d3b7b9a8fa16859506240f4/third_party/blink/renderer/core/html/resources/html.css#L1266-L1276
[cr-step]: https://github.com/chromium/chromium/blob/83d5c6101837c6265d3b7b9a8fa16859506240f4/third_party/blink/renderer/core/html/forms/date_time_edit_element.cc#L471-L483
[bcd-input]: https://github.com/mdn/browser-compat-data/blob/main/api/HTMLInputElement.json
[apple-locale]: https://developer.apple.com/documentation/foundation/nslocale/current
[tauri-search]: https://github.com/tauri-apps/tauri/issues?q=%22date%20picker%22%20OR%20%22type%3Ddate%22%20OR%20%22type%3Dtime%22
[wry-search]: https://github.com/tauri-apps/wry/issues?q=date%20OR%20picker%20in%3Atitle
[npm-rac]: https://www.npmjs.com/package/react-aria-components
[npm-rdp]: https://www.npmjs.com/package/react-day-picker
[npm-ark]: https://www.npmjs.com/package/@ark-ui/react
[npm-zag]: https://www.npmjs.com/package/@zag-js/date-picker
[npm-base]: https://www.npmjs.com/package/@base-ui/react
[npm-mantine]: https://www.npmjs.com/package/@mantine/dates
[npm-muix]: https://www.npmjs.com/package/@mui/x-date-pickers
[npm-rdpk]: https://www.npmjs.com/package/react-datepicker
[npm-rcal]: https://www.npmjs.com/package/react-calendar
[npm-rtp]: https://www.npmjs.com/package/react-time-picker
[npm-antd]: https://www.npmjs.com/package/antd
[npm-heroui]: https://www.npmjs.com/package/@heroui/react
[bp-rac]: https://bundlephobia.com/package/react-aria-components@1.23.0
[bp-rdp]: https://bundlephobia.com/package/react-day-picker@10.0.2
[bp-zag]: https://bundlephobia.com/package/@zag-js/date-picker@1.49.1
[bp-mantine]: https://bundlephobia.com/package/@mantine/dates@9.9.0
[bp-muix]: https://bundlephobia.com/package/@mui/x-date-pickers@9.19.0
[bp-rdpk]: https://bundlephobia.com/package/react-datepicker@9.1.0
[bp-rcal]: https://bundlephobia.com/package/react-calendar@6.0.1
[rac-dp]: https://react-aria.adobe.com/DatePicker
[rac-tf]: https://react-aria.adobe.com/TimeField
[rac-cd]: https://react-aria.adobe.com/internationalized/date/CalendarDate
[rac-time]: https://react-aria.adobe.com/internationalized/date/Time
[rac-blog]: https://react-aria.adobe.com/blog/date-and-time-pickers-for-all
[rac-styling]: https://react-aria.adobe.com/styling
[rac-frameworks]: https://react-aria.adobe.com/frameworks
[rac-portal]: https://react-aria.adobe.com/PortalProvider
[rac-testing]: https://react-aria.adobe.com/testing
[rac-intl]: https://unpkg.com/browse/react-aria@3.54.0/dist/private/intl/datepicker/
[rac-hidden]: https://unpkg.com/react-aria-components@1.23.0/dist/private/HiddenDateInput.mjs
[rac-segment]: https://unpkg.com/react-aria@3.54.0/dist/private/datepicker/useDateSegment.mjs
[rac-4410]: https://github.com/adobe/react-spectrum/issues/4410
[rac-8591]: https://github.com/adobe/react-spectrum/issues/8591
[rac-4183]: https://github.com/adobe/react-spectrum/issues/4183
[rdp-time]: https://daypicker.dev/guides/timepicker
[rdp-locale]: https://daypicker.dev/localization/changing-locale
[rdp-tz]: https://daypicker.dev/localization/setting-time-zone
[rdp-a11y]: https://daypicker.dev/guides/accessibility
[rdp-ru]: https://unpkg.com/react-day-picker@10.0.2/dist/esm/locale/ru.js
[rdp-2589]: https://github.com/gpbl/react-day-picker/issues/2589
[shadcn-dp]: https://ui.shadcn.com/docs/components/date-picker
[shadcn-aria]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/bases/aria/ui/calendar.tsx#L6-L21
[shadcn-time]: https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/bases/radix/examples/calendar-example.tsx#L229-L235
[ark-dp]: https://ark-ui.com/react/docs/components/date-picker
[ark-di]: https://ark-ui.com/react/docs/components/date-input
[ark-changelog]: https://github.com/chakra-ui/ark/blob/main/packages/react/CHANGELOG.md
[ark-3268]: https://github.com/chakra-ui/ark/issues/3268
[zag-dp]: https://zagjs.com/components/react/date-picker
[base-1709]: https://github.com/mui/base-ui/issues/1709
[base-4505]: https://github.com/mui/base-ui/pull/4505
[mantine-start]: https://mantine.dev/dates/getting-started/
[mantine-time]: https://mantine.dev/dates/time-picker/
[mantine-range]: https://mantine.dev/dates/date-picker-input/
[muix]: https://mui.com/x/react-date-pickers/
[muix-api]: https://mui.com/x/api/date-pickers/time-picker/
[rdpk-readme]: https://github.com/Hacker0x01/react-datepicker/blob/main/README.md
[rtp-readme]: https://github.com/wojtekmaj/react-time-picker#readme
[rcal-readme]: https://github.com/wojtekmaj/react-calendar#readme
[antd-time]: https://ant.design/components/time-picker
