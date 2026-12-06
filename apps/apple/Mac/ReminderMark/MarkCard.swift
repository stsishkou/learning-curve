import FocusKit
import SwiftUI

/// What the mark says under the pointer: the time, and what it is counting to.
struct MarkCard: View {
    var reminder: Reminder
    var tint: Color
    /// The card was pressed anywhere but on Later
    var pressed: () -> Void = {}
    /// nil when there is no snooze
    var later: (() -> Void)?

    static let width = 310.0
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
            // Later is outside this: a press on it must never count as a press on the mark.
            .gesture(DragGesture(minimumDistance: 0).onChanged { _ in pressed() })
            if let later {
                Button("Later", systemImage: "arrow.clockwise", action: later)
                    .buttonStyle(RoundButtonStyle(fill: .white.opacity(0.18), size: 28))
                    .help(Text("Later"))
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

    /// `4:12` before the reminder's zero, `+0:31` past it
    static func time(_ left: Double) -> String {
        (left < 0 ? "+" : "") + TimeText.clock(abs(left))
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
