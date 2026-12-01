#if DEBUG
import AppKit
import SwiftUI

/// Pictures of the app's views, written while it runs when it is launched with `-snapshots <folder>`. Looking at
/// another app's window needs the screen-recording permission; an app may always draw its own.
@MainActor
enum Snapshots {
    static func followIfAsked(_ model: AppModel) -> Task<Void, Never>? {
        guard let folder = UserDefaults.standard.string(forKey: "snapshots") else { return nil }
        let directory = URL(filePath: folder)
        return Task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(2))
                write(FloatingTimerView(model: model), to: directory.appending(path: "timer.png"))
                write(MenuBarContent(model: model), to: directory.appending(path: "menu.png"))
                write(MenuBarLabel(model: model).padding(4), to: directory.appending(path: "label.png"))
                write(SettingsView(model: model), to: directory.appending(path: "settings.png"))
            }
        }
    }

    private static func write(_ view: some View, to url: URL) {
        let host = NSHostingView(rootView: view.background(Color(nsColor: .windowBackgroundColor)))
        host.frame = NSRect(origin: .zero, size: host.fittingSize)
        let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = host
        host.layoutSubtreeIfNeeded()
        guard let image = host.bitmapImageRepForCachingDisplay(in: host.bounds) else { return }
        host.cacheDisplay(in: host.bounds, to: image)
        try? image.representation(using: .png, properties: [:])?.write(to: url)
    }
}
#endif
