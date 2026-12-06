import FocusKit
import SwiftUI

/// What the mark says under the pointer: the time, and what it is counting to.
struct MarkCard: View {
    var reminder: Reminder
    var tint: Color
    /// The card was pressed anywhere but on a button
    var pressed: () -> Void = {}
    /// Does what the reminder is for; nil for a reader, who can start nothing
    var start: (() -> Void)?
    /// Hides the mark for a while; nil when there is no snooze
    var snoozed: (() -> Void)?
    /// Minutes the mark is hidden for
    var snooze = 0
    /// Puts the session itself off in the plan; nil when there is nothing to move
    var later: (() -> Void)?
    /// Minutes the session is put off by
    var move = 0

    static let width = 520.0
    static let height = 56.0
    private let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)

    var body: some View {
        HStack(spacing: 10) {
            HStack(spacing: 10) {
                Circle()
                    .fill(tint)
                    .frame(width: 9, height: 9)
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
            if let start {
                Button(action: start) {
                    Label(act, systemImage: symbol)
                        .font(.system(size: 12, weight: .bold, design: .rounded))
                        .foregroundStyle(.black)
                        .lineLimit(1)
                        .fixedSize()
                        .padding(.horizontal, 11)
                        .frame(height: 30)
                        .background(.white.opacity(0.94), in: .capsule)
                        .contentShape(.capsule)
                }
                .buttonStyle(.plain)
            }
            // The one thing to do is the one loud button. The ways to put it off stand one over the other, small
            // and quiet, and keep their words: an arrow alone was not read as a way to put the reminder off.
            if snoozed != nil || later != nil {
                VStack(alignment: .leading, spacing: 3) {
                    if let snoozed {
                        chip("A bit later", symbol: "moon.zzz.fill", action: snoozed)
                            .help(Text("Remind again in \(snooze) min"))
                    }
                    if let later {
                        chip("Later", symbol: "arrow.clockwise", action: later)
                            .help(Text("Move the session about \(move) min later"))
                    }
                }
                // As wide as its longer word, and no wider: left to itself it takes all the card can give.
                .fixedSize()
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
                .font(.system(size: 10.5, weight: .medium, design: .rounded))
                .foregroundStyle(.white.opacity(0.78))
                .padding(.horizontal, 7)
                .frame(height: 21)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 7))
                .contentShape(.rect(cornerRadius: 7))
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
