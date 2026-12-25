import CoreGraphics
import Foundation

/// Glass hit at one point, as a screen breaks: crushed at the point, a few long fine cracks running out from it
/// that waver a little, fork near their ends and close to nothing, and short cracks across from one to the next, close together
/// by the hit and each sector with its own. Along the cracks slivers have flaked off their edges and hairs of
/// cracks run beside them. The whole web is laid out once from `seed`; how much of it shows is a
/// matter of how far it has grown, so a crack only ever gets longer.
public struct CrackWeb: Equatable, Sendable {
    public let lines: [CrackLine]
    public let shards: [CrackShard]
    /// Slivers of glass flaked off the edge of a crack, each lying against it
    public let flakes: [CrackShard]

    /// The pane every mark cracks
    public static let glass = CrackWeb(seed: 11)

    /// A screen that was knocked has a few long cracks, not a web: more of them and it reads as a drawing.
    private static let rays = 7
    private static let steps = 10

    public init(seed: UInt64) {
        var state = seed
        func chance() -> Double {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return Double(state >> 11) / Double(UInt64(1) << 53)
        }
        var lines: [CrackLine] = []
        var paths: [[CGPoint]] = []
        var lengths: [Double] = []
        for ray in 0..<Self.rays {
            var angle = 2 * Double.pi * (Double(ray) + 0.7 * (chance() - 0.5)) / Double(Self.rays)
            // Every length from short to the whole reach is there once, and no two neighbours are alike.
            let length = 0.3 + 0.7 * (Double(ray * 3 % Self.rays) + chance()) / Double(Self.rays)
            var points = [CGPoint.zero]
            for step in 1...Self.steps {
                // A crack runs nearly straight, and now and then turns a little for good.
                angle += (chance() < 0.12 ? 0.22 : 0.05) * (chance() - 0.5)
                let before = length * Double(step - 1) / Double(Self.steps)
                let distance = length * Double(step) / Double(Self.steps)
                let point = CGPoint(x: cos(angle) * distance, y: sin(angle) * distance)
                let open = 1 - Double(step - 1) / Double(Self.steps)
                lines.append(
                    CrackLine(
                        kind: .ray, from: points[step - 1], to: point, birth: before, grown: distance, weight: open,
                        shine: chance()
                    )
                )
                if step >= 5, step < Self.steps, chance() < 0.16 {
                    // A fork leaves at a shallow angle and closes sooner than the crack it left.
                    var turn = angle + (chance() < 0.5 ? -1 : 1) * (0.22 + 0.3 * chance())
                    var at = point
                    var born = distance
                    for part in 0..<3 {
                        let reach = length * (0.05 + 0.05 * chance())
                        let next = Self.held(CGPoint(x: at.x + cos(turn) * reach, y: at.y + sin(turn) * reach))
                        lines.append(
                            CrackLine(
                                kind: .branch, from: at, to: next, birth: born, grown: born + reach,
                                weight: open * (0.6 - 0.2 * Double(part)), shine: chance()
                            )
                        )
                        at = next
                        born += reach
                        turn += 0.14 * (chance() - 0.5)
                    }
                }
                points.append(point)
            }
            paths.append(points)
            lengths.append(length)
        }
        var shards: [CrackShard] = []
        for ray in 0..<Self.rays {
            let next = (ray + 1) % Self.rays
            let room = min(lengths[ray], lengths[next]) * 0.85
            var inner: (CGPoint, CGPoint)?
            var far = 0.05 + 0.06 * chance()
            // Not every pair of cracks is joined: half the sectors are whole glass.
            guard chance() < 0.55 else { continue }
            // Close together by the hit, farther apart the farther out, and none where the cracks have closed.
            while far < room {
                let other = min(room, far * (0.85 + 0.3 * chance()))
                let a = Self.point(on: paths[ray], of: lengths[ray], at: far)
                let b = Self.point(on: paths[next], of: lengths[next], at: other)
                let born = max(far, other) + 0.03
                lines.append(
                    CrackLine(
                        kind: .ring, from: a, to: b, birth: born, grown: born + 0.08,
                        weight: 0.55 * (1 - far), shine: chance()
                    )
                )
                shards.append(
                    CrackShard(corners: inner.map { [$0.0, a, b, $0.1] } ?? [.zero, a, b], birth: born + 0.08, shade: chance())
                )
                inner = (a, b)
                far += 0.07 + far * (0.5 + 0.9 * chance())
                if chance() < 0.55 { break }
            }
        }
        for _ in 0..<7 {
            let angle = 2 * Double.pi * chance()
            let from = 0.01 + 0.04 * chance()
            let turn = angle + 1.2 * (chance() - 0.5)
            let reach = 0.02 + 0.03 * chance()
            let start = CGPoint(x: cos(angle) * from, y: sin(angle) * from)
            lines.append(
                CrackLine(
                    kind: .crush, from: start, to: CGPoint(x: start.x + cos(turn) * reach, y: start.y + sin(turn) * reach),
                    birth: 0, grown: 0.08, weight: 0.5, shine: chance()
                )
            )
        }
        var flakes: [CrackShard] = []
        var hairs: [CrackLine] = []
        for line in lines where line.kind == .ray || line.kind == .ring {
            let (dx, dy) = (line.to.x - line.from.x, line.to.y - line.from.y)
            let long = hypot(dx, dy)
            guard long > 0.01 else { continue }
            let along = CGPoint(x: dx / long, y: dy / long)
            let across = CGPoint(x: -along.y, y: along.x)
            // The wider open the crack, the more of its edge has flaked.
            if chance() < 0.3 * line.weight {
                let at = 0.15 + 0.7 * chance()
                let foot = CGPoint(x: line.from.x + dx * at, y: line.from.y + dy * at)
                let wide = min(long * 0.45, 0.012 + 0.03 * chance())
                let high = (chance() < 0.5 ? -1 : 1) * (0.005 + 0.014 * chance()) * (0.4 + 0.6 * line.weight)
                let lean = wide * (chance() - 0.5)
                flakes.append(
                    CrackShard(
                        corners: [
                            CGPoint(x: foot.x - along.x * wide / 2, y: foot.y - along.y * wide / 2),
                            CGPoint(x: foot.x + along.x * lean + across.x * high, y: foot.y + along.y * lean + across.y * high),
                            CGPoint(x: foot.x + along.x * wide / 2, y: foot.y + along.y * wide / 2),
                        ],
                        birth: line.grown, shade: chance()
                    )
                )
            }
            guard line.kind == .ray else { continue }
            for _ in 0..<Int(1.35 * chance()) {
                let at = chance()
                let aside = (chance() < 0.5 ? -1 : 1) * (0.008 + 0.024 * chance())
                let turn = atan2(along.y, along.x) + 0.5 * (chance() - 0.5)
                let reach = 0.015 + 0.035 * chance()
                let start = Self.held(
                    CGPoint(x: line.from.x + dx * at + across.x * aside, y: line.from.y + dy * at + across.y * aside)
                )
                let end = Self.held(CGPoint(x: start.x + cos(turn) * reach, y: start.y + sin(turn) * reach))
                hairs.append(
                    CrackLine(
                        kind: .hair, from: start, to: end, birth: line.grown, grown: line.grown + reach,
                        weight: 0.12, shine: chance()
                    )
                )
            }
        }
        self.lines = lines + hairs
        self.shards = shards
        self.flakes = flakes
    }

    /// The point of a ray `far` from the hit
    private static func point(on path: [CGPoint], of length: Double, at far: Double) -> CGPoint {
        let along = min(1, max(0, far / length)) * Double(path.count - 1)
        let index = min(path.count - 2, Int(along))
        let (from, to, part) = (path[index], path[index + 1], along - Double(index))
        return CGPoint(x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part)
    }

    private static func held(_ point: CGPoint) -> CGPoint {
        let far = hypot(point.x, point.y)
        return far > 1 ? CGPoint(x: point.x / far, y: point.y / far) : point
    }
}
