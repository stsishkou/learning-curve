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

    /// The fraction a face draws: in still mode it moves once a minute, not once a second.
    public static func shown(fraction: Double, length: Double, still: Bool) -> Double {
        guard still, length > 0, fraction < 1 else { return fraction }
        let minute = 60_000.0
        return (fraction * length / minute).rounded(.down) * minute / length
    }
}
