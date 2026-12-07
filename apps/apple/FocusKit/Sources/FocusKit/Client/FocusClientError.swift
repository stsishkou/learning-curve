public enum FocusClientError: Error, Equatable, Sendable {
    case status(Int)
    /// The server answered, but not in the protocol this app knows: a newer server, or something else at that address
    case unreadable
}
