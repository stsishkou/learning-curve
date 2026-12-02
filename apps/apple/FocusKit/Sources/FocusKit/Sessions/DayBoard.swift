/// The plan cut down to one day: what today holds, whether it is done, and what to go on with once it is.
public struct DayBoard: Equatable, Sendable {
    /// Everything on today's page, and the timed session first when it is of another day
    public var rows: [FocusSession]
    /// Today's sessions, and how many of them are done
    public var sessions: Int
    public var finished: Int
    /// Nothing of today is left open and nothing is timed
    public var done: Bool
    /// Open sessions of earlier days: the day's view does not list them
    public var missed: Int
    /// What to take next: the sessions missed on earlier days, or else those of the next day that has any
    public var offer: [FocusSession]
    public var offered: SessionHeading?

    public static func of(_ snapshot: FocusSnapshot) -> DayBoard {
        let today = MinskDay.of(snapshot.now)
        var rows = snapshot.today
        let timed = snapshot.state.watch.flatMap { watch in snapshot.queue.first { $0.uid == watch.uid } }
        if let timed, !rows.contains(where: { $0.uid == timed.uid }) { rows.insert(timed, at: 0) }

        var seen: Set<String> = []
        let open = (snapshot.queue + snapshot.more)
            .filter { $0.state == .open && seen.insert($0.uid).inserted }
            .sorted { $0.start < $1.start }
        let missed = open.filter { $0.start.prefix(10) < today }
        let next = open.first { $0.start.prefix(10) > today }.map { String($0.start.prefix(10)) }
        let ahead = open.filter { $0.start.prefix(10) == next ?? "" }

        return DayBoard(
            rows: rows,
            sessions: rows.count { $0.state != .event },
            finished: rows.count { $0.state == .done },
            done: snapshot.state.watch == nil && !rows.contains { $0.state == .open },
            missed: missed.count,
            offer: missed.isEmpty ? ahead : missed,
            offered: !missed.isEmpty
                ? .missed : next.map { $0 == MinskDay.after(snapshot.now) ? .tomorrow : .day($0) }
        )
    }
}
