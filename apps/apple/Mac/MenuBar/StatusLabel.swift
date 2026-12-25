import AppKit
import FocusKit
import SwiftUI

/// What the menu-bar item shows and says: the face drawn small beside the time, or a plain icon when nothing is
/// timed.
@MainActor
struct StatusLabel {
    var image: NSImage?
    var time: String?
    /// For VoiceOver
    var spoken: String
    /// For the pointer resting on the item: the icon and the time do not say which session it is
    var tooltip: String

    init(model: AppModel) {
        // Read so the label is made again every second.
        _ = model.tick
        let settings = model.settings
        let plain = NSImage(systemSymbolName: "timer", accessibilityDescription: nil)
        guard model.focus.snapshot?.state.watch != nil, let reading = model.focus.reading() else {
            image = plain
            let next = settings.showsNext
                ? model.focus.snapshot.flatMap { NextStart.of($0, serverNow: model.focus.serverNow) } : nil
            time = next.map(Self.line)
            spoken = [String(localized: "Learning Curve timer"), time].compactMap(\.self).joined(separator: ", ")
            tooltip = [spoken, next?.session.title].compactMap(\.self).joined(separator: "\n")
            return
        }
        let clock = TimeText.clock(reading.shownTime(for: settings.face, counting: settings.counting))
        time = settings.showsTime ? clock : nil
        image = Self.face(settings.face, reading, still: settings.still) ?? (settings.showsTime ? nil : plain)
        spoken = reading.running
            ? String(localized: "Timer running, \(clock)") : String(localized: "Timer paused, \(clock)")
        tooltip = [spoken, model.session?.title].compactMap(\.self).joined(separator: "\n")
    }

    /// `15:05 · in 14 min`; further off the hour alone, so the item does not change every minute all day.
    private static func line(_ next: NextStart) -> String {
        guard let minutes = next.minutes else { return next.clock }
        return String(localized: "\(next.clock) · in \(minutes) min")
    }

    /// A menu-bar item shows images and text, not drawings: the face goes in as a template image.
    private static func face(_ kind: FaceKind, _ reading: Reading, still: Bool) -> NSImage? {
        guard kind != .digits else { return nil }
        let view = FaceView(kind: kind, reading: reading, still: still, compact: true)
            .frame(width: Metrics.compactFace, height: Metrics.compactFace)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        let image = renderer.nsImage
        image?.isTemplate = true
        return image
    }
}
