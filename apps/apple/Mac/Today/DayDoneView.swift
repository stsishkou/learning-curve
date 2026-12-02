import FocusKit
import SwiftUI

/// The day's plan is behind the person: what it came to, how the last two weeks went, what they say about the plan,
/// and the choice the day ends with. Rest is offered as plainly as more work is.
struct DayDoneView: View {
    let model: AppModel
    var board: DayBoard
    var snapshot: FocusSnapshot
    /// The offer open from the start, for a picture of it
    var open = false
    @State private var offering = false

    private var day: String { MinskDay.of(snapshot.now) }
    private var resting: Bool { model.settings.rested == day }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 10) {
                Image(systemName: board.sessions == 0 ? "calendar" : "checkmark.seal.fill")
                    .font(.title)
                    .foregroundStyle(board.sessions == 0 ? AnyShapeStyle(.secondary) : AnyShapeStyle(.green))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(board.sessions == 0 ? "Nothing is planned for today" : "Today's plan is done")
                        .font(.headline)
                    if let today = snapshot.progress?.today, today.done > 0 {
                        Group {
                            if today.pulled > 0 {
                                Text("\(Int(today.spent)) min studied, \(Int(today.pulled)) min of the plan taken ahead")
                            } else {
                                Text("\(Int(today.spent)) min studied")
                            }
                        }
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    }
                }
            }
            if let progress = snapshot.progress {
                ProgressChart(days: progress.days)
                HintLines(hints: DayHint.of(progress))
            }
            choice
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.quinary, in: .rect(cornerRadius: 10))
        .animation(.smooth(duration: 0.25), value: offering)
        .animation(.smooth(duration: 0.25), value: resting)
    }

    private func more(_ offered: SessionHeading) -> some View {
        Button(offered == .missed ? "Catch up on a missed session" : "Take a session ahead", systemImage: "forward.end") {
            offering = true
        }
    }

    @ViewBuilder
    private var choice: some View {
        if let offered = board.offered, !board.offer.isEmpty {
            if offering || open {
                VStack(alignment: .leading, spacing: 3) {
                    SessionGroupHeader(group: SessionGroup(id: "offer", heading: offered, sessions: board.offer))
                    ForEach(board.offer) { session in
                        SessionRow(
                            session: session, model: model, dated: offered == .missed,
                            clock: MinskDay.local(snapshot.now), take: true
                        )
                    }
                    if offered != .missed {
                        Text("Started, a session moves to today, and its course moves up behind it.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .padding(.top, 4)
                    }
                    Button("Not now") { offering = false }
                        .buttonStyle(.borderless)
                        .foregroundStyle(.secondary)
                        .controlSize(.small)
                }
                .transition(.opacity)
            } else {
                if resting {
                    Label("Resting today. The plan waits.", systemImage: "cup.and.saucer.fill")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }
                HStack {
                    if resting {
                        more(offered)
                    } else {
                        Button("Rest", systemImage: "cup.and.saucer") { model.settings.rested = day }
                        more(offered)
                            .buttonStyle(.borderedProminent)
                    }
                }
            }
        } else {
            Text("Nothing is left ahead in the plan.")
                .font(.callout)
                .foregroundStyle(.secondary)
        }
    }
}
