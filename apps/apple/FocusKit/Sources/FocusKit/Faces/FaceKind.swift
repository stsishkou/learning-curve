/// The pictures of the time this app draws. The web page's pixel hourglass and sand strip are not among them yet.
public enum FaceKind: String, CaseIterable, Identifiable, Sendable {
    case ring, grid, digits

    public var id: String { rawValue }
}
