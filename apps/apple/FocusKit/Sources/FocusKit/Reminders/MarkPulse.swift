import Foundation

/// How loud the mark is with `left` ms to its zero, of a lead of `lead` ms: quiet for most of the lead, steep near
/// its end, and louder still for three minutes past it.
public struct MarkPulse: Equatable, Sendable {
    /// 0 when the lead begins, 1 at zero
    public let urgency: Double
    /// 0 until zero, 1 from three minutes past it
    public let overdue: Double

    private static let late = 180_000.0

    public init(left: Double, lead: Double) {
        let run = lead > 0 ? min(1, max(0, 1 - left / lead)) : (left > 0 ? 0 : 1)
        urgency = pow(run, 1.7)
        overdue = min(1, max(0, -left / Self.late))
    }

    /// Points across
    public var size: Double { 12 + 20 * urgency + 18 * overdue }
    /// 0…1: how much of what is under the mark it hides
    public var density: Double { 0.26 + 0.5 * urgency + 0.2 * overdue }
    /// Seconds one breath takes
    public var period: Double {
        let before = 4.2 + (1.4 - 4.2) * urgency
        return before + (0.95 - before) * overdue
    }
    /// How much of its size the mark gains at the top of a breath
    public var swell: Double { 0.07 + 0.12 * urgency + 0.1 * overdue }
    /// The rings the sonar look sends out at once
    public var rings: Int { 1 + (urgency > 0.35 ? 1 : 0) + (urgency > 0.8 ? 1 : 0) }

    /// 0…1 of a breath at `phase`, 0…1 of its period: a smooth swell, and past zero a double beat.
    public func breath(phase: Double) -> Double {
        let sine = 0.5 - 0.5 * cos(phase * 2 * .pi)
        let first = exp(-pow((phase - 0.1) / 0.05, 2))
        let second = 0.7 * exp(-pow((phase - 0.3) / 0.06, 2))
        return sine + (min(1, first + second) - sine) * overdue
    }
}
