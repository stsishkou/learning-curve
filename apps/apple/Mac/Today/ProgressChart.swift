import Charts
import FocusKit
import SwiftUI

/// The last two weeks, a bar a day: what was done of the day's own plan, what was taken ahead on top of it, and what
/// was left undone. Hours, since a day of study is counted in them.
struct ProgressChart: View {
    var days: [ProgressDay]

    private static let done = String(localized: "Done")
    private static let ahead = String(localized: "Taken ahead")
    private static let left = String(localized: "Not done")

    var body: some View {
        Chart(days) { day in
            BarMark(x: .value("Day", day.day), y: .value("Hours", max(0, day.done - day.pulled) / 60), width: .ratio(0.62))
                .foregroundStyle(by: .value("Kind", Self.done))
            BarMark(x: .value("Day", day.day), y: .value("Hours", day.pulled / 60), width: .ratio(0.62))
                .foregroundStyle(by: .value("Kind", Self.ahead))
            BarMark(x: .value("Day", day.day), y: .value("Hours", max(0, day.planned - day.done) / 60), width: .ratio(0.62))
                .foregroundStyle(by: .value("Kind", Self.left))
        }
        .chartForegroundStyleScale(
            domain: [Self.done, Self.ahead, Self.left],
            // Green is what is done everywhere in the app; the accent marks what went beyond the day's plan.
            range: [Color.green, Color.accentColor, Color.primary.opacity(0.18)]
        )
        .chartXAxis {
            AxisMarks { value in
                AxisValueLabel {
                    if let day = value.as(String.self), let number = Int(day.suffix(2)) {
                        Text(verbatim: "\(number)")
                    }
                }
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { value in
                AxisGridLine()
                AxisValueLabel {
                    if let hours = value.as(Double.self) {
                        Text("\(hours.formatted(.number.precision(.fractionLength(0...1)))) h")
                    }
                }
            }
        }
        .chartLegend(position: .top, alignment: .leading, spacing: 6)
        .frame(height: 104)
        .accessibilityLabel(Text("Study hours of the last two weeks"))
    }
}
