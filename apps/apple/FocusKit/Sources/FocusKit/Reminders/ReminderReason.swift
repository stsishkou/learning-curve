/// What the mark reminds of
public enum ReminderReason: Equatable, Sendable {
    /// A session of today is about to start, or should have
    case session(FocusSession)
    /// The work block of a rhythm is ending, or ran out
    case work
    /// The break is ending, or ran out
    case rest
}
