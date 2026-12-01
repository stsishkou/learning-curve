import FocusKit
import SwiftUI

/// The timer with nothing to time: asked for by a link, or just after a finish. It offers the session the page
/// would time next.
struct IdleTimerView: View {
    let model: AppModel

    var body: some View {
        let snapshot = model.focus.snapshot
        VStack(spacing: 6) {
            Text("Nothing is being timed.")
                .font(.callout)
            if let next = snapshot?.queue.first(where: { $0.uid == snapshot?.current }) {
                Text(verbatim: next.title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                Button("Start", systemImage: "play.fill") { model.press(.start(uid: next.uid)) }
                    .controlSize(.small)
                    .disabled(model.focus.waiting || !model.focus.canCommand)
            }
        }
    }
}
