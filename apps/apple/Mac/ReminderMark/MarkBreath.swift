import FocusKit
import Foundation

/// Where the mark is in its breath. The phase is added up frame by frame, so a breath that quickens does not jump.
@MainActor
final class MarkBreath {
    private var phase = 0.0
    private var held = 0.5
    /// 0…1: how far the breath has come back from where the pointer held it
    private var back = 1.0
    private var last: Date?

    private static let comeBack = 0.4

    /// The phase and the breath, both 0…1, at `date`. While `holding`, the breath eases to its middle and stays;
    /// let go, it eases back into its swell instead of jumping to it.
    func step(to date: Date, pulse: MarkPulse, holding: Bool) -> (phase: Double, breath: Double) {
        let passed = min(0.1, max(0, last.map { date.timeIntervalSince($0) } ?? 0))
        last = date
        if holding {
            held += (0.5 - held) * min(1, passed * 9)
            back = 0
            return (phase, held)
        }
        phase = (phase + passed / pulse.period).truncatingRemainder(dividingBy: 1)
        let live = pulse.breath(phase: phase)
        guard back < 1 else {
            held = live
            return (phase, live)
        }
        back = min(1, back + passed / Self.comeBack)
        return (phase, held + (live - held) * back)
    }
}
