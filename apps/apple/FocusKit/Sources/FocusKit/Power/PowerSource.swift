/// What the Mac runs on now
public enum PowerSource: Equatable, Sendable {
    case mains
    case battery

    /// From IOKit's providing power source type: `AC Power`, `Battery Power` or `UPS Power`. A UPS that provides
    /// runs on its own battery; a Mac that reports nothing has none.
    public init(providing type: String?) {
        self = type == nil || type == "AC Power" ? .mains : .battery
    }
}
