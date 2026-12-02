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
}
