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

    /// The fraction a face draws: in still mode it moves once a minute, not once a second.
    public static func shown(fraction: Double, length: Double, still: Bool) -> Double {
        guard still, length > 0, fraction < 1 else { return fraction }
        let minute = 60_000.0
        return (fraction * length / minute).rounded(.down) * minute / length
    }
}
