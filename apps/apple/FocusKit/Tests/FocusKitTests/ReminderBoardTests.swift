import Testing

@testable import FocusKit

@Suite struct ReminderBoardTests {
    private let minute = 60_000.0
    private let usual = ReminderRules(usualLead: 10, blocks: true)

    private func idle() throws -> FocusSnapshot { try Fixtures.decode("snapshot-idle") }

    /// A session that starts `after` minutes from the fixtures' clock and lasts an hour
    private func session(
        _ uid: String, after: Double, in snapshot: FocusSnapshot, reminder: SessionReminder? = nil,
        state: SessionState = .open, allDay: Bool = false
    ) -> FocusSession {
        FocusSession(
            uid: uid, title: uid, calendar: "certs", calendarName: "CERTS", labels: [], color: "#2F5BEA",
            start: MinskDay.local(snapshot.now + after * minute),
            end: MinskDay.local(snapshot.now + (after + 60) * minute), planned: 60, state: state, allDay: allDay,
            reminder: reminder
        )
    }

    private func due(_ sessions: [FocusSession], in snapshot: FocusSnapshot, at offset: Double = 0) -> [Reminder] {
        var snapshot = snapshot
        snapshot.today = sessions
        return ReminderBoard.due(snapshot, serverNow: snapshot.now + offset * minute, rules: usual)
    }

    @Test func aMomentIsReadAsThePlanWritesIt() throws {
        let snapshot = try idle()
        #expect(MinskDay.moment(MinskDay.local(snapshot.now)) == snapshot.now)
        #expect(MinskDay.moment("1970-01-01T03:00") == 0)
        for odd in ["", "2026-12-02", "2026-12-02T25:00", "2026-12-02T12:60", "2026-12-02T12", "soon"] {
            #expect(MinskDay.moment(odd) == nil)
        }
    }

    @Test func aSessionIsDueFromItsLeadUntilItsEnd() throws {
        let snapshot = try idle()
        let next = session("next", after: 30, in: snapshot)
        #expect(due([next], in: snapshot, at: 19).isEmpty)
        let early = try #require(due([next], in: snapshot, at: 20).first)
        #expect(early.reason == .session(next))
        #expect(early.left == 10 * minute)
        #expect(early.lead == 10 * minute)
        #expect(early.id == "session:next:\(next.start)")
        #expect(due([next], in: snapshot, at: 45).first?.left == -15 * minute)
        #expect(due([next], in: snapshot, at: 89).count == 1)
        #expect(due([next], in: snapshot, at: 90).isEmpty)
    }

    @Test func aSessionsOwnReminderBeatsTheUsualLead() throws {
        let snapshot = try idle()
        let own = session("own", after: 30, in: snapshot, reminder: .minutes(25))
        #expect(due([own], in: snapshot, at: 5).first?.lead == 25 * minute)
        #expect(due([own], in: snapshot, at: 4).isEmpty)
    }

    @Test func aSessionWithItsReminderOffOrWithoutHoursNeverReminds() throws {
        let snapshot = try idle()
        let off = session("off", after: 5, in: snapshot, reminder: .off)
        let day = session("day", after: 5, in: snapshot, allDay: true)
        #expect(due([off, day], in: snapshot, at: 5).isEmpty)
    }

    @Test func anOpenSessionOrAnEventOffTheStopwatchReminds() throws {
        var snapshot: FocusSnapshot = try Fixtures.decode("snapshot-running")
        snapshot.block = nil
        let timed = session(try #require(snapshot.state.watch?.uid), after: 5, in: snapshot)
        let done = session("done", after: 5, in: snapshot, state: .done)
        let skipped = session("skipped", after: 5, in: snapshot, state: .skipped)
        let gym = session("gym", after: 5, in: snapshot, state: .event)
        let open = session("open", after: 5, in: snapshot)
        #expect(
            due([timed, done, skipped, gym, open], in: snapshot).map(\.id)
                == ["session:gym:\(gym.start)", "session:open:\(open.start)"]
        )
    }

    @Test func aLeadOfNothingIsDueAtTheStart() throws {
        let snapshot = try idle()
        let sharp = session("sharp", after: 5, in: snapshot, reminder: .minutes(0))
        #expect(due([sharp], in: snapshot, at: 4).isEmpty)
        let at = try #require(due([sharp], in: snapshot, at: 5).first)
        #expect(at.left == 0)
        #expect(at.lead == 0)
    }

    @Test func aStartThatCannotBeReadGivesNothing() throws {
        let snapshot = try idle()
        var odd = session("odd", after: 5, in: snapshot)
        odd.start = "soon"
        #expect(due([odd], in: snapshot).isEmpty)
    }

    @Test func aWorkBlockRemindsFromAFifthOfItAtMostFiveMinutes() throws {
        // 12 minutes on the stopwatch, 8 of them in a block of 25: 17 are left.
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let rules = ReminderRules(usualLead: nil, blocks: true)
        #expect(ReminderBoard.due(running, serverNow: running.now + 11.9 * minute, rules: rules).isEmpty)
        let ending = try #require(ReminderBoard.due(running, serverNow: running.now + 12 * minute, rules: rules).first)
        #expect(ending.reason == .work)
        #expect(ending.lead == 5 * minute)
        #expect(ending.left == 5 * minute)
        #expect(ending.id == "block:\(try #require(running.block).key)")
        let over = try #require(ReminderBoard.due(running, serverNow: running.now + 20 * minute, rules: rules).first)
        #expect(over.left == -3 * minute)
    }

    @Test func aBreakRemindsFromAFifthOfIt() throws {
        // A break of five minutes with three left.
        let resting: FocusSnapshot = try Fixtures.decode("snapshot-resting")
        let rules = ReminderRules(usualLead: nil, blocks: true)
        #expect(ReminderBoard.due(resting, serverNow: resting.now + 1.9 * minute, rules: rules).isEmpty)
        let ending = try #require(ReminderBoard.due(resting, serverNow: resting.now + 2 * minute, rules: rules).first)
        #expect(ending.reason == .rest)
        #expect(ending.lead == minute)
        #expect(ending.left == minute)
        #expect(ReminderBoard.due(resting, serverNow: resting.now + 5 * minute, rules: rules).first?.left == -2 * minute)
    }

    @Test func aSessionTimedWholeAndAPausedBlockDoNotRemind() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let rules = ReminderRules(usualLead: nil, blocks: true)
        var whole = running
        whole.state.rhythm.mode = .session
        #expect(ReminderBoard.due(whole, serverNow: running.now + 20 * minute, rules: rules).isEmpty)
        var paused = running
        paused.state.watch?.banked = 24 * minute
        paused.state.watch?.startedAt = nil
        #expect(ReminderBoard.due(paused, serverNow: running.now + 20 * minute, rules: rules).isEmpty)
    }

    @Test func eachReasonCanBeSilenced() throws {
        var running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        running.today = [session("next", after: 5, in: running)]
        let late = running.now + 20 * minute
        #expect(ReminderBoard.due(running, serverNow: late, rules: usual).count == 2)
        let blocks = ReminderBoard.due(running, serverNow: late, rules: ReminderRules(usualLead: nil, blocks: true))
        #expect(blocks.map(\.reason) == [.work])
        let sessions = ReminderBoard.due(running, serverNow: late, rules: ReminderRules(usualLead: 10, blocks: false))
        #expect(sessions.count == 1)
        #expect(sessions.first?.reason != .work)
    }

    @Test func theMarkShowsTheOneWithTheLeastTimeLeftAndSkipsASnoozedOne() {
        let soon = Reminder(reason: .work, id: "a", left: 60_000, lead: 300_000)
        let late = Reminder(reason: .rest, id: "b", left: -5000, lead: 60_000)
        #expect(ReminderBoard.shown([soon, late], snoozed: [:], serverNow: 1000) == late)
        #expect(ReminderBoard.shown([soon, late], snoozed: ["b": 2000], serverNow: 1000) == soon)
        #expect(ReminderBoard.shown([soon, late], snoozed: ["b": 2000], serverNow: 2000) == late)
        #expect(ReminderBoard.shown([], snoozed: [:], serverNow: 1000) == nil)
    }

    @Test func aBlockThatIsDueComesBeforeAnySession() throws {
        let idle = try idle()
        let late = Reminder(reason: .session(session("late", after: -10, in: idle)), id: "s", left: -600_000, lead: 600_000)
        let ending = Reminder(reason: .work, id: "b", left: 120_000, lead: 300_000)
        #expect(ReminderBoard.shown([late, ending], snoozed: [:], serverNow: 1000) == ending)
        #expect(ReminderBoard.shown([late, ending], snoozed: ["b": 2000], serverNow: 1000) == late)
        let rest = Reminder(reason: .rest, id: "r", left: -5000, lead: 60_000)
        #expect(ReminderBoard.shown([late, rest], snoozed: [:], serverNow: 1000) == rest)
    }

    @Test func aSnoozeIsDroppedWithItsReminder() {
        let soon = Reminder(reason: .work, id: "a", left: 60_000, lead: 300_000)
        #expect(ReminderBoard.kept(["a": 5, "gone": 9], due: [soon]) == ["a": 5])
    }

    @Test func aClickDoesWhatTheReminderIsFor() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let uid = try #require(running.state.watch?.uid)
        let next = session("next", after: 5, in: running)
        let reminder = { (reason: ReminderReason) in Reminder(reason: reason, id: "x", left: 0, lead: 0) }
        #expect(reminder(.session(next)).press(in: running) == .start(uid: "next"))
        #expect(reminder(.work).press(in: running) == .takeBreak)
        #expect(reminder(.rest).press(in: running) == .start(uid: uid))
    }

    @Test func anEventsMarkHidesOnAPress() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let gym = session("gym", after: 5, in: running, state: .event)
        let next = session("next", after: 5, in: running)
        let reminder = { (reason: ReminderReason) in Reminder(reason: reason, id: "x", left: 0, lead: 0) }
        #expect(reminder(.session(gym)).press(in: running) == nil)
        #expect(reminder(.session(gym)).hidesOnPress)
        #expect(!reminder(.session(next)).hidesOnPress)
        #expect(!reminder(.work).hidesOnPress)
        #expect(!reminder(.rest).hidesOnPress)
    }

    @Test func laterPutsOffASessionAndNothingElse() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let uid = try #require(running.state.watch?.uid)
        let next = session("next", after: 5, in: running)
        let timed = session(uid, after: 5, in: running)
        let reminder = { (reason: ReminderReason) in Reminder(reason: reason, id: "x", left: 0, lead: 0) }
        #expect(
            reminder(.session(next)).later(in: running, first: 10) == .postpone(uid: "next", minutes: 10, push: false)
        )
        let gym = session("gym", after: 5, in: running, state: .event)
        #expect(
            reminder(.session(gym)).later(in: running, first: 10) == .postpone(uid: "gym", minutes: 10, push: false)
        )
        #expect(reminder(.session(next)).later(in: running, first: 0) == nil)
        #expect(reminder(.session(timed)).later(in: running, first: 10) == nil)
        #expect(reminder(.work).later(in: running, first: 10) == nil)
        #expect(reminder(.rest).later(in: running, first: 10) == nil)
        let reader: FocusSnapshot = try Fixtures.decode("snapshot-reader")
        #expect(reminder(.session(next)).later(in: reader, first: 10) == nil)
    }

    @Test func shiftLaterAsksForThePush() throws {
        let running: FocusSnapshot = try Fixtures.decode("snapshot-running")
        let next = session("next", after: 5, in: running)
        let reminder = { (reason: ReminderReason) in Reminder(reason: reason, id: "x", left: 0, lead: 0) }
        #expect(
            reminder(.session(next)).later(in: running, first: 10, push: true)
                == .postpone(uid: "next", minutes: 10, push: true)
        )
        #expect(reminder(.work).later(in: running, first: 10, push: true) == nil)
        let reader: FocusSnapshot = try Fixtures.decode("snapshot-reader")
        #expect(reminder(.session(next)).later(in: reader, first: 10, push: true) == nil)
    }

    @Test func laterGrowsAndLeavesTheDayPastItsStudyHours() throws {
        // The planner's own words for a session put off once today, whose evening ends at 15:00.
        let snapshot: FocusSnapshot = try Fixtures.decode("snapshot-put-off")
        let row = try #require(snapshot.today.first { $0.putOff?.minutes != nil })
        let start = try #require(MinskDay.moment(row.start))
        let later = { (now: Double) in
            Reminder(reason: .session(row), id: "x", left: start - now, lead: 0).later(in: snapshot, first: 10)
        }
        #expect(later(start - 5 * minute) == .postpone(uid: row.uid, minutes: 30, push: false))
        let next = try #require(row.putOff?.next)
        let until = try #require(row.putOff?.until.flatMap(MinskDay.moment))
        #expect(later(until - 30 * minute) == .postponeTo(uid: row.uid, start: next))
        #expect(later(until - 31 * minute) == .postpone(uid: row.uid, minutes: 30, push: false))
    }

    @Test func aReaderSendsNothing() throws {
        let reader: FocusSnapshot = try Fixtures.decode("snapshot-reader")
        let next = session("next", after: 5, in: reader)
        #expect(Reminder(reason: .session(next), id: "x", left: 0, lead: 0).press(in: reader) == nil)
        #expect(Reminder(reason: .work, id: "x", left: 0, lead: 0).press(in: reader) == nil)
    }
}
