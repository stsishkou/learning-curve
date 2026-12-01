import FocusKit
import SwiftUI

/// Everything a body of the floating timer draws at one moment, whichever face it wears
struct TimerScene {
    var reading: Reading
    var time: String
    var tint: Color
    /// Something is on the stopwatch
    var timed: Bool
    var hovered: Bool
    /// Dragged within reach of a place it would cling to
    var armed: Bool
    /// Held by a side or a corner of the screen
    var clung: Bool
    /// The buttons are out: under the pointer, or because the moment needs an answer
    var open: Bool
    var still: Bool
    var calm: Bool
    /// Drawn once for a picture, so nothing waits to animate in
    var settled: Bool
    var actions: [TimerAction]
    var locked: Bool
    var logged: Int?
    var offline: Bool
    var counts: FaceKind
    var press: @MainActor (FocusPress) -> Void

    var busy: Bool { open && !actions.isEmpty }
    var paused: Bool { reading.kind == .work && !reading.running }
}
