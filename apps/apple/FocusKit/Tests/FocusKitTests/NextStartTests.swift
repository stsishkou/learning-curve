import Testing

@testable import FocusKit

@Suite struct NextStartTests {
    /// 2026-12-02 14:00 in Minsk
    private let now = 1_796_209_200_000.0

    private func snapshot(_ rows: [(uid: String, start: String, state: SessionState)]) throws -> FocusSnapshot {
        var snapshot: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        snapshot.now = now
        snapshot.today = rows.map {
            FocusSession(
                uid: $0.uid, title: $0.uid, calendar: "certs", calendarName: "CERTS", labels: [], color: "#2F5BEA",
                start: $0.start, end: $0.start, planned: 60, state: $0.state
            )
        }
        return snapshot
    }

    @Test func theNextOpenStartOfTodayIsCountedDownToOnlyWhenItIsNear() throws {
        let day = try snapshot([
            ("past", "2026-12-02T13:00", .open), ("done", "2026-12-02T14:05", .done),
            ("gym", "2026-12-02T14:14", .event), ("late", "2026-12-02T18:00", .open),
        ])
        let near = NextStart.of(day, serverNow: now)
        #expect(near?.session.uid == "gym")
        #expect(near?.clock == "14:14")
        #expect(near?.minutes == 14)
        let later = NextStart.of(day, serverNow: now + 15 * 60_000)
        #expect(later?.clock == "18:00")
        #expect(later?.minutes == nil)
        #expect(NextStart.of(day, serverNow: now + 5 * 3_600_000) == nil)
    }
}
