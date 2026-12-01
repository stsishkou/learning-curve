import SwiftUI

/// Hides the floating timer. Nothing is lost by it, so one press is enough; the cross turns and swells as the timer
/// goes, in the manner of the reset button beside it.
struct CloseButton: View {
    /// The timer is on its way out
    var going: Bool
    var calm: Bool
    var close: @MainActor () -> Void

    var body: some View {
        Button("Hide the timer", systemImage: "xmark", action: close)
            .buttonStyle(RoundButtonStyle(fill: Color(white: going ? 0.45 : 0.24), size: 20))
            .rotationEffect(.degrees(going && !calm ? 90 : 0))
            .scaleEffect(going && !calm ? 1.25 : 1)
            .help(Text("Hide the timer"))
            .animation(.spring(response: 0.25, dampingFraction: 0.5), value: going)
    }
}
