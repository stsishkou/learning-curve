/// The pictures of the time this app draws. The web page's sand strip is not among them yet.
public enum FaceKind: String, CaseIterable, Identifiable, Sendable {
    case ring, grid, hourglass, digits

    public var id: String { rawValue }
}
