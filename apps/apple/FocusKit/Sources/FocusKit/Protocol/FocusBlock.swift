/// The block under way, as data: a screen works out how much of it has run from its own reading of the time.
public struct FocusBlock: Codable, Equatable, Sendable {
    public var kind: BlockKind
    /// ms of the whole block
    public var length: Double
    /// Stopwatch ms at which a work block began; for a rest, where work stopped
    public var from: Double
    /// Epoch ms when a rest ends; nil at work
    public var until: Double?
    /// Names the block: a new one starts the face over
    public var key: String
}
