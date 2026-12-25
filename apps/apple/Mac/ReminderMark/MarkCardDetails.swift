import FocusKit
import SwiftUI

/// What the full card says of the reminder below its head: the title at its length, the event's calendar and hours,
/// and what a click does
struct MarkCardDetails: View {
    let reminder: Reminder
    let tint: Color
    let startable: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            reminder.cardTitle
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(.primary)
                .lineLimit(3)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.bottom, 2)
            if case .session(let session) = reminder.reason {
                Label {
                    Text(verbatim: ([session.calendarName] + session.labels).joined(separator: " · "))
                } icon: {
                    Circle()
                        .fill(Color(hex: session.color)?.lifted ?? tint)
                        .frame(width: 8, height: 8)
                }
                Label {
                    hours(session)
                } icon: {
                    Image(systemName: "clock")
                }
            }
            Label {
                reminder.clickHint(startable: startable)
            } icon: {
                Image(systemName: "cursorarrow.click")
            }
        }
        .font(.system(size: 11.5))
        .foregroundStyle(.secondary)
        .labelStyle(MarkDetailLabelStyle())
        .lineLimit(2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(.rect)
    }

    /// `14:00–15:00 · 60 min`, the event's own hours as the plan holds them
    private func hours(_ session: FocusSession) -> Text {
        let span = "\(session.start.suffix(5))–\(session.end.suffix(5))"
        guard session.planned > 0 else { return Text(verbatim: span) }
        return Text(verbatim: "\(span) · \(String(localized: "\(Int(session.planned)) min"))")
    }
}
