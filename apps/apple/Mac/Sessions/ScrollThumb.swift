import SwiftUI

/// The bar of a `ThinScrollView`: it shows where the list stands and is not a thing to drag.
struct ScrollThumb: View {
    var span: ScrollSpan
    var shown: Bool

    private static let width: CGFloat = 3
    /// Into the margin beside the list, clear of its rows
    private static let outset: CGFloat = 7

    var body: some View {
        Capsule()
            .fill(.tertiary)
            .frame(width: Self.width, height: span.length)
            .offset(x: Self.outset, y: span.start)
            .opacity(shown && span.scrolls ? 1 : 0)
            .animation(.easeOut(duration: 0.2), value: shown)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
