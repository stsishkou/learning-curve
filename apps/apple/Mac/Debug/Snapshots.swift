#if DEBUG
import AppKit
import FocusKit
import SwiftUI

/// Pictures of the app's views, written while it runs when it is launched with `-snapshots <folder>`. Looking at
/// another app's window needs the screen-recording permission; an app may always draw its own.
@MainActor
enum Snapshots {
    static var asked: Bool { UserDefaults.standard.string(forKey: "snapshots") != nil }

    static func followIfAsked(_ model: AppModel) -> Task<Void, Never>? {
        guard let folder = UserDefaults.standard.string(forKey: "snapshots") else { return nil }
        let directory = URL(filePath: folder)
        // `-dark YES` or `-dark NO` draws them in the dark or in the light, whatever the Mac wears.
        if UserDefaults.standard.object(forKey: "dark") != nil {
            NSApp.appearance = NSAppearance(named: UserDefaults.standard.bool(forKey: "dark") ? .darkAqua : .aqua)
        }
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
                for face in FaceKind.allCases {
                    for place in [nil, Cling.left, .right, .topLeft, .bottomRight] {
                        write(
                            FloatingTimerView(
                                model: model, hover: PanelHover(fixed: true), cling: ClingState(fixed: place),
                                wearing: face, resetting: true
                            ),
                            to: directory.appending(path: "reset-\(face.rawValue)-\(place?.rawValue ?? "free").png"),
                            over: desk
                        )
                    }
                }
                for (face, place) in zip(FaceKind.allCases, [Cling.left, .right, .topLeft, .bottomRight, .left, .right, .topLeft, .bottomRight]) {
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
                for posed in [false, true] {
                    write(
                        MenuBarContent(model: model, posed: posed),
                        to: directory.appending(path: "menu-today\(posed ? "-done" : "").png")
                    )
                }
                let label = StatusLabel(model: model)
                write(
                    HStack(spacing: 4) {
                        if let image = label.image { Image(nsImage: image) }
                        if let time = label.time { Text(verbatim: time).monospacedDigit() }
                    }
                    .padding(4),
                    to: directory.appending(path: "label.png")
                )
                for pane in SettingsPane.allCases {
                    write(
                        SettingsView.content(pane, model: model).frame(width: SettingsView.size.width),
                        to: directory.appending(path: "settings-\(pane.rawValue).png")
                    )
                }
                for look in MarkLook.allCases {
                    for (stage, left) in [("whisper", 600.0), ("notice", 200), ("insist", 30), ("overdue", -200)] {
                        write(
                            MarkView(settings: model.settings, state: mark(left: left), wearing: look),
                            to: directory.appending(path: "mark-\(look.rawValue)-\(stage).png"),
                            over: desk
                        )
                    }
                }
                for full in [false, true] {
                    let end = full ? "-full" : ""
                    write(
                        MarkView(settings: model.settings, state: mark(left: 252, hovered: true), fullCard: full),
                        to: directory.appending(path: "mark-card\(end).png"),
                        over: desk
                    )
                    for (name, title) in [
                        ("session", "ADK: tools (2/3)"),
                        ("long", "Agent Development Kit — Multi-agent systems: delegation, shared memory and tools (2/3)"),
                    ] {
                        let lesson = Data(
                            ##"{"uid":"picture","title":"\##(title)","calendar":"adk","calendarName":"ADK","labels":["Google"],"color":"#2F5BEA","start":"2026-12-07T14:00","end":"2026-12-07T15:00","planned":60,"state":"open","allDay":false}"##
                                .utf8
                        )
                        guard let session = try? JSONDecoder().decode(FocusSession.self, from: lesson) else { continue }
                        for up in [false, true] where !up || name == "session" {
                            let both = mark(left: 252, hovered: true)
                            both.reminder = Reminder(reason: .session(session), id: "picture", left: 252_000, lead: 600_000)
                            both.putOff = .minutes(30)
                            both.startable = true
                            both.cardPlace = CardPlace(opensUp: up)
                            write(
                                MarkView(settings: model.settings, state: both, fullCard: full),
                                to: directory.appending(path: "mark-card-\(name)\(end)\(up ? "-up" : "").png"),
                                over: desk
                            )
                        }
                    }
                }
                await notes(into: directory)
                // The menu-bar window offers its content less room than a picture does: a list that gives way
                // then is empty on the screen and whole in the picture. The three heights must agree.
                let menu = NSHostingController(rootView: MenuBarContent(model: model))
                let sizes = [
                    "ideal \(menu.view.fittingSize)",
                    "squeezed \(menu.sizeThatFits(in: CGSize(width: 520, height: 0)))",
                    "roomy \(menu.sizeThatFits(in: CGSize(width: 520, height: 2000)))",
                ]
                try? sizes.joined(separator: "\n").write(
                    to: directory.appending(path: "menu-sizes.txt"), atomically: true, encoding: .utf8
                )
            }
        }
    }

    /// The note panel in each state of its link line, posed: no browser is asked and the clipboard is not read.
    private static func notes(into directory: URL) async {
        let lesson = Data(
            ##"{"uid":"picture","title":"ADK: tools (2/3)","calendar":"adk","calendarName":"ADK","labels":[],"color":"#2F5BEA","start":"2026-12-07T14:00","end":"2026-12-07T15:00","planned":60,"state":"open","allDay":false}"##
                .utf8
        )
        let note = Data(
            ###"{"key":"picture","title":"ADK: tools (2/3)","note":{"key":"picture","markdown":"## Сделано\n\n- 10:42 разобрал function tools\n","created":"2026-12-14T07:42:00.000Z","updated":"2026-12-14T07:42:00.000Z","revision":1}}"###
                .utf8
        )
        guard let session = try? JSONDecoder().decode(FocusSession.self, from: lesson),
            let view = try? JSONDecoder().decode(SessionNoteView.self, from: note),
            let safari = Browser(bundleID: "com.apple.Safari")
        else { return }
        let browser = FrontBrowser(
            posing: safari, name: "Safari",
            icon: NSWorkspace.shared.urlForApplication(withBundleIdentifier: safari.bundleID)
                .map { NSWorkspace.shared.icon(forFile: $0.path(percentEncoded: false)) }
        )
        let tab = BrowserTab(url: "https://google.github.io/adk-docs/tools/function-tools/", title: "Function tools - Agent Development Kit")
        let poses: [(String, TabReading, Bool)] = [
            ("looking", .nothing, false), ("tab", tab.map(TabReading.tab) ?? .nothing, false), ("ask", .notAsked, false),
            ("refused", .refused, false), ("refused-clipboard", .refused, true), ("clipboard", .nothing, true),
        ]
        for (name, reading, copied) in poses {
            let entry = NoteEntry(
                session: session, browser: browser,
                links: LinkSources(
                    tab: { _, _ in
                        // Still looking: the view's own task must not answer before the picture is taken.
                        if name == "looking" { try? await Task.sleep(for: .seconds(60)) }
                        return reading
                    },
                    clipboardHasLink: { copied }, clipboard: { nil }
                ),
                read: { view }, send: { _ in }
            )
            await entry.load()
            if name != "looking" { await entry.loadLink() }
            write(NoteEntryView(entry: entry, close: {}), to: directory.appending(path: "note-\(name).png"))
        }
    }

    /// The mark of a work block with `left` seconds to its end, of a lead of ten minutes, held at one moment
    private static func mark(left: Double, hovered: Bool = false) -> MarkState {
        let state = MarkState()
        state.reminder = Reminder(reason: .work, id: "picture", left: left * 1000, lead: 600_000)
        state.hovered = hovered
        state.startable = hovered
        // The pointer that opened the card is on the mark.
        state.pointer = hovered ? CGPoint(x: MarkView.canvas.width / 2, y: MarkView.canvas.height / 2) : nil
        state.posed = 0.6
        return state
    }

    /// The app's real windows as they stand, the menu's among them once it was opened: a view drawn apart from its
    /// window is laid out by other rules than the window's.
    private static func write(_ view: some View, to url: URL, over: Color = Color(nsColor: .windowBackgroundColor)) {
        let host = NSHostingView(rootView: view.background(over))
        host.frame = NSRect(origin: .zero, size: host.fittingSize)
        let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = host
        host.layoutSubtreeIfNeeded()
        // What a view learns of its own frame reaches it on the pass after the first, as on the screen.
        RunLoop.main.run(until: .now + 0.05)
        host.layoutSubtreeIfNeeded()
        guard let image = host.bitmapImageRepForCachingDisplay(in: host.bounds) else { return }
        host.cacheDisplay(in: host.bounds, to: image)
        try? image.representation(using: .png, properties: [:])?.write(to: url)
    }
}
#endif
