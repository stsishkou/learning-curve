import FocusKit
import SwiftUI

/// The reminder mark in its window: a breathing point that grows louder as the time runs out, and opens into a
/// card under the pointer.
struct MarkView: View {
    let settings: AppSettings
    let state: MarkState
    /// The mark was pressed: its controller follows the pointer from there
    var pressed: () -> Void = {}
    var snoozed: () -> Void = {}
    var later: () -> Void = {}
    var shift: () -> Void = {}
    /// A look other than the chosen one, for a picture of it
    var wearing: MarkLook?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var breath = MarkBreath()

    /// The window never changes its size: the mark swells and the card opens inside it. The room left over is
    /// clear, and the window lets every click through while the pointer is off the mark.
    /// Wide enough for the card pushed all the way in from a screen's edge: its half, and the most it shifts.
    static let canvas = CGSize(width: 2 * (MarkCard.width - MarkPlace.margin + 8), height: 320)

    var body: some View {
        ZStack {
            Color.clear
            if let reminder = state.reminder {
                let still = reduceMotion || state.posed != nil
                TimelineView(.animation(minimumInterval: 1.0 / 30, paused: still)) { moment in
                    mark(reminder, at: moment.date, still: still)
                }
                .transition(reduceMotion ? .opacity : .scale(scale: 0.2).combined(with: .opacity))
                if state.hovered {
                    MarkCard(
                        reminder: reminder,
                        tint: MarkTint.color(
                            for: reminder, overdue: MarkPulse(left: reminder.left, lead: reminder.lead).overdue,
                            chosen: settings.tint.color
                        ),
                        pressed: pressed, startable: state.startable, snoozed: settings.markSnooze > 0 ? snoozed : nil, snooze: settings.markSnooze,
                        later: state.movable ? later : nil, move: settings.markLater,
                        shift: state.movable && settings.markShift ? shift : nil
                    )
                    .offset(x: state.cardShift)
                    .transition(.scale(scale: 0.3).combined(with: .opacity))
                }
            }
        }
        .frame(width: Self.canvas.width, height: Self.canvas.height)
        .animation(
            // The timer's two paces: what opens under the pointer, and what leaves.
            state.hovered ? .smooth(duration: 0.38) : .easeIn(duration: 0.22), value: state.hovered
        )
        .animation(
            state.reminder == nil ? .easeIn(duration: 0.22) : .spring(response: 0.34, dampingFraction: 0.6),
            value: state.reminder == nil
        )
    }

    private var press: some Gesture {
        DragGesture(minimumDistance: 0).onChanged { _ in pressed() }
    }

    private func mark(_ reminder: Reminder, at date: Date, still: Bool) -> some View {
        let pulse = MarkPulse(left: reminder.left, lead: reminder.lead)
        let step = still
            ? (phase: state.posed ?? 0.5, breath: state.posed ?? 0.5)
            : breath.step(to: date, pulse: pulse, holding: state.hovered)
        let look = wearing ?? settings.markLook
        let digits = !state.hovered && !state.hopping && settings.markDigits.shows(left: reminder.left)
        return ZStack {
            MarkBody(
                look: look, pulse: pulse,
                tint: MarkTint.color(for: reminder, overdue: pulse.overdue, chosen: settings.tint.color),
                phase: step.phase, breath: step.breath, squash: state.squash,
                time: still ? 0 : date.timeIntervalSinceReferenceDate, gaze: state.gaze, flight: state.flight,
                crawl: state.crawl
            )
            Text(verbatim: MarkCard.time(reminder.left))
                .font(.system(size: 8.5, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.9), radius: 1.5)
                .offset(y: pulse.size * (look == .sparkler ? 1.9 : look == .crack ? 0.9 : look == .fly ? 1.0 : look == .fruitFly ? 0.6 : look == .smudge ? 1.3 : 0.75) + 9)
                .opacity(digits ? 0.85 : 0)
                .animation(.easeOut(duration: 0.3), value: digits)
                .accessibilityHidden(true)
            Circle()
                .fill(.clear)
                .frame(width: MarkView.reach(pulse) * 2, height: MarkView.reach(pulse) * 2)
                .contentShape(Circle())
                .gesture(press)
                .accessibilityElement()
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel(Text(verbatim: MarkCard.time(reminder.left)))
        }
    }

    /// How far from its middle the mark takes the pointer: never less than a finger's worth, however small it is
    static func reach(_ pulse: MarkPulse) -> Double {
        max(20, pulse.size / 2 + 6)
    }
}
