import FocusKit
import SwiftUI

struct SessionRow: View {
    let session: FocusSession
    let model: AppModel

    private var watch: FocusWatch? { model.focus.snapshot?.state.watch }
    private var timed: Bool { watch?.uid == session.uid }
    private var running: Bool { timed && watch?.startedAt != nil }
    /// Another session's stopwatch runs: starting this one would drop its time
    private var blocked: Bool { !timed && watch?.startedAt != nil }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Circle()
                .fill(Color(hex: session.color) ?? .secondary)
                .frame(width: 8, height: 8)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: session.title)
                    .fontWeight(timed ? .semibold : .regular)
                    .lineLimit(2)
                HStack(spacing: 0) {
                    Text(verbatim: "\(when) · ")
                    Text("\(Int(session.planned)) min")
                }
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            Button(running ? "Pause" : timed ? "Resume" : "Start", systemImage: running ? "pause.fill" : "play.fill") {
                model.press(running ? .pause : .start(uid: session.uid))
            }
            .labelStyle(.iconOnly)
            .buttonStyle(.borderless)
            .disabled(blocked || model.focus.waiting || !model.focus.canCommand)
            .help(blocked ? Text("Another session is being timed") : Text(verbatim: ""))
        }
        .font(.callout)
    }

    /// `2026-12-02T12:00` as `02.12 12:00`; the plan's wall-clock strings are shown as they are.
    private var when: String {
        let parts = session.start.split(separator: "T")
        guard parts.count == 2 else { return session.start }
        let day = parts[0].split(separator: "-")
        guard day.count == 3 else { return session.start }
        return "\(day[2]).\(day[1]) \(parts[1])"
    }
}
