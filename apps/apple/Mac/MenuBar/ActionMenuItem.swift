import AppKit

/// A menu item that runs a closure: a menu made anew at each click has no object worth a selector of its own.
final class ActionMenuItem: NSMenuItem {
    private let run: @MainActor () -> Void

    init(_ title: String, symbol: String? = nil, key: String = "", run: @escaping @MainActor () -> Void) {
        self.run = run
        super.init(title: title, action: #selector(fire), keyEquivalent: key)
        target = self
        image = symbol.flatMap { NSImage(systemSymbolName: $0, accessibilityDescription: nil) }
    }

    @available(*, unavailable)
    required init(coder: NSCoder) {
        fatalError("made in code only")
    }

    @MainActor @objc private func fire() { run() }
}
