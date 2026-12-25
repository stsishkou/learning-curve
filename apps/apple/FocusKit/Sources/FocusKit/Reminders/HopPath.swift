import CoreGraphics
import Foundation

/// A hop of the mark from one place to another: a crouch, a flight along an arc, a landing. Times are seconds.
public struct HopPath: Equatable, Sendable {
    public let from: CGPoint
    public let to: CGPoint
    /// The arc is the quadratic curve these three points make
    public let control: CGPoint

    public static let wind = 0.14
    public static let land = 0.26
    private static let small = 0.72

    public init(from: CGPoint, to: CGPoint, bendsLeft: Bool) {
        self.from = from
        self.to = to
        let (dx, dy) = (to.x - from.x, to.y - from.y)
        let bend: CGFloat = bendsLeft ? 0.3 : -0.3
        control = CGPoint(x: (from.x + to.x) / 2 - dy * bend, y: (from.y + to.y) / 2 + dx * bend)
    }

    public var distance: Double { hypot(to.x - from.x, to.y - from.y) }
    /// A longer way takes longer, within limits: the mark neither teleports nor crawls
    public var flight: Double { min(1.1, max(0.52, 0.42 + 0.00075 * distance)) }
    public var duration: Double { Self.wind + flight + Self.land }

    /// The point `part`, 0…1, of the way along the arc
    public func point(at part: Double) -> CGPoint {
        let (a, b, c) = ((1 - part) * (1 - part), 2 * (1 - part) * part, part * part)
        return CGPoint(x: a * from.x + b * control.x + c * to.x, y: a * from.y + b * control.y + c * to.y)
    }

    /// The mark `elapsed` seconds into the hop; nil once it has landed
    public func pose(at elapsed: Double) -> HopPose? {
        if elapsed < Self.wind {
            let part = max(0, elapsed) / Self.wind
            return HopPose(point: from, squash: 1 + (Self.small - 1) * part, head: 0, tail: 0, flying: false)
        }
        if elapsed < Self.wind + flight {
            let part = (elapsed - Self.wind) / flight
            let head = Self.eased(part)
            let tail = Self.eased(max(0, (part - 0.22) / 0.78))
            return HopPose(point: point(at: head), squash: Self.small, head: head, tail: tail, flying: true)
        }
        guard elapsed < duration else { return nil }
        let part = (elapsed - Self.wind - flight) / Self.land
        return HopPose(point: to, squash: 1 + 0.22 * sin(part * .pi) * (1 - part), head: 1, tail: 1, flying: false)
    }

    private static func eased(_ part: Double) -> Double {
        part < 0.5 ? 4 * part * part * part : 1 - pow(-2 * part + 2, 3) / 2
    }
}
