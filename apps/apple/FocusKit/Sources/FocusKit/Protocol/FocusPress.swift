/// What a button asks for
public enum FocusPress: Equatable, Sendable {
    case start(uid: String)
    /// Start a session of a later day: the planner first moves it to now and closes its course up behind it
    case take(uid: String)
    case pause
    case reset
    case finish(FinishAs?)
    case restore(FocusWatch)
    case rhythm(FocusRhythm)
    case takeBreak
    case skip
    /// Put a session off by about so many minutes: the planner picks the moment and moves it in the plan
    case postpone(uid: String, minutes: Int)

    /// The command's `type` in the protocol, with `+pull` for a start that takes a session ahead
    public var word: String {
        switch self {
        case .start: "start"
        case .take: "start+pull"
        case .pause: "pause"
        case .reset: "reset"
        case .finish: "finish"
        case .restore: "restore"
        case .rhythm: "rhythm"
        case .takeBreak: "break"
        case .skip: "skip"
        case .postpone: "postpone"
        }
    }
}
