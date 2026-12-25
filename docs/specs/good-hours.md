# Good hours rules

Reviewed: 2026-12-24 at c713d545. Prefix: GH. Why and how: `packages/plan-domain/src/insights/good-hours.ts`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/free-slot.md`.

What the person's own past says about the hours sessions get done in, the card that shows it, and the one switch that lets the
free-slot placer lean on it. «Лучшие часы» (`docs/specs/session-loop.md`) is another reading: how long measured sittings take by part of the
day, shown only. This one counts whether sessions got done at all, by the hour they were planned in.

## Terms

- **part**: one of morning (05:00 to 12:00), day (12:00 to 18:00), evening (18:00 to 22:00) and late (22:00 to 05:00).
- **hour band**: a weekday and a part of the day (the weekday is the study day's: a start after midnight belongs to the evening
  before, as in RB study-day), or a part over every weekday.
- **past session**: a study session, not a repeat, that ended before the start of today's day.
- **undone**: a past session that is not done, or that was skipped.
- **held**: done, and not ended `EARLY_MINUTES` or more before its planned end. **cut short**: done, and ended that early.
- **slip share**: an hour band's undone sessions over its past sessions.
- **good hour**, **weak hour**: an hour band called by GH-margin; every other hour band is "not enough yet".

## The insight

- **GH-count** (holds) An hour band counts the past sessions that started in it, of any study calendar, hidden ones included; a session on a day
  of its calendar that is set apart (away, sick, day off, a pause) is not counted at all, and neither is a session of a day still going.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"
  Why: a day away is no evidence against an hour, and a session of tonight may still be marked.
- **GH-thin** (holds) No hour band is called until 20 past sessions are counted in all, and an hour band needs 6 of its own; with fewer it is
  "not enough yet", whatever its numbers.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"
  Why: five sessions in one weekday's evening are a coincidence; the owner's own plan has 24 past sessions and no weekday hour band with 6.
- **GH-margin** (holds) An hour band with enough sessions is a weak hour when its slip share is 0.2 or more above the person's overall
  slip share, and a good hour when it is 0.2 or more below it; otherwise it says nothing.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"
  Why: a person who finishes everything has no hour that slips, and the card then says that instead of inventing one.
- **GH-shown** (holds) The card gives counts ("9 of 10"), never a percent, and says "usually holds" and "tends to slip", never a word of blame.
  Pin: `modules/dashboard/src/widgets/good-hours/ui/GoodHours.stories.tsx` "export const NamesTheHoursAndOffersTheSwitch"

## Where it shows

- **GH-detail** (holds) The card «Ваши часы» stands under **Подробно**, in **Привычки**, after the study hours; it is not drawn while no past session is counted.
  Pin: `modules/dashboard/src/widgets/good-hours/ui/GoodHours.stories.tsx` "export const ThinHistoryCallsNoHour"
- **GH-quiet** (holds) With quiet mode on the card is not drawn; the switch and what it does stay as the person set them.
  Pin: `modules/dashboard/src/widgets/good-hours/ui/GoodHours.stories.tsx` "export const QuietDrawsNothing"
  Why: "tends to slip" is a verdict, and quiet mode leaves verdicts out (PRG-quiet).
- **GH-offer** (holds) Once an hour band is called the card offers "Prefer my good hours" with one line of what it does; once it is on, the card says so and
  offers to turn it off; with no hour band called it offers nothing, and it never offers twice in a row.
  Pin: `modules/dashboard/src/widgets/good-hours/ui/GoodHours.stories.tsx` "export const NamesTheHoursAndOffersTheSwitch"
  Pin: `modules/dashboard/src/widgets/good-hours/ui/GoodHours.stories.tsx` "export const WhenOnItSaysSoAndTakesItBack"
- **GH-window-offer** (holds) When a study window opens in a weak weekday hour band and a good weekday hour band has no window, the card says so in one line with a
  button to the study time in Settings; it changes no window.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"

## The preference

- **GH-switch** (holds) "Prefer my good hours" is one plan setting, off until the person turns it on in Settings or on the card, kept by `plan.goodHours` as one step
  of the history; the chat protocol does not carry it, as it does not carry quiet mode.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "the quiet switch, good hours, the streak shown and a paused week go into the meta, and back out"
- **GH-tie** (holds) With the switch on, within the day a free-slot search settles on, a slot in a good hour comes before one in no called hour and that before
  one in a weak hour, an hour band's own call counting over its part's; the order the other rules give is kept among slots of the same call.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"
  Why: ruling of the build brief, 24 Dec: a tie-break only; the day, the windows, the day limit, the week's budget and the nearest day come first.
- **GH-only-allowed** (holds) The preference never offers a slot the other rules refuse: it reorders the starts a day already allows (PL-slot-windows, PL-slot-day-limit, PL-later-only, PL-busy-reads) and never the days.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"
- **GH-off** (holds) With the switch off no placer reads the history: the answer is the one it gave before this spec, by value.
  Pin: `packages/plan-domain/src/insights/good-hours.test.ts` "where sessions hold and slip is read from the past, and the placer leans on it only when switched on (GH-count, GH-thin, GH-tie, GH-off)"

Where the preference is read: the one-click move, the event card's two offers and conflict healing's offered places
(`hours:` in `PlannerPage.tsx`, `EventDialog.tsx` and `insights/conflicts.ts`). Re-balance, New course, catch-up, take ahead
and the rest after Finish keep the order they had; the leaf `free-slot.md` lists them under Open.
