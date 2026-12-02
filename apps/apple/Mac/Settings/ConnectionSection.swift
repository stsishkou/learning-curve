import FocusKit
import SwiftUI

/// How the talk with the planner goes: whether it answers, how fast, when it last said anything, what went wrong
/// last, and the latest exchanges as a log. The log speaks the protocol's own words, as a person looking for a fault
/// would search for them.
struct ConnectionSection: View {
    let model: AppModel
    @State private var checking = false

    private enum Standing {
        case live, connecting, offline, unreadable, readOnly
    }

    private var standing: Standing {
        let focus = model.focus
        if focus.unreadable { return .unreadable }
        if focus.offline || (!focus.health.live && focus.health.lastFailure != nil) { return .offline }
        if !focus.health.live { return .connecting }
        return focus.canCommand ? .live : .readOnly
    }

    var body: some View {
        // Read so the times are counted again every second.
        let _ = model.tick
        let health = model.focus.health
        LabeledContent("Status") {
            HStack(spacing: 6) {
                Circle()
                    .fill(color)
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
                status
            }
        }
        if standing == .readOnly {
            Text("Timing is off on this server: it only shows the plan.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        LabeledContent("Last update") {
            if let heard = health.heardAt { Text(verbatim: Self.ago(heard)) } else { Text(verbatim: "—") }
        }
        LabeledContent("Response time") {
            if let took = health.took { Text("\(Int(took.rounded())) ms") } else { Text(verbatim: "—") }
        }
        if abs(health.clockOffset) >= 2000 {
            LabeledContent("Clock difference") {
                Text("\(Int((health.clockOffset / 1000).rounded())) s")
            }
            Text("This Mac's clock and the planner's differ. The timer follows the planner's.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        LabeledContent("Requests") {
            Text("\(health.requests) sent, \(health.failures) failed")
        }
        LabeledContent("Live updates") {
            Text("\(health.updates) received, \(health.drops) reconnects")
        }
        if let failure = health.lastFailure {
            LabeledContent("Last problem") {
                VStack(alignment: .trailing, spacing: 2) {
                    Text(verbatim: "\(failure.request) → \(failure.result)")
                        .font(.caption.monospaced())
                        .multilineTextAlignment(.trailing)
                        .textSelection(.enabled)
                    Text(verbatim: Self.ago(failure.at))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
        DisclosureGroup("Recent activity") {
            if health.events.isEmpty {
                Text("Nothing yet.")
                    .foregroundStyle(.secondary)
            }
            ForEach(health.events) { event in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(verbatim: Self.clock(event.at))
                        .foregroundStyle(.secondary)
                    Text(verbatim: event.request)
                    Spacer(minLength: 8)
                    Text(verbatim: event.took.map { "\(event.result) · \(Int($0.rounded())) ms" } ?? event.result)
                        .foregroundStyle(event.failed ? AnyShapeStyle(.red) : AnyShapeStyle(.secondary))
                        .multilineTextAlignment(.trailing)
                }
                .font(.caption.monospaced())
                .textSelection(.enabled)
            }
        }
        Button {
            checking = true
            Task {
                await model.focus.refresh()
                checking = false
            }
        } label: {
            Label("Check now", systemImage: "arrow.clockwise")
        }
        .disabled(checking)
    }

    private var color: Color {
        switch standing {
        case .live: .green
        case .connecting, .readOnly: .yellow
        case .offline, .unreadable: .red
        }
    }

    @ViewBuilder
    private var status: some View {
        switch standing {
        case .live: Text("Connected")
        case .connecting: Text("Connecting…")
        case .offline: Text("No connection")
        case .unreadable: Text("Answers this app cannot read")
        case .readOnly: Text("Connected, read-only")
        }
    }

    /// How long ago a moment of this Mac's clock was, in the app's language
    private static func ago(_ moment: Double) -> String {
        let date = Date(timeIntervalSince1970: moment / 1000)
        guard Date.now.timeIntervalSince(date) >= 1 else { return String(localized: "Just now") }
        return date.formatted(.relative(presentation: .numeric, unitsStyle: .abbreviated))
    }

    private static func clock(_ moment: Double) -> String {
        Date(timeIntervalSince1970: moment / 1000).formatted(date: .omitted, time: .standard)
    }
}
