import FocusKit
import SwiftUI

struct SessionList: View {
    let model: AppModel
    /// The menu is a glance, not the plan: the page shows the rest
    private let shown = 7

    var body: some View {
        if let snapshot = model.focus.snapshot {
            if snapshot.queue.isEmpty {
                Text("No open sessions.")
                    .foregroundStyle(.secondary)
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(snapshot.queue.prefix(shown)) { session in
                        SessionRow(session: session, model: model)
                    }
                    if snapshot.queue.count > shown {
                        Text("and \(snapshot.queue.count - shown) more in the planner")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
            }
        }
    }
}
