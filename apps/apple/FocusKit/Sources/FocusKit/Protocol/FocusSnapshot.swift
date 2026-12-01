/// Everything a screen needs to draw the stopwatch and the queue, so it holds no rule of its own.
public struct FocusSnapshot: Codable, Equatable, Sendable {
    public var state: FocusState
    /// The server's clock when this was made: a screen measures against it, not against its own
    public var now: Double
    public var queue: [FocusSession]
    /// The open sessions after the queue, by start
    public var more: [FocusSession]
    /// The uid the page would time now
    public var current: String?
    public var block: FocusBlock?
    /// false for a reader and on a read-only host
    public var canCommand: Bool
}
