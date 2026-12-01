/// A session as a row of the queue shows it
public struct FocusSession: Codable, Equatable, Identifiable, Sendable {
    public var uid: String
    public var title: String
    public var calendar: String
    public var color: String
    /// Minsk wall-clock, `YYYY-MM-DDTHH:mm`
    public var start: String
    public var end: String
    /// Planned minutes
    public var planned: Double

    public var id: String { uid }
}
