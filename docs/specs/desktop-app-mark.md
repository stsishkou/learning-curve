# Desktop app rules: the reminder mark

Reviewed: 2026-12-11 at 7e047b5. Prefix: MAC. Why and how: `apps/apple/README.md`. Intent and open items:
`docs/superpowers/specs/2026-12-06-reminder-mark-design.md` and `docs/superpowers/specs/2026-12-08-shift-later-design.md`.

These rules cover the reminder mark of the Mac app in `apps/apple`: what it reminds of, how loud it is, where it sits
and what a press on it does. The rest of the app is in `desktop-app.md`, whose terms these rules share.

## Terms

- **mark**: the small breathing point the app keeps on the desktop while a reminder is due.
- **event**: anything with hours on today's page of the plan: an open session, or what is no session, such as a
  personal event.
- **reminder**: one thing the mark may remind of: the start of an event, or the end of a block.
- **zero**: the moment a reminder counts to: the event's start, or the block's end.
- **lead**: how long before its zero a reminder becomes due.
- **usual lead**: the lead Settings keeps for an event with no reminder of its own.
- **card**: what opens from the mark under the pointer. Its **head**, a strip across it, holds the sign of what a
  click does, the time to zero, the reason, and the switch between the **short card** and the **full card**.
- **control**: a button on the card that answers a reminder other than a click on it: A bit later, Later or Shift
  later.
- **hop**: the mark's move to another place of the screen.

## What is due

- **MAC-mark-event** (holds) An event of today is due from its lead before its start until its end, whether it is a
  session or not.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionIsDueFromItsLeadUntilItsEnd"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func anOpenSessionOrAnEventOffTheStopwatchReminds"
  Why: the owner, 2026-12-08: "all events that has a reminder should have such feature".
- **MAC-mark-own-lead** (holds) An event's own reminder is its lead; without one it takes the usual lead. A lead of
  nothing is due at the start.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionsOwnReminderBeatsTheUsualLead"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aLeadOfNothingIsDueAtTheStart"
- **MAC-mark-never** (holds) An event is never due when its reminder is off, when it has no hours, when it is on the
  stopwatch, when it is a finished or skipped session, or when its start cannot be read.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionWithItsReminderOffOrWithoutHoursNeverReminds"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func anOpenSessionOrAnEventOffTheStopwatchReminds"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aStartThatCannotBeReadGivesNothing"
- **MAC-mark-block** (holds) A running work block of a rhythm, and a break, are due from a fifth of their length before
  their end, at most 5 minutes, and stay due past it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aWorkBlockRemindsFromAFifthOfItAtMostFiveMinutes"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aBreakRemindsFromAFifthOfIt"
- **MAC-mark-no-block** (holds) A session timed whole and a paused work block are never due.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionTimedWholeAndAPausedBlockDoNotRemind"
- **MAC-mark-silenced** (holds) Settings can silence the sessions, the blocks, or the mark as a whole.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func eachReasonCanBeSilenced"
- **MAC-mark-one** (holds) There is one mark. Of the reminders due and not snoozed it shows a block before any
  session, and otherwise the one with the least time to its zero.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aBlockThatIsDueComesBeforeAnySession"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func theMarkShowsTheOneWithTheLeastTimeLeftAndSkipsASnoozedOne"
  Why: a click on a late session's mark starts it, which would take the stopwatch from the session being timed.

## The press

- **MAC-mark-click** (holds) A click on the mark or on its card starts the session, takes the break, or goes back to
  work, and the card shows which as a sign where its dot is. For a reader it sends nothing, and the card keeps the
  dot. The card has no button for it.
  Yields to: MAC-mark-put-away
  Why: the owner, 2026-12-07: a Start button "is redundant, because it starts by default".
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aClickDoesWhatTheReminderIsFor"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aReaderSendsNothing"
  Pin: `apps/apple/Mac/ReminderMark/MarkView.swift` "startable: state.startable,"
- **MAC-mark-snooze** (holds) With a snooze set in Settings the card has an A bit later button, which hides that
  reminder for the snooze's minutes and moves nothing in the plan. Without one, which is how the app comes, the mark
  stays until it is answered or its session is put off.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func theMarkShowsTheOneWithTheLeastTimeLeftAndSkipsASnoozedOne"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSnoozeIsDroppedWithItsReminder"
  Why: the owner, 2026-12-06: a mark that can be swatted away falls back into the blind spot.
- **MAC-mark-put-away** (holds) A click on the mark or the card of an event that is no session sends nothing and
  puts that mark away until its reminder is over.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func anEventsMarkHidesOnAPress"
  Pin: `apps/apple/Mac/ReminderMark/MarkPanelController.swift` "snoozed[reminder.id] = .infinity"
  Why: such an event has nothing to start, and a mark no click answers would stay until the event ends.
- **MAC-mark-put-away-sign** (holds) The card of an event that is no session shows a check as its sign.
  Pin: `apps/apple/Mac/ReminderMark/Reminder+Card.swift` "if hidesOnPress { return ("Put it away", "checkmark") }"
- **MAC-mark-put-off** (holds) The card of an event's reminder has a Later button, unless Settings switch it off. It asks
  the server to put the event off by the minutes set there (5, 10, 15 or 30; 10 as the app comes), or by those of
  MAC-mark-grows; the button names them. The server counts
  them from the press, or from the event's start when that is still ahead, takes the nearest five minutes that is
  later than both and keeps the event's length; a repeat moves for that day only. It refuses a session on the stopwatch,
  a finished session and an event with its reminder off. A block's reminder and a reader
  have no Later.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func laterPutsOffASessionAndNothingElse"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session that is late is put off from the press, to the nearest five minutes"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session still ahead is put off from its own start"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "what is unknown or finished is not moved"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "without push only the event itself moves, whatever its kind"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "an event with its reminder off is not put off"
  Pin: `packages/plan-service/src/services/focus.test.ts` "a session on the stopwatch, or one that is not open, is not put off"
  Pin: `packages/plan-service/src/services/focus.test.ts` "an event that is no session is put off too"
  Why: the owner, 2026-12-07: Later is expected to move the event itself, not only to hide its mark.
- **MAC-mark-grows** (holds) Put off again the same day, an event moves by the first of 30 minutes, 1 hour and 2 hours
  that is more than the last time, and by 2 hours from there on. The count is the server's, for each event; starting the
  event or the next day, which begins at 05:00, begins it again. A pushed event is not counted.
  Pin: `packages/plan-domain/src/focus/protocol.test.ts` "a session put off grows its next step and names the evening’s end and the next free day"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func laterGrowsAndLeavesTheDayPastItsStudyHours"
  Why: the owner, 2026-12-26: "each next put-off could extend timeout". On 24 December one pair of sessions was put off
  18 times in six hours, ten minutes each (`docs/put-off-loop-research.md`).
- **MAC-mark-other-day** (holds) When a session's next start would come at or after the end of its study day's last
  window, the card offers in place of Later and Shift later the next free slot of a later day, by its day and hour, and
  the press moves the session there. The slot is the placers' own (PL-slot-windows), around the other calendars as last
  read. It is not offered for an event that is no session, on a day without study windows, for a session that already
  stands after the last window, or with no free slot: those go on by minutes.
  Pin: `packages/plan-domain/src/focus/protocol.test.ts` "a session put off grows its next step and names the evening’s end and the next free day"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func laterGrowsAndLeavesTheDayPastItsStudyHours"
  Pin: `apps/apple/Mac/ReminderMark/MarkView.swift` "To \(Self.moment(start))"
  Why: an evening that slips by the hour takes the night; a start inside the window may still end after it
  (MAC-mark-past-midnight).
- **MAC-mark-put-off-step** (holds) Put-offs of one event in a row on one day are one step of history: Undo takes the
  event back to where it stood before the first, without asking (HIS-undo-asks). The step lists each of them. A change
  between two, an undo or a name given to the step ends the row.
  Pin: `packages/plan-service/src/services/focus.test.ts` "put-offs in a row are one step, and one undo takes the session back to where it first stood"
  Pin: `packages/plan-domain/src/core/history.ts` "export const undoSize"
  Why: put-offs took 41 of the 100 steps Undo keeps.
- **MAC-mark-shift** (holds) Beside Later the card has a Shift later button, unless Settings switch it or Later off.
  It asks for the same move with `push`, and the server then also moves what MAC-mark-shift-chain names.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func shiftLaterAsksForThePush"
  Pin: `apps/apple/Mac/ReminderMark/MarkView.swift` "if settings.markShift {"
  Why: the owner, 2026-12-08: a shift moves "appropriatelly all events in a row to avoid overflow".
- **MAC-mark-shift-chain** (holds) With `push`, an event of that day that a moved event now lies over, and did not lie
  over before the press, starts where that event ends and keeps its length; it is then a moved event itself. An event
  that starts exactly where a moved one ends stays, and so does one a moved event already lay over.
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a shift pushes what the move would overlap and leaves the rest"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a pushed event pushes the next, and a gap ends the chain"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "two events that start together are both pushed and stay side by side"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "an event that starts where the moved one now ends stays"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "what lay over the event before the press stays"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a shift pressed late does not push an event the move never reaches"
- **MAC-mark-shift-who** (holds) A shift pushes only an event with hours whose reminder is not off, on a calendar that
  is not hidden. It never pushes a finished or skipped session or the session on the stopwatch.
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "an event without a reminder, a finished session and the one on the stopwatch are not pushed"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "an event on a hidden calendar is not pushed"
  Why: the owner, 2026-12-08: an event that must not move is a later feature; until then the reminder decides.
- **MAC-mark-past-midnight** (holds) An event put off may end after midnight, and a shift goes on pushing the events
  after midnight as before it.
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "an event put off may run past midnight"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a shift late in the evening pushes the last session past midnight"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a shift past midnight goes on pushing the events after it"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "the plan takes a shift that runs past midnight"
  Why: the owner, 2026-12-03: a session from 23:00 to 01:00 "should not be an error"; 2026-12-08, of a refused shift
  at 22:30: "Review function taking into account that midnight is near!"
- **MAC-mark-shift-step** (holds) A shift is one step of history, whatever it moves. A repeat in it leaves its series
  for that day.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "events.move takes one day of a repeat out of its series, in the same step"
  Pin: `packages/plan-service/src/services/focus.test.ts` "a shift moves the session and the event after it, and one undo puts both back"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a repeat is moved for that day only"
- **MAC-mark-through** (holds) A click anywhere but on the mark or its card goes to what lies under it.
  Pin: `apps/apple/Mac/ReminderMark/MarkPanel.swift` "Until the pointer is on the mark, every click belongs to what lies under the window."

## The card

- **MAC-mark-card-head** (holds) The card's head lies over the mark. The rest of the card hangs below the head, or
  above it when the screen has more room above and not enough below, and the head does not move when the card
  changes between short and full. Sideways the card moves just enough to stay 8 pt inside the screen.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CardPlaceTests.swift` "func inTheOpenTheCardHangsBelowAHeadOverTheMark"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CardPlaceTests.swift` "func withoutRoomBelowItOpensUpAndStaysOnTheScreen"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CardPlaceTests.swift` "func theHeadDoesNotMoveWhenTheCardGrowsWhicheverWayItOpens"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CardPlaceTests.swift` "func nearASideTheCardMovesJustEnoughToStayOnTheScreen"
  Why: the pointer that opened the card stays on the switch it pressed, and no control slides under it.
- **MAC-mark-card-short** (holds) The short card is 340 pt wide. Its head says the reason in one line, cut at its end
  when longer, and its controls follow in one row of words with their signs, or one under another when the words do
  not fit side by side.
  Pin: `apps/apple/Mac/ReminderMark/MarkCard.swift` "static let width = 340.0"
  Pin: `apps/apple/Mac/ReminderMark/MarkCardControls.swift` "MarkChipRow(spacing: 6) { chips }"
  Why: the owner, 2026-12-11: the card on hover "is too wide"; it was one strip of up to 620 pt.
- **MAC-mark-card-full** (holds) The full card is as wide as the short one. It says the reason at its length, up to
  three lines, the event's calendar and hours and what a click does, and gives each control a line of its own that
  says what it does. The switch in the head opens and closes it, and the choice stays for the next card.
  Pin: `apps/apple/Mac/Settings/AppSettings.swift` "var markCardFull: Bool"
  Pin: `apps/apple/Mac/ReminderMark/MarkCardDetails.swift` "reminder.clickHint(startable: startable)"
  Why: the owner, 2026-12-11: a view "that could help to review reminder popup description more clear".
- **MAC-mark-card-lit** (holds) The control under the pointer is lighter than the others, and the sign of what a
  click does is ringed while the pointer is on a part of the card that a click answers.
  Pin: `apps/apple/Mac/ReminderMark/MarkHoverButton.swift` "MarkCardButtonStyle(hovered: pointer.map(frame.contains) ?? false"
  Pin: `apps/apple/Mac/ReminderMark/MarkCard.swift` "lit: pointer.map { face.contains($0) || full && details.contains($0) } ?? false"
  Why: the owner, 2026-12-11: "use its controls more precise".

## How loud

- **MAC-mark-louder** (holds) The mark only grows as time runs out: from 12 pt across, a quarter dense and one breath in
  4.2 s when its lead begins, to 32 pt, three quarters dense and 1.4 s at zero, to 50 pt and 0.95 s three minutes past.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func theMarkIsQuietWhenItsLeadBegins"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func theMarkIsLoudAtZero"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func theMarkIsLoudestThreeMinutesPastZero"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func theMarkOnlyGrowsLouderAsTimeRunsOut"
- **MAC-mark-breath** (holds) The mark breathes on a smooth curve and never blinks. Past zero the breath is a double
  beat.
  Yields to: MAC-mark-crack-stays
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func aBreathSwellsAndSinksSmoothlyBeforeZero"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func pastZeroTheBreathIsADoubleBeat"
- **MAC-mark-looks** (holds) The looks are the glass bead, the sonar, the smudge, the sparkler, the peeper, the
  fly, the fruit fly and the cracked glass. The sonar sends one ring, then two, then three as time runs out. The sparkler moves in every part at once,
  and holds all of it with the breath.
  Pin: `apps/apple/Mac/ReminderMark/MarkLook.swift` "case crack"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPulseTests.swift` "func theSonarSendsMoreRingsAsTimeRunsOut"
- **MAC-mark-peeper** (holds) The peeper is an eye that rests on a point and darts to the next. With time to spare it
  looks around and glances at the pointer; with none left every look is at the pointer. It blinks; its upper lid is
  half shut at first, open at zero and lowered again past it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func withNoTimeLeftItStaresAtThePointer"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func withTimeToSpareItOnlyGlancesAtThePointer"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func withoutAPointerItLooksAround"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func itBlinksShutAndOpensAgain"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func aBlinkIsNotMovedByTheTimeRunningOut"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PeeperPoseTests.swift` "func itIsSleepyAtFirstWideAwakeAtZeroAndGlaresPastIt"
- **MAC-mark-fly** (holds) The fly sits, turns on the spot to where it will go, walks there at one pace within its
  place and sits again; its legs keep step with the ground it covers. Sitting, it rubs its front legs or its hind
  ones. The less time is left the more it walks. Past its zero it buzzes its wings.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func theFlyNeverLeavesItsPlace"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itSitsStillBetweenItsRuns"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func theLessTimeIsLeftTheMoreItRuns"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itFacesTheWayItRuns"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itTurnsToWhereItGoesBeforeItSetsOff"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itRubsItsLegsOnlyWhileItSits"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itBuzzesOnlyPastItsZero"
- **MAC-mark-fly-steady** (holds) A fly never jumps from one spot to another or snaps round, and the time running
  out does not move it: its beats come at one pace for the whole wait.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itNeitherJumpsNorSnapsRound"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func itIsNotMovedByTheTimeRunningOut"
  Why: the first fly took its pace from the time left, and on a clock of years that put it somewhere else on every
  frame (the owner, 2026-12-07: "movements of fly are very, very strange").
- **MAC-mark-fly-carried** (holds) A fly is not squeezed by a hop: it flies it, weaving, with its legs drawn in.
  Where the wander carries it, it walks that way instead of sliding.
  Pin: `apps/apple/Mac/ReminderMark/MarkPanelController.swift` "private func crawl(from before: CGSize, over passed: Double)"
  Pin: `apps/apple/Mac/ReminderMark/MarkBody.swift` "private func fly(_ kind: FlyKind) -> some View"
- **MAC-mark-fruit-fly** (holds) The fruit fly is less than half the house fly's length at every size, walks less
  than a third as often and buzzes less than half as often.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FlyPoseTests.swift` "func aFruitFlyIsLessThanHalfAHouseFlyAndWalksLessOften"
  Why: the owner, 2026-12-07: a fruit fly "has not to steal so much attention".
- **MAC-mark-crack** (holds) The cracked glass is a crack in the screen at the mark's place, broken as a pane
  breaks: crushed at the point of the hit, seven fine cracks of every length running out from it that close toward their
  tips and fork, and a few
  cracks across from one to the next, most of them near the hit; slivers have flaked off the cracks' edges and
  hairs of cracks run beside them. It is a chip when the lead begins and only ever
  gets longer as time runs out, no stretch showing farther out than the crack has run; it never leaves its reach.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func theCrackStaysInsideItsReach"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func theCrackOnlyEverGetsLonger"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func noStretchShowsFartherOutThanTheCrackHasRun"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func itIsCrushedAtTheHitForksAndIsCrackedAcross"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func aCrackClosesTowardItsTipAndTheCracksAcrossCrowdTheHit"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func slivesFlakeOffTheEdgesAndHairsRunBesideTheCracks"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func itIsAFewLongCracksAndNotAWeb"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/CrackWebTests.swift` "func theSamePaneCracksTheSameWay"
- **MAC-mark-crack-stays** (holds) The cracked glass neither hops nor wanders, whatever Settings say: it stays
  where it appeared or was dragged to. It does not breathe, glint or glow either: it only grows.
  Pin: `apps/apple/Mac/ReminderMark/MarkLook.swift` "var stays: Bool { self == .crack }"
  Pin: `apps/apple/Mac/ReminderMark/MarkPanelController.swift` "guard model.settings.markWander, overdue > 0, !model.settings.markLook.stays,"
  Pin: `apps/apple/Mac/ReminderMark/MarkPanelController.swift` "!model.settings.markLook.stays, put != reminder.id"
  Pin: `apps/apple/Mac/ReminderMark/MarkBody.swift` "CrackBody(pulse: pulse, tint: tint, squash: squash, blurs: blurs)"
  Why: the owner, 2026-12-07: it is the only look "which should not move when time is over", and its "permanent
  blinking" and "too much lines" made it "not real"; a crack that walked or pulsed would be no crack.
- **MAC-mark-reduce-motion** (holds) With the system's Reduce Motion the mark neither breathes nor flies. The timer's
  still mode does not still it.
  Pin: `apps/apple/Mac/ReminderMark/MarkView.swift` "let still = reduceMotion || state.posed != nil"
  Why: the owner keeps the timer's face still, and a mark that never moves is the banner he already misses.

## Where

- **MAC-mark-place** (holds) A reminder's mark appears at a random place of the screen the pointer is on, 60 pt or more
  from its sides and 200 pt or more from the pointer.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPlaceTests.swift` "func aSpotKeepsFromTheSidesThePointerAndWhereTheMarkWas"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPlaceTests.swift` "func anAreaTooSmallStillAnswersInsideIt"
- **MAC-mark-drag** (holds) With dragging on in Settings, a press that moves carries the mark, and never past the
  60 pt from the sides.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkPlaceTests.swift` "func aHeldPointIsKeptInsideTheMargins"
- **MAC-mark-hop** (holds) With Fidget on in Settings the mark hops at the pace chosen there, a wait picked at random
  between 30 and 60 seconds each time or a fixed one of 15 seconds to 5 minutes: it crouches, flies along an arc bent
  by three tenths of the way, and lands. It does not hop under the pointer, while dragged, or once it was put somewhere by hand.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/HopPathTests.swift` "func theMarkCrouchesFliesAndLands"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/HopPathTests.swift` "func theArcBendsAwayFromTheStraightLineByThreeTenthsOfTheWay"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/HopPathTests.swift` "func aLongerWayTakesLongerWithinLimits"
  Pin: `apps/apple/Mac/ReminderMark/MarkPanelController.swift` ".random(in: 30...60, using: &generator)"
  Pin: `apps/apple/Mac/Settings/AppSettings.swift` "static let fidgetPaces = [15, 30, 60, 120, 300]"
- **MAC-mark-wander** (holds) With wandering on in Settings, a mark of any look past its zero drifts slowly around its
  place, up to 110 pt to each side and 64 pt up and down, wider the longer it is overdue. Under the pointer it waits.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkWanderTests.swift` "func aMarkBeforeItsZeroStaysWhereItIs"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkWanderTests.swift` "func anOverdueMarkWandersFromItsPlaceAndNeverPastItsReach"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/MarkWanderTests.swift` "func theLongerOverdueTheWiderItWanders"
- **MAC-mark-trail** (holds) A hop draws its path: a tail that follows the mark and never passes it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/HopPathTests.swift` "func theTailFollowsTheHeadAndNeverPassesIt"
