import SwiftUI

/// The card's controls: in the short card a row of words with their signs, in the full card one line each that also
/// says what it does
struct MarkCardControls: View {
    let controls: [MarkCardControl]
    let full: Bool
    let pointer: CGPoint?

    var body: some View {
        if full {
            VStack(spacing: 4) {
                ForEach(controls) { control in
                    MarkHoverButton(pointer: pointer, radius: 10, action: control.action) {
                        HStack(spacing: 10) {
                            Image(systemName: control.symbol)
                                .font(.system(size: 12, weight: .semibold))
                                .frame(width: 26, height: 26)
                                .background(.white.opacity(0.1), in: .circle)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(control.title)
                                    .font(.system(size: 12.5, weight: .semibold))
                                control.effect
                                    .font(.system(size: 11))
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .foregroundStyle(.white.opacity(0.9))
                        .padding(.horizontal, 7)
                        .padding(.vertical, 6)
                    }
                    .help(control.effect)
                }
            }
        } else {
            // Words that do not fit side by side go one under another, never cut.
            ViewThatFits(in: .horizontal) {
                MarkChipRow(spacing: 6) { chips }
                VStack(spacing: 6) { chips }
            }
        }
    }

    private var chips: some View {
        ForEach(controls) { control in
            MarkHoverButton(pointer: pointer, action: control.action) {
                Label(control.title, systemImage: control.symbol)
                    .labelStyle(.titleAndIcon)
                    .font(.system(size: 11.5, weight: .semibold, design: .rounded))
                    .foregroundStyle(.white.opacity(0.88))
                    .lineLimit(1)
                    .fixedSize()
                    .padding(.horizontal, 6)
                    .frame(maxWidth: .infinity, minHeight: 28)
            }
            .help(control.effect)
        }
    }
}
