import CoreGraphics
import FocusKit
import Observation

/// What the mark's view draws and its controller decides
@Observable @MainActor
final class MarkState {
    var reminder: Reminder?
    /// The pointer is on the mark or on its card
    var hovered = false
    /// What a hop multiplies the mark's size by
    var squash = 1.0
    var hopping = false
    /// How far sideways the card is moved to stay on the screen
    var cardShift = 0.0
    /// Where the pointer is from the mark, y down; kept only for a look that watches it
    var gaze: CGSize?
    /// The way a hop is carrying the mark, in radians, 0 to the right and clockwise; nil between hops
    var flight: Double?
    /// Draws one moment of a breath and never moves, for a picture
    @ObservationIgnored var posed: Double?
}
