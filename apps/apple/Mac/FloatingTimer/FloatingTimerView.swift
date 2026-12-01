import FocusKit
import SwiftUI

/// The floating timer: nothing but the face on the desktop, each face in a body of its own. The pointer wakes it,
/// each body in its own way, and the buttons of the moment come out. A block that ran out does not wait for the
/// pointer.
struct FloatingTimerView: View {
    let model: AppModel
    let hover: PanelHover
    /// A face other than the chosen one, for a picture of it
    var wearing: FaceKind?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var beating = false

    /// Room around the body for its glow and its swelling, which a clear window would clip into a box
    private static let margin: CGFloat = 24

    var body: some View {
        let _ = model.tick
        let focus = model.focus
        let face = wearing ?? model.settings.face
        let scene = scene(face)
        VStack(spacing: 8) {
            figure(face, scene)
                .id(face)
                .transition(.blurReplace)
            if let confirm = focus.confirm {
                TimerBubble(tint: scene.tint) { FinishConfirmView(model: model, confirm: confirm) }
                    .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
            } else if speaks {
                TimerBubble(tint: scene.tint) { StatusLines(model: model) }
                    .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
            }
        }
        .padding(Self.margin)
        .environment(\.colorScheme, .dark)
        .animation(.smooth(duration: 0.4), value: face)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: focus.confirm != nil)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: speaks)
        .onAppear {
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { beating = true }
        }
    }

    private func figure(_ face: FaceKind, _ scene: TimerScene) -> some View {
        // The still setting quiets what moves by itself, not what answers the pointer.
        let pulse = beating && scene.reading.over && !scene.still
        let swell = scene.calm ? 1 : scene.hovered ? 1.035 : pulse ? 1.04 : 1
        return shape(face, scene)
            .overlay(alignment: .topTrailing) {
                if scene.hovered {
                    Button("Hide the timer", systemImage: "xmark") {
                        model.settings.floating = false
                        model.summoned = false
                    }
                    .buttonStyle(RoundButtonStyle(fill: Color(white: 0.24), size: 20))
                    .help(Text("Hide the timer"))
                    .padding(.top, face == .ring ? 8 : -6)
                    .padding(.trailing, face == .ring ? 8 : face == .hourglass ? 44 : -6)
                    .transition(.scale(scale: 0.2).combined(with: .opacity))
                }
            }
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame in
                hover.place(frame, round: face == .ring)
            }
            .gesture(WindowDragGesture())
            .allowsWindowActivationEvents(true)
            .help(Text(verbatim: session?.title ?? ""))
            .accessibilityElement(children: .contain)
            .shadow(color: scene.tint.opacity(0.45), radius: 7)
            .animation(.smooth(duration: 0.38), value: scene.hovered)
            .animation(.smooth(duration: 0.38), value: scene.open)
            .animation(.easeInOut(duration: 0.4), value: scene.tint)
            .scaleEffect(swell)
            .animation(.spring(response: 0.34, dampingFraction: 0.6), value: scene.hovered)
            .frame(width: face == .digits ? DigitsPill.room.width : face == .hourglass ? HourglassBody.room : nil)
    }

    @ViewBuilder
    private func shape(_ face: FaceKind, _ scene: TimerScene) -> some View {
        switch face {
        case .ring: RingOrb(scene: scene)
        case .grid: GridTile(scene: scene)
        case .hourglass: HourglassBody(scene: scene)
        case .digits: DigitsPill(scene: scene)
        }
    }

    private func scene(_ face: FaceKind) -> TimerScene {
        let focus = model.focus
        let reading = focus.reading() ?? .idle
        let timed = focus.snapshot?.state.watch != nil
        return TimerScene(
            reading: reading,
            time: TimeText.clock(reading.shownTime(for: face)),
            tint: tint(reading),
            timed: timed,
            hovered: hover.inside,
            // What has to be answered shows without the pointer.
            open: hover.inside || reading.over || !timed,
            still: model.settings.still,
            calm: reduceMotion,
            settled: hover.fixed,
            actions: actions(reading, timed: timed),
            locked: focus.waiting || !focus.canCommand,
            logged: timed ? nil : focus.finished.map { Int($0.minutes) },
            offline: focus.offline,
            counts: face,
            press: { model.press($0) }
        )
    }

    private var session: FocusSession? {
        guard let snapshot = model.focus.snapshot else { return nil }
        let uid = snapshot.state.watch?.uid ?? snapshot.current
        return snapshot.queue.first { $0.uid == uid }
    }

    /// Something the timer cannot say with an icon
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

    private func actions(_ reading: Reading, timed: Bool) -> [TimerAction] {
        guard let session else { return [] }
        let start = FocusPress.start(uid: session.uid)
        if !timed { return [TimerAction(title: "Start", symbol: "play.fill", primary: true, press: start)] }
        if reading.kind == .rest {
            return [
                TimerAction(
                    title: reading.over ? "Back to work" : "End the break", symbol: "play.fill", primary: true, press: start
                )
            ]
        }
        let finish = TimerAction(
            title: "Finish", symbol: "checkmark", disabled: reading.elapsed < 1000, press: .finish(nil)
        )
        if reading.over {
            return [
                TimerAction(title: "Take a break", symbol: "cup.and.saucer.fill", primary: true, press: .takeBreak),
                TimerAction(title: "Later", symbol: "arrow.clockwise", press: .skip),
                finish,
            ]
        }
        return [
            reading.running
                ? TimerAction(title: "Pause", symbol: "pause.fill", primary: true, press: .pause)
                : TimerAction(title: "Resume", symbol: "play.fill", primary: true, press: start),
            finish,
        ]
    }
}
