import FocusKit
import SwiftUI

/// The plan cut down to the day: its rows, how far along it is, and once it is done, what the day came to and the
/// choice between rest and the next session.
struct TodayView: View {
    let model: AppModel
    /// The day shown as done with its offer open, for a picture of it
    var posed = false

    /// How tall the content is, once it was laid out
    @State private var measured: CGFloat = 0

    var body: some View {
        if let snapshot = model.focus.snapshot {
            let board = DayBoard.of(snapshot)
            let done = board.done || posed
            DayStrip(board: board, progress: snapshot.progress, now: snapshot.now, away: snapshot.away) { model.settings.mode = .plan }
            // The height is stated, as the plan's list states its own: a menu-bar window offers a scroll view no room.
            ThinScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if !board.rows.isEmpty {
                        VStack(alignment: .leading, spacing: 3) {
                            ForEach(board.rows) { session in
                                SessionRow(
                                    session: session, model: model, dated: session.start.prefix(10) != MinskDay.of(snapshot.now),
                                    clock: MinskDay.local(snapshot.now)
                                )
                            }
                        }
                    }
                    if done {
                        DayDoneView(model: model, board: board, snapshot: snapshot, open: posed)
                            .transition(.opacity.combined(with: .offset(y: 8)))
                    }
                }
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measured = $0 }
            }
            .frame(height: min(measured > 0 ? measured : CGFloat(board.rows.count) * 72 + (done ? 280 : 0), MenuHeight.tallest))
            .animation(.smooth(duration: 0.3), value: done)
            HStack {
                Spacer()
                PlannerLink(model: model)
            }
            .font(.callout)
        } else {
            WaitingView(model: model)
        }
    }
}
