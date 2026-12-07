import FocusKit
import SwiftUI

extension Cling {
    /// Where the timer stands in its window
    var alignment: Alignment {
        switch self {
        case .left: .leading
        case .right: .trailing
        case .topLeft: .topLeading
        case .topRight: .topTrailing
        case .bottomLeft: .bottomLeading
        case .bottomRight: .bottomTrailing
        }
    }

    /// The point the timer grows from and shrinks to
    var anchor: UnitPoint {
        switch self {
        case .left: .leading
        case .right: .trailing
        case .topLeft: .topLeading
        case .topRight: .topTrailing
        case .bottomLeft: .bottomLeading
        case .bottomRight: .bottomTrailing
        }
    }

    /// Turns a drawing made for the top left corner into this place's
    func mirror(in rect: CGRect) -> CGAffineTransform {
        let x: CGFloat = onLeft ? 1 : -1
        let y: CGFloat = atBottom ? -1 : 1
        return CGAffineTransform(
            a: x, b: 0, c: 0, d: y,
            tx: onLeft ? 0 : rect.minX + rect.maxX,
            ty: atBottom ? rect.minY + rect.maxY : 0
        )
    }
}
