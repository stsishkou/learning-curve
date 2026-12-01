/// A finish of a long run that logged nothing yet: it is sent again saying how to log it
public struct FocusConfirm: Decodable, Equatable, Sendable {
    public var minutes: Double
    public var overnight: Bool

    public init(minutes: Double, overnight: Bool) {
        self.minutes = minutes
        self.overnight = overnight
    }
}
