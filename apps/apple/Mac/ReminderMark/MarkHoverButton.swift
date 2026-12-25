import SwiftUI

/// A button on the mark's card that lights up under the pointer. SwiftUI's own hover wants the active window and
/// the mark's never is one, so the pointer comes from the mark's controller, in `MarkView.space`.
struct MarkHoverButton<Label: View>: View {
    let pointer: CGPoint?
    var radius: CGFloat = 14
    let action: () -> Void
    @ViewBuilder let label: Label
    @State private var frame = CGRect.zero

    var body: some View {
        Button(action: action) { label }
            .buttonStyle(MarkCardButtonStyle(hovered: pointer.map(frame.contains) ?? false, radius: radius))
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(MarkView.space)) } action: { frame = $0 }
    }
}
