# The calendar follows a moved day: design

## Why

An event can leave the period on screen in three ways: the period is changed, the event is dragged, or it is moved
from its card. Today the first one cross-fades with no sense of direction, the second one stops at the edge of the
week or the month, and the third one moves the event out of sight while the calendar stays where it was. The owner
loses track of where the event went.

## Goals

- Every change of period in Day, Week and Month reads as a slide in the direction of time.
- A drag can cross the edge of the period: held at the edge, the calendar slides to the next period and the drag
  goes on.
- An event moved from its card to a day outside the period takes the calendar with it, with the same slide.
- The card of an event has a date and a time field, so it can be sent to any day in one step.

## Non-goals

- Year and List keep the cross-fade. A change of view (Week to Month) keeps the cross-fade.
- No continuous, finger-following scroll between weeks: the calendar turns one whole period at a time.
- Dragging in the month on a touch screen stays as it is (there is none).

## Anti-goals

- A period that turns by surprise while an event is only dragged past the edge. The edge has to be held, and it
  shows that it is about to turn.
- A drag that is lost, or stored on the wrong day, because the calendar turned under it.
- Motion for people who asked for none: `prefers-reduced-motion` gets the turn without the slide.

## How it works today

- `usePlannerView` (`pages/planner/model/use-planner-view.ts`) turns the URL into dates; `goTo`, `step` and `today`
  patch the URL through `onSearchChange`.
- The app (`apps/web/src/routes/index.tsx`) navigates with `viewTransition: true` when the patch holds `view`,
  `week` or `day`; `.lc-calendar` has `view-transition-name: lc-calendar` and a 180 ms cross-fade (`theme.css`).
- `WeekGrid` drags an event with pointer capture on the event's own button and clamps the day to the columns drawn
  (`placeDrag`). `MonthGrid` does the same on the chip. Both find the dragged event in `items`, so it would vanish
  the moment the period changed.
- `EventNudge` in the event card steps the day and the time; `onDayChange` only records which repeat is open.
  The date and time inputs exist in `EventForm` alone (new event, full edit).

## Approaches

1. **Named view transition with a direction (picked).** The module says which way it goes; the app passes it to the
   router as view-transition types; CSS slides the old picture out and the new one in. One mechanism for the
   toolbar, the keyboard, the mini month, the card and the drag. Cost: the slide exists only in the app, not in the
   stand, so stories test the direction and the real page tests the motion.
2. **The grid draws two periods and slides them itself.** Works everywhere and can follow a finger. Cost: both
   grids render twice during a turn, and `WeekGrid` (966 lines) has to learn to be two of itself.
3. **Only the new period slides in.** A CSS animation keyed by the period. Cheap, but the old period just vanishes,
   which is not the "slider" the owner asked for.

Picked 1. If the check in Task 4 shows a view transition breaks a live drag, the turn during a drag (only that)
falls back to 3, which needs no transition.

## Design

### Direction

`goTo(day)` compares `day` with the period on screen: before it is `back`, after it `forward`, inside it nothing.
`onSearchChange(patch, { slide })` carries it. Day and Week slide sideways (forward: the new period comes from the
right). Month slides up and down (forward: from below), because its weeks are stacked. 260 ms, ease-in-out, clipped
to the calendar's box so nothing passes over the side panel.

### Dragging past the edge

- **Where:** Week and Day: the 32 px inside the left and right edges of the day columns, and anything beyond them.
  Month: the 32 px inside the top and bottom of the weeks.
- **When:** the pointer rests there 500 ms; then again every 800 ms while it stays. A strip on that edge fills
  during the wait, so the turn is announced.
- **What turns:** one period of the view: a day, a week (5 or 7 days), a month.
- **The dragged event** is drawn from the drag itself, under the pointer, in whatever period is on screen. Its day
  is the column or cell under the pointer; its time (Week, Day) is kept as the pointer has it.
- **Drop** stores the move once, as one change, wherever it lands. A repeat of a series becomes a separate event,
  as it does today.
- **Escape** drops the drag and returns to the period it started in.
- Resizing an edge of an event never turns the period.
- A missed session dragged in from the unfinished row turns the period the same way.

### Moving from the card

- A step of the day arrows that lands outside the period on screen takes the calendar to that period; the card
  stays open and moves next to the event.
- New: a date field and a start-time field beside the arrows, and a **Move** button that appears when they differ
  from the event. Move (or Enter) stores one change. The length stays. The same limits as the arrows: a timed event
  may not cross midnight; a series may not land on a weekday it already repeats on, and says so.
- The form of a new event: when its date leaves the period, the calendar follows the draft.

## Left to the builder

- The look of the edge strip, within the existing tokens.
- Whether the dragged card gets its own view-transition name or is drawn outside the calendar's box, as long as it
  stays under the pointer during a turn.
