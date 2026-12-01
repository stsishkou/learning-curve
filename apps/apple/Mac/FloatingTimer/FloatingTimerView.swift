import FocusKit
import SwiftUI

/// The floating timer: nothing but the ring on the desktop. The pointer wakes it: the ring swells, its marks light
/// up, the time steps aside and the buttons of the moment come out inside it. A block that ran out does not wait
/// for the pointer.
struct FloatingTimerView: View {
    let model: AppModel
    let hover: PanelHover
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var beating = false

    private static let size: CGFloat = 132
    /// Room around the ring for its glow, which a clear window would clip
    private static let margin: CGFloat = 16

    var body: some View {
        let _ = model.tick
        let focus = model.focus
        let reading = focus.reading() ?? .idle
        let tint = tint(reading)
        let timed = focus.snapshot?.state.watch != nil
        let actions = actions(reading, timed: timed)
        // What has to be answered shows without the pointer.
        let open = hover.inside || reading.over || !timed
        let calm = reduceMotion || model.settings.still
        VStack(spacing: 8) {
            orb(reading, tint: tint, timed: timed, actions: actions, open: open)
                .scaleEffect(hover.inside ? 1.05 : beating && reading.over && !calm ? 1.04 : 1)
                .animation(.spring(response: 0.32, dampingFraction: 0.62), value: hover.inside)
                .animation(.spring(response: 0.4, dampingFraction: 0.8), value: open)
                .animation(.easeInOut(duration: 0.4), value: tint)
            if let confirm = focus.confirm {
                OrbBubble(tint: tint) { FinishConfirmView(model: model, confirm: confirm) }
                    .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
            } else if speaks {
                OrbBubble(tint: tint) { StatusLines(model: model) }
                    .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
            }
        }
        .padding(Self.margin)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: focus.confirm != nil)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: speaks)
        .onAppear {
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { beating = true }
        }
    }

    private func orb(_ reading: Reading, tint: Color, timed: Bool, actions: [OrbAction], open: Bool) -> some View {
        let face = model.settings.face
        let time = TimeText.clock(reading.shownTime(for: face))
        let paused = reading.kind == .work && !reading.running
        return ZStack {
            Circle()
                .fill(Color(white: 0.05).opacity(open ? 0.86 : 0.5))
                .padding(4)
            picture(reading, face: face, tint: tint)
            OrbTicks(color: tint)
                .padding(15)
                .opacity(hover.inside ? 1 : 0)
                .rotationEffect(.degrees(hover.inside ? 0 : -20))
            VStack(spacing: 6) {
                center(reading, time: time, timed: timed)
                    .foregroundStyle(.white.opacity(paused ? 0.6 : 1))
                    .scaleEffect(open && !actions.isEmpty ? 0.66 : 1)
                if open, !actions.isEmpty {
                    HStack(spacing: 6) {
                        ForEach(actions) { action in
                            Button(action.title, systemImage: action.symbol) { model.press(action.press) }
                                .buttonStyle(
                                    RoundButtonStyle(
                                        fill: action.primary ? tint : .white.opacity(0.18),
                                        size: actions.count > 2 ? 28 : 34
                                    )
                                )
                                .disabled(action.disabled)
                                .help(Text(action.title))
                        }
                    }
                    .disabled(model.focus.waiting || !model.focus.canCommand)
                    .transition(.scale(scale: 0.3).combined(with: .opacity).combined(with: .offset(y: -14)))
                }
            }
            if model.focus.offline {
                Image(systemName: "wifi.slash")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(.white.opacity(0.8))
                    .offset(y: Self.size / 2 - 22)
                    .accessibilityLabel(Text("No connection. The timer keeps counting."))
            }
            if hover.inside {
                Button("Hide the timer", systemImage: "xmark") {
                    model.settings.floating = false
                    model.summoned = false
                }
                .buttonStyle(RoundButtonStyle(fill: Color(white: 0.22), size: 20))
                .help(Text("Hide the timer"))
                .offset(x: Self.size * 0.36, y: -Self.size * 0.36)
                .transition(.scale(scale: 0.2).combined(with: .opacity))
            }
        }
        .frame(width: Self.size, height: Self.size)
        .shadow(color: tint.opacity(hover.inside ? 0.75 : 0.4), radius: hover.inside ? 14 : 8)
        .contentShape(.circle)
        .gesture(WindowDragGesture())
        .allowsWindowActivationEvents(true)
        .help(Text(verbatim: session?.title ?? ""))
        .accessibilityElement(children: .contain)
    }

    /// The chart itself. The ring is the frame; the grid sits inside a thin rim; the digits stand in a rim alone.
    @ViewBuilder
    private func picture(_ reading: Reading, face: FaceKind, tint: Color) -> some View {
        switch face {
        case .ring:
            FaceView(kind: .ring, reading: reading, still: model.settings.still, tint: tint)
        case .grid:
            FaceView(kind: .grid, reading: reading, still: model.settings.still, tint: tint)
                .padding(30)
                .opacity(0.45)
            Circle().strokeBorder(tint.opacity(0.8), lineWidth: 2)
        case .digits:
            Circle().strokeBorder(tint.opacity(0.8), lineWidth: 2)
        }
    }

    @ViewBuilder
    private func center(_ reading: Reading, time: String, timed: Bool) -> some View {
        if timed {
            Text(verbatim: time)
                .font(.system(size: 30, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .contentTransition(.numericText(countsDown: reading.kind == .rest || model.settings.face == .ring))
                .accessibilityLabel(reading.kind == .rest ? Text("Break, \(time) left") : Text("Timer, \(time)"))
        } else if let finished = model.focus.finished {
            Label("Logged \(Int(finished.minutes)) min", systemImage: "checkmark.circle.fill")
                .font(.system(size: 13, weight: .semibold, design: .rounded))
                .labelStyle(.titleAndIcon)
        } else {
            Image(systemName: "timer")
                .font(.system(size: 24, weight: .semibold))
                .accessibilityLabel(Text("Nothing is being timed."))
        }
    }

    private var session: FocusSession? {
        guard let snapshot = model.focus.snapshot else { return nil }
        let uid = snapshot.state.watch?.uid ?? snapshot.current
        return snapshot.queue.first { $0.uid == uid }
    }

    /// Something the ring cannot say with an icon
    private var speaks: Bool {
        let focus = model.focus
        return focus.notice != nil || focus.unreadable || focus.snapshot?.canCommand == false
            || (focus.snapshot == nil && focus.offline)
    }

    /// The session's calendar colour at work, green on a break, orange when a block ran out.
    private func tint(_ reading: Reading) -> Color {
        if reading.kind == .rest { return .green }
        if reading.over { return .orange }
        return session.flatMap { Color(hex: $0.color) } ?? .accentColor
    }

    private func actions(_ reading: Reading, timed: Bool) -> [OrbAction] {
        guard let session else { return [] }
        let start = FocusPress.start(uid: session.uid)
        if !timed { return [OrbAction(title: "Start", symbol: "play.fill", primary: true, press: start)] }
        if reading.kind == .rest {
            return [OrbAction(title: reading.over ? "Back to work" : "End the break", symbol: "play.fill", primary: true, press: start)]
        }
        let finish = OrbAction(title: "Finish", symbol: "checkmark", disabled: reading.elapsed < 1000, press: .finish(nil))
        if reading.over {
            return [
                OrbAction(title: "Take a break", symbol: "cup.and.saucer.fill", primary: true, press: .takeBreak),
                OrbAction(title: "Later", symbol: "arrow.clockwise", press: .skip),
                finish,
            ]
        }
        return [
            reading.running
                ? OrbAction(title: "Pause", symbol: "pause.fill", primary: true, press: .pause)
                : OrbAction(title: "Resume", symbol: "play.fill", primary: true, press: start),
            finish,
        ]
    }
}
