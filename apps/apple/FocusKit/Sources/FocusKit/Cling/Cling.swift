import CoreGraphics

/// Where the floating timer clings to the screen: a side, or a corner. The top and the bottom alone do not hold it:
/// the menu bar and the Dock live there.
public enum Cling: String, CaseIterable, Sendable {
    case left, right, topLeft, topRight, bottomLeft, bottomRight

    public var onLeft: Bool { self == .left || self == .topLeft || self == .bottomLeft }
    public var atTop: Bool { self == .topLeft || self == .topRight }
    public var atBottom: Bool { self == .bottomLeft || self == .bottomRight }
    public var inCorner: Bool { atTop || atBottom }

    /// The place that takes a timer drawn at `body`, within `reach` of it; `area` is the screen without its bars,
    /// both in AppKit's coordinates.
    public static func near(_ body: CGRect, in area: CGRect, reach: CGFloat) -> Cling? {
        let left = body.minX - area.minX <= reach
        let right = area.maxX - body.maxX <= reach
        guard left || right else { return nil }
        if area.maxY - body.maxY <= reach { return left ? .topLeft : .topRight }
        if body.minY - area.minY <= reach { return left ? .bottomLeft : .bottomRight }
        return left ? .left : .right
    }

    /// `window` moved flush to this place of `area`. On a side it keeps its height on the screen.
    public func anchored(_ window: CGRect, in area: CGRect) -> CGRect {
        var frame = window
        frame.origin.x = onLeft ? area.minX : area.maxX - frame.width
        if atTop {
            frame.origin.y = area.maxY - frame.height
        } else if atBottom {
            frame.origin.y = area.minY
        } else {
            frame.origin.y = min(max(frame.minY, area.minY), area.maxY - frame.height)
        }
        return frame
    }
}
