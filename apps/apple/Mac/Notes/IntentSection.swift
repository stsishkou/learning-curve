import AppIntents
import FocusKit

/// The sections of a note as Shortcuts offers them
enum IntentSection: String, AppEnum {
    case done, key, questions, next, resources

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Section"
    static let caseDisplayRepresentations: [IntentSection: DisplayRepresentation] = [
        .done: "Done", .key: "Key notes", .questions: "Questions", .next: "Next", .resources: "Resources",
    ]

    var section: NoteSection { NoteSection(rawValue: rawValue) ?? .done }
}
