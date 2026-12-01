/// A finish that logged: the session, what was logged, and the stopwatch as it stood
public struct FocusFinished: Decodable, Equatable, Sendable {
    public var uid: String
    public var minutes: Double
    public var paused: Double
    public var cleared: FocusWatch
}
