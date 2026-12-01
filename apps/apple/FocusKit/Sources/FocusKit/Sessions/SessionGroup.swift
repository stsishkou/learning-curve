public struct SessionGroup: Equatable, Identifiable, Sendable {
    public var id: String
    public var heading: SessionHeading
    public var sessions: [FocusSession]

    /// What a list shows: the day as the plan holds it and the sessions still open, by start, no row twice. Opened,
    /// it goes on past the queue.
    public static func listed(_ snapshot: FocusSnapshot, opened: Bool) -> [FocusSession] {
        var seen: Set<String> = []
        let rows = snapshot.today + snapshot.queue + (opened ? snapshot.more : [])
        return rows.filter { seen.insert($0.uid).inserted }.sorted { $0.start < $1.start }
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
