import FocusKit
import SwiftUI

/// The line over a group of sessions: the day, the calendar or the label they share, and how many they are.
struct SessionGroupHeader: View {
    let group: SessionGroup
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        HStack(spacing: 6) {
            title
            Spacer(minLength: 8)
            Text(verbatim: "\(group.sessions.count)")
                .monospacedDigit()
                .foregroundStyle(.tertiary)
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(.secondary)
        .accessibilityAddTraits(.isHeader)
    }

    @ViewBuilder
    private var title: some View {
        switch group.heading {
        case .missed: Text("Missed")
        case .today: Text("Today")
        case .tomorrow: Text("Tomorrow")
        case .day(let day): Text(verbatim: Self.written(day))
        case .calendar(let name, let color, let labels):
            Circle()
                .fill(Color(hex: color)?.shown(in: scheme) ?? .secondary)
                .frame(width: 8, height: 8)
                .accessibilityHidden(true)
            Text(verbatim: name)
                .lineLimit(1)
                .truncationMode(.middle)
            ForEach(labels, id: \.self) { LabelChip(text: $0) }
        case .label(let label):
            Label { Text(verbatim: label) } icon: { Image(systemName: "tag.fill") }
        case .unlabelled: Text("No label")
        }
    }

    /// `2026-12-07` as the weekday, the day and the month in the app's language; the plan's day is kept as written.
    private static func written(_ day: String) -> String {
        guard let date = try? Date(day, strategy: .iso8601.year().month().day()) else { return day }
        return date.formatted(Date.FormatStyle(timeZone: .gmt).weekday(.wide).day().month(.wide))
    }
}
