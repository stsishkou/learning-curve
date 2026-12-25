/// The pictures of the time this app draws. The web page's sand strip is not among them yet.
public enum FaceKind: String, CaseIterable, Identifiable, Sendable {
    case ring, grid, hourglass, digits, tide, candle, sundown, fuse

    public var id: String { rawValue }

    /// The face empties or ends as its block runs, so the time beside it is read as time left
    public var empties: Bool { self == .ring || self == .hourglass || self == .tide || self == .candle || self == .sundown || self == .fuse }
}
