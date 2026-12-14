import AppKit
import FocusKit

/// The clipboard as the panel may ask it without macOS's paste alert: whether a web address is there as the panel
/// opens, and what it is only on the person's press.
@MainActor
enum ClipboardProbe {
    static func hasLink() async -> Bool {
        let found = try? await NSPasteboard.general.detectedPatterns(for: [\.probableWebURL])
        return found?.contains(\.probableWebURL) ?? false
    }

    static func link() -> URL? {
        NSPasteboard.general.string(forType: .string).flatMap(ClipboardLink.parse)
    }
}
