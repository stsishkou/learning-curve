import FocusKit
import Foundation

extension NoteSection {
    /// The section's heading, as the planner writes it in the note
    var name: LocalizedStringResource {
        switch self {
        case .done: "Done"
        case .key: "Key notes"
        case .questions: "Questions"
        case .next: "Next"
        case .resources: "Resources"
        }
    }
}
