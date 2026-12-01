import FocusKit
import SwiftUI

/// The menu-bar item: the face drawn small beside the time, or a plain icon when nothing is timed.
struct MenuBarLabel: View {
    let model: AppModel

    var body: some View {
        // Read so the label is drawn again every second.
        let _ = model.tick
        if model.focus.snapshot?.state.watch != nil, let reading = model.focus.reading() {
            let time = TimeText.clock(reading.shownTime(for: model.settings.face))
            HStack(spacing: 4) {
                if let image = face(reading) { Image(nsImage: image) }
                Text(verbatim: time).monospacedDigit()
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(reading.running ? Text("Timer running, \(time)") : Text("Timer paused, \(time)"))
        } else {
            Image(systemName: "timer")
                .accessibilityLabel(Text("Learning Curve timer"))
        }
    }

    /// A menu-bar label shows images and text, not drawings: the face goes in as a template image.
    private func face(_ reading: Reading) -> NSImage? {
        guard model.settings.face != .digits else { return nil }
        let view = FaceView(kind: model.settings.face, reading: reading, still: model.settings.still, compact: true)
            .frame(width: Metrics.compactFace, height: Metrics.compactFace)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        let image = renderer.nsImage
        image?.isTemplate = true
        return image
    }
}
