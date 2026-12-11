import SwiftUI

/// The point of the card that lies over the mark's middle. The built-in middle does not do it: a view shown on a
/// condition, as the card is under the pointer, drops an explicit guide of the built-in middle and keeps one of its
/// own.
enum MarkMiddle: AlignmentID {
    static func defaultValue(in context: ViewDimensions) -> CGFloat { context[VerticalAlignment.center] }
}

/// The same across
enum MarkMiddleAcross: AlignmentID {
    static func defaultValue(in context: ViewDimensions) -> CGFloat { context[HorizontalAlignment.center] }
}

extension HorizontalAlignment {
    static let markMiddle = HorizontalAlignment(MarkMiddleAcross.self)
}

extension VerticalAlignment {
    static let markMiddle = VerticalAlignment(MarkMiddle.self)
}

extension Alignment {
    static let markMiddle = Alignment(horizontal: .markMiddle, vertical: .markMiddle)
}
