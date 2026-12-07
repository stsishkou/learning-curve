import FocusKit
import SwiftUI

/// The timer in a corner of the screen: a triangle with its right angle in the corner
struct CornerWedge: Shape {
    var place: Cling

    static let rounding: CGFloat = 8

    func path(in rect: CGRect) -> Path {
        let corner = CGPoint(x: rect.minX, y: rect.minY)
        let across = CGPoint(x: rect.maxX, y: rect.minY)
        let down = CGPoint(x: rect.minX, y: rect.maxY)
        var path = Path()
        path.move(to: corner)
        path.addArc(tangent1End: across, tangent2End: down, radius: Self.rounding)
        path.addArc(tangent1End: down, tangent2End: corner, radius: Self.rounding)
        path.closeSubpath()
        return path.applying(place.mirror(in: rect))
    }
}
