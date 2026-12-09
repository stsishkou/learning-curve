import AppIntents
import AppKit
import FocusKit

/// A web address under Resources in the note of the session timed or due now: the one given, or the clipboard's
struct AddLinkToSessionNote: AppIntent {
    static let title: LocalizedStringResource = "Add a link to the session's note"
    static let description = IntentDescription(
        "Adds a web address under Resources in the note of the session timed or due now: the one given, or the one on the clipboard."
    )

    @Parameter(title: "Link") var link: URL?
    @Parameter(title: "Title") var name: String?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let copied = NSPasteboard.general.string(forType: .string).flatMap(ClipboardLink.parse)
        guard let url = link ?? copied else { throw NoteIntentError.noLink }
        let title = try await AppModel.shared.appendNow(.resources, url.absoluteString, title: name)
        return .result(dialog: "Added to the note of \(title)")
    }
}
