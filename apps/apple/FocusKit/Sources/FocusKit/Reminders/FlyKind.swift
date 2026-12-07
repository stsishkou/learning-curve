import Foundation

/// Which fly the mark is
public enum FlyKind: Sendable, CaseIterable {
    case house
    /// Less than half the size, and it stirs far less: a mark that is not to take much of the eye
    case fruit

    /// Points from head to tail for a mark `size` points across. A fly grows less than the other looks do.
    public func length(size: Double) -> Double {
        switch self {
        case .house: 13 + 0.6 * (size - 12)
        case .fruit: 6 + 0.2 * (size - 12)
        }
    }

    /// Points from its place it walks
    public func reach(size: Double) -> Double {
        switch self {
        case .house: length(size: size) * 0.6 + 4
        case .fruit: length(size: size) * 1.2 + 4
        }
    }

    /// Seconds from one chance of a walk to the next. It does not change with the time left: a pose is read off
    /// a clock that has run for years, and a beat that changed would put the fly somewhere else on every frame.
    public var beat: Double {
        switch self {
        case .house: 0.9
        case .fruit: 1.7
        }
    }

    /// 0…1: the share of its beats it walks on
    public func restless(urgency: Double) -> Double {
        switch self {
        case .house: 0.3 + 0.6 * urgency
        case .fruit: 0.18 + 0.27 * urgency
        }
    }

    /// 0…1: the share of its beats a fly long overdue buzzes on
    public var temper: Double {
        switch self {
        case .house: 0.85
        case .fruit: 0.3
        }
    }
}
