import CoreGraphics

/// One stretch of a crack, in a disc of radius one around the point the glass was hit
public struct CrackLine: Equatable, Sendable {
    public let from: CGPoint
    public let to: CGPoint
    /// How far the crack has grown, 0…1, when this stretch begins to show
    public let birth: Double
    /// How far it has grown when the stretch is whole
    public let grown: Double
    /// 0…1: a crack from the middle is heavy, a branch and a ring are light
    public let weight: Double

    /// Where the stretch ends when the crack has grown to `growth`; nil before it shows
    public func end(at growth: Double) -> CGPoint? {
        guard growth > birth else { return nil }
        guard growth < grown else { return to }
        let part = (growth - birth) / (grown - birth)
        return CGPoint(x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part)
    }
}
