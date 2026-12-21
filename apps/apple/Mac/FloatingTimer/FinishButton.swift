import SwiftUI

/// Logs the run. It stands beside Pause and a finished session is not opened again from here, so one press only
/// arms the button and the next one, soon after, finishes: a press meant for Pause costs nothing. Armed, it turns
/// white with a ring that runs out, as the reset button does, and keeps its checkmark to tell the two apart.
struct FinishButton: View {
    var size: CGFloat
    /// Reduce Motion: the colour and the ring still tell, nothing swells
    var calm: Bool
    /// In the menu, on a window's ground and not on the timer's dark body
    var plain = false
    var finish: @MainActor () -> Void
    @State private var armed = false

    var body: some View {
        Button(armed ? "Press again to finish" : "Finish", systemImage: "checkmark") {
            if armed { finish() }
            armed.toggle()
        }
        .buttonStyle(
            plain
                ? RoundButtonStyle(
                    fill: armed ? .green : Color.primary.opacity(0.2), ink: armed ? .white : .primary, size: size
                )
                : RoundButtonStyle(fill: armed ? .white : .white.opacity(0.18), ink: armed ? .black : .white, size: size)
        )
        .modifier(ArmedRing(armed: $armed, color: plain ? .white : .black))
        .scaleEffect(armed && !calm ? 1.15 : 1)
        .help(armed ? Text("Press again to finish") : Text("Finish"))
        .animation(.spring(response: 0.3, dampingFraction: 0.55), value: armed)
    }
}
