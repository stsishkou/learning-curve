/// One exchange with the server, as a line of a log: what was asked, what came of it, how long it took.
public struct ConnectionEvent: Equatable, Identifiable, Sendable {
    public var id: Int
    /// On this device's clock, epoch ms
    public var at: Double
    /// `GET /api/focus`, `POST pause`, `SSE /api/focus/events`: the protocol's own words, not a sentence
    public var request: String
    /// `200`, `409`, `open`, or what went wrong
    public var result: String
    /// ms from the request to its answer; nil for the stream, which is not answered once
    public var took: Double?
    public var failed: Bool
}
