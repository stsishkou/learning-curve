import FocusKit
import SwiftUI

/// The day in one line: which day it is, how much of it is done, and the run of study days behind it.
struct DayStrip: View {
    var board: DayBoard
    var progress: StudyProgress?
    /// The server's clock, epoch ms
    var now: Double
    /// Switches the menu to the plan's list, where the missed sessions are
    var toPlan: @MainActor () -> Void = {}

    private var complete: Bool { board.sessions > 0 && !board.rows.contains { $0.state == .open } }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 8) {
                Text(verbatim: Self.written(MinskDay.of(now)))
                Spacer(minLength: 8)
                if let streak = progress?.streak, streak >= 2 {
                    // Orange for the flame alone: as the colour of small text it does not read on a light ground.
                    Label {
                        Text("\(streak) days in a row")
                    } icon: {
                        Image(systemName: "flame.fill")
                            .foregroundStyle(.orange)
                    }
                    .foregroundStyle(.secondary)
                }
            }
            .font(.subheadline.weight(.semibold))
            if board.missed > 0 {
                Button {
                    toPlan()
                } label: {
                    Label("Missed on earlier days: \(board.missed)", systemImage: "exclamationmark.circle")
                }
                .buttonStyle(.link)
                .font(.caption)
                .help(Text("Show them in the plan"))
            }
            if board.sessions > 0 {
                ProgressView(value: Double(board.rows.count { $0.state == .done || $0.state == .skipped }), total: Double(board.sessions)) {
                    Text("Today")
                }
                .labelsHidden()
                .tint(complete ? Color.done : .accentColor)
                HStack(spacing: 6) {
                    Text("\(board.finished) of \(board.sessions) done")
                    if let today = progress?.today, today.planned > 0 {
                        Text(verbatim: "·")
                        Text("\(Int(today.done)) of \(Int(today.planned)) min")
                    }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                .monospacedDigit()
            }
        }
    }

    /// `2026-12-07` as the weekday, the day and the month in the app's language; the plan's day is kept as written.
    private static func written(_ day: String) -> String {
        guard let date = try? Date(day, strategy: .iso8601.year().month().day()) else { return day }
        return date.formatted(Date.FormatStyle(timeZone: .gmt).weekday(.wide).day().month(.wide))
    }
}
