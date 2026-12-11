import AppKit
import FocusKit
import Observation
import SwiftUI

/// Shows the reminder mark while something is due, at a random place of the screen; follows the pointer to open
/// its card, to take a click or a drag; and makes it hop to another place now and then.
@MainActor
final class MarkPanelController {
    private unowned let model: AppModel
    private let state = MarkState()
    private let trailState = TrailState()
    private var panel: MarkPanel?
    private var trail: MarkPanel?
    /// The mark's place, in the screen's coordinates
    private var center = CGPoint.zero
    /// How far from its place an overdue mark has wandered
    private var drift = CGSize.zero
    /// Seconds it has wandered for; the pointer on the mark stops this clock
    private var wandered = 0.0
    private var stepped: TimeInterval?
    /// The visible part of the screen the mark is on
    private var area = CGRect.zero
    /// By reminder, the moment on the server's clock its snooze ends
    private var snoozed: [String: Double] = [:]
    private var following: Task<Void, Never>?
    private var hop: (path: HopPath, began: TimeInterval)?
    private var nextHop = TimeInterval.infinity
    /// The pace the next hop was set by: a change of it in Settings sets the hop anew
    private var paced = 0
    /// A press on the mark that the button still holds: where it took the mark, and whether it became a drag
    private var press: (grab: CGSize, down: CGPoint, dragging: Bool)?
    /// The reminder whose mark was put somewhere by hand: it stays there
    private var put: String?
    private var screens: NSObjectProtocol?
    private var generator = SystemRandomNumberGenerator()

    /// How far a press may wander and still be a click
    private static let slack = 4.0

    init(model: AppModel) {
        self.model = model
    }

    /// Keeps the mark in step with the stopwatch and the settings from now on. The time itself moves it too:
    /// `update` is also called on every beat.
    func follow() {
        withObservationTracking {
            _ = (model.focus.snapshot, model.settings.reminderRules, model.settings.aboveFullScreen)
        } onChange: { [weak self] in
            Task { @MainActor in self?.follow() }
        }
        update()
    }

    func update() {
        guard let reminder = due() else { return hide() }
        let fresh = state.reminder?.id != reminder.id
        state.reminder = reminder
        let movable = model.focus.snapshot.flatMap { reminder.later(in: $0, minutes: model.settings.markLater) } != nil
        if state.movable != movable { state.movable = movable }
        let startable = model.focus.snapshot.flatMap { reminder.press(in: $0) } != nil
        if state.startable != startable { state.startable = startable }
        if fresh || panel?.isVisible != true { show(fresh: fresh) }
        panel?.level = model.settings.aboveFullScreen ? .statusBar : .floating
    }

    private func due() -> Reminder? {
        #if DEBUG
        if let posed = MarkPose.reminder { return posed }
        // A run that only takes pictures would put a second mark beside the one of the app in use.
        guard !Snapshots.asked else { return nil }
        #endif
        guard let rules = model.settings.reminderRules, let snapshot = model.focus.snapshot else { return nil }
        let now = model.focus.serverNow
        let due = ReminderBoard.due(snapshot, serverNow: now, rules: rules)
        snoozed = ReminderBoard.kept(snoozed, due: due)
        return ReminderBoard.shown(due, snoozed: snoozed, serverNow: now)
    }

    private func show(fresh: Bool) {
        let panel = panel ?? make()
        self.panel = panel
        if fresh {
            press = nil
            drift = .zero
            wandered = 0
            let pointer = NSEvent.mouseLocation
            let screen = NSScreen.screens.first { $0.frame.contains(pointer) } ?? NSScreen.main
            area = screen?.visibleFrame ?? area
            center = MarkPlace.spot(in: area, pointer: pointer, from: nil, using: &generator)
            #if DEBUG
            if let posed = MarkPose.place { center = posed }
            #endif
            land()
        }
        place()
        panel.orderFrontRegardless()
        guard following == nil else { return }
        following = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(16))
                self?.step()
            }
        }
    }

    private func hide() {
        guard state.reminder != nil else { return }
        following?.cancel()
        following = nil
        land()
        press = nil
        state.reminder = nil
        state.hovered = false
        state.pointer = nil
        panel?.ignoresMouseEvents = true
        // The mark shrinks away before its window goes, as the timer does when it is closed.
        Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(240))
            guard let self, self.state.reminder == nil else { return }
            self.panel?.orderOut(nil)
        }
    }

    private func make() -> MarkPanel {
        let view = MarkView(
            settings: model.settings, state: state,
            pressed: { [weak self] in self?.pressed() },
            snoozed: { [weak self] in self?.snooze() },
            later: { [weak self] in self?.later() },
            shift: { [weak self] in self?.later(push: true) }
        )
        screens = NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
        ) { [weak self] _ in
            MainActor.assumeIsolated { self?.rehome() }
        }
        return MarkPanel(content: clear(view), frame: NSRect(origin: .zero, size: MarkView.canvas))
    }

    private func clear(_ view: some View) -> NSViewController {
        let hosting = NSHostingController(rootView: view)
        hosting.view.wantsLayer = true
        hosting.view.layer?.backgroundColor = .clear
        return hosting
    }

    /// One frame: the hop if one is on, else the press, else where the pointer is.
    private func step() {
        guard let reminder = state.reminder else { return }
        let pointer = NSEvent.mouseLocation
        watch(pointer)
        if let hop { return fly(hop) }
        if let held = press { return follow(held, pointer: pointer) }
        let reach = MarkView.reach(MarkPulse(left: reminder.left, lead: reminder.lead))
        let onMark = hypot(pointer.x - middle.x, pointer.y - middle.y) <= reach
        let inside = onMark || (state.hovered && card.contains(pointer))
        if state.hovered != inside { state.hovered = inside }
        // The card's size changes when it opens in full or short, and its place with it.
        placeCard()
        point(pointer)
        if paced != model.settings.markFidgetEvery { schedule() }
        if panel?.ignoresMouseEvents == inside { panel?.ignoresMouseEvents = !inside }
        wander(reminder, held: inside)
        if inside {
            schedule()
        } else if model.settings.markFidget, !model.settings.markLook.stays, put != reminder.id, ProcessInfo.processInfo.systemUptime >= nextHop {
            jump(from: pointer)
        }
    }

    /// Tells the look that watches the pointer where it is.
    private func watch(_ pointer: CGPoint) {
        guard model.settings.markLook == .peeper else {
            if state.gaze != nil { state.gaze = nil }
            return
        }
        let gaze = CGSize(width: pointer.x - middle.x, height: middle.y - pointer.y)
        // A redraw only for a move the eye would show.
        if let seen = state.gaze, hypot(seen.width - gaze.width, seen.height - gaze.height) < 2 { return }
        state.gaze = gaze
    }

    /// Where the card is drawn, with a little slack so its edge does not shake the pointer off
    private var card: CGRect {
        state.cardPlace.frame(state.cardSize, head: MarkCard.head, mark: middle).insetBy(dx: -6, dy: -6)
    }

    /// The card opens where the screen has room for it as it is now, short or full.
    private func placeCard() {
        let size = state.cardSize == .zero ? CGSize(width: MarkCard.width, height: MarkCard.head) : state.cardSize
        let place = CardPlace.of(size, head: MarkCard.head, mark: middle, in: area)
        if state.cardPlace != place { state.cardPlace = place }
    }

    /// Tells the card where the pointer is, so what a click would take lights up.
    private func point(_ pointer: CGPoint) {
        guard state.hovered, let frame = panel?.frame else {
            if state.pointer != nil { state.pointer = nil }
            return
        }
        // A screen counts up from its bottom, a view down from its top.
        let local = CGPoint(x: pointer.x - frame.minX, y: frame.maxY - pointer.y)
        if let seen = state.pointer, hypot(seen.x - local.x, seen.y - local.y) < 0.5 { return }
        state.pointer = local
    }

    // MARK: Press

    private func pressed() {
        // A move of the pointer still on its way when the button came up must not begin a second press.
        guard press == nil, hop == nil, NSEvent.pressedMouseButtons & 1 == 1 else { return }
        let pointer = NSEvent.mouseLocation
        settle()
        press = (CGSize(width: pointer.x - center.x, height: pointer.y - center.y), pointer, false)
    }

    private func follow(_ held: (grab: CGSize, down: CGPoint, dragging: Bool), pointer: CGPoint) {
        // The window moves under the pointer, so SwiftUI's own end of the gesture is not waited for.
        guard NSEvent.pressedMouseButtons & 1 == 1 else {
            press = nil
            if held.dragging {
                put = state.reminder?.id
            } else if hypot(pointer.x - held.down.x, pointer.y - held.down.y) <= Self.slack {
                act()
            }
            return
        }
        var held = held
        if !held.dragging, model.settings.markMovable,
            hypot(pointer.x - held.down.x, pointer.y - held.down.y) > Self.slack
        {
            held.dragging = true
            press = held
            state.hovered = false
        }
        guard held.dragging else { return }
        let screen = NSScreen.screens.first { $0.frame.contains(pointer) }
        area = screen?.visibleFrame ?? area
        center = MarkPlace.held(CGPoint(x: pointer.x - held.grab.width, y: pointer.y - held.grab.height), in: area)
        place()
    }

    private func act() {
        guard let reminder = state.reminder else { return }
        if reminder.hidesOnPress {
            // Never to wake: the board drops the entry when the event's reminder is over.
            snoozed[reminder.id] = .infinity
            press = nil
            update()
            return
        }
        guard let snapshot = model.focus.snapshot, let press = reminder.press(in: snapshot) else { return }
        model.press(press)
    }

    private func later(push: Bool = false) {
        guard let reminder = state.reminder, let snapshot = model.focus.snapshot,
            let press = reminder.later(in: snapshot, minutes: model.settings.markLater, push: push)
        else { return }
        self.press = nil
        model.press(press)
    }

    private func snooze() {
        guard let reminder = state.reminder, model.settings.markSnooze > 0 else { return }
        snoozed[reminder.id] = model.focus.serverNow + Double(model.settings.markSnooze) * 60_000
        press = nil
        update()
    }

    // MARK: Place

    /// Where the mark is drawn: its place, and what it has wandered from it
    private var middle: CGPoint {
        drift == .zero ? center : MarkPlace.held(CGPoint(x: center.x + drift.width, y: center.y + drift.height), in: area)
    }

    private func place() {
        guard let panel else { return }
        let middle = middle
        placeCard()
        panel.setFrameOrigin(
            NSPoint(x: middle.x - MarkView.canvas.width / 2, y: middle.y - MarkView.canvas.height / 2)
        )
    }

    /// An overdue mark drifts around its place; under the pointer it waits to be clicked.
    private func wander(_ reminder: Reminder, held: Bool) {
        let now = ProcessInfo.processInfo.systemUptime
        let passed = min(0.1, stepped.map { now - $0 } ?? 0)
        stepped = now
        let overdue = MarkPulse(left: reminder.left, lead: reminder.lead).overdue
        guard model.settings.markWander, overdue > 0, !model.settings.markLook.stays,
            !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        else { return settle() }
        guard !held else { return }
        wandered += passed
        let before = drift
        drift = MarkWander.offset(after: wandered, overdue: overdue)
        crawl(from: before, over: passed)
        place()
    }

    /// A fly does not slide: where the wander carries it, it walks. Too slow a drift to walk to leaves it sitting.
    private func crawl(from before: CGSize, over passed: Double) {
        guard model.settings.markLook.fly != nil, passed > 0 else { return }
        // A screen counts up from its bottom, a view down from its top.
        let step = CGSize(width: drift.width - before.width, height: before.height - drift.height)
        let far = hypot(step.width, step.height)
        guard far / passed > 4 else {
            if state.crawl != nil { state.crawl = nil }
            return
        }
        state.crawl = MarkCrawl(heading: atan2(step.height, step.width), walked: (state.crawl?.walked ?? 0) + far)
    }

    /// Where the mark has wandered to becomes its place: a drag or a hop starts from what is seen.
    private func settle() {
        if state.crawl != nil { state.crawl = nil }
        guard drift != .zero || wandered != 0 else { return }
        center = middle
        drift = .zero
        wandered = 0
        place()
    }

    /// The screens changed: the mark is put back on one.
    private func rehome() {
        guard state.reminder != nil else { return }
        let screen = NSScreen.screens.first { $0.frame.contains(center) } ?? NSScreen.main
        area = screen?.visibleFrame ?? area
        land()
        center = MarkPlace.held(center, in: area)
        place()
    }

    // MARK: Hop

    private func schedule() {
        paced = model.settings.markFidgetEvery
        nextHop = ProcessInfo.processInfo.systemUptime
            + (paced > 0 ? Double(paced) : .random(in: 30...60, using: &generator))
    }

    private func jump(from pointer: CGPoint) {
        settle()
        let to = MarkPlace.spot(in: area, pointer: pointer, from: center, using: &generator)
        guard !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion,
            let screen = NSScreen.screens.first(where: { $0.frame.contains(center) })
        else {
            center = to
            place()
            return schedule()
        }
        let frame = screen.frame
        // The path is drawn in a window over the whole screen, whose rows count down from its top.
        let local = { (point: CGPoint) in CGPoint(x: point.x - frame.minX, y: frame.maxY - point.y) }
        let bends = Bool.random(using: &generator)
        hop = (HopPath(from: center, to: to, bendsLeft: bends), ProcessInfo.processInfo.systemUptime)
        trailState.path = HopPath(from: local(center), to: local(to), bendsLeft: !bends)
        trailState.head = 0
        trailState.tail = 0
        if let reminder = state.reminder {
            trailState.tint = MarkTint.color(
                for: reminder, overdue: MarkPulse(left: reminder.left, lead: reminder.lead).overdue,
                chosen: model.settings.tint.color
            )
        }
        let trail = trail ?? MarkPanel(content: clear(MarkTrailView(state: trailState)), frame: frame)
        self.trail = trail
        trail.setFrame(frame, display: false)
        trail.level = panel?.level ?? .floating
        state.hopping = true
        state.hovered = false
        panel?.ignoresMouseEvents = true
        trail.orderFrontRegardless()
        panel?.orderFrontRegardless()
    }

    private func fly(_ hop: (path: HopPath, began: TimeInterval)) {
        guard let pose = hop.path.pose(at: ProcessInfo.processInfo.systemUptime - hop.began) else {
            center = hop.path.to
            land()
            place()
            return schedule()
        }
        // A screen counts up from its bottom, a view down from its top.
        let way = CGSize(width: pose.point.x - center.x, height: center.y - pose.point.y)
        if pose.flying, hypot(way.width, way.height) > 0.5 { state.flight = atan2(way.height, way.width) }
        if !pose.flying, state.flight != nil { state.flight = nil }
        center = pose.point
        state.squash = pose.squash
        trailState.head = pose.head
        trailState.tail = pose.tail
        if !pose.flying, pose.head >= 1 { trail?.orderOut(nil) }
        place()
    }

    /// Ends a hop wherever it is.
    private func land() {
        hop = nil
        state.flight = nil
        state.squash = 1
        state.hopping = false
        trailState.path = nil
        trail?.orderOut(nil)
        schedule()
    }
}
