import CoreGraphics
import Foundation

/// The slow drift of a mark whose time is over, around the place it was put: wider the longer it is overdue.
public enum MarkWander {
    /// How far to each side, in points, a mark three minutes overdue drifts
    public static let reach = CGSize(width: 110, height: 64)

    /// Where the mark is, from its place, after wandering for `seconds`; nothing before its zero
    public static func offset(after seconds: Double, overdue: Double) -> CGSize {
        let part = min(1, max(0, overdue))
        // Two paces that never fall into step, so the path does not close into a loop the eye learns.
        return CGSize(width: sin(seconds * 0.55) * reach.width * part, height: sin(seconds * 0.37) * reach.height * part)
    }
}
