# Time away rules

Reviewed: 2026-12-09 at 7f3368b. Prefix: TA. Why and how: `docs/time-away-calendar-research.md` and the design
`docs/superpowers/specs/2026-12-09-time-away-calendar-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/time-off.md`.

Where time away lives and what it does to the plan: the system calendar, how it is drawn, the days set apart, the
switches, and what other calendars see. How time away limits a re-balance is in [rebalance-room.md](rebalance-room.md);
what counts as study is `isStudy` (SC terms in [schedule.md](schedule.md)).

## Terms

- **system calendar**: «Личное», the calendar with the id `personal`. The plan marks it `system: true`.
- **time away**: an event of the system calendar, or an event of kind `personal` in any calendar.
- **course filter**: the calendars a browser switches off in its own view, kept per browser.

## The system calendar

- **TA-system-every-plan** (holds) Every plan has the system calendar; a plan without one gets it.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "every plan has it, marked as the system calendar"
- **TA-system-not-removed** (holds) The system calendar cannot be removed, and an old edit that removed it is ignored,
  so its events stay.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» cannot be removed"
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "an old edit that hid or removed «Личное» is ignored, so its events come back"
  Why: the owner, 9 Dec: "important to not lose such kind of activity".
- **TA-system-not-hidden** (holds) The system calendar cannot be hidden, by itself or with a label, and every course
  calendar may be hidden while it stays shown.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» cannot be hidden, and every course calendar can"
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "hiding a label leaves «Личное» shown"
- **TA-system-not-filtered** (holds) The course filter never switches the system calendar off.
  Pin: `modules/planner/src/features/filter-calendars/model/use-hidden-calendars.ts` "if (isSystemCalendar(id)) return"
- **TA-system-renamed** (holds) The system calendar may be renamed and recoloured, and keeps its id.
  Pin: `packages/plan-domain/src/core/system-calendar.test.ts` "«Личное» may be renamed and recoloured, and keeps its id"
  Why: the owner, 9 Dec: "it can be modified with all its events".
- **TA-system-locked-row** (holds) The Calendars dialog lists the system calendar first, with a lock in place of hide,
  remove and the handle that moves it.
  Pin: `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.stories.tsx` "TheSystemCalendarIsLocked"
- **TA-new-event-course** (holds) A new event drawn on the grid goes to the first course calendar shown, not to the
  system calendar; the Busy preset of a whole day moves it to the system calendar.
  Pin: `modules/planner/src/pages/planner/model/use-event-draft.ts` "!hidden.has(c.id) && !c.system"
