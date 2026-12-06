import CoreGraphics
import Foundation

public enum FaceMath {
    public struct Grid: Equatable, Sendable {
        public var columns: Int
        public var rows: Int
    }

    /// Radians swept from twelve o'clock
    public static func sweep(_ fraction: Double) -> Double {
        min(1, max(0, fraction)) * 2 * .pi
    }

    /// A near-square grid of one cell a minute
    public static func cells(minutes: Int) -> Grid {
        let count = max(1, minutes)
        let columns = Int(Double(count).squareRoot().rounded(.up))
        return Grid(columns: columns, rows: Int((Double(count) / Double(columns)).rounded(.up)))
    }

    /// Cells wholly run
    public static func lit(fraction: Double, of count: Int) -> Int {
        min(count, max(0, Int((fraction * Double(count)).rounded(.down))))
    }

    /// How high the sand stands in each bulb of an hourglass, as a share of the bulb
    public struct Sand: Equatable, Sendable {
        public var top: Double
        public var bottom: Double
    }

    /// A bulb narrows to the neck like a cone drawn flat, so what it holds grows with the square of its height.
    public static func sand(fraction: Double) -> Sand {
        let top = (1 - min(1, max(0, fraction))).squareRoot()
        return Sand(top: top, bottom: 1 - top)
    }

    /// How high the water stands in a round glass, as a share of its height, when `left` of the glass is full. A
    /// disc is widest in the middle, so the level falls fastest at the top and at the bottom.
    public static func tide(left: Double) -> Double {
        let share = min(1, max(0, left))
        var (low, high) = (0.0, 1.0)
        for _ in 0..<40 {
            let level = (low + high) / 2
            let reach = 1 - 2 * level
            let full = (acos(reach) - reach * (1 - reach * reach).squareRoot()) / .pi
            if full < share { low = level } else { high = level }
        }
        return (low + high) / 2
    }

    /// Where the sun is in its sky: `across` from the left edge to the right, `height` above the ground, each 0…1
    public struct Sun: Equatable, Sendable {
        public var across: Double
        public var height: Double
    }

    /// The sun comes up on the left as a block starts, stands highest at its half and is down on the right at its
    /// end: a half circle walked at one pace, so equal times are equal lengths of the arc.
    public static func sun(fraction: Double) -> Sun {
        let angle = min(1, max(0, fraction)) * .pi
        return Sun(across: (1 - cos(angle)) / 2, height: sin(angle))
    }

    /// A fuse coiled a turn and a half round a bomb, in a disc of radius one: from the bomb's cap at the top out to
    /// its free end
    public static let coil: [CGPoint] = (0...120).map { step in
        let part = Double(step) / 120
        let angle = -Double.pi / 2 + part * 3 * .pi
        let far = 0.56 + 0.44 * part
        return CGPoint(x: cos(angle) * far, y: sin(angle) * far)
    }

    /// The first `share`, 0…1, of a line by its length: a fuse burns at one pace however it is coiled.
    public static func cut(_ line: [CGPoint], to share: Double) -> [CGPoint] {
        guard let first = line.first, share < 1 else { return line }
        let lengths = zip(line, line.dropFirst()).map { hypot($1.x - $0.x, $1.y - $0.y) }
        var left = lengths.reduce(0, +) * min(1, max(0, share))
        var kept = [first]
        for (to, length) in zip(line.dropFirst(), lengths) {
            guard let from = kept.last, left > 0 else { break }
            let part = length > 0 ? min(1, left / length) : 1
            kept.append(part < 1 ? CGPoint(x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part) : to)
            left -= length
        }
        return kept
    }

    /// The fraction a face draws: in still mode it moves once a minute, not once a second.
    public static func shown(fraction: Double, length: Double, still: Bool) -> Double {
        guard still, length > 0, fraction < 1 else { return fraction }
        let minute = 60_000.0
        return (fraction * length / minute).rounded(.down) * minute / length
    }
}
