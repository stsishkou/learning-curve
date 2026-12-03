# Event shapes

Reviewed: 2026-12-03 at 100d2ee. Source of truth:

- `packages/plan-domain/src/core/types.ts` and `packages/plan-domain/src/core/kinds.ts`;
- `packages/plan-domain/src/core/sittings.ts` and `packages/plan-domain/src/core/recurrence.ts`;
- `docs/google-compatibility-research.md`, section 5 (tasks).

## Intent

- **30 Nov:** "Better to have addition set up for `lab` or better `milestone` (something common, becase not all cources has labs, but some quize or exams)".
- **28 Nov:** "event could be splitted between multiple sessions during day or week … need to see what is partially done, probably good to have a progress bar on event".
- **1 Dec:** "looks like some events more similar to the tasks". The ruling that followed is to keep every plan item a calendar event, with no mirror in Google Tasks (google-compatibility research, section 5.5).

## Now

- **Session.** Its kind is study, lab, quiz or exam (`SESSION_KINDS`).
  - A lab keeps its own scheduling rules: re-balance needs 2 free hours in a row for it, inside one window.
  - A quiz or an exam only marks the session; it moves and splits like any other (ruling of 30 Nov, 9fd01147).
- **Sittings.** One session can be spread over linked sittings, made by `session.continue` and `event.split`.
  - It counts once in the pace.
  - It is drawn as one bar, with a thread between the sittings in the week and the month.
- **Personal event** (`kind: 'personal'`). It is busy or free and is never a session of a course. An all-day event added in the form is personal.
- **All-day events over several days, and overnight events.** A busy all-day event blocks study on its days.
- **Repeat.** A weekly rule, possibly every few weeks, possibly with an end. See [Repeats](../features/repeats.md).
- **Milestone.** The deadline is a free all-day event, and its countdown is set by `plan.countdown`.
- **Review.** Its spacing follows the module it reviews, so re-balance leaves it in place.

## Rules that hold

- **Lengths are the plan's estimate.** A resized or split session keeps the length it was first planned with (59118eb). Placers do not change lengths.
- **A session's own sittings never warn as overlaps** in its dialog (cb5217f).

## Open

None yet.

## Trajectory

- **A session split into sittings to fit short windows,** such as two 1 h lunch breaks for a 2 h session. Today no placer changes a session's shape. See [Re-balance](../features/placement/rebalance.md), Open.

## Lessons

None yet.
