/// What stands over a group of sessions
public enum SessionHeading: Equatable, Sendable {
    /// Days before today
    case missed
    case today
    case tomorrow
    /// `YYYY-MM-DD`
    case day(String)
    case calendar(name: String, color: String, labels: [String])
    case label(String)
    /// Sessions of calendars with no label, when the list is cut by label
    case unlabelled
}
