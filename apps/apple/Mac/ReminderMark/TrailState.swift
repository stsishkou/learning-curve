import FocusKit
import Observation
import SwiftUI

/// The path a hop draws, in the coordinates of the window over the screen
@Observable @MainActor
final class TrailState {
    var path: HopPath?
    var head = 0.0
    var tail = 0.0
    var tint = Color.accentColor
}
