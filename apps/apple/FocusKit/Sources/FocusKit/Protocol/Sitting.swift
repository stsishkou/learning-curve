/// The place in the rhythm: where the block under way began, and a break when one is taken.
public struct Sitting: Codable, Equatable, Sendable {
    public var uid: String
    public var from: Double
    public var restUntil: Double?
    public var rest: Double

    public init(uid: String, from: Double, restUntil: Double?, rest: Double) {
        self.uid = uid
        self.from = from
        self.restUntil = restUntil
        self.rest = rest
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(uid, forKey: .uid)
        try container.encode(from, forKey: .from)
        try container.encode(restUntil, forKey: .restUntil)
        try container.encode(rest, forKey: .rest)
    }
}
