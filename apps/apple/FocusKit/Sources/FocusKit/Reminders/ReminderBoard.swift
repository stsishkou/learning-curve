/// Which reminders are due at a moment, and which one a single mark shows.
public enum ReminderBoard {
    private static let minute = 60_000.0
    /// A block reminds from a fifth of it before its end, and never earlier than this
    private static let longestBlockLead = 5 * minute

    public static func due(_ snapshot: FocusSnapshot, serverNow: Double, rules: ReminderRules) -> [Reminder] {
        var due: [Reminder] = []
        if let usual = rules.usualLead {
            for session in snapshot.today {
                guard let reminder = start(of: session, snapshot: snapshot, serverNow: serverNow, usual: usual)
                else { continue }
                due.append(reminder)
            }
        }
        if rules.blocks, let reminder = block(snapshot, serverNow: serverNow) { due.append(reminder) }
        return due
    }

    /// The one with the least time left of those not snoozed; `snoozed` holds, by id, the moment a snooze ends.
    public static func shown(_ due: [Reminder], snoozed: [String: Double], serverNow: Double) -> Reminder? {
        let awake = due.filter { (snoozed[$0.id] ?? 0) <= serverNow }
        // What is on the stopwatch comes first: a click on a late session's mark would take the stopwatch from it.
        let blocks = awake.filter { $0.reason == .work || $0.reason == .rest }
        return (blocks.isEmpty ? awake : blocks).min { $0.left < $1.left }
    }

    /// The snoozes that still have a reminder to hold back
    public static func kept(_ snoozed: [String: Double], due: [Reminder]) -> [String: Double] {
        let ids = Set(due.map(\.id))
        return snoozed.filter { ids.contains($0.key) }
    }

    private static func start(
        of session: FocusSession, snapshot: FocusSnapshot, serverNow: Double, usual: Double
    ) -> Reminder? {
        guard session.state == .open || session.state == .event, !session.allDay,
            snapshot.state.watch?.uid != session.uid
        else { return nil }
        let minutes: Double
        switch session.reminder {
        case .off: return nil
        case .minutes(let own): minutes = own
        case nil: minutes = usual
        }
        guard let start = MinskDay.moment(session.start), let end = MinskDay.moment(session.end) else { return nil }
        let lead = max(0, minutes) * minute
        guard serverNow >= start - lead, serverNow < end else { return nil }
        return Reminder(
            reason: .session(session), id: "session:\(session.uid):\(session.start)", left: start - serverNow,
            lead: lead
        )
    }

    private static func block(_ snapshot: FocusSnapshot, serverNow: Double) -> Reminder? {
        guard let watch = snapshot.state.watch, let block = snapshot.block, block.length > 0 else { return nil }
        let left: Double
        switch block.kind {
        case .work:
            // A session timed whole has no block to end, and a paused one is not running out.
            guard snapshot.state.rhythm.mode != .session, watch.startedAt != nil else { return nil }
            left = block.length - (elapsedAt(watch, at: serverNow) - block.from)
        case .rest:
            guard let until = block.until else { return nil }
            left = until - serverNow
        }
        let lead = min(block.length / 5, longestBlockLead)
        guard left <= lead else { return nil }
        return Reminder(reason: block.kind == .work ? .work : .rest, id: "block:\(block.key)", left: left, lead: lead)
    }
}
