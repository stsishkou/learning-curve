import FocusKit
import SwiftUI

/// What the person should know about the connection and the last press, when there is anything to say.
struct StatusLines: View {
    let model: AppModel

    var body: some View {
        let focus = model.focus
        VStack(alignment: .leading, spacing: 4) {
            if focus.snapshot == nil {
                if focus.unreadable {
                    Text("The planner answers in a way this app cannot read. One of them may need an update.")
                } else if focus.offline {
                    Label("Cannot reach the planner at \(model.settings.base.absoluteString)", systemImage: "wifi.slash")
                } else {
                    Text("Connecting…")
                }
            } else if focus.unreadable {
                Text("The planner answers in a way this app cannot read. One of them may need an update.")
            } else if focus.offline {
                Label(
                    focus.waiting
                        ? "No connection. The timer keeps counting; your press is sent when it is back."
                        : "No connection. The timer keeps counting.",
                    systemImage: "wifi.slash"
                )
            } else if focus.waiting {
                Text("Waiting for the planner…")
            }
            if focus.snapshot?.canCommand == false {
                Text("Timing is off on this server: it only shows the plan.")
            }
            switch focus.notice {
            case .changedElsewhere: Text("Changed on another device.")
            case .refused(let reason):
                if reason.isEmpty { Text("The planner refused the press.") } else { Text("The planner refused: \(reason)") }
            case .unsent: Text("Finish did not reach the planner. Nothing was logged: press it again.")
            case .unreadable: Text("The planner's answer could not be read. Check the timer before pressing again.")
            case nil: EmptyView()
            }
            if let finished = focus.finished {
                HStack(spacing: 6) {
                    Text("Logged \(Int(finished.minutes)) min")
                        .foregroundStyle(Color.done)
                    Button("Undo") { model.press(.reopen(uid: finished.uid)) }
                        .buttonStyle(.link)
                        .help(Text("Not finished: open the session again with its time on the stopwatch"))
                }
            }
        }
        .font(.caption)
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
    }
}
