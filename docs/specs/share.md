# Sharing rules

Reviewed: 2026-12-23 at a7a85a0c. Prefix: SHR. Why: `docs/planner-shape-research.md` (§4). Intent and open items:
`.claude/skills/planner-scheduling/features/sync-export.md`.

How the plan's calendar is given to somebody else: an address a calendar app subscribes to, which says no more than its
owner chose. The owner's own feeds and connected calendars are in `docs/specs/calendar-sync.md`.

## Terms

- **shared address**, or address here: `/api/shared/<secret>.ics`, one of the few a person hands out, with a name, two levels and a language.
- **level**: how much an address says of one side of the plan: **busy** (that the time is taken), **kind** («Учёба»,
  «Личное», «Отпуск»), **all** (the event as it is) or **nothing**. The sides are study, and time outside it.

## What an address says

- **SHR-busy-first** (holds) A new address is «Занято» on both sides, under a name that says nothing of the plan.
  Pin: `modules/calendar-export/src/features/share-calendar/ui/ShareDialog.stories.tsx` "export const AnAddressStartsBusyOnly: Story"
- **SHR-hidden** (holds) Under busy and kind an event goes out with its times, its repeat and its word alone: no title,
  description, link, category, reminder, calendar or uid of the plan. The server leaves them out; they are not hidden by
  the reader's app.
  Pin: `packages/plan-domain/src/ics/share.test.ts` "busy says when and nothing else: no title, note, place, category, calendar or uid of the plan"
  Pin: `packages/plan-service/src/services/shares.test.ts` "an address opens by its secret alone, until it is given a new one or removed"
- **SHR-taken-only** (holds) Under busy and kind only what takes time goes out: a label, a deadline, a spare slot and a
  skipped session do not.
  Pin: `packages/plan-domain/src/ics/share.test.ts` "busy says when and nothing else: no title, note, place, category, calendar or uid of the plan"
- **SHR-two-sides** (holds) Study and time outside it have a level each.
  Pin: `packages/plan-domain/src/ics/share.test.ts` "each side has its own level: the kind of time away, all of study, or nothing of either"
- **SHR-preview** (holds) What a subscriber sees over the next two weeks stands under the levels and follows them.
  Pin: `modules/calendar-export/src/features/share-calendar/ui/ShareDialog.stories.tsx` "export const AnAddressStartsBusyOnly: Story"

## Who has it

- **SHR-secret** (holds) An address opens for whoever knows its secret, signed in or not, and nothing else opens it.
  Pin: `packages/plan-service/src/services/shares.test.ts` "an address opens by its secret alone, until it is given a new one or removed"
- **SHR-take-back** (holds) An address given a new secret, or removed, stops answering at once; both are asked about
  first, saying whom it breaks.
  Pin: `packages/plan-service/src/services/shares.test.ts` "an address opens by its secret alone, until it is given a new one or removed"
  Pin: `modules/calendar-export/src/features/share-calendar/ui/ShareDialog.stories.tsx` "export const AnAddressStartsBusyOnly: Story"
- **SHR-owner** (holds) Only the plan's owner sees, adds or changes the addresses, and only where the plan can be
  written.
  Pin: `packages/plan-service/src/services/shares.test.ts` "only the owner sees or changes the addresses"
