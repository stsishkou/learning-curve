/// The rhythm of work and rest; `work` and `rest` are minutes and count only in the custom mode.
public struct FocusRhythm: Codable, Equatable, Sendable {
    public var mode: GlassMode
    public var work: Double
    public var rest: Double

    public init(mode: GlassMode, work: Double, rest: Double) {
        self.mode = mode
        self.work = work
        self.rest = rest
    }
}
