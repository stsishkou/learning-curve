/// What the server said to a press
public enum SendOutcome: Equatable, Sendable {
    case reply(FocusReply)
    /// The stopwatch moved since the revision the press named; this is how it stands
    case conflict(FocusSnapshot)
    case refused(status: Int, message: String)
}
