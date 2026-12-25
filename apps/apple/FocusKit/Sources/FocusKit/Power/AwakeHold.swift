/// Whether the app should hold the Mac awake, so the phone still reaches the planner: only with the switch on and on
/// mains power. It says when to take and when to release the one assertion, never twice.
public struct AwakeHold: Sendable {
    public enum Change: Equatable, Sendable {
        case take
        case release
    }

    public private(set) var held = false

    public init() {}

    /// What to do with the assertion now that the switch is `on` and the Mac runs on `power`; nil to leave it.
    public mutating func update(on: Bool, power: PowerSource) -> Change? {
        let wanted = on && power == .mains
        guard wanted != held else { return nil }
        held = wanted
        return wanted ? .take : .release
    }

    /// macOS did not give the assertion: the next update asks again.
    public mutating func failed() {
        held = false
    }
}
