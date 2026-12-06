import FocusKit
import SwiftUI

/// The faces to choose from, each drawn small as the timer would wear it
struct FacePicker: View {
    @Binding var face: FaceKind
    var counting: TimeCounting = .face
    var tint: Color = .accentColor

    /// A block of 25 minutes with ten of them run: enough for every face to show what it does
    private static let sample = Reading(
        elapsed: 600_000, running: true, kind: .work, fraction: 0.4, remaining: 900_000, over: false, length: 1_500_000
    )

    var body: some View {
        // Four to a row: in one row a new one made every picture narrower.
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 10) {
            ForEach(FaceKind.allCases) { kind in
                let chosen = kind == face
                Button {
                    face = kind
                } label: {
                    VStack(spacing: 5) {
                        preview(kind)
                            .frame(width: 44, height: 44)
                            .environment(\.colorScheme, .dark)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            // The timer is dark whatever the Mac's appearance: so is its picture.
                            .background(Color(white: 0.08), in: .rect(cornerRadius: 10))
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

    @ViewBuilder
    private func preview(_ kind: FaceKind) -> some View {
        if kind == .digits {
            Text(verbatim: TimeText.clock(Self.sample.shownTime(for: kind, counting: counting)))
                .font(.system(size: 15, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white)
                .padding(.horizontal, 5)
                .padding(.vertical, 4)
                .overlay { Capsule().strokeBorder(tint, lineWidth: 1.5) }
                .fixedSize()
        } else {
            FaceView(kind: kind, reading: Self.sample, still: true, tint: tint)
                .frame(width: kind == .hourglass ? 32 : 44)
        }
    }
}
