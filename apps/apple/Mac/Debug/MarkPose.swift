#if DEBUG
import FocusKit
import Foundation

/// A reminder that is not the plan's, to look at the mark: `-markLeft <seconds>` gives the end of a work block
/// that far away, of a lead of `-markLead <seconds>` (ten minutes without it), and the time runs from the launch.
@MainActor
enum MarkPose {
    private static let began = ProcessInfo.processInfo.systemUptime

    static var reminder: Reminder? {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: "markLeft") != nil else { return nil }
        let lead = defaults.object(forKey: "markLead") == nil ? 600 : defaults.double(forKey: "markLead")
        let passed = ProcessInfo.processInfo.systemUptime - began
        return Reminder(
            reason: .work, id: "posed", left: (defaults.double(forKey: "markLeft") - passed) * 1000, lead: lead * 1000
        )
    }

    /// `-markX <points> -markY <points>` put the mark there, in the screen's coordinates, for a picture of it
    static var place: CGPoint? {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: "markX") != nil, defaults.object(forKey: "markY") != nil else { return nil }
        return CGPoint(x: defaults.double(forKey: "markX"), y: defaults.double(forKey: "markY"))
    }
}
#endif
