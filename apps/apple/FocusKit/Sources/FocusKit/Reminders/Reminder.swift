/// One thing to remind of at one moment. Times are ms.
public struct Reminder: Equatable, Sendable {
    public var reason: ReminderReason
    /// Names the reminder for as long as it is the same one: a snooze is kept by it
    public var id: String
    /// Until its zero: the session's start or the block's end. Negative once that passed
    public var left: Double
    /// How long before its zero it began
    public var lead: Double

    public init(reason: ReminderReason, id: String, left: Double, lead: Double) {
        self.reason = reason
        self.id = id
        self.left = left
        self.lead = lead
    }

    /// What a click on the mark sends: start the session, take the break, go back to work. nil for a reader, and
    /// for an event that is no session, which has nothing to start.
    public func press(in snapshot: FocusSnapshot) -> FocusPress? {
        guard snapshot.canCommand else { return nil }
        switch reason {
        case .session(let session): return session.state == .open ? .start(uid: session.uid) : nil
        case .work: return .takeBreak
        case .rest: return (snapshot.state.watch?.uid ?? snapshot.current).map { .start(uid: $0) }
        }
    }

    /// A click on the mark only puts it away: it reminds of an event with nothing to start
    public var hidesOnPress: Bool {
        if case .session(let session) = reason { session.state == .event } else { false }
    }

    /// What Later sends: put the event off by about `minutes`, and with `push` what would then lie under it. nil
    /// for a block, which has nothing in the plan to move, for a session on the stopwatch, and for a reader.
    public func later(in snapshot: FocusSnapshot, minutes: Int, push: Bool = false) -> FocusPress? {
        guard snapshot.canCommand, minutes > 0, case .session(let session) = reason,
            snapshot.state.watch?.uid != session.uid
        else { return nil }
        return .postpone(uid: session.uid, minutes: minutes, push: push)
    }
}
