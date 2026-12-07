/// How a list of sessions is cut into groups
public enum SessionGrouping: String, CaseIterable, Identifiable, Sendable {
    case day, calendar, label

    public var id: String { rawValue }
}
