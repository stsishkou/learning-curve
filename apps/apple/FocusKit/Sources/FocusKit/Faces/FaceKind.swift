/// The pictures of the time this app draws. The web page's sand strip is not among them yet.
public enum FaceKind: String, CaseIterable, Identifiable, Sendable {
    case ring, grid, hourglass, digits, tide, candle

    public var id: String { rawValue }

    /// The face empties as its block runs, so the time beside it is read as time left
    public var empties: Bool { self == .ring || self == .hourglass || self == .tide || self == .candle }
}
