import AppIntents
import AppKit
import FocusKit

/// A web address under Resources in the note of the session timed or due now: the one given, else the front tab of
/// the browser in front, else the clipboard's
struct AddLinkToSessionNote: AppIntent {
    static let title: LocalizedStringResource = "Add a link to the session's note"
    static let description = IntentDescription(
        "Adds a web address under Resources in the note of the session timed or due now: the one given, else the front tab of Safari or a Chromium browser, else the one on the clipboard."
    )

    @Parameter(title: "Link") var link: URL?
    @Parameter(title: "Title") var name: String?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let browser = FrontBrowser(FrontApp.shared.before)
        // The person ran it: macOS may ask them about the browser here, once.
        let picked = await IntentLink.pick(
            given: link, title: name,
            tab: {
                guard let browser, case .tab(let tab) = await TabReader.read(browser.browser, ask: true) else {
                    return nil
                }
                return tab
            },
            clipboard: { NSPasteboard.general.string(forType: .string).flatMap(ClipboardLink.parse) }
        )
        guard let picked else { throw NoteIntentError.noLink }
        let title = try await AppModel.shared.appendNow(.resources, picked.url.absoluteString, title: picked.title)
        return .result(dialog: "Added to the note of \(title)")
    }
}
