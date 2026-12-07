import SwiftUI

/// How a reading is coloured: work in the tint its host gives, a break in green, a block that ran out in orange, and all of it
/// dimmed while the stopwatch stands at work.
struct FaceStyle {
    var ink: Color
    var track: Color

    init(_ reading: Reading, compact: Bool, tint: Color) {
        let base: Color
        if compact {
            // The menu bar tints a template image itself.
            base = .black
        } else if reading.over {
            base = .orange
        } else if reading.kind == .rest {
            base = .green
        } else {
            base = tint
        }
        let dimmed = reading.kind == .work && !reading.running
        ink = base.opacity(dimmed ? 0.5 : 1)
        track = (compact ? Color.black : Color.secondary).opacity(compact ? 0.3 : 0.2)
    }
}
