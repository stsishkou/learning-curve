import AppKit
import SwiftUI

/// Makes the scroll bars of the window it is put in the thin ones that lie over the content. With a mouse plugged
/// in, or bars set to show always, the system draws wide ones that take a strip of every tab.
struct ThinScrollers: NSViewRepresentable {
    /// Anything that changes when the window gets other scroll views, such as the tab shown
    var showing: AnyHashable

    func makeNSView(context: Context) -> Finder { Finder() }

    func updateNSView(_ view: Finder, context: Context) {
        // The views of the tab just chosen exist only after this pass.
        Task { @MainActor in view.thin() }
    }

    final class Finder: NSView {
        private var watching: (any NSObjectProtocol)?

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            thin()
            guard watching == nil else { return }
            // The system puts its own style back when the person changes theirs or plugs a mouse in.
            watching = NotificationCenter.default.addObserver(
                forName: NSScroller.preferredScrollerStyleDidChangeNotification, object: nil, queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.thin() }
            }
        }

        func thin() {
            guard let root = window?.contentView else { return }
            var open = [root]
            while let view = open.popLast() {
                if let scroll = view as? NSScrollView, scroll.scrollerStyle != .overlay { scroll.scrollerStyle = .overlay }
                open.append(contentsOf: view.subviews)
            }
        }
    }
}
