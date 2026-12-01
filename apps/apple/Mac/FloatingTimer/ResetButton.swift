import SwiftUI

/// Clears the stopwatch. The time on it cannot be given back, so one press only arms the button and the next one,
/// soon after, resets: a slip of the pointer beside so small a target costs nothing. Armed, the button says so by
/// itself: it turns white, swells, its arrow winds back once, and a red ring inside it runs out with the time left
/// to press again. White, because the timer wears its calendar's colour and red may be that colour.
struct ResetButton: View {
    var locked: Bool
    /// Reduce Motion: the colour and the ring still tell, nothing swells or turns
    var calm: Bool
    /// Armed from the start and standing still, for a picture of it
    var posed = false
    /// In the menu, on a window's ground and not on the timer's dark body: there red is free to mean danger
    var plain = false
    var reset: @MainActor () -> Void
    @State private var armed = false
    @State private var left = 1.0
    @State private var turn = 0.0

    private static let patience = 3.0

    var body: some View {
        let hot = armed || posed
        Button(hot ? "Press again to reset" : "Reset the stopwatch", systemImage: "arrow.counterclockwise") {
            if armed { reset() }
            armed.toggle()
        }
        .buttonStyle(
            plain
                ? RoundButtonStyle(fill: hot ? .red : Color.primary.opacity(0.1), ink: hot ? .white : .primary, size: 22)
                : RoundButtonStyle(fill: hot ? .white : Color(white: 0.24), ink: hot ? .red : .white, size: 20)
        )
        .rotationEffect(.degrees(calm ? 0 : turn))
        .overlay {
            Circle()
                .trim(from: 0, to: posed ? 0.65 : left)
                .stroke(plain ? Color.white : .red, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .padding(1.75)
                .opacity(hot ? 1 : 0)
                .allowsHitTesting(false)
        }
        .scaleEffect(hot && !calm ? 1.25 : 1)
        .help(hot ? Text("Press again to reset") : Text("Reset the stopwatch"))
        .disabled(locked)
        .animation(.spring(response: 0.3, dampingFraction: 0.55), value: armed)
        .onChange(of: armed) { _, now in
            withAnimation(.spring(response: 0.5, dampingFraction: 0.7)) { turn -= 360 }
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
