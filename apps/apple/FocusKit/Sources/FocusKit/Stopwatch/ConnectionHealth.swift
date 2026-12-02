/// How the talk with the server has gone since this app connected to it: enough to tell a planner that is down from
/// one that answers slowly, refuses, or speaks another protocol.
public struct ConnectionHealth: Equatable, Sendable {
    /// The stream of changes is open and has delivered
    public var live = false
    /// When the stream last opened and when anything was last heard, on this device's clock, epoch ms
    public var connectedAt: Double?
    public var heardAt: Double?
    /// How many times the stream dropped
    public var drops = 0
    /// Requests that are over, and of them the ones that failed or were refused
    public var requests = 0
    public var failures = 0
    /// Snapshots received, by the stream or asked for
    public var updates = 0
    /// ms the last answered request took
    public var took: Double?
    /// ms to add to this device's clock to read the server's
    public var clockOffset = 0.0
    public var lastFailure: ConnectionEvent?
    /// The latest exchanges, the newest first
    public var events: [ConnectionEvent] = []

    static let kept = 12
    private var count = 0

    public init() {}

    mutating func record(_ request: String, _ result: String, at: Double, took: Double? = nil, failed: Bool = false) {
        count += 1
        // Counted when it is over, so a request still on its way is not one that neither came back nor failed.
        if !request.hasPrefix("SSE") {
            requests += 1
            if failed { failures += 1 }
        }
        let event = ConnectionEvent(id: count, at: at, request: request, result: result, took: took, failed: failed)
        events.insert(event, at: 0)
        if events.count > Self.kept { events.removeLast() }
        if failed { lastFailure = event }
        if let took { self.took = took }
    }
}
