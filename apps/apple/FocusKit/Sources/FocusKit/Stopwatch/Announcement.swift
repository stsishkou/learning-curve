public enum Announcement: Equatable, Sendable {
    /// A work block of the rhythm ran out: time for a break
    case workOver
    /// A break ran out: back to work
    case restOver
}
