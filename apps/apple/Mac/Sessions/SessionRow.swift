import FocusKit
import SwiftUI

/// One event of the list, in words: what it is, when, in which calendar, what became of it, and the one thing that
/// can be done with it.
struct SessionRow: View {
    let session: FocusSession
    let model: AppModel
    /// The day is written in the row: its group does not say it
    var dated = false
    /// The calendar is named in the row: its group does not say it
    var named = true
    /// The plan's clock now, `YYYY-MM-DDTHH:mm`
    var clock = ""
    /// A session of a later day, offered to work on now: its start asks the planner to move it to today
    var take = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var hovered = false

    private var watch: FocusWatch? { model.focus.snapshot?.state.watch }
    private var timed: Bool { watch?.uid == session.uid }
    private var running: Bool { timed && watch?.startedAt != nil }
    /// Another session's stopwatch runs: starting this one would drop its time
    private var blocked: Bool { !timed && watch?.startedAt != nil }
    @Environment(\.colorScheme) private var scheme
    private var color: Color { Color(hex: session.color)?.shown(in: scheme) ?? .secondary }
    /// Behind the person: done, given up, or something of the day that is over
    private var past: Bool {
        switch session.state {
        case .done, .skipped: true
        case .event: !session.allDay && !clock.isEmpty && session.end <= clock
        case .open: false
        }
    }

    var body: some View {
        HStack(spacing: 10) {
            // The row itself is a way to the planner: its words are the button, the buttons beside them stay apart.
            Button(action: open) {
                HStack(spacing: 10) {
                    RoundedRectangle(cornerRadius: 2)
                        .fill(color.opacity(past ? 0.35 : 1))
                        .frame(width: 4)
                        .accessibilityHidden(true)
                    words
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityHint(Text("Opens the session in the planner"))
            if session.state == .open {
                // The buttons keep their room in every row: ones that came and went with the stopwatch would
                // rewrap the title beside them, and the whole list would jump.
                Group {
                    // Out of sight it is still within the keyboard's reach, and a reset is the whole stopwatch's.
                    ResetButton(
                        locked: !timed || model.focus.waiting || !model.focus.canCommand, calm: reduceMotion,
                        plain: true
                    ) { model.press(.reset) }
                    finish
                }
                .opacity(timed ? 1 : 0)
                .allowsHitTesting(timed)
                .accessibilityHidden(!timed)
                .animation(.smooth(duration: 0.2), value: timed)
                press
            }
        }
        .padding(.vertical, 6)
        .padding(.horizontal, 8)
        .background(color.opacity(timed ? 0.16 : 0), in: .rect(cornerRadius: 8))
        .background(.quinary.opacity(hovered ? 1 : 0), in: .rect(cornerRadius: 8))
        .onHover { hovered = $0 }
        .contextMenu { SessionMenu(session: session, model: model) }
        .animation(.easeOut(duration: 0.12), value: hovered)
        // The colour bar takes the height of the text beside it.
        .fixedSize(horizontal: false, vertical: true)
        .help(Text(verbatim: session.title))
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 3) {
            // Done and skipped fade to grey, never struck through: the word beside says which (LOOK-skipped-quiet).
            Text(verbatim: session.topic)
                .foregroundStyle(past ? .secondary : .primary)
                .lineLimit(3)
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
                mark
            }
            .font(.caption)
            if named, !session.calendarName.isEmpty {
                Text(verbatim: session.calendarName)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func open() {
        PlannerOpener.open(event: session.uid, settings: model.settings)
    }

    /// What became of the row, or that its hours are now, in a word
    @ViewBuilder
    private var mark: some View {
        switch session.state {
        case .done:
            Label("Done", systemImage: "checkmark.circle.fill")
                .foregroundStyle(Color.done)
        case .skipped:
            Label("Skipped", systemImage: "xmark.circle")
                .foregroundStyle(.secondary)
        case .open, .event:
            if session.runs(at: clock) {
                Text("Now")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(color.ink)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 1)
                    .background(color, in: .capsule)
            }
        }
    }

    /// The button says what it does: an icon alone was a guess.
    private var press: some View {
        Button {
            model.press(running ? .pause : take && !timed ? .take(uid: session.uid) : .start(uid: session.uid))
        } label: {
            Label(
                running ? "Pause" : timed ? "Resume" : "Start",
                systemImage: running ? "pause.fill" : "play.fill"
            )
            .frame(minWidth: 62)
        }
        .buttonStyle(PressButtonStyle(fill: timed ? color : Color.primary.opacity(0.14), ink: timed ? color.ink : .primary))
        .disabled(blocked || model.focus.waiting || !model.focus.canCommand)
        .help(blocked ? Text("Another session is being timed") : Text(verbatim: ""))
    }

    /// Logs the run. The floating timer has the same button, but the timer may be hidden.
    private var finish: some View {
        let reading = model.focus.reading()
        let early = reading?.kind == .rest || (reading?.elapsed ?? 0) < 1000
        return Button("Finish", systemImage: "checkmark") { model.press(.finish(nil)) }
            .buttonStyle(RoundButtonStyle(fill: Color.primary.opacity(0.2), ink: .primary, size: 24))
            .disabled(!timed || early || model.focus.waiting || !model.focus.canCommand)
            .help(Text("Finish"))
    }

    private var elapsed: some View {
        // Read so the time is drawn again every second.
        let _ = model.tick
        let settings = model.settings
        let shown = model.focus.reading()?.shownTime(for: settings.face, counting: settings.counting) ?? 0
        return Text(verbatim: TimeText.clock(shown))
            .fontWeight(.semibold)
            .monospacedDigit()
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
