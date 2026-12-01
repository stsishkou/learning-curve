/// What a button asks for
public enum FocusPress: Equatable, Sendable {
    case start(uid: String)
    case pause
    case reset
    case finish(FinishAs?)
    case restore(FocusWatch)
    case rhythm(FocusRhythm)
    case takeBreak
    case skip
}
