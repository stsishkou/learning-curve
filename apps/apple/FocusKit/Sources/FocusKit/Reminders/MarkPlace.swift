import CoreGraphics

/// Where on a screen the mark may sit
public enum MarkPlace {
    /// How far the mark keeps from the sides of the area
    public static let margin: CGFloat = 60
    private static let fromPointer: CGFloat = 200
    private static let fromBefore: CGFloat = 220
    private static let tries = 12

    /// A random place of `area` away from the pointer and from `from`, where the mark is now. When the area has no
    /// such place, the try that came closest to one.
    public static func spot(
        in area: CGRect, pointer: CGPoint?, from: CGPoint?, using generator: inout some RandomNumberGenerator
    ) -> CGPoint {
        let room = area.insetBy(dx: min(margin, area.width / 2), dy: min(margin, area.height / 2))
        var best = CGPoint(x: room.midX, y: room.midY)
        var bestRoom = -CGFloat.infinity
        for _ in 0..<tries {
            let point = CGPoint(
                x: CGFloat.random(in: room.minX...room.maxX, using: &generator),
                y: CGFloat.random(in: room.minY...room.maxY, using: &generator)
            )
            let spare = min(
                pointer.map { distance(point, $0) - fromPointer } ?? .infinity,
                from.map { distance(point, $0) - fromBefore } ?? .infinity
            )
            if spare >= 0 { return point }
            if spare > bestRoom { (best, bestRoom) = (point, spare) }
        }
        return best
    }

    /// `point` moved inside the margins of `area`: where a dragged mark, or one whose screen changed, is kept
    public static func held(_ point: CGPoint, in area: CGRect) -> CGPoint {
        let room = area.insetBy(dx: min(margin, area.width / 2), dy: min(margin, area.height / 2))
        return CGPoint(x: min(max(point.x, room.minX), room.maxX), y: min(max(point.y, room.minY), room.maxY))
    }

    private static func distance(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot(a.x - b.x, a.y - b.y) }
}
