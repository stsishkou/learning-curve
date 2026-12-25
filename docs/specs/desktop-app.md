# Desktop app rules

Reviewed: 2026-12-17 at 1de34e6b. Prefix: MAC. Why and how: `apps/apple/README.md`. Intent and open items:
`docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md`.

These rules cover the Mac menu-bar app in `apps/apple`: its contract with the server, its presses and connection, its
lists, its timer and how it keeps the Mac awake. The reminder mark is in `desktop-app-mark.md`, how the app adds to a
session's note in `desktop-app-notes.md`, the notes themselves in `session-notes.md`. The stopwatch's own rules
belong to the server. Those rules are the queue, the rhythm, what Finish logs and taking a session ahead. They are
pinned by the tests in `packages/plan-domain/src/focus/`, and the app follows them as the snapshot gives them.

## Terms

- **server**: the planner that holds the one shared stopwatch, at `http://localhost:3000` until Settings names another.
- **snapshot**: what the server says at a moment, read on the server's clock. It carries:
  - the stopwatch;
  - today's sessions and the queue;
  - the progress.
- **press**: a command the app sends to the server, such as start, pause, finish or pull.
- **floating timer**: the small frameless window that shows a face.
- **face**: the picture of the time: ring, grid, hourglass, digits, tide, candle, sundown or fuse.
- **block**: the current work or rest part of a rhythm.
- **Today view**: the menu's view of one day.
- **Plan view**: the menu's list of today, the queue and the days ahead.

## The contract

- **MAC-no-plan-rules** (holds) The app decides nothing about the plan. What is listed, which session is timed and
  what Finish logs all come from the snapshot. The app computes only three things itself: the elapsed time, the
  start and pause presses, and which reminder is due (MAC-mark-event, MAC-mark-block). The shared transitions hold
  the first two to the server's rules.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ElapsedTests.swift` "func replaysStartAndPauseTransitions"
- **MAC-shared-fixtures** (holds) The protocol's fixtures are the files in `packages/plan-domain/src/focus/fixtures/`.
  The app decodes every snapshot in them, and every command makes a round trip through encoding and decoding.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift` "func decodesEverySnapshot"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift` "func commandsRoundTrip"
  Why: the protocol changes on both sides in one change, and drift fails on one side or the other.
- **MAC-server-clock** (holds) The app reads time on the server's clock, never on the Mac's.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func offsetFollowsTheServerClock"
  Why: a Mac whose clock is off still shows the same time as the Focus page.
- **MAC-link** (holds) Nothing reaches the app except the link `learningcurve://focus?session=<uid>`. The link brings
  the timer forward. It starts that session only when nothing else is timed, and resumes it when it is the paused one.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusLinkTests.swift` "func aLinkStartsAnOpenSessionWhenNothingRuns"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusLinkTests.swift` "func aLinkDoesNotTakeTheStopwatchFromARunningSession"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusLinkTests.swift` "func aLinkResumesItsPausedSession"
- **MAC-open-planner** (holds) While the desktop app is running, opening the planner or a session from the app
  shows it there, and otherwise in the browser. The app never starts the desktop app.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PlannerURLTests.swift` "func theDesktopIsUsedOnlyWhileItRuns"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/PlannerURLTests.swift` "func theDesktopLinkCarriesNoAddress"
  Pin: `apps/apple/Mac/Planner/PlannerOpener.swift` "NSRunningApplication.runningApplications(withBundleIdentifier: PlannerURL.desktopBundleID)"
  Why: links follow where the owner already works. The desktop app's side is WIN-link in `planner-window.md`.
- **MAC-timer-stream** (holds) The app opens the server's event stream as a timer: `/api/focus/events?as=timer`.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusClientTests.swift` "func eventsYieldSnapshotsAndEndWithTheStream"
- **MAC-planner-opened** (holds) When the planner is opened in a new tab or window while a timer stream is open, or
  one opens within 10 s, the server resumes the paused session, or starts the session of the moment when nothing is
  timed. Nothing changes while the stopwatch runs, during a break, with no open session to time, or on a reload of
  the page.
  Pin: `packages/plan-service/src/services/focus.test.ts` "opening the planner starts the stopwatch only when it stands still and a timer watches or soon comes"
  Pin: `apps/web/src/shell/announce-arrival.ts` "if (storage.getItem(KEY) !== null) return"
  Why: the owner, 17 Dec 2026: "When web/desktop app is started, the tray app should run its timer if it is opened".
  The server decides, so MAC-no-plan-rules stands.
- **MAC-bearer** (holds) A request carries a bearer header only when the Keychain holds a device token.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusClientTests.swift` "func bearerOnlyWithAToken"

## Presses

- **MAC-instant-press** (holds) Start and pause show at once, and the server's answer then replaces the guess. Every
  other press waits for the answer.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func startShowsAtOnceAndTheAnswerReplacesTheGuess"
- **MAC-one-press** (holds) While one press waits for its answer, another press is ignored.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func secondPressWhileWaitingIsIgnored"
- **MAC-kept-press** (holds) While the server is unreachable, the app keeps one press, and sends it again when the
  stream speaks.
  - A finish is never kept.
  - A kept press the server then refuses is dropped.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func unreachableKeepsOnePressAndSendsItAgain"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func finishIsNotKept"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func aKeptPressTheServerThenRefusesIsDropped"
- **MAC-conflict** (holds) A press made on an out-of-date snapshot shows what the server kept instead. A refused press
  is dropped, and the app shows the server's message.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func conflictShowsWhatWon"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func refusalDropsThePress"
- **MAC-stale-snapshot** (holds) An older snapshot never undoes a press that waits. A server that started over is
  believed.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func aStaleSnapshotDoesNotUndoAPressThatWaits"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func aServerThatStartedOverIsBelieved"
- **MAC-reader** (holds) A caller who may only read sees the lists but cannot press, and a link starts nothing for it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func readerCannotPress"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusLinkTests.swift` "func aReaderStartsNothing"
- **MAC-first-snapshot** (holds) Nothing is pressed before the first snapshot arrives. A link that comes earlier waits
  for it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func nothingIsPressedBeforeTheFirstSnapshot"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func aLinkThatComesBeforeTheFirstSnapshotIsKeptForIt"
- **MAC-long-run** (holds) Before logging a long run, Finish asks first and offers the server's two answers: log all
  of it, or type the minutes.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func longRunAsks"
  Pin: `packages/plan-domain/src/focus/finish.test.ts` "asks about a run longer than twice the plan"
- **MAC-second-press** (holds) The Finish and reset buttons of the floating timer and of the menu's timed row act on
  the second press: the first arms the button for 3 seconds, shown as a ring that runs out, and a press after that
  arms it again. Finish in a menu or in a reminder acts at once.
  Pin: `apps/apple/Mac/FloatingTimer/ArmedRing.swift` "private static let patience = 3.0"
  Why: Finish stands beside Pause; the owner pressed it for Pause (2026-12-21).
- **MAC-reopen** (holds) A session finished by mistake is opened again with `reopen`: Undo beside the logged minutes,
  for the 10 seconds they show, and Continue in a done row's menu at any time. The server marks the session open and
  puts its logged minutes on the stopwatch, stopped; it refuses a session that is not done or was skipped, and any
  session while the stopwatch holds one. Either press in the app shows the floating timer, closed or not.
  Pin: `apps/apple/Mac/AppModel.swift` "if case .reopen = press {"
  Pin: `packages/plan-service/src/services/focus.test.ts` "a session finished by mistake opens again with its logged time on the stopwatch, stopped"
- **MAC-reopen-web** (holds) The planner opens a done session again the same way without the press: Continue on the
  Focus page's logged line, once Undo is gone and until the rest of the session is booked, left open or dropped, and
  Continue in a done session's card, which opens Focus to do it. Neither is offered for a skipped session, and
  neither acts while the stopwatch holds a session.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ContinuedAfterFinish: Story"
- **MAC-hot-key** (holds) With the shortcut on in Settings, ⌃⌥P makes the timer's main press from whatever app is in
  front, and the app needs no permission to watch the keyboard.
  Pin: `apps/apple/Mac/Shortcuts/GlobalHotKey.swift` "⌃⌥P, heard whatever app is in front"

## Connection

- **MAC-offline** (holds) When the stream drops:
  - the last snapshot keeps ticking;
  - an offline mark shows;
  - the app reconnects.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func streamDropMarksOfflineAndReconnects"
- **MAC-unreadable** (holds) An answer that does not follow the protocol reads as unreadable, never as no connection.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusClientTests.swift` "func anAnswerThatIsNotTheProtocolIsUnreadableNotUnreachable"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func anAnswerThatCannotBeReadIsNotTakenForNoConnection"
- **MAC-health** (holds) Settings shows how the connection has gone:
  - the stream's state and how many times it dropped;
  - the failed and the refused requests;
  - the latest 12 exchanges, newest first.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func theHealthLogsEveryExchangeTheNewestFirst"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FocusModelTests.swift` "func theHealthKeepsOnlyTheLatestExchanges"

## Lists and the day

- **MAC-minsk-day** (holds) Today is the day in Minsk, whatever the Mac's time zone.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/SessionGroupTests.swift` "func theDayIsMinsks"
- **MAC-plan-list** (holds) The Plan view lists today and the queue by start, with no row twice. It says when the plan
  goes on past the list.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/SessionGroupTests.swift` "func theListIsTheDayAndTheQueueByStartWithNoRowTwice"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/SessionGroupTests.swift` "func theListSaysWhenThePlanGoesOnPastIt"
- **MAC-groups** (holds) The Plan view groups sessions in one of three ways:
  - by day;
  - by calendar, in the order of each calendar's first session;
  - by label, where a session stands under each of its labels and sessions without a label come last.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/SessionGroupTests.swift` "func byCalendarKeepsTheOrderOfFirstSessions"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/SessionGroupTests.swift` "func byLabelListsASessionUnderEachOfItsLabelsAndTheBareOnesLast"
- **MAC-today-view** (holds) The Today view lists the day alone. A timed session of another day stands first and keeps
  the day open.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayBoardTests.swift` "func aTimedSessionOfAnotherDayStandsFirstAndKeepsTheDayOpen"
- **MAC-row-outcome** (holds) A done or skipped row has a grey title without a strikethrough and its word in the
  colour of done or in grey, as LOOK-done-quiet and LOOK-skipped-quiet draw them in the planner. The words for missed
  and skipped are the planner's (LOOK-words): «Не отмечено», "Not marked", "Sin marcar"; «Пропущено», "Skipped",
  "Omitida".
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/WordsTests.swift` "func missedAndSkippedReadAsThePlannerSaysThem"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/WordsTests.swift` "func theWordsThePlannerDroppedForMissedAreGone"
  Pin: `apps/apple/Mac/Sessions/SessionRow.swift` "never struck through"
  Why: D6 (14 Dec) and R1 (15 Dec): the Mac struck a skipped row through and headed missed sessions «Пропущено».
- **MAC-day-done** (holds) A day is done when nothing of it is open and nothing is timed. The Today view then offers:
  - the missed sessions first;
  - or else the sessions of the next day that has any, under "tomorrow" when that day is tomorrow.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayBoardTests.swift` "func aDayWithAnOpenSessionIsNotDone"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayBoardTests.swift` "func tomorrowIsCalledTomorrowAndMissedSessionsComeFirst"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayBoardTests.swift` "func aDoneDayOffersTheNextDayThatHasSessions"
- **MAC-take-ahead** (holds) Taking a session of a later day sends `pull`. The server moves that session to now and
  moves the rest of its course up behind it.
  Pin: `packages/plan-domain/src/focus/pull.test.ts` "the sessions after it in its course each take the slot before"
- **MAC-hints** (holds) A done day shows at most three hints from the numbers of the last days, the most pressing
  first. A plain day shows none.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayHintTests.swift` "func noMoreThanThreeAreGivenTheMostPressingFirst"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/DayHintTests.swift` "func aPlainDaySaysNothing"

## The timer

- **MAC-faces** (holds) The faces are the ring, the grid, the hourglass, the digits, the tide, the candle,
  the sundown and the fuse.
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/FaceKind.swift` "case ring, grid, hourglass, digits, tide, candle, sundown, fuse"
- **MAC-time-shown** (holds) The time beside a face runs the way the face does: down for the ring, the hourglass,
  the tide, the candle, the sundown and the fuse, up for the grid and the digits. Settings can instead set time passed or time left for every face.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift` "func theFacesThatEmptyCountDownTheOthersUp"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift` "func theWayCanBeSetForEveryFace"
  Yields to: MAC-break-time
- **MAC-break-time** (holds) A break always counts down. Past the end of a work block, the time shown is the time
  passed.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift` "func aBreakAlwaysCountsDown"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift` "func pastTheBlockTheRingShowsTheStopwatch"
- **MAC-row-time** (holds) The small time in the timed session's row is the floating timer's time: MAC-time-shown
  and MAC-break-time set it.
  Pin: `apps/apple/Mac/Sessions/SessionRow.swift` "model.focus.reading()?.shownTime(for: settings.face, counting: settings.counting)"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/TimeTextTests.swift` "func theWayCanBeSetForEveryFace"
  Why: the owner's ruling of 2026-12-14 (v2 ruling 20), option (b): the row and the timer never disagree.
- **MAC-tint** (holds) At work, the floating timer takes the session's calendar colour unless Settings picks another.
  Green is kept for a break and orange for a block that ran out, so neither can be picked.
  Pin: `apps/apple/Mac/Settings/TimerTint.swift` "Green and orange are not offered"
- **MAC-cling** (holds) Dropped within reach of a side or a corner of the screen, the floating timer clings there,
  flush and on the screen. The top or the bottom alone never holds it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ClingTests.swift` "func aSideTakesItWithinReach"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ClingTests.swift` "func theTopAndTheBottomAloneDoNotHold"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ClingTests.swift` "func onASideItStaysOnTheScreen"
  Why: the menu bar and the Dock live at the top and the bottom.
- **MAC-block-end** (holds) The end of a block is announced once. An end that had already passed when the app opened
  is not announced.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/BlockAnnouncerTests.swift` "func blockEndIsAnnouncedOncePerKey"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/BlockAnnouncerTests.swift` "func anEndFoundAtLaunchIsNotAnnounced"
- **MAC-tide** (holds) The tide is a round glass whose water stands as high as the share of the block left fills.
  The water moves only while the stopwatch runs, and lies flat in still mode and with Reduce Motion.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FaceMathTests.swift` "func theTideStandsAsHighAsWhatIsLeftFills"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/TideFace.swift` "let calm = still || compact || reduceMotion || !reading.running"
- **MAC-candle** (holds) The candle stands as tall as the share of the block left. Its flame is lit only while the
  stopwatch runs, and flickers unless the face is still or the system reduces motion.
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/CandleFace.swift` "let lit = reading.running && left > 0"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/CandleFace.swift` "let calm = still || compact || reduceMotion || !lit"
- **MAC-sundown** (holds) The sundown is a sun on a half circle over a line of ground: up on the left as the block
  starts, highest at its half, down on the right at its end, at one pace all the way. It has rays only while the
  stopwatch runs, and they move unless the face is still or the system reduces motion.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FaceMathTests.swift` "func theSunComesUpOnTheLeftStandsHighestAtTheHalfAndIsDownOnTheRight"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/SundownFace.swift` "let shines = reading.running && run < 1"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/SundownFace.swift` "let calm = still || compact || reduceMotion || !shines"
- **MAC-fuse** (holds) The fuse is a cord coiled round a bomb that burns from its free end at one pace, so the cord
  left is the share of the block left. Its spark spits only while the stopwatch runs. At the end of the block the
  bomb has gone off.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FaceMathTests.swift` "func aFuseBurnsAtOnePaceHoweverItIsCoiled"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/FuseFace.swift` "let burns = reading.running && left > 0"
  Pin: `apps/apple/FocusKit/Sources/FocusKit/Faces/FuseFace.swift` "guard left > 0 else { return blast("
- **MAC-still** (holds) In still mode, a face changes only on whole minutes.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/FaceMathTests.swift` "func stillShowsWholeMinutes"
- **MAC-days-away** (holds) The snapshot carries the days away from today through the next six; the Today strip names
  today's under the date, by its name or its kind, so a day set apart reads as such and not as a day missed.
  Pin: `packages/plan-domain/src/focus/protocol.test.ts` "the days away from today through the next six are carried by day, fit the schema and parse to themselves"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/ProtocolTests.swift` "AwayDay(day: "2026-12-02", kind: "vacation", name: "Горы", blocks: true)"
  Pin: `apps/apple/Mac/Today/DayStrip.swift` "let today = away.filter { $0.day == MinskDay.of(now) }"

- **MAC-next-idle** (holds) With nothing timed, and only when the person turned it on, the menu-bar item says when the next thing of today starts, counted down to from 90 minutes before it and by its hour before that; with nothing left today it is the plain icon.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/NextStartTests.swift` "func theNextOpenStartOfTodayIsCountedDownToOnlyWhenItIsNear"
  Pin: `apps/apple/Mac/MenuBar/StatusLabel.swift` "let next = settings.showsNext"
  Why: room in the menu bar is scarce, and a MacBook's notch hides what does not fit, so it is off until asked for.

## Power

- **MAC-awake-on-power** (holds) While Stay awake on power is on, as it is until the person turns it off, and the
  Mac runs on mains power, the app keeps the Mac from idle sleep. The display may still sleep.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/AwakeHoldTests.swift` "func onMainsWithTheSwitchOnTheMacIsKeptAwake"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/AwakeHoldTests.swift` "func theProvidingSourceIsMainsOrABattery"
  Pin: `apps/apple/Mac/Power/AwakeOnPower.swift` "kIOPMAssertPreventUserIdleSystemSleep as CFString"
  Why: D2 of 2026-12-14, "the Mac stays awake on power": the phone reaches the server over Tailscale only then.
- **MAC-awake-released** (holds) The app lets the Mac sleep again as soon as it runs on battery or the switch is
  turned off, and keeps it awake again once both allow it.
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/AwakeHoldTests.swift` "func onBatteryOrSwitchedOffItIsReleased"
  Pin: `apps/apple/FocusKit/Tests/FocusKitTests/AwakeHoldTests.swift` "func itIsTakenOnceAndReleasedOnce"
  Pin: `apps/apple/Mac/Power/AwakeOnPower.swift` "notify_register_dispatch(kIOPSNotifyPowerSource, &token, .main)"

## Open

- **MAC-watch** (planned) A watch app shows and drives the same stopwatch, built on the shared Swift package.
  Open: `docs/superpowers/specs/2026-12-01-shared-stopwatch-and-apple-apps-design.md`, "Later projects, as agreed"
- **MAC-sign-in** (planned) The app signs in to a server that has accounts, and keeps the device token it is given in
  the Keychain.
  Open: `docs/superpowers/specs/2026-11-27-parts-interfaces-and-sign-in-design.md`, phase 2
- **MAC-sand** (planned) The app gets the web page's pixel hourglass and sand strip.
  Open: `apps/apple/README.md`, "Not here yet"
