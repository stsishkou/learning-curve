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
    /// Where the card opens from the mark, to stay on the screen
    var cardPlace = CardPlace()
    /// The card's size as last drawn: its place and the reach of the pointer on it are reckoned from it
    var cardSize = CGSize.zero
    /// Where the pointer is in the mark's window, y down; kept only while the card is open, for what lights up
    /// under it
    var pointer: CGPoint?
    /// A press has something to do: this person may command the stopwatch
    var startable = false
    /// Later has something to move: the reminder is of a session this person may put off
    var movable = false
    /// Where the pointer is from the mark, y down; kept only for a look that watches it
    var gaze: CGSize?
    /// The way a hop is carrying the mark, in radians, 0 to the right and clockwise; nil between hops
    var flight: Double?
    /// The walk the wander is taking a fly on; kept only for a look that is one
    var crawl: MarkCrawl?
    /// Draws one moment of a breath and never moves, for a picture
    @ObservationIgnored var posed: Double?
}
