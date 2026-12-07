/// The way to the server. The model knows this much and no more, so a test drives it without a network.
public protocol FocusTransport: Sendable {
    func snapshot() async throws -> FocusSnapshot
    /// Throws only when the server cannot be reached: every answer it gives is an outcome.
    func send(_ command: FocusCommand) async throws -> SendOutcome
    /// Snapshots as they change; the stream ends or throws when the connection drops.
    func events() -> AsyncThrowingStream<FocusSnapshot, any Error>
}
