import FocusKit
import SwiftUI

/// The day as the plan holds it, the sessions still open and the days ahead, in groups: one list that scrolls once
/// it is taller than the menu may be, and stands at the session of the moment. What lies further is the planner's.
struct SessionList: View {
    let model: AppModel
    var grouping: SessionGrouping

    /// How tall the rows are, once they were laid out
    @State private var measured: CGFloat = 0

    /// No taller than the screen leaves once the rest of the menu is in it: a menu that ran off the bottom would
    /// take Settings and Quit with it.
    private var tallest: CGFloat {
        min(560, max(200, (NSScreen.main?.visibleFrame.height ?? 800) - 180))
    }

    /// A height to stand at until the rows were measured
    private static func guess(_ sessions: [FocusSession]) -> CGFloat { CGFloat(sessions.count) * 72 }

    var body: some View {
        if let snapshot = model.focus.snapshot {
            let ahead = model.settings.ahead
            let sessions = SessionGroup.listed(snapshot, ahead: ahead)
            if sessions.isEmpty {
                Text("No open sessions.")
                    .foregroundStyle(.secondary)
            } else {
                let aim = snapshot.state.watch?.uid ?? snapshot.current
                let order = sessions.map(\.uid)
                // The height is stated, not left to what the window offers: a menu-bar window offers a list that can
                // scroll no room at all, and the list would be there with nothing of it in sight.
                ScrollViewReader { proxy in
                    ThinScrollView {
                        rows(sessions, snapshot)
                            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measured = $0 }
                    }
                    .frame(height: min(measured > 0 ? measured : Self.guess(sessions), tallest))
                    .animation(.smooth(duration: 0.3), value: order)
                    // Only as the menu opens: a list that moved by itself under the pointer, after a press in
                    // it, would be a jump. And only once the rows were laid out: before that there is nowhere
                    // to scroll to.
                    .task(id: measured > 0) {
                        if measured > 0, let aim { proxy.scrollTo(aim, anchor: .center) }
                    }
                }
            }
            HStack {
                if SessionGroup.goesOn(snapshot, ahead: ahead) {
                    Text("The plan goes on in the planner.")
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Link(destination: model.settings.base) {
                    Label("Open the planner", systemImage: "arrow.up.forward")
                }
                .pointerStyle(.link)
            }
            .font(.callout)
        } else {
            waiting
        }
    }

    /// Nothing has come from the planner yet: the list says so and offers another try, not an empty space.
    private var waiting: some View {
        let focus = model.focus
        return VStack(spacing: 8) {
            Image(systemName: focus.offline || focus.unreadable ? "wifi.slash" : "arrow.triangle.2.circlepath")
                .font(.largeTitle)
                .foregroundStyle(.secondary)
                .accessibilityHidden(true)
            StatusLines(model: model)
                .multilineTextAlignment(.center)
            if focus.offline || focus.unreadable {
                Button("Try again", systemImage: "arrow.clockwise") {
                    Task { await focus.refresh() }
                }
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 28)
    }

    private func rows(_ sessions: [FocusSession], _ snapshot: FocusSnapshot) -> some View {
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
                            named: grouping != .calendar,
                            clock: MinskDay.local(snapshot.now)
                        )
                    }
                }
            }
        }
    }
}
