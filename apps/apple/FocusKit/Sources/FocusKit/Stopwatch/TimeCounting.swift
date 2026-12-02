/// Which way the time beside a face runs
public enum TimeCounting: String, CaseIterable, Identifiable, Sendable {
    /// As the face itself reads: one that empties counts down, one that fills counts up
    case face
    /// The stopwatch: time passed
    case up
    /// Time left of the block
    case down

    public var id: String { rawValue }
}
