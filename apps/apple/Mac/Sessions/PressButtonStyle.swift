import SwiftUI

/// The button of a row in the menu. The system's bordered button is a faint wash of its tint: on a row washed with
/// the same colour, in the dark, its shape is lost. This one is filled, and written in the ink that reads on the fill.
struct PressButtonStyle: ButtonStyle {
    var fill: Color
    var ink: Color
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.callout.weight(.medium))
            .foregroundStyle(ink)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(fill, in: .rect(cornerRadius: 6))
            .opacity(enabled ? (configuration.isPressed ? 0.7 : 1) : 0.4)
            .contentShape(.rect(cornerRadius: 6))
    }
}
