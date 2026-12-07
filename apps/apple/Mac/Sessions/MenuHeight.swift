import AppKit

enum MenuHeight {
    /// No taller than the screen leaves once the rest of the menu is in it: a menu that ran off the bottom would
    /// take Settings and Quit with it.
    @MainActor static var tallest: CGFloat {
        min(560, max(200, (NSScreen.main?.visibleFrame.height ?? 800) - 180))
    }
}
