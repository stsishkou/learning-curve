import FocusKit
import SwiftUI

/// The part of the card's head that takes a click: the sign of what a click does, the time, and the reminder's
/// words. The full card says the title below, at its length, so here it keeps only the line.
struct MarkCardFace: View {
    let reminder: Reminder
    let tint: Color
    let startable: Bool
    let full: Bool
    /// The pointer is on a part of the card that takes a click
    let lit: Bool

    var body: some View {
        HStack(spacing: 10) {
            // A press on the card does the thing, so the card says which thing where its dot was: a button for it
            // beside the ones that put it off was one button too many.
            if let act = reminder.act(startable: startable) {
                Image(systemName: act.symbol)
                    .font(.system(size: 10, weight: .black))
                    .foregroundStyle(.black.opacity(0.85))
                    .frame(width: 24, height: 24)
                    .background(tint, in: .circle)
                    .overlay { Circle().strokeBorder(.white.opacity(lit ? 0.7 : 0), lineWidth: 1.5).padding(-3) }
                    .scaleEffect(lit ? 1.1 : 1)
                    .animation(.easeOut(duration: 0.15), value: lit)
                    .help(Text(act.name))
            } else {
                Circle()
                    .fill(tint)
                    .frame(width: 9, height: 9)
                    .frame(width: 24, height: 24)
            }
            Text(verbatim: reminder.countdown)
                .font(.system(size: 19, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .contentTransition(.numericText(countsDown: reminder.left >= 0))
                .animation(.snappy(duration: 0.3), value: reminder.countdown)
                .fixedSize()
            VStack(alignment: .leading, spacing: 1) {
                if !full {
                    reminder.cardTitle
                        .font(.system(size: 13, weight: .semibold))
                }
                reminder.cardLine
                    .font(.system(size: full ? 12 : 11))
                    .foregroundStyle(.secondary)
            }
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(maxHeight: .infinity)
        .contentShape(.rect)
    }
}
