import AppKit
import FocusKit

/// Reads a browser's front tab through Apple Events. macOS asks the person once per browser whether this app may;
/// until it has asked, and after a no, the browser is not sent the script.
enum TabReader {
    /// With `ask`, macOS asks the person when it never has; without, such a browser answers `.notAsked`.
    @MainActor
    static func read(_ browser: Browser, ask: Bool) async -> TabReading {
        let automation = await permission(browser.bundleID, ask: ask)
        guard automation == .allowed else { return TabReading(automation) }
        return run(browser.script)
    }

    /// On a thread of its own: while macOS asks, the answer waits for the person, and a thread of Swift's pool would
    /// be held for that long.
    private static func permission(_ bundleID: String, ask: Bool) async -> Automation {
        await withCheckedContinuation { answer in
            Thread.detachNewThread {
                let target = NSAppleEventDescriptor(bundleIdentifier: bundleID)
                // Asked about the event the script sends: macOS then answers for it, and asks the person when it may.
                let status = withExtendedLifetime(target) {
                    target.aeDesc.map {
                        AEDeterminePermissionToAutomateTarget($0, AEEventClass(kAECoreSuite), AEEventID(kAEGetData), ask)
                    }
                }
                answer.resume(returning: status.map(Automation.init(status:)) ?? .unavailable)
            }
        }
    }

    /// `NSAppleScript` belongs to the main thread; the script itself gives up after three seconds.
    @MainActor
    private static func run(_ source: String) -> TabReading {
        var error: NSDictionary?
        guard let answer = NSAppleScript(source: source)?.executeAndReturnError(&error), error == nil else {
            return TabReading(answer: nil, error: error?[NSAppleScript.errorNumber] as? Int ?? -1)
        }
        let values = (0..<answer.numberOfItems).map { answer.atIndex($0 + 1)?.stringValue }
        return TabReading(answer: values, error: nil)
    }
}
