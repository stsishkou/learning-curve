import FocusKit
import SwiftUI

struct SessionRow: View {
    let session: FocusSession
    let model: AppModel
    /// The day is written in the row: its group does not say it
    var dated = false
    /// The calendar is named in the row: its group does not say it
    var named = true

    private var watch: FocusWatch? { model.focus.snapshot?.state.watch }
    private var timed: Bool { watch?.uid == session.uid }
    private var running: Bool { timed && watch?.startedAt != nil }
    /// Another session's stopwatch runs: starting this one would drop its time
    private var blocked: Bool { !timed && watch?.startedAt != nil }
    private var color: Color { Color(hex: session.color) ?? .secondary }
    /// Behind the person: done or given up
    private var past: Bool { session.state == .done || session.state == .skipped }

    var body: some View {
        HStack(spacing: 10) {
            RoundedRectangle(cornerRadius: 2)
                .fill(color.opacity(past ? 0.35 : 1))
                .frame(width: 4)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: session.topic)
                    .fontWeight(timed ? .semibold : .regular)
                    .strikethrough(session.state == .skipped)
                    .foregroundStyle(past ? .secondary : .primary)
                    .lineLimit(2)
                HStack(spacing: 6) {
                    if timed { elapsed }
                    Group {
                        if session.allDay {
                            Text("All day")
                        } else {
                            HStack(spacing: 0) {
                                Text(verbatim: "\(when) · ")
                                Text("\(Int(session.planned)) min")
                            }
                        }
                    }
                    .foregroundStyle(.secondary)
                }
                .font(.caption)
                if named, !session.calendarName.isEmpty {
                    Text(verbatim: session.calendarName)
                        .font(.caption2)
                        .foregroundStyle(.tertiary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 8)
            trailing
        }
        .padding(.vertical, 5)
        .padding(.horizontal, 6)
        .background(color.opacity(timed ? 0.16 : 0), in: .rect(cornerRadius: 8))
        // The colour bar takes the height of the text beside it.
        .fixedSize(horizontal: false, vertical: true)
        .help(Text(verbatim: session.title))
    }

    /// What can be done with the row, or what became of it. Something that is no session has nothing here.
    @ViewBuilder
    private var trailing: some View {
        switch session.state {
        case .open:
            Button(
                running ? "Pause" : timed ? "Resume" : "Start",
                systemImage: running ? "pause.circle.fill" : "play.circle.fill"
            ) {
                model.press(running ? .pause : .start(uid: session.uid))
            }
            .labelStyle(.iconOnly)
            .buttonStyle(.borderless)
            .font(.title2)
            .foregroundStyle(timed ? color : .secondary)
            .disabled(blocked || model.focus.waiting || !model.focus.canCommand)
            .help(blocked ? Text("Another session is being timed") : Text(verbatim: ""))
        case .done:
            Image(systemName: "checkmark.circle.fill")
                .font(.title2)
                .foregroundStyle(.green)
                .accessibilityLabel(Text("Done"))
        case .skipped:
            Image(systemName: "xmark.circle")
                .font(.title2)
                .foregroundStyle(.tertiary)
                .accessibilityLabel(Text("Skipped"))
        case .event:
            EmptyView()
        }
    }

    private var elapsed: some View {
        // Read so the time is drawn again every second.
        let _ = model.tick
        return Text(verbatim: TimeText.clock(model.focus.reading()?.elapsed ?? 0))
            .fontWeight(.semibold)
            .monospacedDigit()
            .foregroundStyle(color)
    }

    /// `2026-12-02T12:00`–`13:00` as `12:00–13:00`, with `02.12` before it when the row is dated; the plan's
    /// wall-clock strings are shown as they are.
    private var when: String {
        let from = session.start.split(separator: "T")
        let to = session.end.split(separator: "T")
        guard let day = from.first, let hour = from.last, from.count == 2, let end = to.last else { return session.start }
        let span = "\(hour)–\(end)"
        let parts = day.split(separator: "-")
        guard dated, let date = parts.last, parts.count == 3 else { return span }
        return "\(date).\(parts[1]) · \(span)"
    }
}
