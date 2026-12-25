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
    /// The card in full or short, whatever Settings keep, for a picture of it
    var fullCard: Bool?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var breath = MarkBreath()

    /// The space the pointer and the card's parts are reckoned in: the window's, y down
    nonisolated static let space = "mark"

    /// The window never changes its size: the mark swells and the card opens inside it. The room left over is
    /// clear, and the window lets every click through while the pointer is off the mark.
    static let canvas = CardPlace.room(
        for: CGSize(width: MarkCard.width, height: MarkCard.tallest), head: MarkCard.head, margin: MarkPlace.margin
    )

    var body: some View {
        ZStack {
            Color.clear
            if let reminder = state.reminder {
                let still = reduceMotion || state.posed != nil
                TimelineView(.animation(minimumInterval: 1.0 / 30, paused: still)) { moment in
                    mark(reminder, at: moment.date, still: still)
                }
                .transition(reduceMotion ? .opacity : .scale(scale: 0.2).combined(with: .opacity))
            }
        }
        .frame(width: Self.canvas.width, height: Self.canvas.height)
        // An overlay, so a card taller than the window is cut rather than moving the mark off its middle.
        .overlay(alignment: .markMiddle) {
            if let reminder = state.reminder, state.hovered {
                card(reminder)
            }
        }
        .coordinateSpace(.named(Self.space))
        .animation(
            // The timer's two paces: what opens under the pointer, and what leaves.
            state.hovered ? .smooth(duration: 0.38) : .easeIn(duration: 0.22), value: state.hovered
        )
        .animation(
            state.reminder == nil ? .easeIn(duration: 0.22) : .spring(response: 0.34, dampingFraction: 0.6),
            value: state.reminder == nil
        )
        .animation(reduceMotion ? nil : .smooth(duration: 0.25), value: fullCard ?? settings.markCardFull)
    }

    private func card(_ reminder: Reminder) -> some View {
        let place = state.cardPlace
        return MarkCard(
            reminder: reminder,
            tint: MarkTint.color(
                for: reminder, overdue: MarkPulse(left: reminder.left, lead: reminder.lead).overdue,
                chosen: settings.tint.color
            ),
            pressed: pressed,
            startable: state.startable,
            controls: controls,
            full: fullCard ?? settings.markCardFull,
            opensUp: place.opensUp,
            pointer: state.pointer,
            toggle: toggleCard
        )
        // The head lies over the mark, and the rest hangs from it the way the screen has room for.
        .alignmentGuide(HorizontalAlignment.markMiddle) { $0.width / 2 - place.shift }
        .alignmentGuide(VerticalAlignment.markMiddle) { place.opensUp ? $0.height - MarkCard.head / 2 : MarkCard.head / 2 }
        .onGeometryChange(for: CGSize.self) { $0.size } action: { state.cardSize = $0 }
        .transition(
            reduceMotion
                ? .opacity : .scale(scale: 0.3, anchor: place.opensUp ? .bottom : .top).combined(with: .opacity)
        )
    }

    /// What the card offers besides a click, as Settings and the reminder allow
    private var controls: [MarkCardControl] {
        var controls: [MarkCardControl] = []
        if settings.markSnooze > 0 {
            controls.append(
                MarkCardControl(
                    id: "snooze", title: "A bit later", symbol: "moon.zzz.fill",
                    effect: Text("Hide the mark for \(settings.markSnooze) min. The plan stays as it is."),
                    action: snoozed
                )
            )
        }
        switch state.putOff {
        case nil: break
        case .minutes(let minutes):
            controls.append(
                MarkCardControl(
                    id: "later", title: Self.later(minutes), symbol: "arrow.clockwise",
                    effect: minutes < 60
                        ? Text("Move it about \(minutes) min later") : Text("Move it about \(minutes / 60) h later"),
                    action: later
                )
            )
            if settings.markShift {
                controls.append(
                    MarkCardControl(
                        id: "shift", title: Self.shift(minutes), symbol: "arrow.right.to.line",
                        effect: minutes < 60
                            ? Text("Move it about \(minutes) min later, and what follows out of its way")
                            : Text("Move it about \(minutes / 60) h later, and what follows out of its way"),
                        action: shift
                    )
                )
            }
        case .to(let start):
            controls.append(
                MarkCardControl(
                    id: "later", title: "To \(Self.moment(start))", symbol: "calendar",
                    effect: Text("Today's study hours end before that. Move it to the next free time on another day."),
                    action: later
                )
            )
        }
        return controls
    }

    private static func later(_ minutes: Int) -> LocalizedStringKey {
        minutes < 60 ? "Later · \(minutes) min" : "Later · \(minutes / 60) h"
    }

    private static func shift(_ minutes: Int) -> LocalizedStringKey {
        minutes < 60 ? "Shift later · \(minutes) min" : "Shift later · \(minutes / 60) h"
    }

    /// The day and the hour of a start as the plan writes it, in this Mac's words
    private static func moment(_ start: String) -> String {
        guard let at = MinskDay.moment(start), let minsk = TimeZone(secondsFromGMT: 3 * 3600) else { return start }
        return Date(timeIntervalSince1970: at / 1000)
            .formatted(Date.FormatStyle(timeZone: minsk).weekday(.abbreviated).day().hour().minute())
    }

    private func toggleCard() {
        settings.markCardFull.toggle()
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
            Text(verbatim: reminder.countdown)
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
                .accessibilityLabel(Text(verbatim: reminder.countdown))
        }
    }

    /// How far from its middle the mark takes the pointer: never less than a finger's worth, however small it is
    static func reach(_ pulse: MarkPulse) -> Double {
        max(20, pulse.size / 2 + 6)
    }
}
