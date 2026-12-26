# Rule specs

What must hold, as short rules. Each rule has a stable ID, a status (`holds`, `planned` or `question`) and a pin to
the test that fails when the rule breaks. A narrative doc, a README or a skill cites a rule by its ID instead of
restating it, so a rule is changed in one place.

How to write, change and review them: the `rule-specs` skill, `.claude/skills/rule-specs/SKILL.md`. Check them with
`node .claude/skills/rule-specs/scripts/check-specs.mjs`.

| Spec | Prefix | Covers |
|---|---|---|
| [rebalance.md](rebalance.md) | RB | Re-balancing one calendar: the request, the rhythm, the order of aims, the time of day, the stored change, the options and the service |
| [rebalance-room.md](rebalance-room.md) | RB | The study time and the room a re-balance places into: study windows, past midnight too, the study day of a session, free slots, the day limit and the budget |
| [placement.md](placement.md) | PL | The placers other than re-balance: the free slot, its offers in the event card, the one-click move, the offer after a take ahead, and starting again after a missed stretch |
| [schedule.md](schedule.md) | SC | How late a course or the plan is: the three gaps in days, the target, the planned finish, the forecast and the pace |
| [desktop-app.md](desktop-app.md) | MAC | The Mac menu-bar app over the shared stopwatch: the contract, the presses, the connection, the lists, the timer and staying awake |
| [desktop-app-mark.md](desktop-app-mark.md) | MAC | The Mac app's reminder mark: what is due, the press, how loud it is and where it sits |
| [desktop-app-notes.md](desktop-app-notes.md) | MAC | How the Mac app adds to a session's note: the panel, the front tab's link, the clipboard, the shortcut and the App Intents |
| [session-notes.md](session-notes.md) | NOTE | A person's notes on their sessions: the note, its versions and the bin, its sections and lines, connected sessions, the card and Focus, export and import, what agents may add |
| [session-notes-questions.md](session-notes-questions.md) | NOTE | Questions written in a note: the syntax, the mark kept with the note and the prompt that drafts them |
| [time-away.md](time-away.md) | TA | Time away: «Личное» as the system calendar, the layer, the days set apart, the switches, export and import |
| [phone.md](phone.md) | PH | The phone as a browser of the one server: reaching it over Tailscale, installing it, reminders with the app closed, and the Plan page's home of Сейчас and Сегодня at a phone's width |
| [planner-window.md](planner-window.md) | WIN | The planner's desktop window: the built-in address, its own page, links in and out, and its life as an app |
| [event-selection.md](event-selection.md) | SEL | Selecting several events in the week, day and month grids and moving them together: picking, ending, moving, the bar and its help |
| [calendar-list.md](calendar-list.md) | CL | The calendars on screen in this browser: the «Календари» button, the list it opens, its label picks and the system calendar's lock, and what the filter remembers |
| [calendar-sync.md](calendar-sync.md) | SYNC | Keeping the plan in Google Calendar or Outlook: the calendars on either side, the connections and what each receives, how a sign-in ends, and what the dialogs say |
| [calendar-sync-from.md](calendar-sync-from.md) | SYNC | Showing a connection's own calendars in the planner, read-only: what is offered, Google's reading access, the reads, the grids, and what they do to placement, the budget and agents |
| [session-loop.md](session-loop.md) | LOOP | Before and after a session: its brief, a goal for every session (an agent's draft, New course), the tick dialog, where the person really studies, «Лучшие часы», and results apart from what waits for an answer |
| [sections.md](sections.md) | SEC | The app's pages and their order, the day card of Today, the courses' cushion and the settings page |
| [share.md](share.md) | SHR | The calendar given to somebody else: what an address says, busy only by default, and how it is taken back |
| [look.md](look.md) | LOOK | How course colours are drawn in each theme, how a session's outcome (done, skipped, missed) is drawn, and what red means |
| [change-preview.md](change-preview.md) | PV | A re-plan looked at on the calendar before it is stored: where the preview stands, the list linked to the grid, the weeks with their room, reasons on the grid, and Apply |
| [history.md](history.md) | HIS | The plan's history: what a step holds and the limit, kept points, detours and fidgeting, tidying and the cleared steps, roads not taken, the History window and its line, findings, and an event's trail |
| [runway.md](runway.md) | RWY | The strip above the calendar from a course's first session to its deadline: what its names do when clicked, and its rows on a phone |
| [toolbar.md](toolbar.md) | BAR | Where each action of the planner page is found: the bar over the calendar, its two menus and the app's settings |
| [next-up.md](next-up.md) | NEXT | What comes next in one line: the chip in the app's bar, its order and wording, and the browser tab's title |
| [keys.md](keys.md) | KEY | Page-level keyboard shortcuts: the switch for character keys, kept per browser, and keys in any keyboard layout |
| [intake.md](intake.md) | IN | New course from a course's web page or a pasted syllabus: the sites read, robots, the fetcher's guards, the draft in the form, packing short lessons and the learned pace |
| [progress.md](progress.md) | PRG | The Progress page: the four sections its cards stand in, the hours really spent by period, the sessions behind a number, the pairs on a wide window, a chart read with the keys, a card opened large, and its tables at a phone's width |
| [good-hours.md](good-hours.md) | GH | The hours the person's sessions really get done in, from their own past: the bands, how many sessions it takes to call one, the card on Progress, and the one switch that lets the free-slot placer put good hours first |
| [forecast.md](forecast.md) | FO | The chance of finishing each deadline from the weeks actually worked: which courses, thin history, the method, the cheapest change, and where it shows |
| [backup.md](backup.md) | BAK | Taking a person's data out as one zip and putting it back: what it holds and leaves out, the preview, and a restore that fails whole |
| [routines.md](routines.md) | RTN | Routines: a repeating block that is not a course, its one switch for counting toward the week, marking an occurrence done and the count of the week, and what the placers do with it |
| [rewards.md](rewards.md) | REW | How the plan answers what the person did: the streak of weeks with a spare week, the card of a finished course, and the close of the day |
| [capacity.md](capacity.md) | CAP | What a person can do varies: a light day or a day off in one press, a week at a fraction of the budget, and the weeks after sick leave never filled past their capacity |
| [course-life.md](course-life.md) | LIFE | A course's life: upcoming, active, done or set aside, read from its sessions where it can be; setting aside and picking up; the courses that count; the lists that fold the courses that are over; the logbook of finished ones |
| [exam.md](exam.md) | EXAM | A deadline that is an exam: its kind and margin, the material-by day every forecast and re-balance aims at, and the recall sessions placed in the days before it |
| [conflicts.md](conflicts.md) | CF | A meeting of another calendar on an open study session: how it is found, the place offered, the question on the notices, Keep, how fresh it is and the push with its Accept |
| [week-review.md](week-review.md) | WKR | The note of a week's review: what its box starts with, the draft the rules make of the week, quiet mode, and the chat prompt beside it |
| [what-if.md](what-if.md) | WIF | Asking "what if" before changing anything: levers stacked on the plan, every course's finish and chance now and then, and keeping the lot as one step or leaving with nothing stored |
| [knowledge-map.md](knowledge-map.md) | KNOW | What the person knows now: a tile per topic of every course, its state in words from the sessions and reviews done and the answers kept in notes, the windows that tell learned from not revisited, and where it stands on Progress |
| [week-figures.md](week-figures.md) | WF | What a week's hours are called wherever a screen shows them: done, planned, capacity and Monday's plan, from one function |

Specs not written yet, in the order the work is likely to need them:

- the shared stopwatch's own rules, now in the tests of `packages/plan-domain/src/focus/`;
- placement beyond re-balance and the free slot: New course, catch-up and slide;
- the calendar sync's rounds: reading the app, taking edits in and holding the ones that wait for review, now told in
  the guide's `calendar-sync` chapter.
