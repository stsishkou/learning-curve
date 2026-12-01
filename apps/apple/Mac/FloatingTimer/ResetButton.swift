import SwiftUI

/// Clears the stopwatch. The time on it cannot be given back, so one press only arms the button and the next one,
/// soon after, resets: a slip of the pointer beside so small a target costs nothing.
struct ResetButton: View {
    var locked: Bool
    var reset: @MainActor () -> Void
    @State private var armed = false

    var body: some View {
        Button(armed ? "Press again to reset" : "Reset the stopwatch", systemImage: "arrow.counterclockwise") {
            if armed { reset() }
            armed.toggle()
        }
        .buttonStyle(RoundButtonStyle(fill: armed ? .red : Color(white: 0.24), size: 20))
        .help(armed ? Text("Press again to reset") : Text("Reset the stopwatch"))
        .disabled(locked)
        .animation(.smooth(duration: 0.2), value: armed)
        .task(id: armed) {
            guard armed else { return }
            try? await Task.sleep(for: .seconds(3))
            if !Task.isCancelled { armed = false }
        }
    }
}
