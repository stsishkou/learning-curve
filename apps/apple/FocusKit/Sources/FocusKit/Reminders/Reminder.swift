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

    /// What Later does next. `first` is the step this Mac keeps for the first put-off of a day; the planner names the
    /// ones after it. nil for a block, which has nothing in the plan to move, for a session on the stopwatch, for a
    /// reader, and with no first step.
    public func putOff(in snapshot: FocusSnapshot, first: Int) -> PutOff? {
        guard snapshot.canCommand, first > 0, case .session(let session) = reason,
            snapshot.state.watch?.uid != session.uid
        else { return nil }
        let minutes = session.putOff?.minutes ?? first
        if let next = session.putOff?.next, let until = session.putOff?.until.flatMap(MinskDay.moment),
            let start = MinskDay.moment(session.start)
        {
            // Counted as the planner counts a put-off: from the press, or from a start still ahead.
            let from = start - min(0, left)
            if from + Double(minutes) * 60_000 >= until { return .to(next) }
        }
        return .minutes(minutes)
    }

    /// What Later sends: put the event off as `putOff` says, and with `push` what would then lie under it. A move to
    /// another day pushes nothing.
    public func later(in snapshot: FocusSnapshot, first: Int, push: Bool = false) -> FocusPress? {
        guard case .session(let session) = reason, let putOff = putOff(in: snapshot, first: first) else { return nil }
        return switch putOff {
        case .minutes(let minutes): .postpone(uid: session.uid, minutes: minutes, push: push)
        case .to(let start): .postponeTo(uid: session.uid, start: start)
        }
    }
}
