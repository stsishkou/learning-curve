import CoreGraphics

/// One stretch of a crack, in a disc of radius one around the point the glass was hit
public struct CrackLine: Equatable, Sendable {
    public enum Kind: Sendable {
        /// A crack running out from the point of the hit
        case ray
        /// A fork off a ray, near its end
        case branch
        /// A crack across, from one ray to the next
        case ring
        /// One of the short cracks of the crushed glass at the point itself
        case crush
        /// A hair of a crack beside a larger one, running nearly the same way
        case hair
    }

    public let kind: Kind
    public let from: CGPoint
    public let to: CGPoint
    /// How far the crack has grown, 0…1, when this stretch begins to show
    public let birth: Double
    /// How far it has grown when the stretch is whole
    public let grown: Double
    /// 0…1: how wide open the crack is here. It is widest at the hit and closes to nothing at its tip.
    public let weight: Double
    /// 0…1: how much light this stretch catches. A crack is a mirror seen edge on: some of it shines, some hardly shows.
    public let shine: Double

    /// Where the stretch ends when the crack has grown to `growth`; nil before it shows
    public func end(at growth: Double) -> CGPoint? {
        guard growth > birth else { return nil }
        guard growth < grown else { return to }
        let part = (growth - birth) / (grown - birth)
        return CGPoint(x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part)
    }
}
