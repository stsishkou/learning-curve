import FocusKit
import SwiftUI

/// The floating timer: nothing but the face on the desktop, each face in a body of its own. The pointer wakes it,
/// each body in its own way, and the buttons of the moment come out. A block that ran out does not wait for the
/// pointer. Clinging to a side or a corner of the screen it shrinks to a tab or a wedge until it is looked at.
struct FloatingTimerView: View {
    let model: AppModel
    let hover: PanelHover
    let cling: ClingState
    /// A face other than the chosen one, for a picture of it
    var wearing: FaceKind?
    /// The reset button armed, for a picture of it
    var resetting = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var beating = false
    /// Closed a moment ago: the timer shrinks away before its window goes
    @State private var leaving = false

    /// The window never changes its size with the face or the place: the timer moves inside it, so nothing jumps
    /// while it grows, shrinks or turns into another face. The room left over is clear and lets clicks through.
    static let canvas = CGSize(width: 312, height: 196)

    var body: some View {
        let _ = model.tick
        let focus = model.focus
        let face = wearing ?? model.settings.face
        let place = cling.place
        let scene = scene(face)
        // What has to be answered opens the timer without the pointer.
        let small = place != nil && !hover.inside && !scene.reading.over && focus.confirm == nil
        VStack(alignment: place.map { $0.onLeft ? .leading : .trailing } ?? .center, spacing: 8) {
            if place?.atBottom == true { bubble(scene) }
            ZStack(alignment: place?.alignment ?? .center) {
                Color.clear
                if small, let place {
                    dressed(ClungTimer(scene: scene, place: place, face: face), scene, place: place, round: false)
                        .transition(.scale(scale: 0.45, anchor: place.anchor).combined(with: .opacity))
                } else {
                    dressed(shape(face, scene), scene, place: place, round: face == .ring || face == .tide, closing: face)
                        .id(face)
                        .transition(
                            place.map { AnyTransition.scale(scale: 0.45, anchor: $0.anchor).combined(with: .opacity) }
                                ?? AnyTransition(.blurReplace)
                        )
                }
            }
            .frame(width: Self.canvas.width, height: Self.canvas.height)
            if place?.atBottom != true { bubble(scene) }
        }
        .environment(\.colorScheme, .dark)
        .animation(.smooth(duration: 0.4), value: face)
        .animation(.spring(response: 0.42, dampingFraction: 0.72), value: small)
        .animation(.spring(response: 0.42, dampingFraction: 0.72), value: place)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: focus.confirm != nil)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: speaks)
        .onAppear {
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { beating = true }
        }
    }

    @ViewBuilder
    private func bubble(_ scene: TimerScene) -> some View {
        if let confirm = model.focus.confirm {
            TimerBubble(tint: scene.tint) { FinishConfirmView(model: model, confirm: confirm) }
                .padding(.horizontal, 8)
                .padding(.bottom, 8)
                .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
        } else if speaks {
            TimerBubble(tint: scene.tint) { StatusLines(model: model) }
                .padding(.horizontal, 8)
                .padding(.bottom, 8)
                .transition(.scale(scale: 0.8, anchor: .top).combined(with: .opacity))
        }
    }

    /// What every form of the timer shares: it is dragged by its whole body, tells where it is drawn, glows, and
    /// answers the pointer and the pull of a place. `closing` names the face of a whole timer, which can be hidden.
    private func dressed(
        _ content: some View, _ scene: TimerScene, place: Cling?, round: Bool, closing: FaceKind? = nil
    ) -> some View {
        // The still setting quiets what moves by itself, not what answers the pointer.
        let pulse = beating && scene.reading.over && !scene.still
        let swell = scene.armed ? 0.9 : scene.calm ? 1 : scene.hovered && place == nil ? 1.035 : pulse ? 1.04 : 1
        // On the right the corner of the timer is the corner of the screen: the button goes to the other side.
        let left = place.map { !$0.onLeft } ?? false
        let orb = closing == .ring || closing == .tide
        let side: CGFloat = orb ? 8 : closing == .hourglass ? 44 : place == nil ? -6 : 4
        // The pill is all time and buttons: its corner buttons stand outside it, on the side away from the screen's
        // edge when it hangs from the top.
        let pill = closing == .digits
        let rise: CGFloat = orb ? 8 : place == nil || pill ? -6 : 4
        let under = pill && place?.atTop == true
        let near = Alignment(horizontal: left ? .leading : .trailing, vertical: under ? .bottom : .top)
        let far = Alignment(horizontal: left ? .trailing : .leading, vertical: under ? .bottom : .top)
        return content
            .overlay(alignment: near) {
                if closing != nil, scene.hovered {
                    CloseButton(going: leaving, calm: scene.calm, close: leave)
                    .padding(under ? .bottom : .top, rise)
                    .padding(left ? .leading : .trailing, side)
                    .transition(.scale(scale: 0.2).combined(with: .opacity))
                }
            }
            .overlay(alignment: far) {
                if closing != nil, scene.hovered, scene.timed {
                    ResetButton(locked: scene.locked, calm: scene.calm, posed: resetting) { scene.press(.reset) }
                        .padding(under ? .bottom : .top, rise)
                        .padding(left ? .trailing : .leading, side)
                        .transition(.scale(scale: 0.2).combined(with: .opacity))
                }
            }
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame in
                hover.place(frame, round: round)
            }
            .gesture(WindowDragGesture())
            .allowsWindowActivationEvents(true)
            .help(Text(verbatim: session?.title ?? ""))
            .contextMenu { TimerMenu(scene: scene, model: model, hide: leave) }
            .accessibilityElement(children: .contain)
            .shadow(color: scene.tint.opacity(scene.armed ? 0.95 : 0.45), radius: scene.armed ? 9 : 7)
            .animation(.smooth(duration: 0.38), value: scene.hovered)
            .animation(.smooth(duration: 0.38), value: scene.open)
            .animation(.easeInOut(duration: 0.4), value: scene.tint)
            .scaleEffect(leaving && !scene.calm ? 0.5 : swell, anchor: place?.anchor ?? .center)
            .opacity(leaving ? 0 : 1)
            .animation(.easeIn(duration: 0.22), value: leaving)
            .animation(.spring(response: 0.34, dampingFraction: 0.6), value: scene.hovered)
            .animation(.spring(response: 0.3, dampingFraction: 0.55), value: scene.armed)
    }

    private func leave() {
        guard !leaving else { return }
        leaving = true
        Task {
            try? await Task.sleep(for: .milliseconds(240))
            model.settings.floating = false
            model.summoned = false
            // Once the window is gone the timer is whole again, unseen, for the next time it is shown.
            try? await Task.sleep(for: .milliseconds(150))
            var still = Transaction()
            still.disablesAnimations = true
            withTransaction(still) { leaving = false }
        }
    }

    @ViewBuilder
    private func shape(_ face: FaceKind, _ scene: TimerScene) -> some View {
        switch face {
        case .ring: RingOrb(scene: scene)
        case .grid: GridTile(scene: scene)
        case .hourglass: HourglassBody(scene: scene)
        case .digits: DigitsPill(scene: scene)
        case .tide: TideOrb(scene: scene)
        case .candle: GridTile(scene: scene, face: .candle)
        case .sundown: GridTile(scene: scene, face: .sundown)
        case .fuse: GridTile(scene: scene, face: .fuse)
        }
    }

    private func scene(_ face: FaceKind) -> TimerScene {
        let focus = model.focus
        let reading = focus.reading() ?? .idle
        let timed = focus.snapshot?.state.watch != nil
        return TimerScene(
            reading: reading,
            time: TimeText.clock(reading.shownTime(for: face, counting: model.settings.counting)),
            tint: tint(reading),
            timed: timed,
            hovered: hover.inside,
            armed: cling.armed != nil,
            clung: cling.place != nil,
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

    /// At work the colour chosen in Settings, by default the session's calendar's; green on a break, orange when a
    /// block ran out.
    private func tint(_ reading: Reading) -> Color {
        if reading.kind == .rest { return .green }
        if reading.over { return .orange }
        if let chosen = model.settings.tint.color { return chosen }
        return session.flatMap { Color(hex: $0.color)?.lifted } ?? .accentColor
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
            title: "Finish", symbol: "checkmark", disabled: reading.elapsed < 1000, twice: true, press: .finish(nil)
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
