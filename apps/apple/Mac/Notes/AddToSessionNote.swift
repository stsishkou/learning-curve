import AppIntents
import FocusKit

/// A line for the note of the session timed or due now, from Shortcuts, Spotlight or a key the person picks there
struct AddToSessionNote: AppIntent {
    static let title: LocalizedStringResource = "Add to the session's note"
    static let description = IntentDescription("Adds a line to the note of the session timed now, or of the one due now.")

    @Parameter(title: "Text") var text: String
    @Parameter(title: "Section", default: .done) var section: IntentSection

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let title = try await AppModel.shared.appendNow(section.section, text)
        return .result(dialog: "Added to the note of \(title)")
    }
}
