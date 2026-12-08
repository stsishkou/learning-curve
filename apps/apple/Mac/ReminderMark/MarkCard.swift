import FocusKit
import SwiftUI

/// What the mark says under the pointer: the time, and what it is counting to.
struct MarkCard: View {
    var reminder: Reminder
    var tint: Color
    /// The card was pressed anywhere but on a button
    var pressed: () -> Void = {}
    /// A press does what the reminder is for; false for a reader, who can start nothing
    var startable = false
    /// Hides the mark for a while; nil when there is no snooze
    var snoozed: (() -> Void)?
    /// Minutes the mark is hidden for
    var snooze = 0
    /// Puts the session itself off in the plan; nil when there is nothing to move
    var later: (() -> Void)?
    /// Minutes the session is put off by
    var move = 0
    /// Puts the event off and moves what it would then lie over; nil when Settings switch it off
    var shift: (() -> Void)?

    static let width = 620.0
    static let height = 56.0
    private let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)

    var body: some View {
        HStack(spacing: 10) {
            HStack(spacing: 10) {
                // A press on the card does the thing, so the card says which thing where its dot was: a button
                // for it beside the two that put it off was one button too many.
                if startable {
                    Image(systemName: symbol)
                        .font(.system(size: 9, weight: .black))
                        .foregroundStyle(.black.opacity(0.85))
                        .frame(width: 22, height: 22)
                        .background(tint, in: .circle)
                        .help(Text(act))
                } else {
                    Circle()
                        .fill(tint)
                        .frame(width: 9, height: 9)
                }
                Text(verbatim: MarkCard.time(reminder.left))
                    .font(.system(size: 19, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .contentTransition(.numericText(countsDown: reminder.left >= 0))
                    .animation(.snappy(duration: 0.3), value: MarkCard.time(reminder.left))
                VStack(alignment: .leading, spacing: 1) {
                    title
                        .font(.system(size: 12, weight: .semibold))
                    line
                        .font(.system(size: 10.5))
                        .foregroundStyle(.secondary)
                }
                .lineLimit(1)
            }
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
            // The buttons are outside this: a press on one must never count as a press on the mark.
            .gesture(DragGesture(minimumDistance: 0).onChanged { _ in pressed() })
            // The words stay: an arrow alone was not read as a way to put the reminder off.
            HStack(spacing: 6) {
                if let snoozed {
                    chip("A bit later", symbol: "moon.zzz.fill", action: snoozed)
                        .help(Text("Remind again in \(snooze) min"))
                }
                if let later {
                    chip("Later", symbol: "arrow.clockwise", action: later)
                        .help(Text("Move it about \(move) min later"))
                }
                if let shift {
                    chip("Shift later", symbol: "arrow.right.to.line", action: shift)
                        .help(Text("Move it about \(move) min later, and what follows out of its way"))
                }
            }
        }
        .padding(.leading, 11)
        .padding(.trailing, 13)
        .frame(height: Self.height)
        .frame(maxWidth: Self.width)
        .fixedSize()
        .background {
            BackdropBlur(mask: .card(radius: 16), material: .hudWindow)
            shape.fill(Color(white: 0.05).opacity(0.86))
        }
        .overlay { shape.strokeBorder(tint.opacity(0.5), lineWidth: 1) }
        .environment(\.colorScheme, .dark)
    }

    private func chip(_ title: LocalizedStringKey, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .labelStyle(.titleAndIcon)
                .font(.system(size: 11, weight: .semibold, design: .rounded))
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .fixedSize()
                .padding(.horizontal, 8)
                .frame(height: 24)
                .background(.white.opacity(0.13), in: .capsule)
                .contentShape(.capsule)
        }
        .buttonStyle(.plain)
    }

    /// `4:12` before the reminder's zero, `+0:31` past it
    static func time(_ left: Double) -> String {
        (left < 0 ? "+" : "") + TimeText.clock(abs(left))
    }

    private var act: LocalizedStringKey {
        switch reminder.reason {
        case .session: "Start"
        case .work: "Take a break"
        case .rest: "Back to work"
        }
    }

    private var symbol: String {
        if case .work = reminder.reason { "cup.and.saucer.fill" } else { "play.fill" }
    }

    private var title: Text {
        switch reminder.reason {
        case .session(let session): Text(verbatim: session.topic)
        case .work: Text("Work block")
        case .rest: Text("Break")
        }
    }

    private var line: Text {
        let past = reminder.left < 0
        switch reminder.reason {
        case .session(let session):
            let hour = String(session.start.suffix(5))
            return past ? Text("Should have started at \(hour)") : Text("Starts at \(hour)")
        case .work: return past ? Text("Is over. Take a break.") : Text("Ends soon. A break is next.")
        case .rest: return past ? Text("Is over. Back to work.") : Text("Ends soon.")
        }
    }
}
