import CoreGraphics
import Foundation

/// Glass hit at one point: cracks run out from it, branch, and rings join them the way they do in a pane. The
/// whole web is laid out once from `seed`; how much of it shows is a matter of how far it has grown, so a crack
/// only ever gets longer.
public struct CrackWeb: Equatable, Sendable {
    public let lines: [CrackLine]
    public let shards: [CrackShard]

    /// The pane every mark cracks
    public static let glass = CrackWeb(seed: 11)

    private static let spokes = 8
    private static let steps = 5

    public init(seed: UInt64) {
        var state = seed
        func chance() -> Double {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return Double(state >> 11) / Double(UInt64(1) << 53)
        }
        var lines: [CrackLine] = []
        var nodes: [[CGPoint]] = []
        var far: [[Double]] = []
        for spoke in 0..<Self.spokes {
            var angle = 2 * Double.pi * (Double(spoke) + 0.6 * (chance() - 0.5)) / Double(Self.spokes)
            let length = 0.6 + 0.4 * chance()
            var points = [CGPoint.zero]
            var reached = [0.0]
            for step in 1...Self.steps {
                angle += 0.26 * (chance() - 0.5)
                let distance = length * Double(step) / Double(Self.steps)
                let point = CGPoint(x: cos(angle) * distance, y: sin(angle) * distance)
                lines.append(
                    CrackLine(
                        from: points[step - 1], to: point, birth: reached[step - 1], grown: distance,
                        weight: 1 - 0.5 * Double(step - 1) / Double(Self.steps)
                    )
                )
                // A branch leaves the crack to one side and dies soon.
                if (2...3).contains(step), chance() < 0.6 {
                    let side = chance() < 0.5 ? -1.0 : 1.0
                    var turn = angle + side * (0.5 + 0.5 * chance())
                    var at = point
                    var born = distance
                    for _ in 0..<2 {
                        let reach = 0.07 + 0.09 * chance()
                        let next = Self.held(CGPoint(x: at.x + cos(turn) * reach, y: at.y + sin(turn) * reach))
                        lines.append(CrackLine(from: at, to: next, birth: born, grown: born + reach, weight: 0.5))
                        at = next
                        born += reach
                        turn += 0.5 * (chance() - 0.5)
                    }
                }
                points.append(point)
                reached.append(distance)
            }
            nodes.append(points)
            far.append(reached)
        }
        var shards: [CrackShard] = []
        for spoke in 0..<Self.spokes {
            let next = (spoke + 1) % Self.spokes
            var inner: (CGPoint, CGPoint)?
            for (ring, share) in [(1, 0.8), (3, 0.55)] {
                let (a, b) = (nodes[spoke][ring], nodes[next][ring])
                let born = max(far[spoke][ring], far[next][ring]) + 0.04
                guard chance() < share, born < 0.9 else { continue }
                lines.append(CrackLine(from: a, to: b, birth: born, grown: born + 0.1, weight: 0.4))
                let corners = inner.map { [$0.0, a, b, $0.1] } ?? [.zero, a, b]
                shards.append(CrackShard(corners: corners, birth: born + 0.1, shade: chance()))
                inner = (a, b)
            }
        }
        self.lines = lines
        self.shards = shards
    }

    private static func held(_ point: CGPoint) -> CGPoint {
        let far = hypot(point.x, point.y)
        return far > 1 ? CGPoint(x: point.x / far, y: point.y / far) : point
    }
}
