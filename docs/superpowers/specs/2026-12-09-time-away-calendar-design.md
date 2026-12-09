# One calendar for time away

Status: the direction and the answers are the owner's (9 Dec); on the same day they asked for it to be built "by the
most recommended trajectory", with every open question kept for the end. Size: a project, stages 2–9 of
`docs/time-away-calendar-research.md` §6.1 (stage 1 is built). Research: that note, §5–§7.

## Intent

The owner, 9 Dec:

- "Looks like to have a specific days ONLY in some specific calendar is a misconception, I believe that there should
  be `shadow`/`shared`/`common` (undeletable, non-hidable) calendar (for ability to add a day-offs, vacations, sicks,
  busy hours...) … to have ability to see busy days for all possible calendars, because it is important to not lose
  such kind of activity and do not calculate them in a workload stats."
- "real system calendar, days off drawn as an always-visible layer (colored a little, but it is possible manually or by
  force setting to include specific types of personal busy days in the learning schedule)".
- "Better to follow some giant in the industry to be able for import/export, hence compatibility is a very important".
- The answers to the research's questions (§7): «Личное» may be renamed and recoloured, "it can be modified with all
  its events"; a busy timed event never lowers the budget; a busy whole day gets "a specific flag to has impact or not
  to scheduling/re-balancing"; "Pause course" on the course, "great"; connected-calendar busy time in the layer, "yes";
  vacation or sick leave allow study only "with additional flag", and such settings must not "impact on export import",
  with an import dialog that "help to setup such settings"; never out of office: "it is all about self-education,
  self-improvement, personal growth"; the gym: "keep, it will be decided later".

## Goals

1. **«Личное» (`personal`) is the system calendar.** Every plan has it. It cannot be removed or hidden, in the plan or
   in a browser's filter; it may be renamed and recoloured; its id never changes. It is listed first, with a lock.
2. **It is drawn as a layer.** Days away are tinted a little in «Личное»'s colour and named, in the week, the month,
   the year, the plan map and the timeline, whatever calendars are shown.
3. **Time away has one home.** A day set apart (holiday, day off, sick leave, vacation, label) is an all-day event of
   «Личное», seen as one by every reader: the grids, the feed, the push to Google and Outlook, the chat and the Mac
   app. The content's four holidays are named. A busy event of time away in another calendar is offered a move to
   «Личное», never moved silently.
4. **Two planner-only switches** on every item of time away: **Counts as a day off** (a weekday taken whole lowers the
   week's budget) and **Study may happen here** (the item stops blocking study). Each kind has defaults in Settings
   ("by force setting"); any item may override them ("manually").
5. **Export** writes what every giant shares: the title, the times, busy or free, and the kind as a category. The
   switches travel only in each giant's private place for an app. Out of office is never written.
6. **Import** offers time away found outside, from the person's connected busy calendar ("Keep as time away") and from
   an `.ics` file, with the switches shown at their defaults before anything is stored.
7. **Focus and the Mac app** mark days away.
8. **A per-course pause is "Pause course"**, a setting of the course, not time away.

## Non-goals

- Out of office, anywhere.
- A second (shadow) calendar for the switches.
- Deciding the gym: it stays a weekly repeat in «Личное», as it is.
- Reading the person's Outlook default calendar for import: it needs a live account to verify (left open).

## Anti-goals

- Losing a day set apart, a holiday, or a person's busy time when a calendar is hidden or removed.
- Counting any of it as study or workload.
- Moving a session or an event of the person without asking.
- Switches that change what other calendars see.

## Constraints

- Every edit is a `PlanChange` handled by `applyChange`; the schema, the guide and `parseChange` change together.
- The rules in `docs/specs/rebalance-room.md` hold (RB-budget and the blocked-day rules). Where a ruling of the owner
  changes one, the rule changes first.
- The focus protocol changes with its fixtures and the Swift decoder.

## Decided (my calls, each listed for the owner at the end)

- **The flag is derived, not stored.** `PERSONAL_CALENDAR` is the system calendar; `applyEdits` marks it
  `system: true`, adds it when a plan has none, keeps it out of the trash and never hidden. An old edit that hid it is
  ignored, so the owner's hidden «Личное» shows again.
- **Days set apart stay entries, shown as events.** The Days off dialog, `day.save`, `day.remove` and every reader of
  `dayEntries` keep working on entries. `applyEdits` shows each entry for every calendar as an all-day event of
  «Личное» with the uid `away-<id>@learning-curve` and the field `away` naming its kind. `event.patch` and
  `event.remove` on such a uid become `day.save` and `day.remove`, so the card, a chat and a change read back from
  Google or Outlook all work on it. This keeps one store, one undo step per change, and no migration of stored data;
  the cost is that these events are not in `edits.added` (research option A′ stored them there).
- **The content's holidays are entries with names** (`meta.days` from the content), so they are drawn, synced and
  removed like any other.
- **Switches:** stored on an entry (`dayOff`, `study`) or on a busy all-day event of «Личное» only when they differ from
  the kind's default; the defaults by kind are a plan setting (`plan.away`). A busy all-day event of «Личное» is of kind
  `busy`. The two switches are independent (the research's open question at stage 5).
- **Pauses with a course** (`calendars` on an entry) become the course's pauses at stage 9, read from old entries
  without loss; until then they stay entries and are not drawn as events of «Личное».

## Left to the builder

The look of the tint and the lock, the names of the fields, and how each grid reads the days away, within the design
system and the rules above.

## Calls made while building, for the owner to review

Built 2026-12-09 on `feat/time-away-calendar`, merged in `2821ab7`. Each call, with its cost if wrong:

1. Sync pushes «Личное»'s time away to the connected Google or Outlook calendar, and the sync hash changed, so the
   next sync writes every time-away event once more. Unwanted events there, one burst of writes.
2. Categories go out in Russian («Праздник», «Выходной», «Отпуск», «Больничный», «Занято»). New category names in
   the owner's calendar apps.
3. An item that allows study goes out as `free`; other calendars then show the person free that day.
4. Defaults by kind: a busy whole day keeps study off but is not a day off; a label is neither. A switch set on an
   item stores both values and never falls back to a later default.
5. The per-kind defaults change only in Settings (`plan.away` is not in the update protocol), while
   `calendar.pause` is, so a chat can pause or resume a course.
6. The names of the content's four holidays were chosen by me, 31 December («Канун Нового года») among them.
7. The Busy preset puts the event in «Личное»; only days that block study are tinted; overlap warnings ignore days
   set apart.
8. Description and reminder patches on time-away events are ignored without a message.
9. Import skips repeats and timed events; a file event with no kind becomes a day off; a kept connected-calendar day
   is matched by title and first day; "Keep" on the move bar is remembered per browser.
10. A repeating day entry goes out as `FREQ=WEEKLY;INTERVAL=n;BYDAY=…;UNTIL=…`; the Outlook property GUID is mine
    and must not change once used; stale Google private properties are never removed.
11. The Focus snapshot carries seven days away; the Mac shows today's only.
12. Old entries for some calendars become those courses' pauses; old labels or study-allowed entries for some
    calendars only drop out of view. «Личное» cannot be paused.
13. "Pause course" sits under the course name; at desktop width its Cancel wraps under the date fields.
