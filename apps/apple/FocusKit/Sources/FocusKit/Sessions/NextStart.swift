/// The next thing that starts today: what the menu-bar item says while nothing is timed.
public struct NextStart: Equatable, Sendable {
    public let session: FocusSession
    /// `HH:mm`, as the plan writes it
    public let clock: String
    /// Whole minutes until it starts, at least one; nil while it is too far off to count down to
    public let minutes: Int?

    private static let minute = 60_000.0
    /// The planner's own chip counts down from here too
    private static let near = 90 * minute

    public static func of(_ snapshot: FocusSnapshot, serverNow: Double) -> NextStart? {
        let today = MinskDay.of(serverNow)
        let ahead = snapshot.today.compactMap { session -> (session: FocusSession, left: Double)? in
            guard session.state == .open || session.state == .event, !session.allDay, session.start.hasPrefix(today),
                let start = MinskDay.moment(session.start), start > serverNow
            else { return nil }
            return (session, start - serverNow)
        }
        guard let next = ahead.min(by: { $0.left < $1.left }) else { return nil }
        return NextStart(
            session: next.session, clock: String(next.session.start.suffix(5)),
            minutes: next.left <= near ? Int((next.left / minute).rounded(.up)) : nil
        )
    }
}
