/// A browser whose front tab the app can read through Apple Events, and the AppleScript that reads it. Firefox has
/// no scripting dictionary, so it is not one: its link comes from the clipboard.
public struct Browser: Equatable, Sendable {
    /// The two scripting dictionaries the known browsers share
    public enum Dialect: Sendable {
        /// `current tab` and its `name`
        case safari
        /// `active tab` and its `title`
        case chromium
    }

    public let bundleID: String
    public let dialect: Dialect

    public init?(bundleID: String) {
        guard let dialect = Self.known[bundleID] else { return nil }
        self.bundleID = bundleID
        self.dialect = dialect
    }

    /// Every release channel a person may keep in front; the IDs are matched whole, so no other app's text reaches
    /// a script.
    private static let known: [String: Dialect] = [
        "com.apple.Safari": .safari,
        "com.apple.SafariTechnologyPreview": .safari,
        "com.google.Chrome": .chromium,
        "com.google.Chrome.beta": .chromium,
        "com.google.Chrome.dev": .chromium,
        "com.google.Chrome.canary": .chromium,
        "company.thebrowser.Browser": .chromium,
        "com.microsoft.edgemac": .chromium,
        "com.microsoft.edgemac.Beta": .chromium,
        "com.microsoft.edgemac.Dev": .chromium,
        "com.microsoft.edgemac.Canary": .chromium,
        "com.brave.Browser": .chromium,
        "com.brave.Browser.beta": .chromium,
        "com.brave.Browser.nightly": .chromium,
        "org.chromium.Chromium": .chromium,
        "com.vivaldi.Vivaldi": .chromium,
    ]

    /// Answers `{URL, title}` of the front window's tab. A browser that does not answer in three seconds is left: the
    /// script runs while the panel waits.
    public var script: String {
        let (tab, title) = dialect == .safari ? ("current tab", "name") : ("active tab", "title")
        return """
            with timeout of 3 seconds
                tell application id "\(bundleID)"
                    set shown to \(tab) of front window
                    return {URL of shown, \(title) of shown}
                end tell
            end timeout
            """
    }
}
