import CoreGraphics

/// The mark at one moment of a hop
public struct HopPose: Equatable, Sendable {
    public var point: CGPoint
    /// What its size is multiplied by: it crouches, flies small and lands with a bounce
    public var squash: Double
    /// 0…1 of the path the mark has reached
    public var head: Double
    /// 0…1 of the path its tail has reached, never past the head
    public var tail: Double
    public var flying: Bool
}
