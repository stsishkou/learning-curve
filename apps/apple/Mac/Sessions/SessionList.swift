import FocusKit
import SwiftUI

/// The day as the plan holds it and the sessions still open, in groups. The rest of the plan opens on request, and
/// the list scrolls once it is taller than the menu may be.
struct SessionList: View {
    let model: AppModel
    var grouping: SessionGrouping
    @State var opened = false

    /// How tall the rows are, once they were laid out
    @State private var measured: CGFloat = 0

    private static let tallest: CGFloat = 560

    /// A height to stand at until the rows were measured
    private static func guess(_ snapshot: FocusSnapshot, opened: Bool) -> CGFloat {
        CGFloat(SessionGroup.listed(snapshot, opened: opened).count) * 72
    }

    var body: some View {
        if let snapshot = model.focus.snapshot {
            if snapshot.queue.isEmpty, snapshot.today.isEmpty {
                Text("No open sessions.")
                    .foregroundStyle(.secondary)
            } else {
                // The height is stated, not left to what the window offers: a menu-bar window offers a list that can
                // scroll no room at all, and the list would be there with nothing of it in sight.
                ScrollView {
                    rows(snapshot)
                        .padding(.trailing, measured > Self.tallest ? 10 : 0)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measured = $0 }
                }
                .scrollBounceBehavior(.basedOnSize)
                .frame(height: min(measured > 0 ? measured : Self.guess(snapshot, opened: opened), Self.tallest))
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
                            named: grouping != .calendar,
                            clock: MinskDay.local(snapshot.now)
                        )
                    }
                }
            }
        }
    }
}
