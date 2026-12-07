import FocusKit
import SwiftUI

/// The looks to choose from, each breathing over a few lines of a page as the mark would on the desktop
struct MarkLookPicker: View {
    @Binding var look: MarkLook
    var tint: Color = .accentColor
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// Two and a half minutes to zero of a lead of ten: large enough to show what each look does
    private static let sample = MarkPulse(left: 150_000, lead: 600_000)

    var body: some View {
        // Four to a row: in one row a new one made every picture narrower.
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 10) {
            ForEach(MarkLook.allCases) { kind in
                let chosen = kind == look
                Button {
                    look = kind
                } label: {
                    VStack(spacing: 5) {
                        MarkLookSample(look: kind, pulse: Self.sample, tint: tint, still: reduceMotion)
                            .frame(maxWidth: .infinity)
                            .frame(height: 76)
                            .clipShape(.rect(cornerRadius: 10))
                            .overlay {
                                RoundedRectangle(cornerRadius: 10)
                                    .strokeBorder(chosen ? Color.accentColor : .clear, lineWidth: 2.5)
                            }
                        Text(kind.name)
                            .font(.caption)
                            .fontWeight(chosen ? .semibold : .regular)
                            .foregroundStyle(chosen ? .primary : .secondary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(chosen ? .isSelected : [])
            }
        }
    }
}
