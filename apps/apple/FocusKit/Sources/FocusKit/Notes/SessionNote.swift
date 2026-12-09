/// A session's note as the server keeps it: Markdown, one per session, shared by every sitting of a split one
public struct SessionNote: Codable, Sendable, Equatable {
    /// The session's first sitting's uid
    public var key: String
    public var markdown: String
    public var created: String
    public var updated: String
    public var revision: Int
}
