import SwiftUI

/// A round button of the floating timer: one symbol, large enough to hit without aiming.
struct RoundButtonStyle: ButtonStyle {
    var fill: Color
    var ink: Color = .white
    var size: CGFloat = 44
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .labelStyle(.iconOnly)
            .font(.system(size: size * 0.4, weight: .bold))
            .foregroundStyle(ink)
            .frame(width: size, height: size)
            .background(fill, in: .circle)
            .opacity(enabled ? (configuration.isPressed ? 0.7 : 1) : 0.35)
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .contentShape(.circle)
    }
}
