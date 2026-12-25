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
    @State private var turn = 0.0

    var body: some View {
        let hot = armed || posed
        Button(hot ? "Press again to reset" : "Reset the stopwatch", systemImage: "arrow.counterclockwise") {
            if armed { reset() }
            armed.toggle()
        }
        .buttonStyle(
            plain
                ? RoundButtonStyle(fill: hot ? .red : Color.primary.opacity(0.2), ink: hot ? .white : .primary, size: 24)
                : RoundButtonStyle(fill: hot ? .white : Color(white: 0.24), ink: hot ? .red : .white, size: 20)
        )
        .rotationEffect(.degrees(calm ? 0 : turn))
        .modifier(ArmedRing(armed: $armed, color: plain ? .white : .red, posed: posed))
        .scaleEffect(hot && !calm ? 1.25 : 1)
        .help(hot ? Text("Press again to reset") : Text("Reset the stopwatch"))
        .disabled(locked)
        .animation(.spring(response: 0.3, dampingFraction: 0.55), value: armed)
        .onChange(of: armed) {
            withAnimation(.spring(response: 0.5, dampingFraction: 0.7)) { turn -= 360 }
        }
    }
}
