# Desktop app rules: the reminder mark

Reviewed: 2026-12-06 at 5da557a. Prefix: MAC. Why and how: `apps/apple/README.md`. Intent and open items:
`docs/superpowers/specs/2026-12-06-reminder-mark-design.md`.

These rules cover the reminder mark of the Mac app in `apps/apple`: what it reminds of, how loud it is, where it sits
and what a press on it does. The rest of the app is in `desktop-app.md`, whose terms these rules share.

## Terms

- **mark**: the small breathing point the app keeps on the desktop while a reminder is due.
- **reminder**: one thing the mark may remind of: the start of a session, or the end of a block.
- **zero**: the moment a reminder counts to: the session's start, or the block's end.
- **lead**: how long before its zero a reminder becomes due.
- **usual lead**: the lead Settings keeps for a session with no reminder of its own.
- **card**: what opens from the mark under the pointer, with the time to zero and the reason.
- **hop**: the mark's move to another place of the screen.

## What is due

- **MAC-mark-session** (holds) An open session of today is due from its lead before its start until its end.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionIsDueFromItsLeadUntilItsEnd"
- **MAC-mark-own-lead** (holds) A session's own reminder is its lead; without one it takes the usual lead. A lead of
  nothing is due at the start.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionsOwnReminderBeatsTheUsualLead"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aLeadOfNothingIsDueAtTheStart"
- **MAC-mark-never** (holds) A session is never due when its reminder is off, when it has no hours, when it is on the
  stopwatch, when it is not open, or when its start cannot be read.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func aSessionWithItsReminderOffOrWithoutHoursNeverReminds"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func onlyAnOpenSessionOffTheStopwatchReminds"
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
  Why: a click on a late session's mark starts it, which would take the stopwatch from the session being timed.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func theMarkShowsTheOneWithTheLeastTimeLeftAndSkipsASnoozedOne"

## The press

- **MAC-mark-click** (holds) A click on the mark or on its card starts the session, takes the break, or goes back to
  work, and the card shows which as a sign where its dot is. For a reader it sends nothing, and the card keeps the
  dot. The card has no button for it.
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
- **MAC-mark-later** (holds) The card of a session's reminder has a Later button, unless Settings switch it off. It
  asks the server to put the session off by the minutes set there (5, 10, 15 or 30; 10 as the app comes). The server
  counts them from the press, or from the session's start when that is still ahead, takes the nearest five minutes
  that is later than both, keeps the session's length, and refuses a move past midnight, a session on the stopwatch
  and one that is not open. A block's reminder and a reader have no Later.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ReminderBoardTests.swift` "func laterPutsOffASessionAndNothingElse"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session that is late is put off from the press, to the nearest five minutes"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "a session still ahead is put off from its own start"
  Pin: `packages/plan-domain/src/focus/postpone.test.ts` "what is not an open session, or would run past midnight, is not moved"
  Pin: `packages/plan-service/src/services/focus.test.ts` "a session on the stopwatch, or one that is not open, is not put off"
  Why: the owner, 2026-12-07: Later is expected to move the event itself, not only to hide its mark.
- **MAC-mark-through** (holds) A click anywhere but on the mark or its card goes to what lies under it.
  Pin: `apps/apple/Mac/ReminderMark/MarkPanel.swift` "Until the pointer is on the mark, every click belongs to what lies under the window."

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
