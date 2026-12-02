import SwiftUI

/// Nothing has come from the planner yet: the list says so and offers another try, not an empty space.
struct WaitingView: View {
    let model: AppModel

    var body: some View {
        let focus = model.focus
        VStack(spacing: 8) {
            Image(systemName: focus.offline || focus.unreadable ? "wifi.slash" : "arrow.triangle.2.circlepath")
                .font(.largeTitle)
                .foregroundStyle(.secondary)
                .accessibilityHidden(true)
            StatusLines(model: model)
                .multilineTextAlignment(.center)
            if focus.offline || focus.unreadable {
                Button("Try again", systemImage: "arrow.clockwise") {
                    Task { await focus.refresh() }
                }
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 28)
    }
}
