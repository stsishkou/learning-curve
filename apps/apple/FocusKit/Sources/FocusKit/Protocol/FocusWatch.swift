/// What the stopwatch holds. Times are UTC epoch ms on the server's clock.
public struct FocusWatch: Codable, Equatable, Sendable {
    public var uid: String
    /// The last start; nil while paused
    public var startedAt: Double?
    /// Time counted before that start, in ms
    public var banked: Double
    public var began: Double

    public init(uid: String, startedAt: Double?, banked: Double, began: Double) {
        self.uid = uid
        self.startedAt = startedAt
        self.banked = banked
        self.began = began
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(uid, forKey: .uid)
        // The server's parser wants the key present.
        try container.encode(startedAt, forKey: .startedAt)
        try container.encode(banked, forKey: .banked)
        try container.encode(began, forKey: .began)
    }
}
