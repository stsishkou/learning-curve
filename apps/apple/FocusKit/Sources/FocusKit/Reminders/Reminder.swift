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

    /// What a click on the mark sends: start the session, take the break, go back to work. nil for a reader.
    public func press(in snapshot: FocusSnapshot) -> FocusPress? {
        guard snapshot.canCommand else { return nil }
        switch reason {
        case .session(let session): return .start(uid: session.uid)
        case .work: return .takeBreak
        case .rest: return (snapshot.state.watch?.uid ?? snapshot.current).map { .start(uid: $0) }
        }
    }
}
