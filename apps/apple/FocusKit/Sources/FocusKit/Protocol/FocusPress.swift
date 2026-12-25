/// What a button asks for
public enum FocusPress: Equatable, Sendable {
    case start(uid: String)
    /// Start a session of a later day: the planner first moves it to now and closes its course up behind it
    case take(uid: String)
    case pause
    case reset
    case finish(FinishAs?)
    case restore(FocusWatch)
    /// Open a done session again: the planner puts its logged time back on the stopwatch, stopped
    case reopen(uid: String)
    case rhythm(FocusRhythm)
    case takeBreak
    case skip
    /// Put an event off by about so many minutes: the planner picks the moment and moves it in the plan. With
    /// `push` it also moves each event that would then lie under a moved one
    case postpone(uid: String, minutes: Int, push: Bool)
    /// Put an event off to a start on another day, one the planner named
    case postponeTo(uid: String, start: String)

    /// The command's `type` in the protocol, with `+pull` for a start that takes a session ahead
    public var word: String {
        switch self {
        case .start: "start"
        case .take: "start+pull"
        case .pause: "pause"
        case .reset: "reset"
        case .finish: "finish"
        case .restore: "restore"
        case .reopen: "reopen"
        case .rhythm: "rhythm"
        case .takeBreak: "break"
        case .skip: "skip"
        case .postpone, .postponeTo: "postpone"
        }
    }
}
