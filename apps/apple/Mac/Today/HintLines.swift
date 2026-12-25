import FocusKit
import SwiftUI

/// What the last days say about the plan, a line each
struct HintLines: View {
    var hints: [DayHint]

    var body: some View {
        if !hints.isEmpty {
            VStack(alignment: .leading, spacing: 4) {
                ForEach(hints, id: \.self) { hint in
                    Label {
                        Self.text(hint)
                            .fixedSize(horizontal: false, vertical: true)
                    } icon: {
                        Image(systemName: "lightbulb.fill")
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .font(.caption)
        }
    }

    private static func hours(_ minutes: Int) -> String {
        (Double(minutes) / 60).formatted(.number.precision(.fractionLength(0...1)))
    }

    private static func text(_ hint: DayHint) -> Text {
        switch hint {
        case .overDayLimit(let minutes):
            Text("Today holds more than your day's limit of \(hours(minutes)) h. Rest is a fair choice.")
        case .weekDone(let minutes):
            Text("The week's \(hours(minutes)) h are done.")
        case .roomInDay(let days, let of):
            Text("You took work ahead on \(days) of the last \(of) days. The days could hold more.")
        case .quicker(let percent):
            Text("Sessions take about \(percent)% of their planned time. They could be planned shorter.")
        case .slower(let percent):
            Text("Sessions take about \(percent)% of their planned time. They need more room.")
        case .early(let days, nil):
            Text("At this pace the work runs out before the plan ends. Days to spare: \(days)")
        case .early(let days, let share?):
            Text("At this pace, with each week doing \(share)% of its plan, the work runs out before the plan ends. Days to spare: \(days)")
        case .late(let days, nil):
            Text("At this pace the work runs past the plan's end. Days over: \(days)")
        case .late(let days, let share?):
            Text("At this pace, with each week doing \(share)% of its plan, the work runs past the plan's end. Days over: \(days)")
        case .lateAsPlanned(let days):
            Text("With the missed sessions moved on, the plan runs past its end. Days over: \(days)")
        }
    }
}
