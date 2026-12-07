import Testing

@testable import FocusKit

@Suite struct DayBoardTests {
    private func session(_ uid: String, _ start: String, _ state: SessionState = .open) -> FocusSession {
        FocusSession(
            uid: uid, title: uid, calendar: "certs", calendarName: "CERTS", labels: [], color: "#2F5BEA",
            start: start, end: start, planned: 60, state: state
        )
    }

    /// 2026-12-01T22:30Z: already the second of December in Minsk
    private let now = 1_796_164_200_000.0

    private func snapshot(today: [FocusSession], queue: [FocusSession], more: [FocusSession] = []) throws -> FocusSnapshot {
        var snapshot: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        snapshot.now = now
        snapshot.today = today
        snapshot.queue = queue
        snapshot.more = more
        return snapshot
    }

    @Test func aDayWithAnOpenSessionIsNotDone() throws {
        let open = session("open", "2026-12-02T14:00")
        let board = DayBoard.of(
            try snapshot(
                today: [session("done", "2026-12-02T09:00", .done), open, session("gym", "2026-12-02T18:00", .event)],
                queue: [open, session("next", "2026-12-03T14:00")]
            )
        )
        #expect(board.rows.map(\.uid) == ["done", "open", "gym"])
        #expect(board.sessions == 2)
        #expect(board.finished == 1)
        #expect(!board.done)
    }

    @Test func aDoneDayOffersTheNextDayThatHasSessions() throws {
        let board = DayBoard.of(
            try snapshot(
                today: [session("done", "2026-12-02T09:00", .done), session("skipped", "2026-12-02T10:00", .skipped)],
                queue: [session("a", "2026-12-04T14:00"), session("b", "2026-12-04T15:00")],
                more: [session("b", "2026-12-04T15:00"), session("c", "2026-12-07T14:00")]
            )
        )
        #expect(board.done)
        #expect(board.finished == 1)
        #expect(board.offer.map(\.uid) == ["a", "b"])
        #expect(board.offered == .day("2026-12-04"))
    }

    @Test func tomorrowIsCalledTomorrowAndMissedSessionsComeFirst() throws {
        let tomorrow = session("t", "2026-12-03T14:00")
        #expect(DayBoard.of(try snapshot(today: [], queue: [tomorrow])).offered == .tomorrow)
        let board = DayBoard.of(try snapshot(today: [], queue: [session("m", "2026-11-30T14:00"), tomorrow]))
        #expect(board.offer.map(\.uid) == ["m"])
        #expect(board.offered == .missed)
        #expect(board.missed == 1)
    }

    @Test func aDayWithNothingAheadOffersNothing() throws {
        let board = DayBoard.of(try snapshot(today: [], queue: []))
        #expect(board.done)
        #expect(board.offer.isEmpty)
        #expect(board.offered == nil)
    }

    @Test func aTimedSessionOfAnotherDayStandsFirstAndKeepsTheDayOpen() throws {
        var snapshot = try snapshot(
            today: [session("done", "2026-12-02T09:00", .done)], queue: [session("far", "2026-12-05T14:00")]
        )
        snapshot.state.watch = FocusWatch(uid: "far", startedAt: nil, banked: 5_000, began: now)
        let board = DayBoard.of(snapshot)
        #expect(board.rows.map(\.uid) == ["far", "done"])
        #expect(!board.done)
    }
}
