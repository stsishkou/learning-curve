import CoreGraphics

/// A piece of glass between two cracks and the rings that join them
public struct CrackShard: Equatable, Sendable {
    public let corners: [CGPoint]
    /// How far the crack has grown, 0…1, when the piece has come loose
    public let birth: Double
    /// 0…1: how much light this piece throws back, its own for each
    public let shade: Double
}
