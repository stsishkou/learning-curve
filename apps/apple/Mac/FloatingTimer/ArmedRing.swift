import SwiftUI

/// The time left to press an armed button again, as a ring inside it that runs out. A press that cannot be taken
/// back only arms its button; when the ring is gone the button is as it was, and the slip cost nothing.
struct ArmedRing: ViewModifier {
    @Binding var armed: Bool
    var color: Color
    /// Armed from the start and standing still, for a picture of it
    var posed = false
    @State private var left = 1.0

    private static let patience = 3.0

    func body(content: Content) -> some View {
        content
            .overlay {
                Circle()
                    .trim(from: 0, to: posed ? 0.65 : left)
                    .stroke(color, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .padding(1.75)
                    .opacity(armed || posed ? 1 : 0)
                    .allowsHitTesting(false)
            }
            .onChange(of: armed) { _, now in
                if now {
                    left = 1
                    withAnimation(.linear(duration: Self.patience)) { left = 0 }
                } else {
                    withAnimation(.easeOut(duration: 0.15)) { left = 1 }
                }
            }
            .task(id: armed) {
                guard armed else { return }
                try? await Task.sleep(for: .seconds(Self.patience))
                if !Task.isCancelled { armed = false }
            }
    }
}
