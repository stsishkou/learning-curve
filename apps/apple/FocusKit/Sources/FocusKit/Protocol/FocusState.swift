/// One person's stopwatch, rhythm and place in it: the same on every screen that shows them.
public struct FocusState: Codable, Equatable, Sendable {
    /// Moves by one on every stored change; a command names the one it saw
    public var revision: Int
    public var watch: FocusWatch?
    public var rhythm: FocusRhythm
    public var sitting: Sitting?

    public init(revision: Int, watch: FocusWatch?, rhythm: FocusRhythm, sitting: Sitting?) {
        self.revision = revision
        self.watch = watch
        self.rhythm = rhythm
        self.sitting = sitting
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(revision, forKey: .revision)
        try container.encode(watch, forKey: .watch)
        try container.encode(rhythm, forKey: .rhythm)
        try container.encode(sitting, forKey: .sitting)
    }
}
