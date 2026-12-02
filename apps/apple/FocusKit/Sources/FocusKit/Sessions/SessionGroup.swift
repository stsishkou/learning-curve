public struct SessionGroup: Equatable, Identifiable, Sendable {
    public var id: String
    public var heading: SessionHeading
    public var sessions: [FocusSession]

    public init(id: String, heading: SessionHeading, sessions: [FocusSession]) {
        self.id = id
        self.heading = heading
        self.sessions = sessions
    }

    /// What a list shows: the day as the plan holds it, the sessions still open, and the plan's next `ahead` days,
    /// by start, no row twice.
    public static func listed(_ snapshot: FocusSnapshot, ahead: Int) -> [FocusSession] {
        var seen: Set<String> = []
        let last = MinskDay.of(snapshot.now, ahead: ahead)
        let rows = snapshot.today + snapshot.queue + snapshot.more.filter { $0.start.prefix(10) <= last }
        return rows.filter { seen.insert($0.uid).inserted }.sorted { $0.start < $1.start }
    }

    /// The plan has sessions after the last day the list shows
    public static func goesOn(_ snapshot: FocusSnapshot, ahead: Int) -> Bool {
        let last = MinskDay.of(snapshot.now, ahead: ahead)
        return snapshot.more.contains { $0.start.prefix(10) > last }
    }

    /// `sessions` cut by `grouping`, each group where its first session stood; `now` is the server's clock, epoch ms.
    public static func groups(_ sessions: [FocusSession], by grouping: SessionGrouping, now: Double) -> [SessionGroup] {
        var groups: [SessionGroup] = []
        func add(_ session: FocusSession, id: String, _ heading: SessionHeading) {
            if let index = groups.firstIndex(where: { $0.id == id }) {
                groups[index].sessions.append(session)
            } else {
                groups.append(SessionGroup(id: id, heading: heading, sessions: [session]))
            }
        }
        let today = MinskDay.of(now)
        let tomorrow = MinskDay.after(now)
        for session in sessions {
            switch grouping {
            case .day:
                let day = String(session.start.prefix(10))
                if day < today {
                    add(session, id: "missed", .missed)
                } else if day == today {
                    add(session, id: "today", .today)
                } else if day == tomorrow {
                    add(session, id: "tomorrow", .tomorrow)
                } else {
                    add(session, id: "day:\(day)", .day(day))
                }
            case .calendar:
                add(
                    session, id: "calendar:\(session.calendar)",
                    .calendar(name: session.calendarName, color: session.color, labels: session.labels)
                )
            case .label:
                for label in session.labels { add(session, id: "label:\(label)", .label(label)) }
            }
        }
        if grouping == .label {
            let bare = sessions.filter(\.labels.isEmpty)
            if !bare.isEmpty { groups.append(SessionGroup(id: "unlabelled", heading: .unlabelled, sessions: bare)) }
        }
        return groups
    }
}
