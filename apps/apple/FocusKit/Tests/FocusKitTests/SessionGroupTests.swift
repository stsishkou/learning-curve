import Foundation
import Testing

@testable import FocusKit

@Suite struct SessionGroupTests {
    private func session(_ uid: String, _ start: String, calendar: String = "certs", labels: [String] = []) -> FocusSession {
        FocusSession(
            uid: uid, title: uid, calendar: calendar, calendarName: calendar.uppercased(), labels: labels,
            color: "#2F5BEA", start: start, end: start, planned: 60
        )
    }

    /// 2026-12-01T22:30Z: already the second of December in Minsk
    private let now = 1_796_164_200_000.0

    @Test func theDayIsMinsks() {
        #expect(MinskDay.of(now) == "2026-12-02")
        #expect(MinskDay.of(now - 3 * 3_600_000) == "2026-12-01")
    }

    @Test func byDayNamesWhatIsNear() {
        let list = [
            session("a", "2026-11-30T12:00"), session("b", "2026-12-01T12:00"), session("c", "2026-12-02T12:00"),
            session("d", "2026-12-02T13:00"), session("e", "2026-12-03T12:00"), session("f", "2026-12-07T12:00"),
        ]
        let groups = SessionGroup.groups(list, by: .day, now: now)
        #expect(groups.map(\.heading) == [.missed, .today, .tomorrow, .day("2026-12-07")])
        #expect(groups.map { $0.sessions.map(\.uid) } == [["a", "b"], ["c", "d"], ["e"], ["f"]])
        #expect(Set(groups.map(\.id)).count == 4)
    }

    @Test func byCalendarKeepsTheOrderOfFirstSessions() {
        let list = [
            session("a", "2026-12-02T12:00", calendar: "ml", labels: ["Google"]),
            session("b", "2026-12-02T13:00"),
            session("c", "2026-12-03T12:00", calendar: "ml", labels: ["Google"]),
        ]
        let groups = SessionGroup.groups(list, by: .calendar, now: now)
        #expect(
            groups.map(\.heading) == [
                .calendar(name: "ML", color: "#2F5BEA", labels: ["Google"]),
                .calendar(name: "CERTS", color: "#2F5BEA", labels: []),
            ]
        )
        #expect(groups.map { $0.sessions.map(\.uid) } == [["a", "c"], ["b"]])
    }

    @Test func byLabelListsASessionUnderEachOfItsLabelsAndTheBareOnesLast() {
        let list = [
            session("a", "2026-12-02T12:00"),
            session("b", "2026-12-02T13:00", calendar: "ml", labels: ["Google", "Cert"]),
            session("c", "2026-12-03T12:00", calendar: "aws", labels: ["Cert"]),
        ]
        let groups = SessionGroup.groups(list, by: .label, now: now)
        #expect(groups.map(\.heading) == [.label("Google"), .label("Cert"), .unlabelled])
        #expect(groups.map { $0.sessions.map(\.uid) } == [["b"], ["b", "c"], ["a"]])
    }

    @Test func theTopicIsTheTitleWithoutItsCourse() {
        var row = session("a", "2026-12-02T12:00")
        row.title = "GE Agent Dev — Sessions and memory (2/2)"
        #expect(row.topic == "Sessions and memory (2/2)")
        row.title = "A — B — C"
        #expect(row.topic == "B — C")
        row.title = "Reading week"
        #expect(row.topic == "Reading week")
        row.title = "Course — "
        #expect(row.topic == "Course — ")
    }

    @Test func nothingGivesNoGroups() {
        for grouping in SessionGrouping.allCases {
            #expect(SessionGroup.groups([], by: grouping, now: now).isEmpty)
        }
    }

    @Test func theFixtureNamesItsCalendarsAndListsMore() throws {
        let snapshot: FocusSnapshot = try Fixtures.decode("snapshot-idle")
        #expect(!snapshot.more.isEmpty)
        #expect(snapshot.queue.allSatisfy { !$0.calendarName.isEmpty })
    }
}
