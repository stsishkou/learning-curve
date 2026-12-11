import SwiftUI

/// A control on the mark's card: a soft fill that brightens under the pointer and more under a press, so it is
/// plain which control a click will take
struct MarkCardButtonStyle: ButtonStyle {
    var hovered: Bool
    var radius: CGFloat

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(
                .white.opacity(configuration.isPressed ? 0.3 : hovered ? 0.22 : 0.12),
                in: .rect(cornerRadius: radius)
            )
            .contentShape(.rect(cornerRadius: radius))
            .animation(.easeOut(duration: 0.12), value: hovered)
    }
}
