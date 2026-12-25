# Time away rules

Reviewed: 2026-12-22 at 2f5820a8. Prefix: TA. Why and how: `docs/time-away-calendar-research.md` and the designs
`docs/superpowers/specs/2026-12-09-time-away-calendar-design.md` and
`docs/superpowers/specs/2026-12-14-v2-time-away-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/time-off.md`.

Where time away lives and what it does to the plan: the system calendar, how it is drawn, the days set apart, what
becomes of the sessions under new time away, the switches, and what other calendars see. How time away limits a
re-balance is in [rebalance-room.md](rebalance-room.md), and the ask's re-balance is RB-ask-on-day-off in
[rebalance.md](rebalance.md); keeping a whole day of a shown calendar is SYNC-from-keep-name in
[calendar-sync-from.md](calendar-sync-from.md); what counts as study is `isStudy` (SC terms in
[schedule.md](schedule.md)).

## Terms

- **system calendar**: «Личное», the calendar with the id `personal`. The plan marks it `system: true`.
- **time away**: an event of the system calendar, or an event of kind `personal` in any calendar.
- **course filter**: the calendars a browser switches off in its own view, kept per browser.
- **day set apart**: an entry of Days off (`meta.days`): one day or a run of days, with a kind (a holiday, a day off,
  sick leave, a vacation or a label) and, when it has one, a name.
- **label**: a day set apart of kind `note` («Метка»), or any free all-day event of «Личное». Not a calendar
  label, which groups calendars (CL-label-picks).

## The system calendar

- **TA-system-every-plan** (holds) Every plan has the system calendar; a plan without one gets it.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "every plan has it, marked as the system calendar"
- **TA-system-not-removed** (holds) The system calendar cannot be removed, and an old edit that removed it is ignored,
  so its events stay.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» cannot be removed"
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "an old edit that hid or removed «Личное» is ignored, so its events come back"
  Why: the owner, 9 Dec: "important to not lose such kind of activity".
- **TA-system-not-hidden** (holds) The system calendar cannot be hidden, by itself or with a calendar label, and every
  course calendar may be hidden while it stays shown.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» cannot be hidden, and every course calendar can"
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "hiding a label leaves «Личное» shown"
- **TA-system-not-filtered** (holds) The course filter never switches the system calendar off.
  Pin: `modules/planner/src/features/filter-calendars/model/use-hidden-calendars.ts` "if (isSystemCalendar(id)) return"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const TheSystemCalendarIsLocked"
- **TA-system-renamed** (holds) The system calendar may be renamed and recoloured, and keeps its id.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» may be renamed and recoloured, and keeps its id"
  Why: the owner, 9 Dec: "it can be modified with all its events".
- **TA-system-locked-row** (holds) The Calendars dialog lists the system calendar after the courses, under «Вне учёбы»,
  with a lock in place of hide, remove and the handle that moves it.
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const TheSystemCalendarIsLocked"
- **TA-quiet-block** (holds) Time away with hours is drawn as a state, not as a session: a pale block with no bar at its
  edge and a grey title. It still opens, moves and resizes as any event does.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const TimeAwayIsQuiet: Story"
  Why: the owner, 22 Dec, on «Личное»: "it more like system `calendar` or more like a state".
- **TA-new-event-course** (holds) A new event drawn on the grid goes to the first course calendar shown, not to the
  system calendar; the Busy preset of a whole day moves it to the system calendar.
  Pin: `modules/planner/src/pages/planner/model/use-event-draft.ts` "!hidden.has(c.id) && !c.system"

## The layer

- **TA-layer-days** (holds) The days away are the days set apart for every calendar, the all-day events of «Личное», and
  the busy all-day events of any calendar, each time a repeat comes; a free all-day event of «Личное» is a label, and a
  pause of one course or timed busy time is not a day away.
  Pin: `packages/plan-domain/src/core/away.test.ts` "an entry over three days is away on each of them, by its name"
  Pin: `packages/plan-domain/src/core/away.test.ts` "a pause of one course is the course’s, not time away"
  Pin: `packages/plan-domain/src/core/away.test.ts` "a busy all-day event that repeats is away each time, a skipped day not"
  Pin: `packages/plan-domain/src/core/away.test.ts` "timed busy time is not a day away"
- **TA-layer-every-view** (holds) A day away that keeps study off is tinted in «Личное»'s colour in the week, the month,
  the year, the plan map and the timeline, whatever calendars are shown.
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const DaysAwayAreTintedWhateverIsShown"
  Pin: `modules/planner/src/widgets/month-grid/ui/MonthGrid.stories.tsx` "export const DaysAwayAreTintedWhateverIsShown"
  Pin: `modules/planner/src/widgets/year-grid/ui/YearGrid.stories.tsx` "export const DaysAwayAreTintedWhateverIsShown"
  Pin: `modules/planner/src/widgets/plan-map/ui/PlanMap.stories.tsx` "export const DaysAwayAreTintedWhateverIsShown"
  Pin: `modules/planner/src/widgets/timeline-lanes/ui/TimelineChart.stories.tsx` "export const DaysAwayCrossEveryLane"
  Why: the owner, 9 Dec: "days off drawn as an always-visible layer (colored a little…)".

## Days set apart as events

- **TA-entry-event** (holds) Each day set apart for every calendar shows as an all-day event of «Личное» with uid
  `away-<id>@learning-curve`, its kind as `away`, its name or the kind's title, busy unless it is a label, and a weekly
  rule when it repeats; the entry stays the one store.
  Pin: `packages/plan-domain/src/core/away-events.test.ts` "with its name, its days and busy, marked with its kind"
- **TA-entry-edit** (holds) A patch of that event's title, days or rule saves the entry and its removal removes the
  entry; any other change of it is refused with a pointer to `day.save`.
  Pin: `packages/plan-domain/src/core/away-events.test.ts` "patching its title and days saves the entry"
  Pin: `packages/plan-domain/src/core/away-events.test.ts` "it stays in «Личное» with its kind, and cannot be split, detached or taken from its repeats"
- **TA-entry-names** (holds) The content's holidays and the labels it names carry names and keep their `holiday-<day>`
  ids, so an edit that took one back still applies: 31 Dec 2026 is the label «Канун Нового года», 8 Mar 2027 the
  holiday «Международный женский день».
  Pin: `packages/plan-content/src/schedule.test.ts` "the plan’s holidays are days set apart with their names, kept by the ids edits know them by"
  Pin: `packages/plan-content/src/schedule.test.ts` "31 Dec is a working day with a name, and on 8 Mar, a holiday, no session is planned"
  Why: the owner, 14 Dec: 31 Dec is "a working day in Belarus, one hour shorter"; 8 Mar 2027 is "an official day off".
- **TA-entry-elsewhere** (holds) Time away kept in a course's calendar (a busy all-day event or a personal event that
  does not repeat) is offered a move to «Личное» and never moved unasked.
  Pin: `packages/plan-domain/src/core/away.test.ts` "a busy all-day event or a personal event of a course is offered; a repeat, a deadline and «Личное» are not"
  Pin: `modules/planner/src/pages/planner/ui/AwayElsewhereBar.stories.tsx` "export const OffersAMoveToPersonal"
  Why: the owner, 9 Dec, via the research §6.1 stage 4: "never moved silently".

## Sessions on new time away

- **TA-ask-event** (holds) A busy whole day added in the event form over open sessions asks what to do with them as
  Days off does (RB-ask-on-day-off), on every day of it when it repeats, and the event and the chosen moves are one
  change.
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const ABusyWholeDayAsksFirstToReBalance"
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const ARepeatingBusyDayAsksAboutEachOfItsDays"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a busy whole day added by hand takes its slide or its moves in the same change"
  Why: the owner, 14 Dec (v2, ruling 8), and the index's gap "A busy all-day event typed by hand in the event form does
  not ask".
- **TA-ask-without-form** (holds) A change made without a form that newly keeps study off days with open sessions is
  stored only after the same ask: a busy whole day or a day set apart dragged, resized or re-dated (the ask opens on
  the drop), a repeat moved, «Можно учиться» turned off, a kind's default changed in Settings, «Ещё болею»; Cancel
  keeps nothing, and the change and the chosen moves are one step.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const ADayMovedOntoSessionsAsks"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const StudyTurnedOffAsks"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AKindKeptOffInSettingsAsks"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const StillSickAsks"
  Pin: `modules/planner/src/shared/ui/day-off/DayOffAskDialog.stories.tsx` "export const LeavesOrCancels"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "study turned off on a whole day, a repeat moved one day, and a kind kept off by default carry them too"
  Why: the owner, 14 Dec (v2, ruling 8): the planner asks whenever a new day off lands on open sessions.
- **TA-ask-kept-day** (holds) A whole day of the connected calendar kept over open sessions opens its form filled in,
  with the ask; over none it is kept at once.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const KeepingADayOverSessionsOpensItsForm"
- **TA-ask-import** (holds) Days imported from a file ask once over all the days picked, and the moves ride on the last
  change that can carry them.
  Pin: `modules/planner/src/features/plan-settings/ui/ImportAwayDialog.stories.tsx` "export const AsksOnceOverAllTheDays"
  Pin: `modules/planner/src/shared/ui/day-off/asked.test.ts` "what was chosen rides on one change: as it is alone, as moves on the last that can carry it among several"
- **TA-ask-moves** (holds) The moves that ride on such a change are open single sessions, each moved once, onto a day
  its course still studies on; a change that keeps no new day off takes none.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "moves are for open single sessions, each once, never onto a day kept off"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "after midnight inside the evening's window it is the evening's study, for a re-balance and a day off alike"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a change that keeps no new day off takes neither"
- **TA-ask-sittings** (holds) The sessions a re-balance puts in sittings ride on the same change as its moves,
  each split as `event.split` splits it, with every part on a day its course still studies on; a session is moved
  or split, never both, and neither rides with a slide.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "the days carry the re-balance's sittings too, each split as event.split splits it, in the same step"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a day off under a two-hour session stores its sittings with the day, and no session is left on it"
  Pin: `modules/planner/src/shared/ui/day-off/rebalance.test.ts` "a course's sittings are kept with its moves, and the next course is asked on the plan with them"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "a day off and a busy whole day carry their slide or the moves and sittings of a re-balance, never both"
  Why: storing only the moves left a split session on the new day off while another moved to make room for it
  (final review of v2, 15 Dec; the ruling: the ask stores what the re-balance found, splits included).
- **TA-ask-new-days** (holds) Only days a change newly keeps study off ask, and only about the open sessions on them,
  a skipped one being settled: a day already set apart, a label and a day where study may happen ask nothing, so
  renaming an entry asks nothing.
  Pin: `packages/plan-domain/src/core/slide.test.ts` "a day already kept off, a label, a free day and a day open to study land on nothing new"
  Pin: `packages/plan-domain/src/core/slide.test.ts` "a skipped session is settled: a new day off does not land on it"
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const ANameOnlyChangeAsksNothing"
  Why: the owner, 15 Dec, on the v2 calls ("go ahead"): sessions left on a day set apart earlier are not asked
  about again.
- **TA-ask-fresh** (holds) The ask is worked out again whenever the days or the days counted as days off change, and
  a choice holds only for the days it was made on.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const ADayOffSwitchAsksAgain"
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const OtherDaysAskAfresh"

## Days opened for study

- **TA-opened-said** (holds) The form of an entry says, before it is stored, which days from today on the change
  opens for study, and that the sessions stay where they are.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const OpeningADayOffersTheReBalance"
- **TA-opened-offer** (holds) After a stored change opens days for study (days from today on that were kept off, on
  a weekday the plan studies), with an open session of some course from today on, the planner says
  which days opened and that no session moved, above the calendar and at the head of the Days off list, and offers
  the re-balance from today of the course whose next open session is the soonest, with nothing left as it is. It
  moves nothing by itself.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OfferAfterADayIsOpened"
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const OpeningADayOffersTheReBalance"
  Why: the owner, 22 Dec: "I've changed availability of some days, but it doesn't provide an ability to start
  re-balance procedure to occupy new free slots/days". From today, not from the opened day: on the owner's course
  a re-balance from 25 Dec moved nothing, and one from 22 Dec put three sessions on it.
- **TA-opened-ends** (holds) The offer stands until a re-balance is stored, one of its days is kept off again, the
  step is undone, or the person lets it go; a day opened in the past, on a weekday the plan does not study, or with
  no open session from today on offers nothing.
  Pin: `modules/planner/src/features/reschedule/model/opened-offer.test.ts` "a day opened for study offers the course whose next session is soonest, until a re-balance or the day kept off again"

## The Days off dialog

- **TA-days-off-list-form** (holds) Days off shows either its list or the form of one entry, never both: a press on a
  row opens that entry under «Изменение: …», «Отметить дни» opens the form of new days, «Все дни» goes back, and the
  form of an entry has Remove beside Save.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const OpensTheEntryOfItsDay"
  Why: the owner, 22 Dec: "`edit` icon do some job, but which actually it is not clear". The pencil loaded the entry
  into a form under the list, often out of view, over whatever was typed there.
- **TA-days-off-day** (holds) Opened for a day, Days off opens the one entry that covers it to be changed; a day no
  entry covers opens the form of new days there, and a day two entries cover opens the list.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const OpensTheEntryOfItsDay"
  Why: a day's mark in the grid opened the form of a new entry on a day that already had one (22 Dec).
- **TA-days-off-phone** (holds) At 375 px the Days off dialog never scrolls sideways, however long a day's name: the
  form's fields take one column, and the footer's filled action is «Отметить дни» beside Close on the list, Add
  (Save while changing) beside Cancel in the form.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const FitsAPhoneWithAddInTheFooter"
  Why: the rows took their whole titles as the least width, and the dialog scrolled 110 px sideways (review, 15 Dec).
- **TA-switch-row** (holds) A row of Days off shows the entry's name, or its kind when it has none, and under it the
  kind unless that is the title already, then «Можно учиться» where study may happen or «Без учёбы» where it may not,
  by the entry's own switch or its kind's in Settings.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const EachRowSaysWhatItDoesToStudy"
  Why: 31 Dec read «Канун Нового года» over «Метка · Метка», and a vacation open to study «Отпуск · Метка» (15 Dec).
- **TA-days-off-order** (holds) Days off lists the entries still ahead by the next day each covers, the soonest
  first, and folds the ones that have ended under «Раньше», the latest first.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const ListsTheDaysByDate"
  Why: the list kept the order the entries were stored in, so a day added later sat below the days after it (15 Dec).

## The switches

- **TA-switch-defaults** (holds) Each kind of time away has two switches, "counts as a day off" and "study may happen
  here": a holiday, a day off, sick leave and a vacation are a day off without study, a label is neither and lets
  study in, and a busy whole day keeps study off without being a day off.
  Pin: `packages/plan-domain/src/core/away.test.ts` "each kind has its defaults: a day set apart is a day off without study, a label and a busy day are neither"
  Why: the owner, 9 Dec (research §7): two planner-only switches with per-kind defaults in Settings; 14 Dec (v2,
  rulings 6 and 7): "A holiday lowers the week's budget, as today." "A busy whole day blocks study and keeps the
  budget, as today."
- **TA-switch-override** (holds) Settings change a kind for every item that does not say otherwise, and an item (an
  entry, or an event of time away) may override either switch; the kind's defaults again are no edit.
  Pin: `packages/plan-domain/src/core/away.test.ts` "an item overrides its kind, and Settings change a kind for every item that does not"
  Pin: `packages/plan-domain/src/core/away.test.ts` "Settings change a kind with plan.away; the defaults again are no edit"
  Pin: `packages/plan-domain/src/core/away.test.ts` "the switches of a kind stay through the changes that follow"
  Pin: `packages/plan-domain/src/core/away.test.ts` "an item keeps its own switches, set on its event: an entry through its entry, an event as a patch"
- **TA-switch-effect** (holds) A day where study may happen is not blocked, and a weekday that counts as a day off
  lowers the week's budget, whichever kind it is.
  Pin: `packages/plan-domain/src/core/away.test.ts` "a day where study may happen is not blocked, a busy whole day switched to a day off is, and both say so"
  Pin: `packages/plan-domain/src/core/weekly-hours.test.ts` "a busy whole day switched to a day off lowers the budget; a vacation where study may happen still does"
- **TA-switch-screens** (holds) Settings list the kinds with their two switches; Days off and a day of time away in the
  event dialog show the item's own.
  Pin: `modules/planner/src/features/plan-settings/ui/SettingsDialog.stories.tsx` "export const TimeAwayKindsAreSwitched"
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const AnEntryKeepsItsOwnSwitches"
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const TimeAwayHasItsSwitches"

## Out to calendar apps

- **TA-export-category** (holds) Time away goes out to a calendar file, Google and Outlook with its kind as a category
  (Outlook's categories, a file's `CATEGORIES`), the Russian title of its kind, never as out of office; a session gets
  none.
  Pin: `packages/plan-domain/src/sync/away-marks.test.ts` "a calendar file gives it a category and the planner’s own properties; a session gets neither"
  Pin: `packages/plan-domain/src/sync/away-marks.test.ts` "Outlook gets a category, busy or free only, and the switches in one property of its own"
  Why: the owner, 9 Dec (research §7): a category outward, never out of office; 14 Dec: the categories stay Russian
  and are never renamed.
- **TA-export-busy** (holds) A day set apart goes out busy and a label free, whatever its two switches say; an event of
  time away goes out as its own busy or free.
  Pin: `packages/plan-domain/src/sync/away-marks.test.ts` "an entry goes out busy and a label free, whatever its switches say; the planner still reads them"
  Why: the owner, 14 Dec: "The planner's switches … never change what another calendar sees."
- **TA-export-private** (holds) The switches go out only where the app keeps them for us: `X-LC-*` properties of a
  file, Google's private extended properties, one Outlook extended property.
  Pin: `packages/plan-domain/src/sync/away-marks.test.ts` "Google keeps the kind and the switches in private properties"
- **TA-export-readback** (holds) Switches read back as they were written are no edit; one changed in the app is proposed
  as the item's own.
  Pin: `packages/plan-domain/src/sync/away-marks.test.ts` "switches read back as written propose nothing; one changed in the app proposes it"

## In from calendar apps

- **TA-import-busy** (holds) A whole busy day of a connected calendar is drawn, never stored, until the person keeps it;
  "Keep as time away" adds it to «Личное» as a busy whole day, and a kept day is no longer drawn from the feed.
  Pin: `packages/plan-domain/src/core/away-import.test.ts` "keeping one adds a busy whole day to «Личное», after which it is no longer offered"
  Pin: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx` "export const AWholeBusyDayIsKeptAsTimeAway"
  Why: the owner, 9 Dec (research §7): connected busy time drawn in the layer, never stored, with "Keep as time away".
- **TA-import-file** (holds) The whole days of a calendar file are offered with the kind its `X-LC-AWAY` or category
  names, else a day off, and the switches it carries; nothing is stored until the person picks the rows.
  Pin: `packages/plan-domain/src/core/away-import.test.ts` "kind from the planner’s own property, else its category, else a day off; folded lines unfolded; timed left out"
  Pin: `modules/planner/src/features/plan-settings/ui/ImportAwayDialog.stories.tsx` "export const PicksKindsAndSwitchesBeforeStoring"

## Pauses of one course

- **TA-pause-course** (holds) A pause is the course's own (`calendar.pause`, the whole list): its sessions stay off
  those days while the other courses go on, and it is neither time away nor drawn in «Личное».
  Pin: `packages/plan-domain/src/core/pauses.test.ts` "calendar.pause keeps the course’s pauses, which keep its sessions off those days and no other’s"
- **TA-pause-old** (holds) An entry from before that names calendars reads as their pauses and leaves the days set
  apart; pausing one of those courses takes it out of the entry, so the list it is given is the whole of its pauses.
  Pin: `packages/plan-domain/src/core/pauses.test.ts` "a day set apart for some calendars, kept from before, reads as their pauses and leaves the days set apart"
  Pin: `packages/plan-domain/src/core/pauses.test.ts` "pausing a course takes it out of the old entries, so the list it was given is the whole of its pauses"
- **TA-pause-not-day** (holds) A day set apart holds for every calendar: `day.save` with `calendars` is refused with a
  pointer to `calendar.pause`, and Days off has no course to pick.
  Pin: `packages/plan-domain/src/core/pauses.test.ts` "day.save sets days apart for every calendar only; a pause is refused with a pointer to calendar.pause"
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const AVacationHoldsForEveryCalendar"
- **TA-pause-screen** (holds) A course is paused in its row of Calendars, under its name: each pause a chip that ends
  it, and "Pause course" adds one.
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "export const ACourseIsPausedInItsRow"
