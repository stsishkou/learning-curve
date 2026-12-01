#if DEBUG
import AppKit
import FocusKit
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
                // Over a mid grey, as over somebody's desktop.
                let desk = Color(white: 0.55)
                for face in FaceKind.allCases {
                    for hovered in [false, true] {
                        write(
                            FloatingTimerView(
                                model: model, hover: PanelHover(fixed: hovered), cling: ClingState(fixed: nil), wearing: face
                            ),
                            to: directory.appending(path: "timer-\(face.rawValue)\(hovered ? "-hover" : "").png"),
                            over: desk
                        )
                    }
                }
                for (face, place) in zip(FaceKind.allCases, [Cling.left, .right, .topLeft, .bottomRight]) {
                    for hovered in [false, true] {
                        write(
                            FloatingTimerView(
                                model: model, hover: PanelHover(fixed: hovered), cling: ClingState(fixed: place),
                                wearing: face
                            ),
                            to: directory.appending(
                                path: "clung-\(place.rawValue)-\(face.rawValue)\(hovered ? "-hover" : "").png"
                            ),
                            over: desk
                        )
                    }
                }
                for grouping in SessionGrouping.allCases {
                    write(
                        MenuBarContent(model: model, showing: grouping),
                        to: directory.appending(path: "menu-\(grouping.rawValue).png")
                    )
                }
                write(MenuBarContent(model: model, opened: true), to: directory.appending(path: "menu-opened.png"))
                write(MenuBarLabel(model: model).padding(4), to: directory.appending(path: "label.png"))
                write(SettingsView(model: model), to: directory.appending(path: "settings.png"))
            }
        }
    }

    private static func write(_ view: some View, to url: URL, over: Color = Color(nsColor: .windowBackgroundColor)) {
        let host = NSHostingView(rootView: view.background(over))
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
