import SwiftUI

/// The timer's colours as swatches; the first stands for the calendar's own, whatever it is.
struct TintPicker: View {
    @Binding var tint: TimerTint

    var body: some View {
        HStack(spacing: 8) {
            ForEach(TimerTint.allCases) { option in
                let chosen = option == tint
                Button {
                    tint = option
                } label: {
                    ZStack {
                        if let color = option.color {
                            Circle().fill(color)
                        } else {
                            Circle().fill(.quaternary)
                            Image(systemName: "calendar")
                                .font(.system(size: 11, weight: .semibold))
                        }
                    }
                    .frame(width: 22, height: 22)
                    .padding(3)
                    .overlay {
                        Circle().strokeBorder(chosen ? Color.primary : .clear, lineWidth: 2)
                    }
                    .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .help(Text(option.name))
                .accessibilityLabel(Text(option.name))
                .accessibilityAddTraits(chosen ? .isSelected : [])
            }
        }
    }
}
