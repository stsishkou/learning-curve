/// What this device wants to be reminded of
public struct ReminderRules: Equatable, Sendable {
    /// Minutes before a start for a session with no reminder of its own; nil for no session reminders at all
    public var usualLead: Double?
    /// The end of a work block and of a break remind
    public var blocks: Bool

    public init(usualLead: Double?, blocks: Bool) {
        self.usualLead = usualLead
        self.blocks = blocks
    }
}
