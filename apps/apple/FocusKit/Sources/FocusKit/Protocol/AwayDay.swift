/// A day away among the days the snapshot covers: today and the six after it.
public struct AwayDay: Codable, Equatable, Identifiable, Sendable {
    /// `YYYY-MM-DD`
    public var day: String
    /// `holiday`, `off`, `sick`, `vacation`, `note` (a label) or `busy` (a busy whole day); kept as text, so a kind
    /// added later still decodes
    public var kind: String
    /// Its own name; without one, a screen names it by its kind
    public var name: String?
    /// It keeps study off the day
    public var blocks: Bool

    public var id: String { "\(day):\(kind):\(name ?? "")" }

    public init(day: String, kind: String, name: String? = nil, blocks: Bool) {
        self.day = day
        self.kind = kind
        self.name = name
        self.blocks = blocks
    }
}
