import FocusKit
import SwiftUI

/// The day as the plan holds it and the sessions still open, in groups. The rest of the plan opens on request, and
/// the list scrolls once it is taller than the menu may be.
struct SessionList: View {
    let model: AppModel
    var grouping: SessionGrouping
    @State var opened = false

    private static let tallest: CGFloat = 520

    var body: some View {
        if let snapshot = model.focus.snapshot {
            if snapshot.queue.isEmpty, snapshot.today.isEmpty {
                Text("No open sessions.")
                    .foregroundStyle(.secondary)
            } else {
                ViewThatFits(in: .vertical) {
                    rows(snapshot)
                    ScrollView { rows(snapshot).padding(.trailing, 10) }
                }
                .frame(maxHeight: Self.tallest)
                // Under the list, not at its end: it must not scroll out of reach.
                if !snapshot.more.isEmpty {
                    Button {
                        opened.toggle()
                    } label: {
                        if opened {
                            Label("Show fewer", systemImage: "chevron.up")
                        } else {
                            Label("Show \(snapshot.more.count) more", systemImage: "chevron.down")
                        }
                    }
                    .buttonStyle(.borderless)
                    .font(.callout)
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }

    private func rows(_ snapshot: FocusSnapshot) -> some View {
        let sessions = SessionGroup.listed(snapshot, opened: opened)
        let groups = SessionGroup.groups(sessions, by: grouping, now: snapshot.now)
        return VStack(alignment: .leading, spacing: 12) {
            ForEach(groups) { group in
                VStack(alignment: .leading, spacing: 3) {
                    SessionGroupHeader(group: group)
                    ForEach(group.sessions) { session in
                        SessionRow(
                            session: session,
                            model: model,
                            dated: grouping != .day || group.heading == .missed,
                            named: grouping != .calendar
                        )
                    }
                }
            }
        }
    }
}
