import FocusKit
import SwiftUI

/// The long side of a `CornerWedge`, between its rounded ends: the chart of the timer in a corner runs along it.
struct WedgeEdge: Shape {
    var place: Cling

    func path(in rect: CGRect) -> Path {
        // Where the rounding of a 45° vertex leaves the side
        let inset = CornerWedge.rounding / tan(.pi / 8) / 2.squareRoot()
        var path = Path()
        path.move(to: CGPoint(x: rect.maxX - inset, y: rect.minY + inset))
        path.addLine(to: CGPoint(x: rect.minX + inset, y: rect.maxY - inset))
        return path.applying(place.mirror(in: rect))
    }
}
